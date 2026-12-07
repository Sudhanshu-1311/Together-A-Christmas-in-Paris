import { useEffect, useState } from 'react';
import { Check, Copy, Heart, KeyRound, Lock, LogOut, MapPin, Palette, PlusCircle, RotateCcw, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import {
  DEFAULT_CUSTOMIZATION_BY_ROLE,
  type CharacterCustomization,
  type CoupleRoomData,
  type PlayerRole,
  type SharedDecorations,
  type UserAccountProfile,
} from '../types/game';
import {
  buildShareableInviteText,
  generatePrivatePasscode,
  isValidRoomIdFormat,
  parsePastedInviteText,
  roomNameToRoomCode,
} from '../services/accountSanitizer';

interface CoupleAccountModalProps {
  authReady: boolean;
  isSignedIn: boolean;
  profile: UserAccountProfile | null;
  room: CoupleRoomData | null;
  localRole: PlayerRole;
  localCustomization: CharacterCustomization;
  localDecorations: SharedDecorations;
  partnerOnline: boolean;
  partnerDistance: number;
  partnerAreaLabel: string;
  busy: boolean;
  errorText: string | null;
  noticeText: string | null;
  initialJoinCode?: string;
  initialJoinPasscode?: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onSelectRole: (role: PlayerRole) => Promise<void>;
  onCreateRoom: (roomName: string, passcode: string, customRoomCode?: string) => Promise<void>;
  onRenameRoom: (roomName: string, customRoomCode?: string) => Promise<void>;
  onJoinRoom: (roomCode: string, passcode: string) => Promise<void>;
  onResetRoom: () => Promise<void>;
  onReplaceWithNewRoom: (roomName: string, passcode: string, customRoomCode?: string) => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onGoToPartner: () => void;
  onUpdateCustomization: (next: CharacterCustomization) => Promise<void>;
  onToggleDecoration: (key: keyof SharedDecorations) => Promise<void>;
  onClose: () => void;
}

const HAIR_SWATCHES = ['#613c32', '#282026', '#4a2b27', '#8c5a3c', '#d4a76a', '#353a54'];
const COAT_SWATCHES = ['#f5ede4', '#272a39', '#a6263d', '#2d4b42', '#4c4670', '#c99b76'];
const SCARF_SWATCHES = ['#c93142', '#e8b863', '#f5ede4', '#385f99', '#d87ca0', '#2b5e4c'];
const EYE_SWATCHES = ['#a85a46', '#5e3d36', '#4a6fa5', '#4c7c68', '#7d5ba6', '#c28340'];

const DECORATION_ITEMS: Array<{
  key: keyof SharedDecorations;
  title: string;
  desc: string;
}> = [
  { key: 'fireplaceStockings', title: 'Fireplace Stockings', desc: 'Twin red-and-gold stockings hung above the hearth' },
  { key: 'roseBouquet', title: 'Paris Rose Bouquet', desc: 'Fresh crimson winter roses on the living room coffee table' },
  { key: 'candlelightTable', title: 'Romantic Candlelight', desc: 'Warm glowing pillar candles on the fireplace mantel' },
  { key: 'balconyGarland', title: 'Balcony Pine Garland', desc: 'Snow-frosted festive railing garland overlooking Paris' },
  { key: 'giftStack', title: 'Wrapped Christmas Gifts', desc: 'Ribboned gift boxes beside the indoor Christmas tree' },
  { key: 'starProjector', title: 'Bedroom Starlight Canopy', desc: 'Soft golden fairy-light glow in the 2nd-floor bedroom' },
];

export function CoupleAccountModal({
  authReady,
  isSignedIn,
  profile,
  room,
  localRole,
  localCustomization,
  localDecorations,
  partnerOnline,
  partnerDistance,
  partnerAreaLabel,
  busy,
  errorText,
  noticeText,
  initialJoinCode = '',
  initialJoinPasscode = '',
  onSignIn,
  onSignOut,
  onUpdateDisplayName,
  onSelectRole,
  onCreateRoom,
  onRenameRoom,
  onJoinRoom,
  onResetRoom,
  onReplaceWithNewRoom,
  onLeaveRoom,
  onGoToPartner,
  onUpdateCustomization,
  onToggleDecoration,
  onClose,
}: CoupleAccountModalProps) {
  const [tab, setTab] = useState<'account' | 'avatar' | 'decor'>('account');
  const [nameInput, setNameInput] = useState(profile?.displayName ?? '');
  const [roomNameInput, setRoomNameInput] = useState('');
  const [createRoomCodeInput, setCreateRoomCodeInput] = useState('');
  const [createCodeEdited, setCreateCodeEdited] = useState(false);
  const [renameRoomInput, setRenameRoomInput] = useState(room?.roomName ?? '');
  const [editRoomCodeInput, setEditRoomCodeInput] = useState(room?.roomId ?? '');
  const [editCodeManuallyTouched, setEditCodeManuallyTouched] = useState(false);
  const [createPasscode, setCreatePasscode] = useState(() => generatePrivatePasscode());
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [joinPasscode, setJoinPasscode] = useState(initialJoinPasscode);
  const [copied, setCopied] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [showNewRoomForm, setShowNewRoomForm] = useState(false);
  const [replaceRoomName, setReplaceRoomName] = useState('');
  const [replaceRoomCode, setReplaceRoomCode] = useState('');
  const [replaceCodeEdited, setReplaceCodeEdited] = useState(false);
  const [replacePasscode, setReplacePasscode] = useState(() => generatePrivatePasscode());

  useEffect(() => {
    if (profile?.displayName !== undefined) {
      setNameInput(profile.displayName);
    }
  }, [profile?.displayName]);

  useEffect(() => {
    if (room?.roomName !== undefined) {
      setRenameRoomInput(room.roomName);
    }
    if (room?.roomId !== undefined) {
      setEditRoomCodeInput(room.roomId);
      setEditCodeManuallyTouched(false);
    }
  }, [room?.roomName, room?.roomId]);

  const activeRole = profile?.role ?? localRole;
  const roleLocked = Boolean(profile?.roomId);
  const effectiveEditCode = roomNameToRoomCode(editRoomCodeInput);
  const effectiveCreateCode = roomNameToRoomCode(createRoomCodeInput || roomNameInput);
  const effectiveReplaceCode = roomNameToRoomCode(replaceRoomCode || replaceRoomName);
  const editCodeDiffers = Boolean(room && effectiveEditCode && effectiveEditCode !== room.roomId);
  const canSaveRoomEdits = Boolean(
    room &&
      renameRoomInput.trim() &&
      isValidRoomIdFormat(effectiveEditCode) &&
      (renameRoomInput.trim() !== room.roomName || effectiveEditCode !== room.roomId),
  );

  const handleCopyInvite = async () => {
    if (!room) return;
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const text = buildShareableInviteText(room.roomId, room.passcode, baseUrl);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked in iframe
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 22, 0.78)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="couple-account-heading"
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl border border-[#f4c97a]/35 text-[#f8f3ea] overflow-hidden"
        style={{ backgroundColor: '#0e172b', boxShadow: '0 24px 60px rgba(0,0,0,0.72)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 id="couple-account-heading" className="font-display text-2xl font-semibold text-[#fff7e8]">
              Couple Account & Private Room
            </h2>
            <p className="text-xs text-[#c7baa6] mt-0.5">
              Permanent avatar binding, passcode-protected room & cloud saves
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#172442] hover:bg-[#233660] text-xs font-medium text-[#e9dfc8] cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Couple account sections"
          className="grid grid-cols-3 gap-1.5 px-6 pt-3 pb-2 border-b border-white/10 bg-[#0b1324]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'account'}
            onClick={() => setTab('account')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'account'
                ? 'bg-[#e8b863] text-[#141926]'
                : 'bg-[#15223d] text-[#cfd7e8] hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Account & Room</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'avatar'}
            onClick={() => setTab('avatar')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'avatar'
                ? 'bg-[#e8b863] text-[#141926]'
                : 'bg-[#15223d] text-[#cfd7e8] hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Avatar Style</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'decor'}
            onClick={() => setTab('decor')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'decor'
                ? 'bg-[#e8b863] text-[#141926]'
                : 'bg-[#15223d] text-[#cfd7e8] hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Decorations</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {errorText && (
            <div className="rounded-lg border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100">
              {errorText}
            </div>
          )}
          {noticeText && (
            <div className="rounded-lg border border-emerald-400/40 bg-emerald-950/60 px-3.5 py-2.5 text-xs text-emerald-100">
              {noticeText}
            </div>
          )}

          {tab === 'account' && (
            <>
              {!authReady ? (
                <div className="py-8 text-center text-xs text-[#c7baa6]">Checking account session…</div>
              ) : !isSignedIn || !profile ? (
                <div className="rounded-xl border border-[#f4c97a]/25 bg-[#13203b] p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-[#e8b863]/15 text-[#f4c97a]">
                      <KeyRound className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-base text-[#fff7e8]">
                        Sign In to Save & Lock Your Private Paris World
                      </h3>
                      <p className="text-xs text-[#cbd4e6] mt-1 leading-relaxed">
                        Sign in with Google so your account is permanently linked to your Boyfriend or Girlfriend avatar, protected by a couple passcode, and saved to the cloud.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onSignIn()}
                    className="w-full py-3 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] disabled:opacity-60 text-[#141926] font-semibold text-sm cursor-pointer transition-colors"
                  >
                    {busy ? 'Signing in…' : 'Sign in with Google'}
                  </button>
                </div>
              ) : (
                <>
                  {/* Signed-in Profile Card */}
                  <div className="rounded-xl border border-white/10 bg-[#13203b] p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserCheck className="w-4 h-4 text-[#f4c97a] shrink-0" />
                        <div className="truncate">
                          <div className="text-xs font-semibold text-[#fff7e8] truncate">
                            {profile.displayName}
                          </div>
                          <div className="text-[11px] text-[#9eb0cf] truncate">{profile.email}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onSignOut()}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-xs text-[#d6dce8] cursor-pointer shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>

                    {/* Display Name Update */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Your name in Paris"
                        className="flex-1 rounded-lg bg-[#0b1324] border border-white/15 px-3 py-2 text-xs text-white placeholder-[#7f8ea8] focus:outline-none focus:border-[#f4c97a]"
                      />
                      <button
                        type="button"
                        disabled={busy || !nameInput.trim()}
                        onClick={() => void onUpdateDisplayName(nameInput.trim())}
                        className="px-3.5 py-2 rounded-lg bg-[#1d2f54] hover:bg-[#273e6e] disabled:opacity-50 text-xs font-medium text-[#f8f1e3] cursor-pointer"
                      >
                        Save Name
                      </button>
                    </div>

                    {/* Permanent Avatar Role Binding */}
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#d6c8b2] mb-1.5">
                        <span>Account Avatar Role</span>
                        {roleLocked && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#f4c97a]">
                            <Lock className="w-3 h-3" /> Locked to Private Room
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(['GIRLFRIEND', 'BOYFRIEND'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            disabled={busy || roleLocked}
                            onClick={() => void onSelectRole(r)}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                              activeRole === r
                                ? r === 'GIRLFRIEND'
                                  ? 'bg-[#a6263d] border-[#f4c97a]/55 text-white'
                                  : 'bg-[#2a456e] border-[#f4c97a]/55 text-white'
                                : 'bg-[#0b1324] border-white/10 text-[#9eb0cf]'
                            } ${roleLocked ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer hover:text-white'}`}
                          >
                            {r === 'GIRLFRIEND' ? 'Girlfriend (Female Avatar)' : 'Boyfriend (Male Avatar)'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Private Couple Room Section */}
                  {room ? (
                    <div className="rounded-xl border border-[#f4c97a]/35 bg-[#13203b] p-4 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <Heart className="w-4 h-4 text-[#f48da0] shrink-0" />
                          <h3 className="font-semibold text-sm text-[#fff7e8] truncate">{room.roomName}</h3>
                        </div>
                        <span className="text-[11px] text-[#a7f3d0] font-medium shrink-0">
                          {room.boyfriendUid && room.girlfriendUid ? '2 / 2 Paired & Locked' : '1 / 2 Waiting for Partner'}
                        </span>
                      </div>

                      {/* Edit Room Name & Room Code together (saving Room Name sets your Room Code automatically!) */}
                      <div className="rounded-lg bg-[#0b1324] border border-white/10 p-2.5 space-y-2">
                        <div className="grid sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#9eb0cf] mb-1">
                              Room Name
                            </label>
                            <input
                              type="text"
                              maxLength={48}
                              aria-label="Private room name"
                              value={renameRoomInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRenameRoomInput(val);
                                if (!editCodeManuallyTouched) {
                                  const derived = roomNameToRoomCode(val);
                                  setEditRoomCodeInput(derived || room.roomId);
                                }
                              }}
                              placeholder="Enter your custom room name"
                              className="w-full rounded-lg bg-[#13203b] border border-white/15 px-3 py-1.5 text-xs text-white placeholder-[#7f8ea8] focus:outline-none focus:border-[#f4c97a]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#9eb0cf] mb-1">
                              Room Code (Auto from Name)
                            </label>
                            <input
                              type="text"
                              maxLength={32}
                              aria-label="Private room code"
                              value={editRoomCodeInput}
                              onChange={(e) => {
                                setEditCodeManuallyTouched(true);
                                setEditRoomCodeInput(e.target.value.toUpperCase());
                              }}
                              placeholder="OUR-PARIS"
                              className="w-full rounded-lg bg-[#13203b] border border-white/15 px-3 py-1.5 text-xs font-mono text-[#f4c97a] placeholder-[#7f8ea8] focus:outline-none focus:border-[#f4c97a]"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#9eb0cf] leading-snug">
                            {editCodeDiffers
                              ? room.boyfriendUid && room.girlfriendUid
                                ? `Saving switches Room Code to ${effectiveEditCode} (partner reconnects with same passcode).`
                                : `Room Code will change to ${effectiveEditCode}.`
                              : 'Typing a Room Name automatically sets your Room Code.'}
                          </span>
                          <button
                            type="button"
                            disabled={busy || !canSaveRoomEdits}
                            onClick={() => void onRenameRoom(renameRoomInput.trim(), effectiveEditCode)}
                            className="px-3 py-1.5 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] disabled:opacity-50 text-xs font-semibold text-[#141926] cursor-pointer shrink-0"
                          >
                            {editCodeDiffers ? 'Save Name & Code' : 'Save Title'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-lg bg-[#0b1324] border border-white/10 p-2.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] uppercase tracking-wider text-[#9eb0cf]">Girlfriend Slot</span>
                            {room.girlfriendUid && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                                  profile.role === 'GIRLFRIEND' || partnerOnline
                                    ? 'text-emerald-300'
                                    : 'text-[#8ea0bf]'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    profile.role === 'GIRLFRIEND' || partnerOnline
                                      ? 'bg-emerald-400'
                                      : 'bg-slate-500'
                                  }`}
                                />
                                {profile.role === 'GIRLFRIEND'
                                  ? 'You'
                                  : partnerOnline
                                    ? 'Live'
                                    : 'Offline'}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 font-medium text-[#fff7e8] truncate">
                            {room.girlfriendUid ? room.girlfriendName || 'Joined' : 'Open for Partner'}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0b1324] border border-white/10 p-2.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] uppercase tracking-wider text-[#9eb0cf]">Boyfriend Slot</span>
                            {room.boyfriendUid && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                                  profile.role === 'BOYFRIEND' || partnerOnline
                                    ? 'text-emerald-300'
                                    : 'text-[#8ea0bf]'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    profile.role === 'BOYFRIEND' || partnerOnline
                                      ? 'bg-emerald-400'
                                      : 'bg-slate-500'
                                  }`}
                                />
                                {profile.role === 'BOYFRIEND'
                                  ? 'You'
                                  : partnerOnline
                                    ? 'Live'
                                    : 'Offline'}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 font-medium text-[#fff7e8] truncate">
                            {room.boyfriendUid ? room.boyfriendName || 'Joined' : 'Open for Partner'}
                          </div>
                        </div>
                      </div>

                      {/* Live Partner Location & Quick Teleport */}
                      {room.boyfriendUid && room.girlfriendUid && (
                        <div className="rounded-lg bg-[#0b1324] border border-emerald-400/25 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            {partnerOnline ? (
                              <div className="text-emerald-200 truncate">
                                Partner Live · {partnerAreaLabel || 'Paris'} ({Math.round(partnerDistance)}m away)
                              </div>
                            ) : (
                              <div className="text-[#a9b7d0]">
                                Paired! Ask your partner to open this room to sync live movement.
                              </div>
                            )}
                          </div>
                          {partnerOnline && partnerDistance > 3.5 && (
                            <button
                              type="button"
                              onClick={onGoToPartner}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer shrink-0"
                            >
                              <MapPin className="w-3 h-3" />
                              <span>Go to Partner</span>
                            </button>
                          )}
                        </div>
                      )}

                      <div className="rounded-lg bg-[#0b1324] border border-[#f4c97a]/25 p-3 flex items-center justify-between gap-3">
                        <div className="text-xs space-y-0.5">
                          <div>
                            <span className="text-[#9eb0cf]">Room Code: </span>
                            <span className="font-mono font-semibold text-[#f4c97a]">{room.roomId}</span>
                          </div>
                          <div>
                            <span className="text-[#9eb0cf]">Passcode: </span>
                            <span className="font-mono font-semibold text-[#fff7e8]">{room.passcode}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyInvite()}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] text-[#141926] text-xs font-semibold cursor-pointer shrink-0"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copied ? 'Copied' : 'Copy Invite'}</span>
                        </button>
                      </div>

                      {/* Room Management Actions: Reset Private Room & Create Brand-New Private Room */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setShowNewRoomForm(false);
                            setConfirmResetOpen((v) => !v);
                          }}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-amber-300/35 bg-[#1b2847] hover:bg-[#24365e] text-xs font-semibold text-[#ffe8ba] cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset Room</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setConfirmResetOpen(false);
                            setReplacePasscode(generatePrivatePasscode());
                            setShowNewRoomForm((v) => !v);
                          }}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#f4c97a]/40 bg-[#1b2847] hover:bg-[#24365e] text-xs font-semibold text-[#fff2d4] cursor-pointer disabled:opacity-50"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>New Private Room</span>
                        </button>
                      </div>

                      {confirmResetOpen && (
                        <div className="rounded-lg border border-amber-400/40 bg-[#1a1f36] p-3 space-y-2.5 text-xs">
                          <p className="text-[#f8e6c1] leading-snug">
                            Reset all house lights, doors, windows, decorations, and weather in this private room back to fresh defaults?
                          </p>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmResetOpen(false)}
                              className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-[#dbe3f2] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setConfirmResetOpen(false);
                                void onResetRoom();
                              }}
                              className="px-3 py-1.5 rounded-md bg-[#e8b863] hover:bg-[#f2ca7e] text-[#141926] font-semibold cursor-pointer"
                            >
                              {busy ? 'Resetting…' : 'Confirm Reset'}
                            </button>
                          </div>
                        </div>
                      )}

                      {showNewRoomForm && (
                        <div className="rounded-lg border border-[#f4c97a]/35 bg-[#0b1324] p-3 space-y-2.5 text-xs">
                          <div className="font-semibold text-[#fff7e8]">Create Brand-New Private Room</div>
                          <p className="text-[11px] text-[#9eb0cf]">
                            Your Room Name automatically becomes your new Room Code (editable).
                          </p>
                          <input
                            type="text"
                            maxLength={48}
                            aria-label="Brand new private room name"
                            value={replaceRoomName}
                            onChange={(e) => {
                              const val = e.target.value;
                              setReplaceRoomName(val);
                              if (!replaceCodeEdited || !val.trim()) {
                                setReplaceCodeEdited(false);
                                setReplaceRoomCode(roomNameToRoomCode(val));
                              }
                            }}
                            placeholder="New Room Name (e.g. Our New Paris Home)"
                            className="w-full rounded-lg bg-[#13203b] border border-white/15 px-3 py-2 text-xs text-white placeholder-[#7f8ea8] focus:outline-none focus:border-[#f4c97a]"
                          />
                          <input
                            type="text"
                            maxLength={32}
                            aria-label="Brand new private room code"
                            value={replaceRoomCode}
                            onChange={(e) => {
                              setReplaceCodeEdited(true);
                              setReplaceRoomCode(e.target.value.toUpperCase());
                            }}
                            placeholder="Room Code (auto from Room Name)"
                            className="w-full rounded-lg bg-[#13203b] border border-white/15 px-3 py-2 text-xs font-mono text-[#f4c97a] placeholder-[#7f8ea8] focus:outline-none focus:border-[#f4c97a]"
                          />
                          <input
                            type="text"
                            maxLength={24}
                            aria-label="Brand new private room passcode"
                            value={replacePasscode}
                            onChange={(e) => setReplacePasscode(e.target.value.toUpperCase())}
                            placeholder="Secret Passcode (e.g. NOEL-2026)"
                            className="w-full rounded-lg bg-[#13203b] border border-white/15 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#f4c97a]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setShowNewRoomForm(false)}
                              className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-[#dbe3f2] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={busy || !replaceRoomName.trim()}
                              onClick={() => {
                                const name = replaceRoomName.trim();
                                const code = replacePasscode;
                                const customCode = effectiveReplaceCode;
                                setShowNewRoomForm(false);
                                setReplaceRoomName('');
                                setReplaceRoomCode('');
                                setReplaceCodeEdited(false);
                                void onReplaceWithNewRoom(name, code, customCode);
                              }}
                              className="px-3 py-1.5 rounded-md bg-[#e8b863] hover:bg-[#f2ca7e] disabled:opacity-50 text-[#141926] font-semibold cursor-pointer"
                            >
                              {busy ? 'Creating…' : 'Create New Room'}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-[#9eb0cf]">
                        <span>Live movement, house states, decorations & weather sync automatically.</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onLeaveRoom()}
                          className="text-rose-300 hover:text-rose-200 underline cursor-pointer shrink-0 ml-2"
                        >
                          Leave Room
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3.5">
                      {/* Create Private Couple Room */}
                      <div className="rounded-xl border border-[#f4c97a]/25 bg-[#13203b] p-4 space-y-2.5">
                        <h3 className="font-semibold text-sm text-[#fff7e8]">Create Private Room</h3>
                        <p className="text-[11px] text-[#a9b7d0]">
                          Your Room Name automatically becomes your easy Room Code (editable).
                        </p>
                        <input
                          type="text"
                          maxLength={48}
                          aria-label="New private room name"
                          value={roomNameInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRoomNameInput(val);
                            if (!createCodeEdited || !val.trim()) {
                              setCreateCodeEdited(false);
                              setCreateRoomCodeInput(roomNameToRoomCode(val));
                            }
                          }}
                          placeholder="Room Name (e.g. Sudhanshu Priya)"
                          className="w-full rounded-lg bg-[#0b1324] border border-white/15 px-3 py-2 text-xs text-white placeholder-[#7f8ea8] focus:outline-none focus:border-[#f4c97a]"
                        />
                        <input
                          type="text"
                          maxLength={32}
                          aria-label="New private room code"
                          value={createRoomCodeInput}
                          onChange={(e) => {
                            setCreateCodeEdited(true);
                            setCreateRoomCodeInput(e.target.value.toUpperCase());
                          }}
                          placeholder="Room Code (auto from Room Name)"
                          className="w-full rounded-lg bg-[#0b1324] border border-white/15 px-3 py-2 text-xs font-mono text-[#f4c97a] placeholder-[#7f8ea8] focus:outline-none focus:border-[#f4c97a]"
                        />
                        <input
                          type="text"
                          maxLength={24}
                          value={createPasscode}
                          onChange={(e) => setCreatePasscode(e.target.value.toUpperCase())}
                          placeholder="Secret Passcode (e.g. NOEL-2026)"
                          className="w-full rounded-lg bg-[#0b1324] border border-white/15 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#f4c97a]"
                        />
                        <button
                          type="button"
                          disabled={busy || !roomNameInput.trim()}
                          onClick={() =>
                            void onCreateRoom(
                              roomNameInput.trim(),
                              createPasscode,
                              effectiveCreateCode,
                            )
                          }
                          className="w-full py-2.5 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] disabled:opacity-55 text-[#141926] font-semibold text-xs cursor-pointer"
                        >
                          {busy ? 'Creating…' : 'Create Couple Room'}
                        </button>
                      </div>

                      {/* Join Partner's Private Room */}
                      <div className="rounded-xl border border-white/15 bg-[#13203b] p-4 space-y-2.5">
                        <h3 className="font-semibold text-sm text-[#fff7e8]">Join Partner’s Room</h3>
                        <p className="text-[11px] text-[#a9b7d0]">
                          Enter or paste your partner’s Room Code & Passcode. Your Boyfriend/Girlfriend slot auto-matches automatically.
                        </p>
                        <input
                          type="text"
                          aria-label="Join room code"
                          value={joinCode}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const parsed = parsePastedInviteText(raw);
                            if (parsed) {
                              setJoinCode(parsed.roomCode);
                              setJoinPasscode(parsed.passcode);
                            } else {
                              setJoinCode(raw.toUpperCase().slice(0, 32));
                            }
                          }}
                          placeholder="Room Code (or paste Invite)"
                          className="w-full rounded-lg bg-[#0b1324] border border-white/15 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#f4c97a]"
                        />
                        <input
                          type="text"
                          maxLength={24}
                          aria-label="Join room passcode"
                          value={joinPasscode}
                          onChange={(e) => setJoinPasscode(e.target.value.toUpperCase())}
                          placeholder="Couple Passcode"
                          className="w-full rounded-lg bg-[#0b1324] border border-white/15 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#f4c97a]"
                        />
                        <button
                          type="button"
                          disabled={busy || !joinCode.trim() || !joinPasscode.trim()}
                          onClick={() => void onJoinRoom(joinCode, joinPasscode)}
                          className="w-full py-2.5 rounded-lg bg-[#243963] hover:bg-[#314c82] disabled:opacity-50 text-white font-semibold text-xs cursor-pointer"
                        >
                          {busy ? 'Joining…' : 'Join Private Room'}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {tab === 'avatar' && (
            <div className="space-y-4">
              <p className="text-xs text-[#c7baa6]">
                Customize your {activeRole === 'GIRLFRIEND' ? 'Girlfriend' : 'Boyfriend'} winter outfit and hair colors.
                {isSignedIn ? ' Changes save automatically to your account.' : ' Sign in to save across devices.'}
              </p>

              {(
                [
                  { label: 'Hair Color', field: 'hairColor', swatches: HAIR_SWATCHES },
                  { label: 'Winter Coat / Jacket', field: 'coatColor', swatches: COAT_SWATCHES },
                  { label: 'Scarf Accent', field: 'scarfColor', swatches: SCARF_SWATCHES },
                  { label: 'Anime Eye Color', field: 'eyeColor', swatches: EYE_SWATCHES },
                ] as const
              ).map(({ label, field, swatches }) => (
                <div key={field} className="rounded-lg bg-[#13203b] border border-white/10 p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-[#f8f1e3]">{label}</span>
                    <span className="text-[11px] font-mono text-[#9eb0cf]">{localCustomization[field]}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {swatches.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`${label} ${hex}`}
                        onClick={() =>
                          void onUpdateCustomization({ ...localCustomization, [field]: hex })
                        }
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                          localCustomization[field].toLowerCase() === hex.toLowerCase()
                            ? 'border-[#f4c97a] scale-110'
                            : 'border-white/25 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  void onUpdateCustomization({ ...DEFAULT_CUSTOMIZATION_BY_ROLE[activeRole] })
                }
                className="w-full py-2 rounded-lg border border-white/15 hover:bg-white/10 text-xs text-[#d6dce8] cursor-pointer"
              >
                Reset to Classic Anime Reference Style
              </button>
            </div>
          )}

          {tab === 'decor' && (
            <div className="space-y-3">
              <p className="text-xs text-[#c7baa6]">
                Toggle festive Christmas decorations inside your Private Paris House.
                {room ? ' Saved automatically to your shared couple room.' : ' Create or join a private room to persist decorations for both of you.'}
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {DECORATION_ITEMS.map((item) => {
                  const active = localDecorations[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => void onToggleDecoration(item.key)}
                      className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1a2b4d] border-[#f4c97a]/60'
                          : 'bg-[#111b33] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#fff7e8]">{item.title}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            active
                              ? 'bg-[#e8b863] text-[#141926]'
                              : 'bg-white/10 text-[#9eb0cf]'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#a9b7d0] leading-snug">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
