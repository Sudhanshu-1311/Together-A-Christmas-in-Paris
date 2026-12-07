import { Camera, Download, EyeOff, X } from 'lucide-react';
import { SELFIE_POSES } from '../services/coupleActivities';
import type { SelfiePoseId } from '../types/game';

interface SelfieOverlayProps {
  active: boolean;
  pose: SelfiePoseId;
  hideAllUi: boolean;
  onSelectPose: (pose: SelfiePoseId) => void;
  onToggleHideUi: () => void;
  onSavePhoto: () => void;
  onExit: () => void;
}

export function SelfieOverlay({
  active,
  pose,
  hideAllUi,
  onSelectPose,
  onToggleHideUi,
  onSavePhoto,
  onExit,
}: SelfieOverlayProps) {
  if (!active) return null;

  // Pure clean full-screen mode: ZERO visible UI, controls, or settings on screen!
  // Tapping anywhere restores the compact bottom selfie dock.
  if (hideAllUi) {
    return (
      <button
        type="button"
        aria-label="Restore Selfie Controls"
        onClick={onToggleHideUi}
        className="fixed inset-0 z-30 w-full h-full bg-transparent border-0 p-0 m-0 cursor-pointer focus:outline-none"
      />
    );
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex justify-center p-2.5 sm:p-4"
      role="region"
      aria-label="Couple Selfie Camera Controls"
    >
      <div
        className="pointer-events-auto w-full max-w-xl rounded-xl border border-[#f4c97a]/35 px-3 py-2.5 space-y-2 text-[#fff6e8]"
        style={{
          backgroundColor: 'rgba(11, 18, 34, 0.86)',
          boxShadow: '0 14px 36px rgba(3, 7, 18, 0.65)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f4c97a]">
            <Camera className="w-3.5 h-3.5" />
            <span>Couple Selfie Poses</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleHideUi}
              className="px-2.5 py-1 rounded-md border border-[#f4c97a]/45 bg-[#1b2948] hover:bg-[#273a64] text-[#fff6e8] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <EyeOff className="w-3 h-3" />
              Pure Screen
            </button>
            <button
              type="button"
              onClick={onSavePhoto}
              className="px-2.5 py-1 rounded-md bg-[#e8b863] hover:bg-[#f2ca7e] text-[#141926] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              Save Photo
            </button>
            <button
              type="button"
              aria-label="Exit Couple Selfie Mode"
              onClick={onExit}
              className="px-2 py-1 rounded-md border border-[#f07691]/45 bg-[#3a1728] hover:bg-[#522038] text-[#ffdce5] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              Exit
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {SELFIE_POSES.map((item) => {
            const selected = item.id === pose;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectPose(item.id)}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold text-center transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#e8b863] text-[#141926] border-[#fff3d4]'
                    : 'bg-[#15203b]/90 hover:bg-[#213258] text-[#f4e8d2] border-[#f4c97a]/25'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
