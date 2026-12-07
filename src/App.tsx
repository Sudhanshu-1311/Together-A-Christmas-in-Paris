import { useCallback, useEffect, useRef, useState } from 'react';
import { ParisGameEngine } from './engine/ParisGameEngine';
import {
  DEFAULT_CUSTOMIZATION_BY_ROLE,
  DEFAULT_SHARED_DECORATIONS,
  type CharacterCustomization,
  type CoupleRoomData,
  type GameScreen,
  type GameSettings,
  type HouseObjectStates,
  type HudSnapshot,
  type PlayerRole,
  type SavedWorldState,
  type SharedDecorations,
  type UserAccountProfile,
} from './types/game';
import {
  clearPartnerPresence,
  clearStaleUserRoomBinding,
  createPrivateCoupleRoom,
  ensureUserProfile,
  joinPrivateCoupleRoom,
  leavePrivateCoupleRoom,
  publishPartnerPresence,
  replaceWithNewPrivateCoupleRoom,
  resetPrivateCoupleRoom,
  saveCoupleRoomState,
  saveCoupleSyncState,
  saveUserAccountProgress,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  subscribeAuth,
  subscribeCoupleRoom,
  subscribePartnerPresence,
  subscribeUserProfile,
  updatePrivateRoomNameAndCode,
  updateUnpairedAccountRole,
} from './services/accountAndRoomService';
import { TitleScreen } from './ui/TitleScreen';
import { GameHud } from './ui/GameHud';
import { MobileControls } from './ui/MobileControls';
import { WorldPanel } from './ui/WorldPanel';
import { AboutModal, PauseModal, SettingsModal } from './ui/Modals';
import { CoupleAccountModal } from './ui/CoupleAccountModal';
import { CoupleActionsPanel } from './ui/CoupleActionsPanel';
import { SelfieOverlay } from './ui/SelfieOverlay';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { EMPTY_PROXIMITY } from './services/coupleActivities';
import {
  formatAuthSignInError,
  roomNameToRoomCode,
  sanitizePasscode,
} from './services/accountSanitizer';

// Always boot on Low graphics settings on every fresh launch (user can raise to Medium/High in Settings)
const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'low',
  cameraSensitivity: 1.0,
  controlSensitivity: 1.0,
  showTouchControls: 'auto',
  musicVolume: 0.65,
  ambienceVolume: 0.55,
  sfxVolume: 0.75,
};

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  role: 'GIRLFRIEND',
  activeArea: 'Place de Noël · Paris Boulevard',
  isIndoors: false,
  onIceRink: false,
  animation: 'idle',
  position: { x: 0, y: 0, z: 6.8 },
  freeLookMode: false,
  nearbyInteractable: null,
  seatedLabel: null,
  timeOfDay: 'night',
  weather: 'snowfall',
  treeLightsOn: true,
  lampsOn: true,
  holdingItem: 'none',
  parkSnowmanStage: 1,
  gardenWaterLevel: 1,
  statusToast: null,
  isRunning: false,
  expression: 'neutral',
  activeCoupleActivity: 'none',
  activeBallroomPhrase: null,
  activeSleepPose: 'sleep_chest_cuddle',
  proximity: EMPTY_PROXIMITY,
  holdHandsReleaseState: { playerRequested: false, partnerAgreed: false },
  selfieMode: { active: false, pose: 'selfie_peace', hideAllUi: false },
  snowballHits: 0,
  onlinePartner: { active: false, displayName: '', distance: 0, areaLabel: '' },
};

function ParisGameApp() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ParisGameEngine | null>(null);
  const profileRef = useRef<UserAccountProfile | null>(null);
  const roomRef = useRef<CoupleRoomData | null>(null);
  const restoredPosUidRef = useRef<string | null>(null);
  const roomSaveTimerRef = useRef<number | null>(null);
  const roomUnsubRef = useRef<(() => void) | null>(null);
  const roomTransitioningRef = useRef(false);

  const [screen, setScreen] = useState<GameScreen>('title');
  const [role, setRole] = useState<PlayerRole>('GIRLFRIEND');
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  // Stage 3 Auth, Account & Private Couple Room state
  const [authReady, setAuthReady] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserAccountProfile | null>(null);
  const [room, setRoom] = useState<CoupleRoomData | null>(null);
  const [customization, setCustomization] = useState<CharacterCustomization>({
    ...DEFAULT_CUSTOMIZATION_BY_ROLE.GIRLFRIEND,
  });
  const [decorations, setDecorations] = useState<SharedDecorations>({
    ...DEFAULT_SHARED_DECORATIONS,
  });
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountNotice, setAccountNotice] = useState<string | null>(null);

  // Modals & Mobile UI
  const [inviteJoinParams] = useState<{ roomCode: string; passcode: string }>(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = roomNameToRoomCode(params.get('room') ?? '');
    const passParam = sanitizePasscode(params.get('pass') ?? '');
    return { roomCode: roomParam, passcode: passParam };
  });
  const [showAccountModal, setShowAccountModal] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('room') && params.get('pass'));
  });
  const [showActionsPanel, setShowActionsPanel] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showWorldPanel, setShowWorldPanel] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [mobileRun, setMobileRun] = useState(false);
  const [isCompactOrTouch, setIsCompactOrTouch] = useState(false);

  const roleRef = useRef<PlayerRole>(role);
  roleRef.current = role;
  profileRef.current = profile;
  roomRef.current = room;

  useEffect(() => {
    const checkViewport = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsCompactOrTouch(
        coarse ||
          (touchCapable && window.innerWidth < 1100) ||
          window.innerWidth < 900 ||
          window.innerHeight < 520,
      );
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const scheduleRoomSave = useCallback(
    (payload: {
      houseStates: HouseObjectStates;
      decorations: SharedDecorations;
      worldState: SavedWorldState;
    }) => {
      const activeRoom = roomRef.current;
      if (!activeRoom) return;
      if (roomSaveTimerRef.current !== null) {
        window.clearTimeout(roomSaveTimerRef.current);
      }
      roomSaveTimerRef.current = window.setTimeout(() => {
        roomSaveTimerRef.current = null;
        void saveCoupleRoomState(activeRoom.roomId, payload).catch((err) => {
          console.error('Failed to auto-save couple room state:', err);
        });
      }, 450);
    },
    [],
  );

  // Initialize Three.js engine once on mount (ALWAYS starting on Low graphics settings!)
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    document.body.dataset.state = 'title';
    document.body.dataset.graphicsQuality = DEFAULT_SETTINGS.graphicsQuality;

    const engine = new ParisGameEngine(container, 'GIRLFRIEND', DEFAULT_SETTINGS, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onScreenChange: (nextScreen) => setScreen(nextScreen),
      onRoomStateDirty: (payload) => scheduleRoomSave(payload),
      onCoupleSyncChange: (coupleSync) => {
        const activeRoom = roomRef.current;
        if (!activeRoom) return;
        void saveCoupleSyncState(activeRoom.roomId, coupleSync);
      },
      onPresenceBroadcast: (snapshot) => {
        const p = profileRef.current;
        const activeRoom = roomRef.current;
        if (!p || !activeRoom) return;
        publishPartnerPresence(activeRoom.roomId, {
          ...snapshot,
          uid: p.uid,
          role: p.role,
          displayName: p.displayName,
        });
      },
    });
    engineRef.current = engine;
    engine.startLoop();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame();
      const wp = params.get('wp');
      if (wp) engine.travelToWaypoint(wp);
      const posParam = params.get('pos');
      if (posParam) {
        const parts = posParam.split(',').map(Number);
        if (parts.length >= 3 && parts.every((n) => Number.isFinite(n))) {
          engine.applySavedPosition({
            x: parts[0],
            y: parts[1],
            z: parts[2],
            yaw: parts.length >= 4 ? parts[3] : 0,
          });
        }
      }
    }

    return () => {
      if (roomSaveTimerRef.current !== null) {
        window.clearTimeout(roomSaveTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [scheduleRoomSave]);

  // Firebase Auth listener & persistent user profile subscription
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = subscribeAuth((user) => {
      unsubProfile?.();
      unsubProfile = null;
      setAuthReady(true);

      if (!user) {
        setAuthUid(null);
        setProfile(null);
        setRoom(null);
        restoredPosUidRef.current = null;
        engineRef.current?.setLocalUserUid('');
        return;
      }

      setAuthUid(user.uid);
      engineRef.current?.setLocalUserUid(user.uid);
      void ensureUserProfile(user, roleRef.current)
        .then((initialProfile) => {
          setProfile(initialProfile);
          setRole(initialProfile.role);
          setCustomization(initialProfile.customization);
          engineRef.current?.setRole(initialProfile.role, initialProfile.customization);
          unsubProfile = subscribeUserProfile(user.uid, (liveProfile) => {
            if (!liveProfile) return;
            setProfile(liveProfile);
            setRole(liveProfile.role);
            setCustomization(liveProfile.customization);
            engineRef.current?.setRole(liveProfile.role, liveProfile.customization);

            // Restore saved control preferences while preserving Low startup graphics quality
            setSettings((prev) => {
              const merged: GameSettings = {
                ...prev,
                cameraSensitivity: liveProfile.preferences.cameraSensitivity,
                controlSensitivity: liveProfile.preferences.controlSensitivity,
                showTouchControls: liveProfile.preferences.showTouchControls,
              };
              engineRef.current?.updateSettings(merged);
              return merged;
            });

            // Restore last saved Paris position once per signed-in session (unless URL waypoint overrides)
            const params = new URLSearchParams(window.location.search);
            if (!params.get('wp') && restoredPosUidRef.current !== liveProfile.uid) {
              restoredPosUidRef.current = liveProfile.uid;
              engineRef.current?.applySavedPosition(liveProfile.lastPosition);
            }
          });
        })
        .catch((err) => {
          console.error('Error loading user profile:', err);
          setAccountError('Could not load your account profile. Please try again.');
        });
    });

    return () => {
      unsubProfile?.();
      unsubAuth();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to Private Couple Room whenever profile.roomId is linked
  useEffect(() => {
    roomUnsubRef.current?.();
    roomUnsubRef.current = null;

    if (!authUid || !profile?.roomId) {
      setRoom(null);
      engineRef.current?.resetCoupleSyncState();
      return;
    }

    const subscribedRoomId = profile.roomId;
    engineRef.current?.resetCoupleSyncState();
    const unsubRoom = subscribeCoupleRoom(
      subscribedRoomId,
      (liveRoom) => {
        setRoom(liveRoom);
        if (liveRoom) {
          setDecorations(liveRoom.decorations);
          engineRef.current?.applyPersistedRoomState({
            houseStates: liveRoom.houseStates,
            decorations: liveRoom.decorations,
            worldState: liveRoom.worldState,
          });
          if (liveRoom.coupleSync) {
            engineRef.current?.applyRemoteCoupleSync(liveRoom.coupleSync);
          }
        }
      },
      (staleRoomId) => {
        // Ignore expected revocation while intentionally leaving/switching rooms
        if (roomTransitioningRef.current) return;
        setRoom(null);
        engineRef.current?.applyRemotePartnerPresence(null);
        void clearStaleUserRoomBinding(authUid);
        setAccountNotice(
          `Previous room "${staleRoomId}" is no longer active. Create a new private room or join your partner's latest Room Code.`,
        );
      },
    );
    roomUnsubRef.current = unsubRoom;

    return () => {
      unsubRoom();
      if (roomUnsubRef.current === unsubRoom) {
        roomUnsubRef.current = null;
      }
    };
  }, [authUid, profile?.roomId]);

  // Real-time 2-Player Live Movement & Activity Sync for paired partner in the same Private Room!
  const partnerUid =
    profile && room
      ? profile.role === 'BOYFRIEND'
        ? room.girlfriendUid
        : room.boyfriendUid
      : '';
  const partnerRole: PlayerRole = profile?.role === 'BOYFRIEND' ? 'GIRLFRIEND' : 'BOYFRIEND';

  useEffect(() => {
    if (!authUid || !profile?.roomId || !partnerUid) {
      engineRef.current?.applyRemotePartnerPresence(null);
      return;
    }

    const unsubPartner = subscribePartnerPresence(
      profile.roomId,
      partnerUid,
      partnerRole,
      (livePartner) => {
        engineRef.current?.applyRemotePartnerPresence(livePartner);
      },
    );

    return () => {
      unsubPartner();
      engineRef.current?.applyRemotePartnerPresence(null);
    };
  }, [authUid, profile?.roomId, partnerUid, partnerRole]);

  // Guaranteed live presence broadcast: fires immediately on room connect, partner join, or screen change,
  // and keeps a reliable 8-second heartbeat alive even while paused in the Couple modal or standing still!
  useEffect(() => {
    if (!authUid || !profile?.uid || !room?.roomId) return;
    engineRef.current?.broadcastPresenceNow();
    const timer = window.setInterval(() => {
      engineRef.current?.broadcastPresenceNow();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [authUid, profile?.uid, profile?.role, room?.roomId, partnerUid, screen]);

  // Periodically auto-save player position while playing when signed in
  useEffect(() => {
    if (!authUid || screen !== 'playing') return;
    const timer = window.setInterval(() => {
      const p = profileRef.current;
      const engine = engineRef.current;
      if (!p || !engine) return;
      void saveUserAccountProgress(p.uid, p.role, {
        lastPosition: engine.getSavedPosition(),
      }).catch(() => {});
    }, 12000);
    return () => window.clearInterval(timer);
  }, [authUid, screen]);

  const persistCurrentPositionNow = useCallback(() => {
    const p = profileRef.current;
    const engine = engineRef.current;
    if (!p || !engine) return;
    void saveUserAccountProgress(p.uid, p.role, {
      lastPosition: engine.getSavedPosition(),
    }).catch(() => {});
  }, []);

  const handleSelectRole = useCallback(async (nextRole: PlayerRole) => {
    const currentProfile = profileRef.current;
    if (currentProfile?.roomId) {
      setAccountError('Your avatar role is permanently bound while inside a private couple room.');
      return;
    }
    const nextCust = { ...DEFAULT_CUSTOMIZATION_BY_ROLE[nextRole] };
    setRole(nextRole);
    setCustomization(nextCust);
    engineRef.current?.setRole(nextRole, nextCust);

    if (currentProfile) {
      setAccountBusy(true);
      setAccountError(null);
      try {
        await updateUnpairedAccountRole(currentProfile.uid, nextRole);
      } catch {
        setAccountError('Could not update account role right now.');
      } finally {
        setAccountBusy(false);
      }
    }
  }, []);

  const handleSignIn = useCallback(async () => {
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      const friendly = formatAuthSignInError(err);
      if (friendly) {
        setAccountError(friendly);
      }
    } finally {
      setAccountBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    persistCurrentPositionNow();
    setAccountBusy(true);
    setAccountError(null);
    try {
      const p = profileRef.current;
      const activeRoom = roomRef.current;
      if (p && activeRoom) {
        await clearPartnerPresence(activeRoom.roomId, p.uid);
      }
      engineRef.current?.applyRemotePartnerPresence(null);
      await signOutGoogleAccount();
    } catch {
      setAccountError('Could not sign out right now.');
    } finally {
      setAccountBusy(false);
    }
  }, [persistCurrentPositionNow]);

  const handleUpdateDisplayName = useCallback(async (name: string) => {
    const p = profileRef.current;
    if (!p) return;
    setAccountBusy(true);
    setAccountError(null);
    try {
      await saveUserAccountProgress(p.uid, p.role, { displayName: name });
      const activeRoom = roomRef.current;
      if (activeRoom) {
        await saveCoupleRoomState(
          activeRoom.roomId,
          p.role === 'BOYFRIEND' ? { boyfriendName: name } : { girlfriendName: name },
        );
      }
    } catch {
      setAccountError('Could not save display name.');
    } finally {
      setAccountBusy(false);
    }
  }, []);

  const handleCreateRoom = useCallback(
    async (roomName: string, passcode: string, customRoomCode?: string) => {
      const p = profileRef.current;
      const engine = engineRef.current;
      if (!p || !engine) return;
      setAccountBusy(true);
      setAccountError(null);
      setAccountNotice(null);
      try {
        const snap = engine.getPersistableRoomPayload();
        const created = await createPrivateCoupleRoom(
          p,
          roomName,
          passcode,
          snap.houseStates,
          snap.worldState,
          customRoomCode,
        );
        setAccountNotice(`Private room created! Share Room Code "${created.roomId}" and Passcode "${created.passcode}".`);
      } catch (err) {
        setAccountError(err instanceof Error ? err.message : 'Could not create private couple room.');
      } finally {
        setAccountBusy(false);
      }
    },
    [],
  );

  const handleJoinRoom = useCallback(async (roomCode: string, passcode: string) => {
    const p = profileRef.current;
    if (!p) return;
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      const res = await joinPrivateCoupleRoom(p, roomCode, passcode);
      if (!res.ok) {
        setAccountError(res.message);
      } else if (res.switchedRoleTo) {
        const roleLabel = res.switchedRoleTo === 'BOYFRIEND' ? 'Boyfriend' : 'Girlfriend';
        setAccountNotice(
          `Joined private room "${res.roomId}" as ${roleLabel} (auto-matched the open partner slot)! Enter Paris to see your partner live.`,
        );
      } else if (res.reconnected) {
        setAccountNotice(`Reconnected to your private room "${res.roomId}"!`);
      } else {
        setAccountNotice(`Joined private room "${res.roomId}"! Enter Paris to see your partner live.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setAccountError(
        msg && !msg.startsWith('{')
          ? msg
          : 'Could not join private room. Please verify the Room Code and Passcode and try again.',
      );
    } finally {
      setAccountBusy(false);
    }
  }, []);

  const handleRenameRoom = useCallback(async (newRoomName: string, newRoomCode?: string) => {
    const p = profileRef.current;
    const activeRoom = roomRef.current;
    if (!p || !activeRoom) return;
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    const switchingCode = Boolean(newRoomCode && newRoomCode !== activeRoom.roomId);
    if (switchingCode) {
      roomTransitioningRef.current = true;
    }
    try {
      const res = await updatePrivateRoomNameAndCode(p, activeRoom, newRoomName, newRoomCode);
      if (res.codeChanged) {
        roomUnsubRef.current?.();
        roomUnsubRef.current = null;
        engineRef.current?.applyRemotePartnerPresence(null);
        setAccountNotice(
          res.partnerNeedsRejoin
            ? `Room Code updated to "${res.roomId}"! Share this new Room Code (same passcode) with your partner so they can reconnect.`
            : `Room Name & Room Code updated to "${res.roomId}"!`,
        );
      } else {
        setAccountNotice('Room Name saved!');
      }
    } catch (err) {
      setAccountError(
        err instanceof Error ? err.message : 'Could not update private couple room right now.',
      );
    } finally {
      roomTransitioningRef.current = false;
      setAccountBusy(false);
    }
  }, []);

  const handleResetRoom = useCallback(async () => {
    const activeRoom = roomRef.current;
    if (!activeRoom) return;
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      await resetPrivateCoupleRoom(activeRoom.roomId);
      setDecorations({ ...DEFAULT_SHARED_DECORATIONS });
      engineRef.current?.resetRoomLocallyToDefaults();
      setAccountNotice('Private room reset to fresh defaults!');
    } catch {
      setAccountError('Could not reset private room right now.');
    } finally {
      setAccountBusy(false);
    }
  }, []);

  const handleReplaceWithNewRoom = useCallback(
    async (newRoomName: string, passcode: string, customRoomCode?: string) => {
      const p = profileRef.current;
      const activeRoom = roomRef.current;
      if (!p) return;
      setAccountBusy(true);
      setAccountError(null);
      setAccountNotice(null);
      roomTransitioningRef.current = true;
      roomUnsubRef.current?.();
      roomUnsubRef.current = null;
      try {
        const created = await replaceWithNewPrivateCoupleRoom(
          p,
          activeRoom?.roomId ?? '',
          newRoomName,
          passcode,
          customRoomCode,
        );
        setDecorations({ ...DEFAULT_SHARED_DECORATIONS });
        engineRef.current?.applyRemotePartnerPresence(null);
        engineRef.current?.resetRoomLocallyToDefaults();
        setAccountNotice(`New private room "${created.roomId}" is ready!`);
      } catch (err) {
        setAccountError(err instanceof Error ? err.message : 'Could not create new private room.');
      } finally {
        roomTransitioningRef.current = false;
        setAccountBusy(false);
      }
    },
    [],
  );

  const handleLeaveRoom = useCallback(async () => {
    const p = profileRef.current;
    const activeRoom = roomRef.current;
    if (!p || !activeRoom) return;
    setAccountBusy(true);
    setAccountError(null);
    setAccountNotice(null);
    roomTransitioningRef.current = true;
    roomUnsubRef.current?.();
    roomUnsubRef.current = null;
    try {
      await leavePrivateCoupleRoom(p, activeRoom.roomId);
      setRoom(null);
      engineRef.current?.applyRemotePartnerPresence(null);
      setAccountNotice('Left private room. You can create a new room or join another Room Code.');
    } catch {
      setAccountError('Could not leave private room right now.');
    } finally {
      roomTransitioningRef.current = false;
      setAccountBusy(false);
    }
  }, []);

  const handleUpdateCustomization = useCallback(async (next: CharacterCustomization) => {
    setCustomization(next);
    engineRef.current?.setCustomization(next);
    const p = profileRef.current;
    if (!p) return;
    try {
      await saveUserAccountProgress(p.uid, p.role, { customization: next });
    } catch {
      setAccountError('Could not save avatar style.');
    }
  }, []);

  const handleToggleDecoration = useCallback(async (key: keyof SharedDecorations) => {
    setDecorations((prev) => {
      const next: SharedDecorations = { ...prev, [key]: !prev[key] };
      engineRef.current?.applyDecorations(next, true);
      return next;
    });
  }, []);

  const handleStart = useCallback(() => {
    setShowSettings(false);
    setShowAbout(false);
    setShowWorldPanel(false);
    setShowAccountModal(false);
    setShowActionsPanel(false);
    engineRef.current?.startGame();
  }, []);

  const handleResume = useCallback(() => {
    setShowSettings(false);
    setShowWorldPanel(false);
    setShowAccountModal(false);
    setShowActionsPanel(false);
    engineRef.current?.setScreen('playing');
  }, []);

  const handlePause = useCallback(() => {
    persistCurrentPositionNow();
    setShowWorldPanel(false);
    setShowActionsPanel(false);
    engineRef.current?.setScreen('paused');
  }, [persistCurrentPositionNow]);

  const handleReturnToTitle = useCallback(() => {
    persistCurrentPositionNow();
    setShowSettings(false);
    setShowWorldPanel(false);
    setShowAccountModal(false);
    setShowActionsPanel(false);
    engineRef.current?.setScreen('title');
  }, [persistCurrentPositionNow]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    document.body.dataset.graphicsQuality = next.graphicsQuality;
    engineRef.current?.updateSettings(next);
    const p = profileRef.current;
    if (p) {
      void saveUserAccountProgress(p.uid, p.role, {
        preferences: {
          cameraSensitivity: next.cameraSensitivity,
          controlSensitivity: next.controlSensitivity,
          showTouchControls: next.showTouchControls,
        },
      }).catch(() => {});
    }
  }, []);

  const handleToggleMobileRun = useCallback(() => {
    setMobileRun((prev) => {
      const next = !prev;
      engineRef.current?.setMobileRun(next);
      return next;
    });
  }, []);

  // Keyboard shortcuts: F holds hands (or requests release), G throws a winter snowball outdoors
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      if (showSettings || showWorldPanel || showAccountModal || showActionsPanel) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if ((e.code === 'KeyF' || e.key.toLowerCase() === 'f') && !e.repeat) {
        e.preventDefault();
        engineRef.current?.triggerHoldHandsShortcut();
      } else if (e.code === 'KeyG' && !e.repeat) {
        engineRef.current?.throwSnowball();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showSettings, showWorldPanel, showAccountModal, showActionsPanel]);

  const handleSaveSelfiePhoto = useCallback(() => {
    const dataUrl = engineRef.current?.captureCleanSelfieDataUrl();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `paris-christmas-selfie-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const isTouchHudMode =
    settings.showTouchControls === 'always' ||
    (settings.showTouchControls === 'auto' && isCompactOrTouch);

  const touchControlsVisible =
    screen === 'playing' &&
    !hud.selfieMode.active &&
    !showSettings &&
    !showWorldPanel &&
    !showAccountModal &&
    !showActionsPanel &&
    isTouchHudMode;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1120]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Together – A Christmas in Paris 3D World"
      />

      {screen === 'title' && (
        <TitleScreen
          role={role}
          profile={profile}
          room={room}
          onSelectRole={(r) => void handleSelectRole(r)}
          onStart={handleStart}
          onOpenAccount={() => {
            setAccountError(null);
            setShowAccountModal(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onOpenAbout={() => setShowAbout(true)}
        />
      )}

      {screen === 'playing' && (
        <>
          <GameHud
            hud={hud}
            isTouchMode={isTouchHudMode}
            accountLabel={
              profile
                ? `${profile.displayName} (${profile.role === 'GIRLFRIEND' ? 'Girlfriend' : 'Boyfriend'})`
                : null
            }
            onInteract={() => engineRef.current?.triggerInteract()}
            onWave={() => engineRef.current?.triggerWave()}
            onHoldHandsShortcut={() => engineRef.current?.triggerHoldHandsShortcut()}
            onOpenActions={() => {
              setShowWorldPanel(false);
              setShowActionsPanel(true);
            }}
            onStartActivity={(activity) => engineRef.current?.startCoupleActivity(activity)}
            onStopActivity={() => engineRef.current?.stopCoupleActivity()}
            onSelectSleepPose={(pose) => engineRef.current?.setSleepPose(pose)}
            onRequestReleaseHoldHands={() => engineRef.current?.requestReleaseHoldHands()}
            onConfirmPartnerRelease={() => engineRef.current?.confirmPartnerReleaseHoldHands()}
            onEnterSelfie={() => {
              setShowActionsPanel(false);
              setShowWorldPanel(false);
              engineRef.current?.enterSelfieMode();
            }}
            onThrowSnowball={() => engineRef.current?.throwSnowball()}
            onToggleFreeLook={() => engineRef.current?.toggleFreeLook()}
            onOpenWorldPanel={() => {
              setShowActionsPanel(false);
              setShowWorldPanel(true);
            }}
            onOpenAccount={() => {
              setAccountError(null);
              setShowActionsPanel(false);
              engineRef.current?.setScreen('paused');
              setShowAccountModal(true);
            }}
            onOpenSettings={() => {
              setShowActionsPanel(false);
              engineRef.current?.setScreen('paused');
              setShowSettings(true);
            }}
            onTeleportToPartner={() => engineRef.current?.teleportToPartner()}
            onPause={handlePause}
          />
          <SelfieOverlay
            active={hud.selfieMode.active}
            pose={hud.selfieMode.pose}
            hideAllUi={hud.selfieMode.hideAllUi}
            onSelectPose={(pose) => engineRef.current?.setSelfiePose(pose)}
            onToggleHideUi={() => engineRef.current?.toggleSelfieHideUi()}
            onSavePhoto={handleSaveSelfiePhoto}
            onExit={() => engineRef.current?.exitSelfieMode()}
          />
          <MobileControls
            visible={touchControlsVisible}
            canInteract={Boolean(hud.seatedLabel || hud.nearbyInteractable)}
            interactLabel={
              hud.seatedLabel
                ? `Stand up from ${hud.seatedLabel}`
                : hud.nearbyInteractable?.actionVerb ?? 'Interact'
            }
            isRunning={mobileRun}
            onJoystickMove={(x, y) => engineRef.current?.setVirtualJoystick(x, y)}
            onToggleRun={handleToggleMobileRun}
            onJump={() => engineRef.current?.triggerJump()}
            onInteract={() => engineRef.current?.triggerInteract()}
          />
        </>
      )}

      {showActionsPanel && screen === 'playing' && (
        <CoupleActionsPanel
          role={hud.role}
          expression={hud.expression}
          activeCoupleActivity={hud.activeCoupleActivity}
          proximity={hud.proximity}
          holdHandsReleaseState={hud.holdHandsReleaseState}
          snowballHits={hud.snowballHits}
          onStartActivity={(activity) => engineRef.current?.startCoupleActivity(activity)}
          onStopActivity={() => engineRef.current?.stopCoupleActivity()}
          onRequestReleaseHoldHands={() => engineRef.current?.requestReleaseHoldHands()}
          onConfirmPartnerRelease={() => engineRef.current?.confirmPartnerReleaseHoldHands()}
          onCallPartner={() => engineRef.current?.callPartnerHere()}
          onEnterSelfie={() => engineRef.current?.enterSelfieMode()}
          onThrowSnowball={() => engineRef.current?.throwSnowball()}
          onSelectExpression={(expr) => engineRef.current?.setExpression(expr)}
          onTriggerSoloEmote={(emote) => engineRef.current?.triggerSoloEmote(emote)}
          onClose={() => setShowActionsPanel(false)}
        />
      )}

      {showWorldPanel && screen === 'playing' && (
        <WorldPanel
          activeArea={hud.activeArea}
          timeOfDay={hud.timeOfDay}
          weather={hud.weather}
          onSelectTime={(t) => engineRef.current?.setTimeOfDay(t)}
          onSelectWeather={(w) => engineRef.current?.setWeather(w)}
          onTravel={(wpId) => engineRef.current?.travelToWaypoint(wpId)}
          onClose={() => setShowWorldPanel(false)}
        />
      )}

      {screen === 'paused' && !showSettings && !showAccountModal && (
        <PauseModal
          role={role}
          roleLocked={Boolean(profile?.roomId)}
          onSelectRole={(r) => void handleSelectRole(r)}
          onResume={handleResume}
          onOpenAccount={() => {
            setAccountError(null);
            setShowAccountModal(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onResetPosition={() => engineRef.current?.resetPosition()}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {showAccountModal && (
        <CoupleAccountModal
          authReady={authReady}
          isSignedIn={Boolean(authUid)}
          profile={profile}
          room={room}
          localRole={role}
          localCustomization={customization}
          localDecorations={decorations}
          partnerOnline={hud.onlinePartner.active}
          partnerDistance={hud.onlinePartner.distance}
          partnerAreaLabel={hud.onlinePartner.areaLabel}
          busy={accountBusy}
          errorText={accountError}
          noticeText={accountNotice}
          initialJoinCode={inviteJoinParams.roomCode}
          initialJoinPasscode={inviteJoinParams.passcode}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onUpdateDisplayName={handleUpdateDisplayName}
          onSelectRole={handleSelectRole}
          onCreateRoom={handleCreateRoom}
          onRenameRoom={handleRenameRoom}
          onJoinRoom={handleJoinRoom}
          onResetRoom={handleResetRoom}
          onReplaceWithNewRoom={handleReplaceWithNewRoom}
          onLeaveRoom={handleLeaveRoom}
          onGoToPartner={() => {
            setShowAccountModal(false);
            engineRef.current?.setScreen('playing');
            engineRef.current?.teleportToPartner();
          }}
          onUpdateCustomization={handleUpdateCustomization}
          onToggleDecoration={handleToggleDecoration}
          onClose={() => {
            setAccountNotice(null);
            setShowAccountModal(false);
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ParisGameApp />
    </ErrorBoundary>
  );
}
