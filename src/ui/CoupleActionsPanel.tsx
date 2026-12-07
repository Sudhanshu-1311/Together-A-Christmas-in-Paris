import {
  Camera,
  Check,
  Flame,
  Gem,
  Heart,
  MapPin,
  Music,
  Smile,
  Snowflake,
  Sparkles,
  Square,
  UserPlus,
  X,
} from 'lucide-react';
import { getActivityMeta, getLoveMenuActivities, isBallroomActivity } from '../services/coupleActivities';
import type {
  CoupleActivityType,
  CoupleProximityContext,
  FacialExpression,
  PlayerRole,
} from '../types/game';

export type SoloEmoteType = 'wave' | 'happy_cheer' | 'shy_pose' | 'shocked_pose' | 'dance';

interface CoupleActionsPanelProps {
  role: PlayerRole;
  expression: FacialExpression;
  activeCoupleActivity: CoupleActivityType;
  proximity: CoupleProximityContext;
  holdHandsReleaseState: {
    playerRequested: boolean;
    partnerAgreed: boolean;
  };
  snowballHits: number;
  onStartActivity: (activity: Exclude<CoupleActivityType, 'none'>) => void;
  onStopActivity: () => void;
  onRequestReleaseHoldHands: () => void;
  onConfirmPartnerRelease: () => void;
  onCallPartner: () => void;
  onEnterSelfie: () => void;
  onThrowSnowball: () => void;
  onSelectExpression: (expression: FacialExpression) => void;
  onTriggerSoloEmote: (emote: SoloEmoteType) => void;
  onClose: () => void;
}

const EXPRESSIONS: readonly { id: FacialExpression; label: string }[] = [
  { id: 'neutral', label: 'Normal' },
  { id: 'happy', label: 'Happy' },
  { id: 'shy', label: 'Shy' },
  { id: 'shocked', label: 'Shocked' },
  { id: 'romantic', label: 'In Love' },
];

const SOLO_EMOTES: readonly { id: SoloEmoteType; label: string }[] = [
  { id: 'wave', label: 'Wave' },
  { id: 'happy_cheer', label: 'Happy Cheer' },
  { id: 'shy_pose', label: 'Shy Pose' },
  { id: 'shocked_pose', label: 'Shocked' },
  { id: 'dance', label: 'Solo Dance' },
];

export function CoupleActionsPanel({
  role,
  expression,
  activeCoupleActivity,
  proximity,
  holdHandsReleaseState,
  snowballHits,
  onStartActivity,
  onStopActivity,
  onRequestReleaseHoldHands,
  onConfirmPartnerRelease,
  onCallPartner,
  onEnterSelfie,
  onThrowSnowball,
  onSelectExpression,
  onTriggerSoloEmote,
  onClose,
}: CoupleActionsPanelProps) {
  const availableActivities = getLoveMenuActivities(role, proximity);
  const specialActivity = availableActivities.find((a) => a.allowedRole === role) ?? null;
  const availableShared = availableActivities.filter((a) => a.allowedRole === 'BOTH');
  const availableBallroom = availableShared.filter((a) => isBallroomActivity(a.id));
  const availableOtherShared = availableShared.filter((a) => !isBallroomActivity(a.id));
  const activeMeta = getActivityMeta(activeCoupleActivity);
  const isMutualHoldHands =
    activeCoupleActivity === 'hold_hands' || activeCoupleActivity === 'walk_together';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4"
      style={{ backgroundColor: 'rgba(6, 10, 22, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Couple Activities, Expressions and Animations"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-xl border border-[#f4c97a]/35 text-[#fff6e8] p-3.5 sm:p-5 space-y-3.5"
        style={{
          backgroundColor: 'rgba(13, 21, 40, 0.96)',
          boxShadow: '0 20px 50px rgba(3, 7, 18, 0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#f4c97a]/20">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#f07691]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold leading-tight text-[#fff7e8]">
                Couple Moments &amp; Expressions
              </h2>
              <p className="text-[11px] text-[#cbbca5]">
                Playing as {role === 'BOYFRIEND' ? 'Boyfriend' : 'Girlfriend'} · Nearby actions unlock automatically
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Couple Moments"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-[#f4c97a]/25 text-[#e6d9c4] hover:bg-[#1e2c4a] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Couple Activity Banner */}
        {activeCoupleActivity !== 'none' && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#f07691]/45 bg-[#361626]/70">
            <span className="text-xs font-medium text-[#ffd8e2]">
              Active: {activeMeta?.label ?? activeCoupleActivity}
            </span>
            {isMutualHoldHands ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onRequestReleaseHoldHands}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                    holdHandsReleaseState.playerRequested
                      ? 'bg-[#2a6b4e] text-[#ecfff5]'
                      : 'bg-[#a6263d] hover:bg-[#be2e49] text-[#fff6e8]'
                  }`}
                >
                  {holdHandsReleaseState.playerRequested && <Check className="w-3 h-3" />}
                  {holdHandsReleaseState.playerRequested ? 'You: Ready' : 'You: Let Go'}
                </button>
                <button
                  type="button"
                  onClick={onConfirmPartnerRelease}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                    holdHandsReleaseState.partnerAgreed
                      ? 'bg-[#2a6b4e] text-[#ecfff5]'
                      : 'bg-[#22355c] hover:bg-[#2e4677] text-[#e7eefc]'
                  }`}
                >
                  {holdHandsReleaseState.partnerAgreed && <Check className="w-3 h-3" />}
                  {holdHandsReleaseState.partnerAgreed ? 'Partner: Ready' : 'Partner: Agree'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onStopActivity();
                  onClose();
                }}
                className="px-2.5 py-1 rounded-md bg-[#a6263d] hover:bg-[#be2e49] text-[#fff6e8] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                Stop
              </button>
            )}
          </div>
        )}

        {/* Partner Proximity Callout OR Couple Selfie + Snowball Quick Actions */}
        {!proximity.nearPartner ? (
          <div className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg border border-[#f4c97a]/35 bg-[#1b2744]/85">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#fff3d8]">
                Partner is {Math.round(proximity.partnerDistance)}m away
              </div>
              <div className="text-[11px] text-[#c7baa6]">
                Walk close or call your partner here to unlock Romantic Ballroom Dances, Hold Hands, Kiss, Hug &amp; Selfie
              </div>
            </div>
            <button
              type="button"
              onClick={onCallPartner}
              className="px-3 py-1.5 rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] text-[#141926] text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Call Partner Here
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onEnterSelfie();
                onClose();
              }}
              className="px-3 py-2 rounded-lg border border-[#f4c97a]/55 bg-[#223052] hover:bg-[#2c3f6b] text-[#fff6df] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#f4c97a]" />
              Couple Selfie Mode
            </button>
            {proximity.canThrowSnowball && (
              <button
                type="button"
                onClick={() => {
                  onThrowSnowball();
                  onClose();
                }}
                className="px-3 py-2 rounded-lg border border-[#9cd6ff]/45 bg-[#182c4a] hover:bg-[#213d66] text-[#e8f6ff] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Snowflake className="w-4 h-4 text-[#9cd6ff]" />
                Throw Snowball {snowballHits > 0 ? `(${snowballHits})` : ''}
              </button>
            )}
          </div>
        )}

        {/* Role-Exclusive Special Action (BF-Only Propose / GF-Only Slap Boyfriend) */}
        {specialActivity && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#f4c97a]">
              {role === 'BOYFRIEND' ? 'Boyfriend Exclusive · Anytime' : 'Girlfriend Exclusive · Anytime'}
            </div>
            <button
              type="button"
              onClick={() => {
                onStartActivity(specialActivity.id);
                onClose();
              }}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                role === 'BOYFRIEND'
                  ? 'bg-[#2a2112] hover:bg-[#3a2d18] border-[#f4c97a]/70 text-[#fff6df]'
                  : 'bg-[#341623] hover:bg-[#491d30] border-[#f07691]/70 text-[#ffe6ed]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {role === 'BOYFRIEND' ? (
                  <Gem className="w-5 h-5 text-[#f4c97a] shrink-0" />
                ) : (
                  <Flame className="w-5 h-5 text-[#ff7c98] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight">
                    {specialActivity.label}
                  </div>
                  <div className="text-[11px] opacity-80 truncate">
                    {specialActivity.description}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold shrink-0 ${
                  role === 'BOYFRIEND'
                    ? 'bg-[#e8b863] text-[#141926]'
                    : 'bg-[#f07691] text-[#180d14]'
                }`}
              >
                {specialActivity.shortLabel}
              </span>
            </button>
          </div>
        )}

        {/* Dedicated Romantic Ballroom Sequences (Strictly unlocked ONLY when close to partner!) */}
        {availableBallroom.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#f4c97a]">
                <Music className="w-3.5 h-3.5 text-[#f4c97a]" />
                <span>Romantic Ballroom Sequences ({availableBallroom.length})</span>
              </div>
              <span className="text-[10px] text-[#d5c7b0]">Partner Close</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {availableBallroom.map((act) => {
                const isActive = activeCoupleActivity === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      onStartActivity(act.id);
                      onClose();
                    }}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#e8b863] text-[#141926] border-[#fff3d4]'
                        : 'bg-[#251833]/90 hover:bg-[#342147] text-[#fff2e6] border-[#f4c97a]/45'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-snug truncate">{act.label}</div>
                    <div
                      className={`text-[10px] leading-tight mt-0.5 line-clamp-2 ${
                        isActive ? 'text-[#232b40]' : 'text-[#dccbb5]'
                      }`}
                    >
                      {act.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Contextual Nearby Couple Activities */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d5c7b0]">
              Available Here ({availableOtherShared.length})
            </div>
            {proximity.canThrowSnowball && !proximity.nearPartner && (
              <button
                type="button"
                onClick={() => {
                  onThrowSnowball();
                  onClose();
                }}
                className="px-2 py-0.5 rounded border border-[#9cd6ff]/40 bg-[#182c4a] text-[#d6f0ff] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Snowflake className="w-3 h-3" />
                Throw Snowball
              </button>
            )}
          </div>

          {availableOtherShared.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {availableOtherShared.map((act) => {
                const isActive = activeCoupleActivity === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      onStartActivity(act.id);
                      onClose();
                    }}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#e8b863] text-[#141926] border-[#fff3d4]'
                        : 'bg-[#15203b]/85 hover:bg-[#1f2f54] text-[#f5ebd8] border-[#f4c97a]/22'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-snug truncate">{act.label}</div>
                    <div
                      className={`text-[10px] leading-tight mt-0.5 line-clamp-2 ${
                        isActive ? 'text-[#232b40]' : 'text-[#bcae98]'
                      }`}
                    >
                      {act.description}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-3 py-2.5 rounded-lg border border-[#f4c97a]/18 bg-[#121c33] text-xs text-[#cbbca5]">
              Walk close to your partner (or tap Call Partner Here) to unlock Romantic Ballroom Dances, Hold Hands, Back Hug, Cheek Kiss, Hand Kiss, Piggyback, Pinky Promise &amp; more.
            </div>
          )}

          <p className="text-[10px] text-[#a79c8b] flex items-center gap-1.5 pt-0.5">
            <MapPin className="w-3 h-3 text-[#f4c97a] shrink-0" />
            <span>
              Near any Seat, Bed, Kitchen Stove, Bathroom Shower, Café/Cocoa Stall, Living TV, or Ice Rink: press E (especially while holding hands) to do it together!
            </span>
          </p>
        </div>

        {/* Anime Facial Expressions */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d5c7b0]">
            <Smile className="w-3.5 h-3.5 text-[#f4c97a]" />
            <span>Facial Expressions</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {EXPRESSIONS.map((item) => {
              const selected = expression === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectExpression(item.id)}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold text-center transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#e8b863] text-[#141926] border-[#fff3d4]'
                      : 'bg-[#15203b]/85 hover:bg-[#1f2f54] text-[#f4e8d2] border-[#f4c97a]/22'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Solo Clear Animations */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d5c7b0]">
            <Sparkles className="w-3.5 h-3.5 text-[#f4c97a]" />
            <span>Solo Animations</span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {SOLO_EMOTES.map((emote) => (
              <button
                key={emote.id}
                type="button"
                onClick={() => {
                  onTriggerSoloEmote(emote.id);
                  onClose();
                }}
                className="px-2 py-1.5 rounded-lg border border-[#f4c97a]/22 bg-[#15203b]/85 hover:bg-[#1f2f54] text-[#f4e8d2] text-[11px] font-semibold text-center transition-colors cursor-pointer"
              >
                {emote.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
