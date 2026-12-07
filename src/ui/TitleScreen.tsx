import { Lock, ShieldCheck } from 'lucide-react';
import type { CoupleRoomData, PlayerRole, UserAccountProfile } from '../types/game';

interface TitleScreenProps {
  role: PlayerRole;
  profile: UserAccountProfile | null;
  room: CoupleRoomData | null;
  onSelectRole: (role: PlayerRole) => void;
  onStart: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

export function TitleScreen({
  role,
  profile,
  room,
  onSelectRole,
  onStart,
  onOpenAccount,
  onOpenSettings,
  onOpenAbout,
}: TitleScreenProps) {
  const roleLocked = Boolean(profile?.roomId);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 md:p-14 pointer-events-none"
      style={{
        background:
          'linear-gradient(95deg, rgba(10, 16, 32, 0.84) 0%, rgba(10, 16, 32, 0.48) 32%, rgba(10, 16, 32, 0.0) 56%, rgba(10, 16, 32, 0.0) 100%)',
      }}
    >
      {/* Top quiet stage marker */}
      <div className="flex items-center justify-between text-xs tracking-wide text-[#d9ccb4]/85">
        <span>Stage 3 · Accounts, Private Couple Room & Cloud Saves</span>
        <span className="hidden sm:inline">Windows PC · Android · Web</span>
      </div>

      {/* Left-third Title Lockup over calm negative space */}
      <main className="my-auto max-w-md pointer-events-auto">
        {/* Bespoke inline SVG Eiffel & Winter Star Emblem */}
        <svg
          viewBox="0 0 120 56"
          className="w-24 h-11 mb-4 text-[#f4c97a]"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 48 H108"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeOpacity="0.45"
          />
          <path
            d="M60 6 L64 24 L74 48 M60 6 L56 24 L46 48 M51 34 H69 M55 22 H65 M50 48 Q60 36 70 48"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="4" r="2.2" fill="#ffe6a8" />
          <path
            d="M26 26 L30 26 M28 24 L28 28 M90 22 L94 22 M92 20 L92 24"
            stroke="#ffe6a8"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>

        <h1
          className="font-display text-5xl sm:text-6xl font-semibold tracking-tight text-[#fff8ec] leading-[1.02]"
          style={{ textShadow: '0 4px 24px rgba(5, 10, 24, 0.85)' }}
        >
          Together
        </h1>
        <p
          className="font-display italic text-2xl sm:text-3xl text-[#f4c97a] mt-1"
          style={{ textShadow: '0 2px 16px rgba(5, 10, 24, 0.85)' }}
        >
          A Christmas in Paris
        </p>

        {/* Compact Account & Private Room Status Strip */}
        <div
          className="mt-6 rounded-lg border border-[#f4c97a]/25 px-3.5 py-2.5 flex items-center justify-between gap-3"
          style={{ backgroundColor: 'rgba(13, 21, 40, 0.84)' }}
        >
          <div className="min-w-0">
            {profile ? (
              <>
                <div className="text-xs font-semibold text-[#fff7e8] truncate">
                  {profile.displayName} · {profile.role === 'GIRLFRIEND' ? 'Girlfriend' : 'Boyfriend'}
                </div>
                <div className="text-[11px] text-[#c7baa6] truncate">
                  {room ? `Private Room: ${room.roomName}` : 'Signed in · Create or join your private room'}
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-[#fff7e8]">Guest Preview Mode</div>
                <div className="text-[11px] text-[#c7baa6]">
                  Sign in for permanent avatar binding & private couple room
                </div>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenAccount}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1c2d4f] hover:bg-[#273d6b] border border-[#f4c97a]/35 text-xs font-semibold text-[#f4c97a] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{profile ? 'Account & Room' : 'Sign In'}</span>
          </button>
        </div>

        {/* Character Role Selector (locked once bound to a private couple room) */}
        <div className="mt-5">
          <div className="flex items-center gap-2 text-xs text-[#d6c8b2] mb-2">
            <span>{profile ? 'Account Avatar' : 'Choose Character'}</span>
            {roleLocked && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#f4c97a]">
                <Lock className="w-3 h-3" /> Bound to Private Room
              </span>
            )}
          </div>
          <div
            role="group"
            aria-label="Character role"
            className="inline-flex rounded-lg p-1 border border-[#f4c97a]/25"
            style={{ backgroundColor: 'rgba(13, 21, 40, 0.85)' }}
          >
            <button
              type="button"
              disabled={roleLocked}
              onClick={() => onSelectRole('GIRLFRIEND')}
              aria-pressed={role === 'GIRLFRIEND'}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                role === 'GIRLFRIEND'
                  ? 'bg-[#a6263d] text-[#fff8ec]'
                  : 'text-[#cfd6e3] hover:text-white'
              } ${roleLocked ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Girlfriend
            </button>
            <button
              type="button"
              disabled={roleLocked}
              onClick={() => onSelectRole('BOYFRIEND')}
              aria-pressed={role === 'BOYFRIEND'}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                role === 'BOYFRIEND'
                  ? 'bg-[#2a456e] text-[#fff8ec]'
                  : 'text-[#cfd6e3] hover:text-white'
              } ${roleLocked ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Boyfriend
            </button>
          </div>
        </div>

        {/* Primary Menu Actions */}
        <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3.5 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] active:bg-[#d8a750] text-[#141926] font-semibold text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ boxShadow: '0 8px 24px rgba(10, 14, 28, 0.5)' }}
          >
            Enter Paris
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="px-5 py-3.5 rounded-lg border border-[#f4c97a]/35 text-[#f8f1e3] hover:bg-[#1e2a45] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(14, 22, 42, 0.82)' }}
          >
            Settings
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            className="px-5 py-3.5 rounded-lg border border-[#f4c97a]/25 text-[#d7deeb] hover:text-white hover:bg-[#1e2a45] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(14, 22, 42, 0.72)' }}
          >
            About
          </button>
        </div>
      </main>

      {/* Flat borderless control hint along bottom safe margin */}
      <footer className="text-xs text-[#d6dce8]/85 tracking-wide">
        WASD Move · F2 Free Mouse-Look · Shift Run · Space Jump · E Interact · F Hold Hands · Esc Pause
      </footer>
    </div>
  );
}
