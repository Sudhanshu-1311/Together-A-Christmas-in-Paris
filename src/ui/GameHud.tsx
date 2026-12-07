import {
  Camera,
  Check,
  Compass,
  Hand,
  Heart,
  MapPin,
  Mouse,
  Pause,
  Settings,
  ShieldCheck,
  Snowflake,
  Square,
} from 'lucide-react';
import { getActivityMeta, isBallroomActivity, SLEEP_POSES } from '../services/coupleActivities';
import { BALLROOM_SEQUENCE_LIST } from '../character/ballroomChoreography';
import type { CoupleActivityType, HudSnapshot, SleepPoseId } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  isTouchMode: boolean;
  accountLabel?: string | null;
  onInteract: () => void;
  onWave: () => void;
  onHoldHandsShortcut?: () => void;
  onOpenActions: () => void;
  onStartActivity: (activity: Exclude<CoupleActivityType, 'none'>) => void;
  onStopActivity: () => void;
  onSelectSleepPose: (pose: SleepPoseId) => void;
  onRequestReleaseHoldHands: () => void;
  onConfirmPartnerRelease: () => void;
  onEnterSelfie: () => void;
  onThrowSnowball: () => void;
  onToggleFreeLook: () => void;
  onOpenWorldPanel: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
  onTeleportToPartner: () => void;
  onPause: () => void;
}

export function GameHud({
  hud,
  isTouchMode,
  onInteract,
  onWave,
  onHoldHandsShortcut,
  onOpenActions,
  onStartActivity,
  onStopActivity,
  onSelectSleepPose,
  onRequestReleaseHoldHands,
  onConfirmPartnerRelease,
  onEnterSelfie,
  onThrowSnowball,
  onToggleFreeLook,
  onOpenWorldPanel,
  onOpenAccount,
  onOpenSettings,
  onTeleportToPartner,
  onPause,
}: GameHudProps) {
  // Completely hide ALL HUD, controls, and settings while inside Couple Selfie Mode!
  if (hud.selfieMode.active) {
    return null;
  }

  const promptText = hud.seatedLabel
    ? `Stand up · ${hud.seatedLabel}`
    : hud.nearbyInteractable
      ? `${hud.nearbyInteractable.actionVerb} · ${hud.nearbyInteractable.label}`
      : null;

  const activeActivityMeta = getActivityMeta(hud.activeCoupleActivity);
  const isMutualHoldHands =
    hud.activeCoupleActivity === 'hold_hands' || hud.activeCoupleActivity === 'walk_together';
  const isActiveBallroom = isBallroomActivity(hud.activeCoupleActivity);
  const handleHoldHandsClick = onHoldHandsShortcut ?? onWave;

  return (
    <div
      className={`fixed inset-0 z-10 pointer-events-none flex flex-col justify-between ${
        isTouchMode ? 'p-1.5' : 'p-3 sm:p-4'
      }`}
    >
      {/* Hidden coordinates hook for automated verification / accessibility */}
      <div className="sr-only" data-testid="player-coords">
        {`${hud.position.x.toFixed(1)},${hud.position.y.toFixed(1)},${hud.position.z.toFixed(1)}`}
      </div>

      {/* Top Perimeter: Single sleek right-aligned action bar (no bulky top-left location box) */}
      <div className="flex flex-col items-center w-full">
        <div className="w-full flex items-center justify-end">
          <div
            data-testid="hud-top-bar"
            className={`flex items-center flex-nowrap pointer-events-auto ${
              isTouchMode ? 'gap-1' : 'gap-1.5'
            }`}
          >
            {/* Desktop-Only F2 Mouse Look button — NEVER shown on phone/touch */}
            {!isTouchMode && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Toggle F2 Free-Look Mouse Camera"
                aria-pressed={hud.freeLookMode}
                title="Mouse-Look Camera (F2)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleFreeLook();
                }}
                className={`h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  hud.freeLookMode
                    ? 'bg-[#e8b863] text-[#141926] border-[#fff3d4]'
                    : 'border-[#f4c97a]/25 text-[#f4e8d2] hover:bg-[#1e2c4a]'
                }`}
                style={hud.freeLookMode ? undefined : { backgroundColor: 'rgba(12, 19, 36, 0.78)' }}
              >
                <Mouse className="w-3.5 h-3.5 shrink-0" />
                <span>{hud.freeLookMode ? 'F2 ON' : 'F2 Look'}</span>
              </button>
            )}

            {/* Go to Partner shortcut when live partner is further away */}
            {hud.onlinePartner.active && hud.onlinePartner.distance > 3.5 && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Go to live partner"
                title={`Join ${hud.onlinePartner.displayName || 'Partner'} (${Math.round(hud.onlinePartner.distance)}m away)`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTeleportToPartner();
                }}
                className={`rounded-lg border border-emerald-400/55 text-emerald-100 hover:bg-emerald-950/80 font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                  isTouchMode ? 'h-8 px-1.5 text-[10px]' : 'h-9 px-2.5 text-xs'
                }`}
                style={{ backgroundColor: 'rgba(12, 42, 32, 0.88)' }}
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>{Math.round(hud.onlinePartner.distance)}m</span>
              </button>
            )}

            {/* Quick Snowball Throw button (outdoors only) */}
            {hud.proximity.canThrowSnowball && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Throw Snowball"
                title="Throw Snowball (G)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onThrowSnowball();
                }}
                className={`rounded-lg border border-[#9cd6ff]/35 text-[#dcf2ff] hover:bg-[#1c3354] text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                  isTouchMode ? 'w-8 h-8' : 'h-9 px-2.5'
                }`}
                style={{ backgroundColor: 'rgba(14, 28, 52, 0.78)' }}
              >
                <Snowflake className="w-3.5 h-3.5 text-[#9cd6ff]" />
                {!isTouchMode && (
                  <span>Snowball{hud.snowballHits > 0 ? ` (${hud.snowballHits})` : ''}</span>
                )}
              </button>
            )}

            {/* Quick Couple Selfie Camera button (appears when near partner) */}
            {hud.proximity.nearPartner && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Couple Selfie Mode"
                title="Take a Couple Selfie"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEnterSelfie();
                }}
                className={`rounded-lg border border-[#f4c97a]/40 text-[#fff1cf] hover:bg-[#2a3350] text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                  isTouchMode ? 'w-8 h-8' : 'h-9 px-2.5'
                }`}
                style={{ backgroundColor: 'rgba(20, 26, 46, 0.78)' }}
              >
                <Camera className="w-3.5 h-3.5 text-[#f4c97a]" />
                {!isTouchMode && <span>Selfie</span>}
              </button>
            )}

            {/* Couple Activities, Expressions & Role Actions */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Couple Actions and Expressions"
              title="Couple Activities & Expressions"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenActions();
              }}
              className={`rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                isTouchMode ? 'w-8 h-8' : 'h-9 px-2.5'
              } ${
                activeActivityMeta
                  ? 'bg-[#a6263d] text-[#fff6e8] border-[#f4c97a]'
                  : 'border-[#f07691]/45 text-[#ffdce5] hover:bg-[#2a1930]'
              }`}
              style={activeActivityMeta ? undefined : { backgroundColor: 'rgba(26, 16, 36, 0.8)' }}
            >
              <Heart className="w-3.5 h-3.5 text-[#ff7c98]" />
              {!isTouchMode && <span>Love</span>}
            </button>

            {/* Quick Hold Hands toggle (available on BOTH mobile and desktop!) */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Hold Hands (F)"
              aria-pressed={isMutualHoldHands}
              title="Hold Hands (F)"
              onClick={(e) => {
                e.currentTarget.blur();
                handleHoldHandsClick();
              }}
              className={`rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isTouchMode ? 'w-8 h-8' : 'w-9 h-9'
              } ${
                isMutualHoldHands
                  ? 'bg-[#a6263d] text-[#fff6e8] border-[#f4c97a]'
                  : 'border-[#f4c97a]/25 text-[#f4e8d2] hover:bg-[#1e2c4a]'
              }`}
              style={isMutualHoldHands ? undefined : { backgroundColor: 'rgba(12, 19, 36, 0.78)' }}
            >
              <Hand className="w-3.5 h-3.5" />
            </button>

            {/* Couple Account & Room (with subtle static emerald live-partner dot) */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Couple Account and Private Room"
              title={
                hud.onlinePartner.active
                  ? `${hud.onlinePartner.displayName || 'Partner'} Live (${Math.round(hud.onlinePartner.distance)}m) · Account & Room`
                  : 'Account, Avatar Style & Private Room'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAccount();
              }}
              className={`relative rounded-lg border border-[#f4c97a]/25 text-[#f4e8d2] hover:bg-[#1e2c4a] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                isTouchMode ? 'w-8 h-8' : 'h-9 px-2.5'
              }`}
              style={{ backgroundColor: 'rgba(12, 19, 36, 0.78)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#f4c97a]" />
              {!isTouchMode && <span>Couple</span>}
              {hud.onlinePartner.active && (
                <span
                  aria-label="Partner online"
                  className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-1 ring-[#0c1324]"
                />
              )}
            </button>

            {/* Paris World Map & Weather */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Paris Map and Weather"
              title="Paris Map & Weather"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenWorldPanel();
              }}
              className={`rounded-lg border border-[#f4c97a]/30 text-[#f4c97a] hover:bg-[#1e2c4a] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                isTouchMode ? 'w-8 h-8' : 'h-9 px-2.5'
              }`}
              style={{ backgroundColor: 'rgba(12, 19, 36, 0.78)' }}
            >
              <Compass className="w-3.5 h-3.5" />
              {!isTouchMode && <span>World</span>}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Settings"
              title="Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className={`rounded-lg border border-[#f4c97a]/25 text-[#f4e8d2] hover:bg-[#1e2c4a] flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isTouchMode ? 'w-8 h-8' : 'w-9 h-9'
              }`}
              style={{ backgroundColor: 'rgba(12, 19, 36, 0.78)' }}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game (Esc)"
              title="Pause (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className={`rounded-lg border border-[#f4c97a]/30 text-[#f4c97a] hover:bg-[#1e2c4a] flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isTouchMode ? 'w-8 h-8' : 'w-9 h-9'
              }`}
              style={{ backgroundColor: 'rgba(12, 19, 36, 0.8)' }}
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Slim Single-Row Active Couple Activity Strip & Status Toast */}
        {(activeActivityMeta || hud.statusToast) && (
          <div className="flex flex-col items-center gap-1 mt-1 max-w-full">
            {activeActivityMeta && (
              <div
                data-testid="hud-activity-bar"
                className={`pointer-events-auto flex flex-wrap items-center justify-center rounded-md border border-[#f07691]/45 text-[#ffe6ee] max-w-full ${
                  isTouchMode ? 'gap-1.5 px-2 py-1' : 'gap-2 px-2.5 py-1'
                }`}
                style={{ backgroundColor: 'rgba(34, 14, 26, 0.84)' }}
              >
                <span className="text-[11px] font-semibold whitespace-nowrap">
                  {activeActivityMeta.label}
                  {!isTouchMode && isActiveBallroom && hud.activeBallroomPhrase
                    ? ` · ${hud.activeBallroomPhrase}`
                    : ''}
                </span>
                {isActiveBallroom && (
                  <div
                    className="flex items-center gap-1"
                    role="group"
                    aria-label="Switch Romantic Ballroom Sequence"
                  >
                    {BALLROOM_SEQUENCE_LIST.map((seq) => {
                      const selected = hud.activeCoupleActivity === seq.activityId;
                      return (
                        <button
                          key={seq.id}
                          type="button"
                          tabIndex={-1}
                          aria-pressed={selected}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onStartActivity(seq.activityId);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#e8b863] text-[#141926]'
                              : 'bg-[#2a1d3d] hover:bg-[#3c2a57] text-[#f5e7d6] border border-[#f4c97a]/30'
                          }`}
                        >
                          {seq.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
                {hud.activeCoupleActivity === 'sleep_together' && (
                  <div
                    className="flex flex-wrap items-center justify-center gap-1"
                    role="group"
                    aria-label="Switch Romantic Sleep Pose"
                  >
                    {SLEEP_POSES.map((pose) => {
                      const selected = hud.activeSleepPose === pose.id;
                      return (
                        <button
                          key={pose.id}
                          type="button"
                          tabIndex={-1}
                          aria-pressed={selected}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectSleepPose(pose.id);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#e8b863] text-[#141926]'
                              : 'bg-[#2a1d3d] hover:bg-[#3c2a57] text-[#f5e7d6] border border-[#f4c97a]/30'
                          }`}
                        >
                          {pose.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
                {isMutualHoldHands ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Request to let go of hands"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onRequestReleaseHoldHands();
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                        hud.holdHandsReleaseState.playerRequested
                          ? 'bg-[#2a6b4e] text-[#ecfff5]'
                          : 'bg-[#a6263d] hover:bg-[#bf2e49] text-[#fff6e8]'
                      }`}
                    >
                      {hud.holdHandsReleaseState.playerRequested && <Check className="w-2.5 h-2.5" />}
                      {hud.holdHandsReleaseState.playerRequested
                        ? isTouchMode
                          ? 'Ready'
                          : 'You: Ready'
                        : isTouchMode
                          ? 'Let Go'
                          : 'You: Let Go'}
                    </button>
                    {hud.onlinePartner.active ? (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
                          hud.holdHandsReleaseState.partnerAgreed
                            ? 'bg-[#2a6b4e] text-[#ecfff5]'
                            : 'bg-[#253a66] text-[#cfdcf5]'
                        }`}
                      >
                        {hud.holdHandsReleaseState.partnerAgreed && <Check className="w-2.5 h-2.5" />}
                        {hud.holdHandsReleaseState.partnerAgreed
                          ? 'Partner Ready'
                          : isTouchMode
                            ? 'Waiting'
                            : 'Waiting for Partner'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Partner agrees to let go of hands"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onConfirmPartnerRelease();
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                          hud.holdHandsReleaseState.partnerAgreed
                            ? 'bg-[#2a6b4e] text-[#ecfff5]'
                            : 'bg-[#253a66] hover:bg-[#314c84] text-[#eef4ff]'
                        }`}
                      >
                        {hud.holdHandsReleaseState.partnerAgreed && <Check className="w-2.5 h-2.5" />}
                        {hud.holdHandsReleaseState.partnerAgreed
                          ? 'Partner Ready'
                          : isTouchMode
                            ? 'Partner OK'
                            : 'Partner: Agree'}
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Stop ${activeActivityMeta.label}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onStopActivity();
                    }}
                    className="px-2 py-0.5 rounded bg-[#a6263d] hover:bg-[#bf2e49] text-[#fff6e8] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-2.5 h-2.5" />
                    Stop
                  </button>
                )}
              </div>
            )}

            {hud.statusToast && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-md border border-[#f4c97a]/30 font-medium text-[#fff4de] ${
                  isTouchMode ? 'px-2.5 py-0.5 text-[10px]' : 'px-3.5 py-1 text-xs'
                }`}
                style={{
                  backgroundColor: 'rgba(12, 19, 36, 0.82)',
                }}
              >
                {hud.statusToast}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Center Prompt & Desktop-Only Control Hint */}
      <div
        className={`mt-auto flex flex-col items-center ${
          isTouchMode ? 'gap-1 pb-1' : 'gap-1.5 pb-0.5'
        }`}
      >
        {promptText && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className={`pointer-events-auto rounded-md border border-[#f4c97a]/65 font-semibold text-[#141926] bg-[#e8b863]/95 hover:bg-[#f2ca7e] transition-colors cursor-pointer flex items-center whitespace-nowrap ${
              isTouchMode
                ? 'max-w-[50vw] px-2.5 py-1 text-[10px] gap-1'
                : 'px-4 py-2 rounded-lg text-xs gap-2'
            }`}
            style={{ boxShadow: '0 4px 14px rgba(4, 8, 20, 0.45)' }}
          >
            {!isTouchMode && (
              <span className="inline-block px-1.5 py-0.5 rounded bg-[#141926] text-[#f4c97a] text-[11px] font-bold shrink-0">
                E
              </span>
            )}
            <span className="truncate">{promptText}</span>
          </button>
        )}

        {!isTouchMode && (
          <div
            className="px-3 py-0.5 rounded-md text-[10px] text-[#ebe3d4]/90 tracking-wide"
            style={{ backgroundColor: 'rgba(10, 16, 32, 0.68)' }}
          >
            WASD Move · F2 Look · Shift Run · Space Jump · E Interact · F Hold Hands · G Snowball · Esc Pause
          </div>
        )}
      </div>
    </div>
  );
}
