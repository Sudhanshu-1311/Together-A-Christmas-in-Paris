import type { GameSettings, GraphicsQuality, PlayerRole } from '../types/game';

interface PauseModalProps {
  role: PlayerRole;
  roleLocked?: boolean;
  onSelectRole: (role: PlayerRole) => void;
  onResume: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onResetPosition: () => void;
  onReturnToTitle: () => void;
}

export function PauseModal({
  role,
  roleLocked = false,
  onSelectRole,
  onResume,
  onOpenAccount,
  onOpenSettings,
  onResetPosition,
  onReturnToTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 22, 0.72)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-heading"
        className="w-full max-w-sm rounded-xl border border-[#f4c97a]/35 p-6 text-[#f8f3ea]"
        style={{ backgroundColor: '#0e172b', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <h2 id="pause-heading" className="font-display text-3xl font-semibold text-[#fff7e8]">
          Paused
        </h2>
        <p className="text-xs text-[#c7baa6] mt-1">
          Together – A Christmas in Paris · Stage 3
        </p>

        <div className="mt-5">
          <div className="text-xs text-[#d6c8b2] mb-2">
            {roleLocked ? 'Permanent Account Avatar (Locked to Room)' : 'Active Character Role'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={roleLocked}
              onClick={() => onSelectRole('GIRLFRIEND')}
              aria-pressed={role === 'GIRLFRIEND'}
              className={`py-2 px-3 rounded-lg text-sm font-medium border transition-colors ${
                role === 'GIRLFRIEND'
                  ? 'bg-[#a6263d] border-[#f4c97a]/50 text-white'
                  : 'bg-[#16233f] border-white/10 text-[#cbd4e6] hover:text-white'
              } ${roleLocked ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Girlfriend
            </button>
            <button
              type="button"
              disabled={roleLocked}
              onClick={() => onSelectRole('BOYFRIEND')}
              aria-pressed={role === 'BOYFRIEND'}
              className={`py-2 px-3 rounded-lg text-sm font-medium border transition-colors ${
                role === 'BOYFRIEND'
                  ? 'bg-[#2a456e] border-[#f4c97a]/50 text-white'
                  : 'bg-[#16233f] border-white/10 text-[#cbd4e6] hover:text-white'
              } ${roleLocked ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Boyfriend
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] text-[#141926] font-semibold text-sm cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onOpenAccount}
            className="w-full py-2.5 rounded-lg bg-[#172442] hover:bg-[#1f3159] border border-[#f4c97a]/30 text-sm font-medium text-[#f4c97a] cursor-pointer"
          >
            Couple Account, Avatar & Decorations
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 rounded-lg bg-[#172442] hover:bg-[#1f3159] border border-[#f4c97a]/20 text-sm font-medium text-[#f4ede0] cursor-pointer"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={() => {
              onResetPosition();
              onResume();
            }}
            className="w-full py-2.5 rounded-lg bg-[#172442] hover:bg-[#1f3159] border border-[#f4c97a]/20 text-sm font-medium text-[#f4ede0] cursor-pointer"
          >
            Return to Plaza Spawn
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full py-2.5 rounded-lg border border-white/15 hover:bg-[#172442] text-sm font-medium text-[#cbd4e6] cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 22, 0.76)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-heading"
        className="w-full max-w-md rounded-xl border border-[#f4c97a]/35 p-6 text-[#f8f3ea]"
        style={{ backgroundColor: '#0e172b', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div className="flex items-center justify-between">
          <h2 id="settings-heading" className="font-display text-3xl font-semibold text-[#fff7e8]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#172442] hover:bg-[#233660] text-xs font-medium text-[#e9dfc8] cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          {/* Graphics Quality */}
          <div>
            <div className="text-xs text-[#d6c8b2] mb-2">Graphics Quality</div>
            <div className="grid grid-cols-3 gap-2">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ ...settings, graphicsQuality: q })}
                  aria-pressed={settings.graphicsQuality === q}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#e8b863] text-[#141926] border-[#f4c97a]'
                      : 'bg-[#16233f] text-[#cfd7e8] border-white/10 hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Sensitivity */}
          <div>
            <label htmlFor="camera-sens" className="flex justify-between text-xs text-[#d6c8b2] mb-1.5">
              <span>Camera Sensitivity</span>
              <span className="tabular-nums text-[#f4c97a]">
                {settings.cameraSensitivity.toFixed(1)}x
              </span>
            </label>
            <input
              id="camera-sens"
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) =>
                onChange({ ...settings, cameraSensitivity: Number(e.target.value) })
              }
              className="w-full accent-[#e8b863]"
            />
          </div>

          {/* Control Sensitivity */}
          <div>
            <label htmlFor="control-sens" className="flex justify-between text-xs text-[#d6c8b2] mb-1.5">
              <span>Touch Joystick Sensitivity</span>
              <span className="tabular-nums text-[#f4c97a]">
                {settings.controlSensitivity.toFixed(1)}x
              </span>
            </label>
            <input
              id="control-sens"
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.controlSensitivity}
              onChange={(e) =>
                onChange({ ...settings, controlSensitivity: Number(e.target.value) })
              }
              className="w-full accent-[#e8b863]"
            />
          </div>

          {/* Touch Controls Visibility */}
          <div>
            <div className="text-xs text-[#d6c8b2] mb-2">Android / Touch Controls</div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'always', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChange({ ...settings, showTouchControls: mode })}
                  aria-pressed={settings.showTouchControls === mode}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                    settings.showTouchControls === mode
                      ? 'bg-[#e8b863] text-[#141926] border-[#f4c97a]'
                      : 'bg-[#16233f] text-[#cfd7e8] border-white/10 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] text-[#141926] font-semibold text-sm cursor-pointer"
        >
          Save Settings
        </button>
      </div>
    </div>
  );
}

interface AboutModalProps {
  onClose: () => void;
}

export function AboutModal({ onClose }: AboutModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 22, 0.76)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-heading"
        className="w-full max-w-md rounded-xl border border-[#f4c97a]/35 p-6 text-[#f8f3ea]"
        style={{ backgroundColor: '#0e172b', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <h2 id="about-heading" className="font-display text-3xl font-semibold text-[#fff7e8]">
          Together – A Christmas in Paris
        </h2>
        <p className="mt-3 text-sm text-[#d4dce9] leading-relaxed">
          A private two-player anime-style 3D romantic life simulation set in a snow-lit Parisian
          winter. Built stage by stage with genuine physics, aligned furniture anchors, and real-time
          online multiplayer.
        </p>
        <div className="mt-4 pt-4 border-t border-white/10 text-xs text-[#c7baa6] space-y-1.5">
          <div>Current Milestone: Stage 3 (Firebase Accounts, Permanent Avatar Binding, Passcode-Protected Private Couple Room & Cloud Persistence)</div>
          <div>Upcoming Stages: Real-Time Online Multiplayer Sync (Stage 4), Romantic Consent Interactions & Slap Me (Stage 5), Mobile & Performance Polish (Stage 6).</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] text-[#141926] font-semibold text-sm cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
}
