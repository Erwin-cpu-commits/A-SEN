import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  HeartHandshake,
  Home,
  Store,
  WifiOff,
} from 'lucide-react';
import { DonateView } from './components/DonateView';
import { EventsView } from './components/EventsView';
import { HandoverModal } from './components/HandoverModal';
import { HomeView } from './components/HomeView';
import { MarketView } from './components/MarketView';
import { Modal } from './components/Modal';
import { ScannerModal, type ScannerMode } from './components/ScannerWorkspace';
import { DAILY_CAPS } from './data/catalog';
import { useGreenovaState } from './hooks/useGreenovaState';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type { CapCategory, MarketProduct, TabId } from './types';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'donate', label: 'Donate', icon: HeartHandshake },
  { id: 'market', label: 'Market', icon: Store },
  { id: 'events', label: 'Events', icon: CalendarDays },
];

export default function App() {
  const {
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
  } = useGreenovaState();

  const isOnline = useOnlineStatus();
  const [tab, setTab] = useState<TabId>('home');
  const [scannerMode, setScannerMode] = useState<ScannerMode | null>(null);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [cityDraft, setCityDraft] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const handleAward = useCallback(
    (pts: number, title: string, capCategory: CapCategory, note?: string) => {
      const { awarded, cappedOut } = awardPoints(pts, title, capCategory, note);
      if (cappedOut) {
        showToast(
          `Daily ${DAILY_CAPS[capCategory].label.toLowerCase()} cap (${DAILY_CAPS[capCategory].limit} pts) reached. Come back tomorrow.`
        );
      } else if (awarded > 0) {
        const capNote = awarded < pts ? ' (daily cap reached)' : '';
        showToast(`+${awarded} eco points${capNote}`);
      }
    },
    [awardPoints, showToast]
  );

  const handleRedeem = useCallback(
    (product: MarketProduct) => {
      const result = redeemProduct(product);
      if (result.ok && result.voucherCode) {
        showToast(`Redeemed ${product.name} · Code ${result.voucherCode}`);
      } else {
        showToast('Not enough eco points for this reward.');
      }
    },
    [redeemProduct, showToast]
  );

  const openCityModal = () => {
    setCityDraft(state.city);
    setCityModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8f6] text-[#111d15]">
      {/* Strict 3-zone top bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#e2e8e2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setTab('home')}
            className="text-lg font-bold tracking-tight text-[#111d15] whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Greenova
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#111d15] border-[#157a46]'
                      : 'text-[#526056] border-transparent hover:text-[#111d15]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setScannerMode('waste')}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#157a46] hover:bg-[#0f6136] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Scan waste
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-28 md:pb-12">
        {!isOnline && (
          <div
            role="status"
            className="mb-6 flex items-center gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Offline mode — saved progress, donations, handovers, rewards, and events are available. Reconnect for AI verification scans.
            </span>
          </div>
        )}

        {tab === 'home' && (
          <HomeView
            state={state}
            getDailyEarned={getDailyEarned}
            onOpenScanner={(mode) => setScannerMode(mode)}
            onOpenHandover={() => setHandoverOpen(true)}
            onToggleDemo={() => {
              const next = !state.demoMode;
              toggleDemoMode();
              showToast(
                next
                  ? 'Demo mode on: waste disposal video step can be skipped'
                  : 'Demo mode off: video verification required'
              );
            }}
            onOpenCityModal={openCityModal}
            onOpenResetModal={() => setResetModalOpen(true)}
          />
        )}

        {tab === 'donate' && (
          <DonateView
            city={state.city}
            isOnline={isOnline}
            pendingDonations={state.pendingDonations}
            onAddDonation={(type, label, center) => {
              const created = addPendingDonation(type, label, center);
              showToast(`Pending drop-off logged · Code ${created.code}`);
            }}
            onVerifyDonation={(id) => {
              const verified = verifyDonation(id);
              if (verified) {
                showToast(`Center verified ${verified.type.toLowerCase()} · +${verified.points} pts`);
              }
            }}
            onRemoveDonation={(id) => {
              removePendingDonation(id);
              showToast('Pending donation removed');
            }}
            onToast={showToast}
          />
        )}

        {tab === 'market' && (
          <MarketView
            points={state.points}
            redemptions={state.redemptions}
            onRedeem={handleRedeem}
          />
        )}

        {tab === 'events' && (
          <EventsView
            city={state.city}
            rsvpedEventIds={state.rsvpedEventIds}
            onToggleRsvp={(eventId) => {
              const wasGoing = state.rsvpedEventIds.includes(eventId);
              toggleEventRsvp(eventId);
              showToast(wasGoing ? 'RSVP removed' : 'RSVP saved for this event');
            }}
            onEditCity={openCityModal}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-[#e2e8e2] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-[#526056]">
          <span>Greenova</span>
          <span>Data stored locally in your browser</span>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#e2e8e2] pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#157a46]' : 'text-[#526056]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <ScannerModal
        mode={scannerMode}
        demoMode={state.demoMode}
        isOnline={isOnline}
        onClose={() => setScannerMode(null)}
        onAward={handleAward}
        onToast={showToast}
      />

      <HandoverModal
        open={handoverOpen}
        handover={state.activeHandover}
        onClose={() => setHandoverOpen(false)}
        onGenerateCode={() => {
          const code = startHandover();
          showToast(`Handover code ${code} ready`);
          return code;
        }}
        onConfirmHandover={() => {
          clearHandover();
          handleAward(3, 'Trash bag handover verified', 'handover', 'Two-way code');
        }}
        onCancelHandover={() => {
          clearHandover();
          showToast('Active handover canceled');
        }}
      />

      <Modal
        open={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        title="Your city or neighborhood"
        subtitle="Used to personalize nearby community events and donation listings."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setCity(cityDraft.trim());
            setCityModalOpen(false);
            showToast(cityDraft.trim() ? `Location set to ${cityDraft.trim()}` : 'Location cleared');
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="city-input" className="block text-sm font-medium text-[#111d15] mb-1.5">
              City or area
            </label>
            <input
              id="city-input"
              type="text"
              value={cityDraft}
              onChange={(e) => setCityDraft(e.target.value)}
              placeholder="e.g., Portland, Austin, Bengaluru"
              className="w-full min-h-[44px] rounded-xl border border-[#d6dfd7] bg-white px-3.5 py-2.5 text-sm text-[#111d15] focus:outline-none focus:ring-2 focus:ring-[#157a46]/25 focus:border-[#157a46]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCityModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#f1f5f1] hover:bg-[#e5ede5] text-sm font-medium text-[#3c4b40] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-lg bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset all progress?"
        subtitle="This clears your points, streak, daily caps, donations, city, and redemption history."
        maxWidthClass="max-w-md"
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setResetModalOpen(false)}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#f1f5f1] hover:bg-[#e5ede5] text-sm font-medium text-[#3c4b40] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              resetAll();
              setResetModalOpen(false);
              showToast('All Greenova progress has been reset');
            }}
            className="min-h-[42px] px-5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium cursor-pointer"
          >
            Reset everything
          </button>
        </div>
      </Modal>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-xl bg-[#111d15] text-white text-sm font-medium shadow-lg text-center"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
