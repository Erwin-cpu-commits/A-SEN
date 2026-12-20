import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Recycle,
  Truck,
  UtensilsCrossed,
  Video,
  WifiOff,
} from 'lucide-react';
import { Modal } from './Modal';
import { TRUCK_SIZES, WASTE_CATEGORIES } from '../data/catalog';
import type {
  BillScanResponse,
  CapCategory,
  PackagingScanResponse,
  TruckScanResponse,
  WasteScanResponse,
} from '../types';
import {
  scanBillImage,
  scanPackagingImage,
  scanTruckImage,
  scanWasteImage,
  verifyDisposalVideo,
} from '../utils/api';
import { extractVideoFrames, prepareImageFile } from '../utils/media';

export type ScannerMode = 'waste' | 'truck' | 'bill' | 'packaging';

interface ScannerModalProps {
  mode: ScannerMode | null;
  demoMode: boolean;
  isOnline: boolean;
  onClose: () => void;
  onAward: (
    pts: number,
    title: string,
    capCategory: CapCategory,
    note?: string
  ) => void;
  onToast: (message: string) => void;
}

const MODE_META: Record<
  ScannerMode,
  { title: string; subtitle: string; hint: string }
> = {
  waste: {
    title: 'Scan waste item',
    subtitle: 'Identify the right bin with AI, then verify disposal with a video for points.',
    hint: 'Use clear lighting and photograph one item at a time.',
  },
  truck: {
    title: 'Garbage pickup estimate',
    subtitle: 'Estimate bag volume by photo before awarding capped pickup points.',
    hint: 'Capture the full stack of bags ready for collection.',
  },
  bill: {
    title: 'Grocery bill eco score',
    subtitle: 'Scan a receipt photo with AI to score sustainable purchases.',
    hint: 'Keep product lines straight and readable in the photo.',
  },
  packaging: {
    title: 'Eco packaging check',
    subtitle: 'Verify plastic-free takeout containers by photo to earn points.',
    hint: 'Frame the container material, lid, and utensils clearly.',
  },
};

export function ScannerModal({
  mode,
  demoMode,
  isOnline,
  onClose,
  onAward,
  onToast,
}: ScannerModalProps) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [wasteResult, setWasteResult] = useState<WasteScanResponse | null>(null);
  const [videoVerifyState, setVideoVerifyState] = useState<{
    checked: boolean;
    verified: boolean;
    reason: string;
    durationSec?: number;
  } | null>(null);

  const [truckResult, setTruckResult] = useState<TruckScanResponse | null>(null);
  const [selectedTruckSize, setSelectedTruckSize] = useState<'small' | 'medium' | 'large'>('small');

  const [billResult, setBillResult] = useState<BillScanResponse | null>(null);
  const [packResult, setPackResult] = useState<PackagingScanResponse | null>(null);

  const resetLocal = () => {
    setPreviewUrl(null);
    setLoading(false);
    setLoadingText('');
    setError(null);
    setWasteResult(null);
    setVideoVerifyState(null);
    setTruckResult(null);
    setSelectedTruckSize('small');
    setBillResult(null);
    setPackResult(null);
  };

  const handleClose = () => {
    resetLocal();
    onClose();
  };

  if (!mode) return null;
  const meta = MODE_META[mode];

  const handleImageSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!isOnline) {
      setError('An internet connection is required to verify scans and earn points.');
      return;
    }
    setError(null);
    setWasteResult(null);
    setVideoVerifyState(null);
    setTruckResult(null);
    setBillResult(null);
    setPackResult(null);
    setLoading(true);
    setLoadingText('Preparing image...');

    try {
      const { payload, previewUrl: url } = await prepareImageFile(file);
      setPreviewUrl(url);
      setLoadingText('Analyzing with AI...');

      if (mode === 'waste') {
        const res = await scanWasteImage(payload);
        if (res.category === 'none') {
          setError('No clear waste item was detected. Move closer with better light and try again.');
        } else {
          setWasteResult(res);
        }
      } else if (mode === 'truck') {
        const res = await scanTruckImage(payload);
        setTruckResult(res);
        if (res.size !== 'none') {
          setSelectedTruckSize(res.size);
        }
      } else if (mode === 'bill') {
        const res = await scanBillImage(payload);
        if (res.ecoItems.length === 0 && res.harmfulItems.length === 0) {
          setError('No recognizable grocery items were found on that receipt. Try a clearer photo.');
        } else {
          setBillResult(res);
        }
      } else if (mode === 'packaging') {
        const res = await scanPackagingImage(payload);
        setPackResult(res);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Scan failed. Please try again.'
      );
    } finally {
      setLoading(false);
      setLoadingText('');
    }
  };

  const handleVideoSelected = async (file: File | undefined) => {
    if (!file || !wasteResult || wasteResult.category === 'none') return;
    if (!isOnline) {
      setError('Video verification requires an internet connection. Try again when online.');
      return;
    }
    setError(null);
    setVideoVerifyState(null);
    setLoading(true);
    setLoadingText('Extracting frames from video...');

    try {
      const { frames, durationSec } = await extractVideoFrames(file);
      setLoadingText('Verifying disposal in video...');
      const verification = await verifyDisposalVideo(frames, wasteResult.item);
      setVideoVerifyState({
        checked: true,
        verified: verification.verified,
        reason: verification.reason,
        durationSec,
      });
      if (verification.verified) {
        const cat = WASTE_CATEGORIES[wasteResult.category];
        onAward(cat.points, `Disposed ${wasteResult.item}`, 'disposal', cat.bin);
        handleClose();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not verify the video. Please try another clip.'
      );
    } finally {
      setLoading(false);
      setLoadingText('');
    }
  };

  const billStats = billResult
    ? (() => {
        const total = billResult.ecoItems.length + billResult.harmfulItems.length;
        const pct = total > 0 ? Math.round((billResult.ecoItems.length * 100) / total) : 0;
        const pts = Math.max(
          0,
          Math.min(15, billResult.ecoItems.length * 2 - billResult.harmfulItems.length)
        );
        return { pct, pts };
      })()
    : null;

  const activeCategory =
    wasteResult && wasteResult.category !== 'none'
      ? WASTE_CATEGORIES[wasteResult.category]
      : null;

  return (
    <Modal open={true} onClose={handleClose} title={meta.title} subtitle={meta.subtitle}>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleImageSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          void handleVideoSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div className="space-y-5">
        {!isOnline && (
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              You are offline. Photo and video AI verification require an internet connection to prevent unverified point claims.
            </span>
          </div>
        )}

        <div className="space-y-3">
          {previewUrl ? (
            <div className="relative rounded-xl overflow-hidden bg-[#f1f5f1] aspect-[16/10] border border-[#e2e8e2]">
              <img
                src={previewUrl}
                alt="Uploaded scan preview"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#c5d1c6] bg-[#f8faf8] p-7 text-center">
              <div className="w-11 h-11 rounded-full bg-[#e9f2eb] text-[#157a46] flex items-center justify-center mx-auto mb-3">
                {mode === 'waste' && <Recycle className="w-5 h-5" />}
                {mode === 'truck' && <Truck className="w-5 h-5" />}
                {mode === 'bill' && <FileText className="w-5 h-5" />}
                {mode === 'packaging' && <UtensilsCrossed className="w-5 h-5" />}
              </div>
              <p className="text-sm font-medium text-[#111d15]">
                Upload or capture a photo
              </p>
              <p className="text-xs text-[#526056] mt-1">{meta.hint}</p>
            </div>
          )}

          <button
            type="button"
            disabled={loading || !isOnline}
            onClick={() => imageInputRef.current?.click()}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] disabled:opacity-55 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{loadingText || 'Processing...'}</span>
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" />
                <span>
                  {!isOnline
                    ? 'Reconnect to scan and verify'
                    : previewUrl
                      ? 'Choose another photo'
                      : 'Select photo or use camera'}
                </span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* WASTE AI RESULT */}
        {mode === 'waste' && wasteResult && activeCategory && (
          <div className="pt-4 border-t border-[#edf1ed] space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#526056]">
                  {activeCategory.name} · +{activeCategory.points} pts after verification
                </p>
                <h3 className="text-xl font-semibold text-[#111d15] mt-0.5">
                  {wasteResult.item}
                </h3>
                <p className={`text-sm font-medium mt-1 ${activeCategory.accentClass}`}>
                  Goes in: {activeCategory.bin}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-medium text-[#526056] mb-1">Disposal tip</p>
                <p className="text-[#1f2e24] leading-relaxed">{wasteResult.tip}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#526056] mb-1">Reuse idea</p>
                <p className="text-[#1f2e24] leading-relaxed">{wasteResult.idea}</p>
              </div>
            </div>

            {videoVerifyState && !videoVerifyState.verified && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
                <p className="font-medium">Disposal not verified</p>
                <p className="mt-0.5 text-amber-800">{videoVerifyState.reason}</p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={loading || !isOnline}
                onClick={() => videoInputRef.current?.click()}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#111d15] hover:bg-[#1e3124] disabled:opacity-55 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span>Verify with disposal video</span>
              </button>
              {demoMode && (
                <button
                  type="button"
                  onClick={() => {
                    onAward(
                      activeCategory.points,
                      `Disposed ${wasteResult.item}`,
                      'disposal',
                      `${activeCategory.bin} (demo)`
                    );
                    handleClose();
                  }}
                  className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#e9f2eb] hover:bg-[#dceadd] text-[#115a34] text-sm font-medium transition-colors cursor-pointer"
                >
                  Confirm disposed (+{activeCategory.points} pts, demo)
                </button>
              )}
            </div>
            {!demoMode && (
              <p className="text-xs text-[#526056]">
                Frames are sampled at 15%, 50%, and 85% of the video length so short clips verify reliably.
              </p>
            )}
          </div>
        )}

        {/* TRUCK RESULT (requires AI photo estimate or explicit Demo mode) */}
        {mode === 'truck' && (truckResult || demoMode) && (
          <div className="pt-4 border-t border-[#edf1ed] space-y-4">
            {truckResult && (
              <div className="text-sm text-[#1f2e24]">
                <span className="font-medium text-[#111d15]">AI estimate: </span>
                {truckResult.size === 'none'
                  ? 'No clear waste load spotted. Please upload a clearer photo.'
                  : `${truckResult.size} — ${truckResult.description}`}
              </div>
            )}
            {(truckResult?.size !== 'none' || demoMode) && (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#526056]">
                    Confirm load size
                  </p>
                  <div className="divide-y divide-[#edf1ed] border-y border-[#edf1ed]">
                    {TRUCK_SIZES.map((opt) => {
                      const active = selectedTruckSize === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setSelectedTruckSize(opt.key)}
                          className={`w-full min-h-[52px] px-2 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                            active ? 'bg-[#f1f7f2]' : 'hover:bg-[#f8faf8]'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-medium text-[#111d15]">{opt.label}</p>
                            <p className="text-xs text-[#526056]">{opt.detail}</p>
                          </div>
                          <span className="text-sm font-mono tabular-nums font-medium text-[#157a46]">
                            +{opt.points} pts
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const chosen =
                      TRUCK_SIZES.find((s) => s.key === selectedTruckSize) ?? TRUCK_SIZES[0];
                    onAward(
                      chosen.points,
                      `Garbage pickup (${chosen.label})`,
                      'truck',
                      truckResult ? 'Photo verified' : 'Demo mode'
                    );
                    handleClose();
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  Log pickup (+{TRUCK_SIZES.find((s) => s.key === selectedTruckSize)?.points ?? 3} pts)
                </button>
              </>
            )}
          </div>
        )}

        {/* BILL RESULT */}
        {mode === 'bill' && billResult && billStats && (
          <div className="pt-4 border-t border-[#edf1ed] space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#526056]">Receipt eco score</p>
                <h3 className="text-2xl font-semibold font-mono tabular-nums text-[#111d15]">
                  {billStats.pct}%
                </h3>
              </div>
              <p className="text-sm font-medium text-[#157a46] font-mono tabular-nums">
                +{billStats.pts} pts available
              </p>
            </div>
            <p className="text-sm text-[#526056]">{billResult.summary}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-medium text-[#157a46] mb-1">Eco-friendly</p>
                <p className="text-[#1f2e24]">
                  {billResult.ecoItems.length > 0 ? billResult.ecoItems.join(', ') : 'None detected'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-red-700 mb-1">Single-use / harmful</p>
                <p className="text-[#1f2e24]">
                  {billResult.harmfulItems.length > 0
                    ? billResult.harmfulItems.join(', ')
                    : 'None detected'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (billStats.pts > 0) {
                  onAward(
                    billStats.pts,
                    'Grocery bill eco scan',
                    'bill',
                    `${billStats.pct}% eco score`
                  );
                } else {
                  onToast(
                    'No points awarded for this receipt. Try adding more fresh or unpackaged items.'
                  );
                }
                handleClose();
              }}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {billStats.pts > 0 ? `Claim +${billStats.pts} points` : 'Done'}
            </button>
          </div>
        )}

        {/* PACKAGING RESULT */}
        {mode === 'packaging' && packResult && (
          <div className="pt-4 border-t border-[#edf1ed] space-y-4">
            <div className="flex items-start gap-3">
              {packResult.verdict === 'eco' ? (
                <CheckCircle2 className="w-6 h-6 text-[#157a46] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle
                  className={`w-6 h-6 shrink-0 mt-0.5 ${
                    packResult.verdict === 'plastic' ? 'text-red-600' : 'text-amber-600'
                  }`}
                />
              )}
              <div>
                <h3 className="text-base font-semibold text-[#111d15]">
                  {packResult.verdict === 'eco'
                    ? 'Plastic-free packaging confirmed'
                    : packResult.verdict === 'plastic'
                      ? 'Plastic or foam packaging detected'
                      : 'Packaging material unclear'}
                </h3>
                <p className="text-sm text-[#526056] mt-0.5">{packResult.note}</p>
                {packResult.materials.length > 0 && (
                  <p className="text-xs text-[#526056] mt-1.5">
                    Materials: {packResult.materials.join(', ')}
                  </p>
                )}
              </div>
            </div>
            {packResult.verdict === 'eco' ? (
              <button
                type="button"
                onClick={() => {
                  onAward(
                    5,
                    'Plastic-free packaging',
                    'packaging',
                    packResult.materials.join(', ')
                  );
                  handleClose();
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Claim +5 points
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#f1f5f1] hover:bg-[#e5ede5] text-[#111d15] text-sm font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
