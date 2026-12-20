import { useState } from 'react';
import { Download, PlusSquare, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowGuide(true);
          }
        }}
        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-[#dce4dc] hover:bg-[#f2f6f2] text-xs font-medium text-[#111d15] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-[#157a46]" />
        <span>{isIOS ? 'Install on iPhone' : 'Install app'}</span>
      </button>

      <Modal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={isIOS ? 'Install Greenova on iPhone' : 'Install Greenova for offline use'}
        subtitle="Add Greenova to your home screen so it opens full-screen and works without internet."
        maxWidthClass="max-w-md"
      >
        {isIOS ? (
          <div className="space-y-4 text-sm text-[#1f2e24]">
            <ol className="space-y-3.5">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#eef5ef] text-[#157a46] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <p className="leading-relaxed">
                  Open this page in <strong>Safari</strong> and tap the{' '}
                  <span className="inline-flex items-center gap-1 font-medium">
                    Share <Share className="w-3.5 h-3.5" />
                  </span>{' '}
                  button in the bottom toolbar.
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#eef5ef] text-[#157a46] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <p className="leading-relaxed">
                  Scroll down and tap{' '}
                  <span className="inline-flex items-center gap-1 font-medium">
                    Add to Home Screen <PlusSquare className="w-3.5 h-3.5" />
                  </span>
                  .
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#eef5ef] text-[#157a46] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <p className="leading-relaxed">
                  Tap <strong>Add</strong> in the top corner. Greenova now launches like a native iPhone app and keeps your saved points, donations, handovers, rewards, and events available offline.
                </p>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium cursor-pointer"
            >
              Got it
            </button>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-[#1f2e24]">
            <p className="leading-relaxed">
              Use your browser menu to choose <strong>Install app</strong> or{' '}
              <strong>Add to Home screen</strong>. On iPhone or iPad, open this link in Safari and tap{' '}
              <strong>Share → Add to Home Screen</strong>.
            </p>
            <p className="text-xs text-[#526056]">
              Once added, the app shell, product images, and all local tools stay available offline.
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-[#157a46] hover:bg-[#0f6136] text-white text-sm font-medium cursor-pointer"
            >
              Close
            </button>
          </div>
        )}
      </Modal>
    </>
  );
}
