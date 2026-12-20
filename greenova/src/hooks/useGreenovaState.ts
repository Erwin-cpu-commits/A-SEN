import { useCallback, useEffect, useState } from 'react';
import { DAILY_CAPS } from '../data/catalog';
import type {
  ActivityEntry,
  CapCategory,
  DonationCenter,
  GreenovaState,
  MarketProduct,
  PendingDonation,
} from '../types';
import {
  daysBetweenLocalKeys,
  generateFourDigitCode,
  generateVoucherCode,
  getLocalDayKey,
} from '../utils/media';

const STORAGE_KEY = 'greenova_state_v3';

function emptyDaily(dateKey: string) {
  return {
    dateKey,
    byCategory: {
      disposal: 0,
      truck: 0,
      bill: 0,
      packaging: 0,
      handover: 0,
    },
  };
}

function createInitialState(): GreenovaState {
  return {
    points: 0,
    actions: 0,
    streak: 0,
    lastActiveDay: null,
    city: '',
    demoMode: false,
    daily: emptyDaily(getLocalDayKey()),
    pendingDonations: [],
    redemptions: [],
    rsvpedEventIds: [],
    activity: [],
    activeHandover: null,
  };
}

function loadState(): GreenovaState {
  const fallback = createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GreenovaState>;
    const todayKey = getLocalDayKey();
    const sameDay = parsed.daily?.dateKey === todayKey;
    const lastActive = typeof parsed.lastActiveDay === 'string' ? parsed.lastActiveDay : null;
    const streakBroken = lastActive ? daysBetweenLocalKeys(lastActive, todayKey) > 1 : false;

    return {
      points: typeof parsed.points === 'number' ? parsed.points : 0,
      actions: typeof parsed.actions === 'number' ? parsed.actions : 0,
      streak: streakBroken ? 0 : typeof parsed.streak === 'number' ? parsed.streak : 0,
      lastActiveDay: lastActive,
      city: typeof parsed.city === 'string' ? parsed.city : '',
      demoMode: Boolean(parsed.demoMode),
      daily: sameDay && parsed.daily?.byCategory
        ? {
            dateKey: todayKey,
            byCategory: {
              disposal: Number(parsed.daily.byCategory.disposal) || 0,
              truck: Number(parsed.daily.byCategory.truck) || 0,
              bill: Number(parsed.daily.byCategory.bill) || 0,
              packaging: Number(parsed.daily.byCategory.packaging) || 0,
              handover: Number(parsed.daily.byCategory.handover) || 0,
            },
          }
        : emptyDaily(todayKey),
      pendingDonations: Array.isArray(parsed.pendingDonations) ? parsed.pendingDonations : [],
      redemptions: Array.isArray(parsed.redemptions) ? parsed.redemptions : [],
      rsvpedEventIds: Array.isArray(parsed.rsvpedEventIds) ? parsed.rsvpedEventIds : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      activeHandover: parsed.activeHandover ?? null,
    };
  } catch {
    return fallback;
  }
}

function makeActivity(
  title: string,
  category: string,
  pointsDelta: number,
  note?: string
): ActivityEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    category,
    pointsDelta,
    timestamp: new Date().toISOString(),
    note,
  };
}

export function useGreenovaState() {
  const [state, setState] = useState<GreenovaState>(() => loadState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const setCity = useCallback((city: string) => {
    setState((prev) => ({ ...prev, city: city.trim() }));
  }, []);

  const toggleDemoMode = useCallback(() => {
    setState((prev) => ({ ...prev, demoMode: !prev.demoMode }));
  }, []);

  const getDailyEarned = useCallback(
    (category: CapCategory): number => {
      const todayKey = getLocalDayKey();
      if (state.daily.dateKey !== todayKey) return 0;
      return state.daily.byCategory[category] ?? 0;
    },
    [state.daily]
  );

  const awardPoints = useCallback(
    (
      requestedPoints: number,
      title: string,
      capCategory?: CapCategory,
      note?: string
    ): { awarded: number; cappedOut: boolean } => {
      const todayKey = getLocalDayKey();
      let awarded = Math.max(0, Math.round(requestedPoints));
      let cappedOut = false;

      setState((prev) => {
        const daily =
          prev.daily.dateKey === todayKey
            ? { ...prev.daily, byCategory: { ...prev.daily.byCategory } }
            : emptyDaily(todayKey);

        if (capCategory) {
          const limit = DAILY_CAPS[capCategory].limit;
          const used = daily.byCategory[capCategory] ?? 0;
          const remaining = Math.max(0, limit - used);
          awarded = Math.min(awarded, remaining);
          if (awarded === 0) {
            cappedOut = true;
            return { ...prev, daily };
          }
          daily.byCategory[capCategory] = used + awarded;
        } else if (awarded === 0) {
          return prev;
        }

        let nextStreak = prev.streak;
        if (!prev.lastActiveDay) {
          nextStreak = 1;
        } else {
          const diff = daysBetweenLocalKeys(prev.lastActiveDay, todayKey);
          if (diff === 1) {
            nextStreak = prev.streak + 1;
          } else if (diff > 1 || prev.streak === 0) {
            nextStreak = 1;
          }
        }

        const label = capCategory ? DAILY_CAPS[capCategory].label : 'Donation';
        return {
          ...prev,
          points: prev.points + awarded,
          actions: prev.actions + 1,
          streak: nextStreak,
          lastActiveDay: todayKey,
          daily,
          activity: [makeActivity(title, label, awarded, note), ...prev.activity].slice(0, 50),
        };
      });

      return { awarded, cappedOut };
    },
    []
  );

  const startHandover = useCallback(() => {
    const code = generateFourDigitCode();
    setState((prev) => ({
      ...prev,
      activeHandover: { code, createdAt: new Date().toISOString() },
    }));
    return code;
  }, []);

  const clearHandover = useCallback(() => {
    setState((prev) => ({ ...prev, activeHandover: null }));
  }, []);

  const addPendingDonation = useCallback(
    (type: 'Clothes' | 'Stationery', itemLabel: string, center: DonationCenter) => {
      const points = type === 'Clothes' ? 15 : 10;
      const record: PendingDonation = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        itemLabel,
        centerName: center.name,
        centerDistance: center.distance,
        points,
        code: generateFourDigitCode(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        pendingDonations: [record, ...prev.pendingDonations],
      }));
      return record;
    },
    []
  );

  const verifyDonation = useCallback((donationId: string): PendingDonation | null => {
    const target = state.pendingDonations.find((d) => d.id === donationId);
    if (!target) return null;
    const todayKey = getLocalDayKey();

    setState((prev) => {
      let nextStreak = prev.streak;
      if (!prev.lastActiveDay) {
        nextStreak = 1;
      } else {
        const diff = daysBetweenLocalKeys(prev.lastActiveDay, todayKey);
        if (diff === 1) nextStreak = prev.streak + 1;
        else if (diff > 1 || prev.streak === 0) nextStreak = 1;
      }
      return {
        ...prev,
        points: prev.points + target.points,
        actions: prev.actions + 1,
        streak: nextStreak,
        lastActiveDay: todayKey,
        pendingDonations: prev.pendingDonations.filter((d) => d.id !== donationId),
        activity: [
          makeActivity(
            `${target.type} donation verified`,
            'Donation',
            target.points,
            target.centerName
          ),
          ...prev.activity,
        ].slice(0, 50),
      };
    });

    return target;
  }, [state.pendingDonations]);

  const removePendingDonation = useCallback((donationId: string) => {
    setState((prev) => ({
      ...prev,
      pendingDonations: prev.pendingDonations.filter((d) => d.id !== donationId),
    }));
  }, []);

  const redeemProduct = useCallback(
    (product: MarketProduct): { ok: boolean; voucherCode?: string } => {
      if (state.points < product.cost) {
        return { ok: false };
      }
      const voucherCode = generateVoucherCode('GNV');
      setState((prev) => {
        if (prev.points < product.cost) return prev;
        return {
          ...prev,
          points: prev.points - product.cost,
          redemptions: [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              productId: product.id,
              productName: product.name,
              cost: product.cost,
              voucherCode,
              redeemedAt: new Date().toISOString(),
            },
            ...prev.redemptions,
          ],
          activity: [
            makeActivity(`Redeemed ${product.name}`, 'Market', -product.cost, `Code ${voucherCode}`),
            ...prev.activity,
          ].slice(0, 50),
        };
      });
      return { ok: true, voucherCode };
    },
    [state.points]
  );

  const toggleEventRsvp = useCallback((eventId: string) => {
    setState((prev) => {
      const exists = prev.rsvpedEventIds.includes(eventId);
      return {
        ...prev,
        rsvpedEventIds: exists
          ? prev.rsvpedEventIds.filter((id) => id !== eventId)
          : [...prev.rsvpedEventIds, eventId],
      };
    });
  }, []);

  /**
   * Fixes the original Dart bug where SharedPreferences was cleared but
   * the in-memory `city` field remained stale until app restart.
   */
  const resetAll = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setState(createInitialState());
  }, []);

  return {
    state,
    setCity,
    toggleDemoMode,
    getDailyEarned,
    awardPoints,
    startHandover,
    clearHandover,
    addPendingDonation,
    verifyDonation,
    removePendingDonation,
    redeemProduct,
    toggleEventRsvp,
    resetAll,
  };
}
