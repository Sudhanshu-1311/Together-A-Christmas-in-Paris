import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

interface MobileControlsProps {
  visible: boolean;
  canInteract: boolean;
  interactLabel: string;
  isRunning: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onToggleRun: () => void;
  onJump: () => void;
  onInteract: () => void;
}

const JOY_RADIUS = 22;

/**
 * Compact phone / touch controls:
 * Small thumb movement joystick + compact Run, Jump, and contextual Use buttons
 * sized cleanly for portrait and landscape phone viewports without cluttering the scene.
 */
export function MobileControls({
  visible,
  canInteract,
  interactLabel,
  isRunning,
  onJoystickMove,
  onToggleRun,
  onJump,
  onInteract,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_RADIUS) {
      dx = (dx / dist) * JOY_RADIUS;
      dy = (dy / dist) * JOY_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    // Forward is -dy in screen space
    onJoystickMove(dx / JOY_RADIUS, -dy / JOY_RADIUS);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-15 pointer-events-none flex items-end justify-between p-2 pb-2.5"
      aria-label="Mobile touch controls"
    >
      {/* Compact Left Thumb Virtual Joystick */}
      <div
        ref={padRef}
        role="application"
        aria-label="Virtual movement joystick"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto relative w-16 h-16 rounded-full border border-[#f4c97a]/40 flex items-center justify-center touch-none"
        style={{ backgroundColor: 'rgba(12, 19, 36, 0.44)' }}
      >
        <div
          className="w-7 h-7 rounded-full border border-[#fff3d6]/70"
          style={{
            backgroundColor: 'rgba(232, 184, 99, 0.82)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Compact Right Thumb Action Buttons */}
      <div className="pointer-events-auto flex items-end gap-1.5">
        {canInteract && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={interactLabel}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onInteract();
            }}
            className="w-9 h-9 rounded-full bg-[#e8b863] active:bg-[#d4a348] text-[#141926] font-bold text-[10px] border border-[#fff3d6] flex items-center justify-center shadow-md cursor-pointer"
          >
            Use
          </button>
        )}

        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle run"
            aria-pressed={isRunning}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onToggleRun();
            }}
            className={`w-9 h-9 rounded-full text-[10px] font-semibold border flex items-center justify-center cursor-pointer ${
              isRunning
                ? 'bg-[#a6263d] text-[#fff8ec] border-[#f4c97a]'
                : 'text-[#f4e8d2] border-[#f4c97a]/40'
            }`}
            style={
              isRunning ? undefined : { backgroundColor: 'rgba(12, 19, 36, 0.62)' }
            }
          >
            Run
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Jump"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onJump();
            }}
            className="w-9 h-9 rounded-full border border-[#f4c97a]/45 text-[#fff6e5] font-semibold text-[10px] flex items-center justify-center active:bg-[#2a3b61] cursor-pointer"
            style={{ backgroundColor: 'rgba(16, 25, 48, 0.66)' }}
          >
            Jump
          </button>
        </div>
      </div>
    </div>
  );
}
