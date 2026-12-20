import {
  ArrowRight,
  Camera,
  FileText,
  FlaskConical,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { DAILY_CAPS } from '../data/catalog';
import type { CapCategory, GreenovaState } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import type { ScannerMode } from './ScannerWorkspace';

interface HomeViewProps {
  state: GreenovaState;
  getDailyEarned: (cat: CapCategory) => number;
  onOpenScanner: (mode: ScannerMode) => void;
  onOpenHandover: () => void;
  onToggleDemo: () => void;
  onOpenCityModal: () => void;
  onOpenResetModal: () => void;
}

const CAP_KEYS: CapCategory[] = ['disposal', 'truck', 'bill', 'packaging', 'handover'];

function ProgressRing({ value, max }: { value: number; max: number }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(1, max > 0 ? value / max : 0);
  const offset = circumference * (1 - ratio);

  return (
    <svg width="42" height="42" viewBox="0 0 42 42" className="shrink-0 -rotate-90" aria-hidden="true">
      <circle
        cx="21"
        cy="21"
        r={radius}
        fill="none"
        stroke="#e2ebe3"
        strokeWidth="4"
      />
      <circle
        cx="21"
        cy="21"
        r={radius}
        fill="none"
        stroke="#157a46"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 200ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      />
    </svg>
  );
}

export function HomeView({
  state,
  getDailyEarned,
  onOpenScanner,
  onOpenHandover,
  onToggleDemo,
  onOpenCityModal,
  onOpenResetModal,
}: HomeViewProps) {
  const disposalEarned = getDailyEarned('disposal');
  const disposalLimit = DAILY_CAPS.disposal.limit;

  const actions = [
    {
      mode: 'waste' as const,
      title: 'Scan waste',
      description: 'Identify the right recycling bin with AI and verify disposal with a short video.',
      points: '1–10 pts',
      icon: Camera,
    },
    {
      mode: 'truck' as const,
      title: 'Garbage pickup',
      description: 'Photograph curbside bags so AI verifies and estimates the load size.',
      points: '3–10 pts',
      icon: Truck,
    },
    {
      mode: 'bill' as const,
      title: 'Grocery bill',
      description: 'Scan a receipt photo with AI to score sustainable purchases.',
      points: 'Up to 15 pts',
      icon: FileText,
    },
    {
      mode: 'packaging' as const,
      title: 'Eco packaging',
      description: 'Check takeout containers for plastic-free paper, bamboo, or leaf materials.',
      points: '5 pts',
      icon: UtensilsCrossed,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Intro & Workspace Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#e2e8e2]">
        <div className="max-w-xl">
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#111d15]">
            Scan it. Sort it. Earn for it.
          </h1>
          <p className="text-[#526056] mt-2 text-[15px] leading-relaxed">
            Verify daily waste sorting, receipts, and curbside handovers with AI to earn sustainable rewards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenCityModal}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-[#dce4dc] hover:bg-[#f2f6f2] text-xs font-medium text-[#111d15] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[#157a46]" />
            <span>{state.city || 'Set city'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDemo}
            aria-pressed={state.demoMode}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              state.demoMode
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-white border-[#dce4dc] hover:bg-[#f2f6f2] text-[#111d15]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>{state.demoMode ? 'Demo mode: On' : 'Demo mode: Off'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenResetModal}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-[#dce4dc] hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-medium text-[#526056] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Full-width 4-KPI summary strip */}
      <div className="bg-white rounded-2xl border border-[#e2e8e2] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#edf1ed]">
        <div className="p-6">
          <p className="text-xs font-medium text-[#526056]">Eco points</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#111d15] mt-1.5">
            {state.points}
          </p>
        </div>
        <div className="p-6 border-l border-[#edf1ed] lg:border-l-0">
          <p className="text-xs font-medium text-[#526056]">Day streak</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#111d15] mt-1.5">
            {state.streak}
            <span className="text-sm font-sans font-normal text-[#526056] ml-1.5">
              {state.streak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#526056]">Verified actions</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#111d15] mt-1.5">
            {state.actions}
          </p>
        </div>
        <div className="p-6 border-l border-[#edf1ed] lg:border-l-0 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#526056]">Disposal cap today</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-[#111d15] mt-1.5">
              {disposalEarned}
              <span className="text-sm font-normal text-[#526056]">/{disposalLimit}</span>
            </p>
          </div>
          <ProgressRing value={disposalEarned} max={disposalLimit} />
        </div>
      </div>

      {/* Main Split: Scanners + Daily Caps / Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-semibold text-[#111d15]">
            Scanners and verification
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {actions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => onOpenScanner(item.mode)}
                  className="group bg-white rounded-2xl border border-[#e2e8e2] hover:border-[#b7cbb9] p-5 text-left transition-colors flex flex-col justify-between gap-5 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#eef5ef] text-[#157a46] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#526056]">
                      {item.points}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#111d15] group-hover:text-[#157a46] transition-colors flex items-center gap-1.5">
                      <span>{item.title}</span>
                      <ArrowRight className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                    </h3>
                    <p className="text-sm text-[#526056] mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenHandover}
            className="w-full bg-white rounded-2xl border border-[#e2e8e2] hover:border-[#b7cbb9] p-5 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#eef5ef] text-[#157a46] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-[#111d15]">
                  Trash bag two-way handover
                </h3>
                <p className="text-sm text-[#526056] truncate">
                  {state.activeHandover
                    ? `Active code ${state.activeHandover.code} waiting for collector confirmation`
                    : 'Generate a 4-digit pickup code for mutual verification (+3 pts)'}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#526056] shrink-0" />
          </button>
        </section>

        <aside className="lg:col-span-5 space-y-8">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[#111d15]">
              Daily point caps
            </h2>
            <div className="bg-white rounded-2xl border border-[#e2e8e2] divide-y divide-[#edf1ed]">
              {CAP_KEYS.map((key) => {
                const earned = getDailyEarned(key);
                const { limit, label } = DAILY_CAPS[key];
                const pct = Math.min(100, Math.round((earned / limit) * 100));
                return (
                  <div key={key} className="px-5 py-3.5 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#1f2e24]">{label}</span>
                      <span className="font-mono tabular-nums text-xs text-[#526056]">
                        {earned}/{limit} pts
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#edf2ed] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#157a46]"
                        style={{
                          width: `${pct}%`,
                          transition: 'width 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[#111d15]">
              Recent activity
            </h2>
            {state.activity.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e2e8e2] p-6 text-sm text-[#526056]">
                Your verified scans, handovers, donations, and reward redemptions will appear here.
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#e2e8e2] divide-y divide-[#edf1ed]">
                {state.activity.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#111d15] truncate">
                        {entry.title}
                      </p>
                      <p className="text-xs text-[#526056] truncate">
                        {entry.category}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums font-medium shrink-0 ${
                        entry.pointsDelta >= 0 ? 'text-[#157a46]' : 'text-[#526056]'
                      }`}
                    >
                      {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
