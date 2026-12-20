import { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  Shirt,
  Trash2,
  BookOpen,
} from 'lucide-react';
import { DONATION_CENTERS } from '../data/catalog';
import type { DonationCenter, PendingDonation } from '../types';
import { scanDonationImage } from '../utils/api';
import { prepareImageFile } from '../utils/media';

interface DonateViewProps {
  city: string;
  isOnline: boolean;
  pendingDonations: PendingDonation[];
  onAddDonation: (
    type: 'Clothes' | 'Stationery',
    itemLabel: string,
    center: DonationCenter
  ) => void;
  onVerifyDonation: (donationId: string) => void;
  onRemoveDonation: (donationId: string) => void;
  onToast: (message: string) => void;
}

export function DonateView({
  city,
  isOnline,
  pendingDonations,
  onAddDonation,
  onVerifyDonation,
  onRemoveDonation,
  onToast,
}: DonateViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'Clothes' | 'Stationery'>('Clothes');
  const [detectedLabel, setDetectedLabel] = useState<string>('');
  const [detectedNote, setDetectedNote] = useState<string>('');

  const matchingCenters = DONATION_CENTERS.filter(
    (c) => c.accepts === selectedType || c.accepts === 'Both'
  );
  const pointsValue = selectedType === 'Clothes' ? 15 : 10;

  const handleScan = async (file: File | undefined) => {
    if (!file) return;
    if (!isOnline) {
      setError('Photo AI requires internet. Choose Clothes or Stationery below to log your donation offline.');
      return;
    }
    setError(null);
    setScanning(true);
    try {
      const { payload } = await prepareImageFile(file);
      const res = await scanDonationImage(payload);
      if (res.type === 'none') {
        setError('Could not confirm clothes or stationery in that photo. You can still choose a category below.');
      } else {
        setSelectedType(res.type === 'clothes' ? 'Clothes' : 'Stationery');
        setDetectedLabel(res.itemLabel);
        setDetectedNote(res.note);
        onToast(`Detected ${res.itemLabel}. Pick a nearby center to log your drop-off.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed. Try again.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-8">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleScan(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#e2e8e2]">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-[#111d15]">
            Donate reusable items
          </h1>
          <p className="text-[#526056] mt-2 text-[15px] leading-relaxed">
            Scanning identifies clothes or stationery and lists drop-off points
            {city ? ` near ${city}` : ''}. Points are released only after the center verifies your donation.
          </p>
        </div>
        <button
          type="button"
          disabled={scanning || !isOnline}
          onClick={() => inputRef.current?.click()}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#157a46] hover:bg-[#0f6136] disabled:opacity-55 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 shrink-0 whitespace-nowrap cursor-pointer"
        >
          {scanning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Scanning item...</span>
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              <span>{isOnline ? 'Scan item photo' : 'Offline (choose below)'}</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {detectedLabel && (
        <div className="rounded-xl bg-[#f1f7f2] border border-[#dce8de] px-5 py-4 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#157a46] shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-[#111d15]">
              Ready to donate: {detectedLabel}
            </p>
            {detectedNote && <p className="text-[#526056] mt-0.5">{detectedNote}</p>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#111d15]">
              Nearby drop-off centers
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#eef2ee] rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedType('Clothes')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  selectedType === 'Clothes'
                    ? 'bg-white text-[#111d15] shadow-sm'
                    : 'text-[#526056] hover:text-[#111d15]'
                }`}
              >
                <Shirt className="w-3.5 h-3.5" />
                <span>Clothes (+15)</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedType('Stationery')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  selectedType === 'Stationery'
                    ? 'bg-white text-[#111d15] shadow-sm'
                    : 'text-[#526056] hover:text-[#111d15]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Stationery (+10)</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#e2e8e2] divide-y divide-[#edf1ed]">
            {matchingCenters.map((center) => (
              <div
                key={center.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#eef5ef] text-[#157a46] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-medium text-[#111d15]">
                      {center.name}
                    </h3>
                    <p className="text-xs text-[#526056] mt-0.5">
                      {center.distance} away · {center.hours}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAddDonation(
                      selectedType,
                      detectedLabel || `${selectedType} bundle`,
                      center
                    );
                    setDetectedLabel('');
                    setDetectedNote('');
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#f1f5f1] hover:bg-[#157a46] text-[#111d15] hover:text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Log drop-off (+{pointsValue} pts)
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-[#111d15]">
              Pending verification
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#526056]">
              {pendingDonations.length} open
            </span>
          </div>

          {pendingDonations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#e2e8e2] p-8 text-center">
              <p className="text-sm font-medium text-[#111d15]">
                No pending donations yet
              </p>
              <p className="text-xs text-[#526056] mt-1">
                Scan an item or choose a center on the left to generate a drop-off code.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#e2e8e2] divide-y divide-[#edf1ed]">
              {pendingDonations.map((d) => (
                <div key={d.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#111d15]">
                        {d.itemLabel}
                      </p>
                      <p className="text-xs text-[#526056] mt-0.5">
                        {d.centerName} · Drop-off code{' '}
                        <span className="font-mono font-semibold text-[#111d15]">
                          {d.code}
                        </span>
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-medium text-amber-700 shrink-0">
                      +{d.points} pts
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onVerifyDonation(d.id)}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-[#157a46] hover:bg-[#0f6136] text-white text-xs font-medium transition-colors cursor-pointer"
                    >
                      Mark verified by center
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveDonation(d.id)}
                      aria-label={`Cancel ${d.itemLabel} donation`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#526056] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
