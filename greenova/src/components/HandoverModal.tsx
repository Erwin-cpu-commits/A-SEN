import { useState } from 'react';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { Modal } from './Modal';
import type { ActiveHandover } from '../types';

interface HandoverModalProps {
  open: boolean;
  handover: ActiveHandover | null;
  onClose: () => void;
  onGenerateCode: () => string;
  onConfirmHandover: () => void;
  onCancelHandover: () => void;
}

export function HandoverModal({
  open,
  handover,
  onClose,
  onGenerateCode,
  onConfirmHandover,
  onCancelHandover,
}: HandoverModalProps) {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!handover) return;
    try {
      await navigator.clipboard.writeText(handover.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked in sandbox
    }
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handover) return;
    if (entered.trim() === handover.code) {
      setEntered('');
      setError(null);
      onConfirmHandover();
      onClose();
    } else {
      setError('Code does not match. Please double-check the 4-digit handover code.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setError(null);
        setEntered('');
        onClose();
      }}
      title="Two-way trash bag handover"
      subtitle="Both resident and collector confirm the pickup before points are awarded."
      maxWidthClass="max-w-md"
    >
      {!handover ? (
        <div className="space-y-4">
          <div className="w-11 h-11 rounded-full bg-[#e9f2eb] text-[#157a46] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-sm text-[#3c4b40] leading-relaxed">
            When your sorted trash bags are tied and ready at the curb, generate a 4-digit code. Share it with your collector when they pick up the load to earn 3 points (capped at 10 points/day).
          </p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              onGenerateCode();
            }}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Bag is ready — generate code
          </button>
        </div>
      ) : (
        <form onSubmit={handleVerify} className="space-y-5">
          <div className="rounded-xl bg-[#f5f8f5] border border-[#e2e8e2] p-5 text-center">
            <p className="text-xs font-medium text-[#526056]">Active handover code</p>
            <p className="text-4xl font-semibold font-mono tracking-[0.2em] text-[#111d15] mt-1.5 tabular-nums">
              {handover.code}
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#157a46] hover:text-[#0f6136] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy code'}</span>
            </button>
          </div>

          <div className="space-y-2">
            <label htmlFor="collector-code" className="block text-sm font-medium text-[#111d15]">
              Collector confirmation code
            </label>
            <input
              id="collector-code"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={entered}
              onChange={(e) => {
                setEntered(e.target.value.replace(/\D/g, '').slice(0, 4));
                setError(null);
              }}
              placeholder="Enter 4-digit code"
              className="w-full min-h-[44px] rounded-xl border border-[#d6dfd7] bg-white px-3.5 py-2.5 text-base font-mono tracking-widest text-[#111d15] focus:outline-none focus:ring-2 focus:ring-[#157a46]/25 focus:border-[#157a46]"
            />
            {error && <p className="text-xs text-red-700">{error}</p>}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Confirm handover (+3 pts)
            </button>
            <button
              type="button"
              onClick={() => {
                setEntered('');
                setError(null);
                onCancelHandover();
              }}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-[#f1f5f1] hover:bg-[#e5ede5] text-[#3c4b40] text-sm font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
