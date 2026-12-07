import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canReleaseHoldHands,
  canRolePerformActivity,
  EMPTY_PROXIMITY,
  getActivitiesForRole,
  getActivityMeta,
  getAvailableActivities,
  getLoveMenuActivities,
  isActivityAvailableNow,
  isBallroomActivity,
  resolveContextualInteractAction,
  SELFIE_POSES,
  SLEEP_POSES,
} from './coupleActivities';
import type { CoupleProximityContext } from '../types/game';

test('Propose is strictly Boyfriend-only and available anytime with zero cooldown', () => {
  assert.equal(canRolePerformActivity('BOYFRIEND', 'propose'), true);
  assert.equal(canRolePerformActivity('GIRLFRIEND', 'propose'), false);
  const meta = getActivityMeta('propose');
  assert.ok(meta);
  assert.equal(meta.cooldownMs, 0);
  assert.equal(meta.requirement, 'anytime');
  assert.equal(isActivityAvailableNow('BOYFRIEND', 'propose', EMPTY_PROXIMITY), true);
});

test('Slap Boyfriend is strictly Girlfriend-only and has zero cooldown anytime', () => {
  assert.equal(canRolePerformActivity('GIRLFRIEND', 'slap_bf'), true);
  assert.equal(canRolePerformActivity('BOYFRIEND', 'slap_bf'), false);
  const meta = getActivityMeta('slap_bf');
  assert.ok(meta);
  assert.equal(meta.cooldownMs, 0);
  assert.equal(meta.requirement, 'anytime');
  assert.equal(isActivityAvailableNow('GIRLFRIEND', 'slap_bf', EMPTY_PROXIMITY), true);
});

test('All 4 Romantic Ballroom sequences and partner moves (incl. 6 new romantic actions) require being near partner', () => {
  const ballroomMoves = ['dance', 'ballroom_twirl', 'ballroom_tango', 'romantic_dip'] as const;
  for (const act of ballroomMoves) {
    assert.equal(isBallroomActivity(act), true);
  }
  assert.equal(isBallroomActivity('kiss'), false);
  assert.equal(isBallroomActivity('none'), false);

  const partnerMoves = [
    ...ballroomMoves,
    'kiss',
    'hold_hands',
    'walk_together',
    'hug',
    'back_hug',
    'cheek_kiss',
    'forehead_kiss',
    'hand_kiss',
    'piggyback',
    'pinky_promise',
    'whisper_love',
    'stargaze',
  ] as const;

  for (const act of partnerMoves) {
    assert.equal(
      isActivityAvailableNow('BOYFRIEND', act, EMPTY_PROXIMITY),
      false,
      `${act} must NOT appear when far from partner`,
    );
    assert.equal(
      isActivityAvailableNow('GIRLFRIEND', act, EMPTY_PROXIMITY),
      false,
      `${act} must NOT appear for Girlfriend when far from partner`,
    );
  }

  const closePartner: CoupleProximityContext = {
    ...EMPTY_PROXIMITY,
    partnerDistance: 1.5,
    nearPartner: true,
  };
  for (const act of partnerMoves) {
    assert.equal(
      isActivityAvailableNow('GIRLFRIEND', act, closePartner),
      true,
      `${act} MUST appear when close to partner`,
    );
    assert.equal(
      isActivityAvailableNow('BOYFRIEND', act, closePartner),
      true,
      `${act} MUST appear for Boyfriend when close to partner`,
    );
  }
});

test('Location/object activities are excluded from Love menu and instead resolved via contextual E prompts', () => {
  const allNear: CoupleProximityContext = {
    partnerDistance: 1.2,
    nearPartner: true,
    nearKitchen: true,
    nearBathroom: true,
    nearBed: true,
    nearLivingTv: true,
    nearIceRink: true,
    nearSeatLabel: 'Living Room Sofa',
    nearSeatAnchorId: 'sofa_left',
    canThrowSnowball: true,
  };

  const loveMenuIds = getLoveMenuActivities('BOYFRIEND', allNear).map((a) => a.id);
  for (const locationAct of [
    'sit_together',
    'cook_together',
    'bath_together',
    'sleep_together',
    'watch_tv_together',
    'ice_skate_together',
  ] as const) {
    assert.equal(
      loveMenuIds.includes(locationAct),
      false,
      `${locationAct} must NOT appear in the Love menu`,
    );
  }
  assert.equal(loveMenuIds.includes('back_hug'), true);
  assert.equal(loveMenuIds.includes('piggyback'), true);
  assert.equal(loveMenuIds.includes('pinky_promise'), true);

  // Contextual E prompt resolution when holding hands or standing close to partner
  assert.equal(resolveContextualInteractAction('sit', true, false).activity, 'sit_together');
  assert.equal(resolveContextualInteractAction('lie', false, true).activity, 'sleep_together');
  assert.equal(resolveContextualInteractAction('cook_stove', true, true).activity, 'cook_together');
  assert.equal(resolveContextualInteractAction('toggle_shower', true, true).activity, 'bath_together');
  assert.equal(resolveContextualInteractAction('ice_skate_rink', true, true).activity, 'ice_skate_together');
  assert.equal(resolveContextualInteractAction('toggle_tv', true, true).activity, 'watch_tv_together');
  assert.equal(resolveContextualInteractAction('coffee_drink', true, false).activity, 'share_coffee');
  assert.equal(resolveContextualInteractAction('warm_drink', false, true).activity, 'share_cocoa');

  // Solo (neither holding hands nor near partner) should NOT trigger shared couple action
  assert.equal(resolveContextualInteractAction('sit', false, false).activity, null);
  assert.equal(resolveContextualInteractAction('lie', false, false).activity, null);
  assert.equal(resolveContextualInteractAction('toggle_shower', false, false).activity, null);
});

test('Mutual hold hands release requires BOTH player and partner consent', () => {
  assert.equal(canReleaseHoldHands(false, false), false);
  assert.equal(canReleaseHoldHands(true, false), false);
  assert.equal(canReleaseHoldHands(false, true), false);
  assert.equal(canReleaseHoldHands(true, true), true);
});

test('Sleep poses, selfie poses, and role catalogs expose expected options', () => {
  assert.equal(SLEEP_POSES.length, 5);
  assert.equal(SLEEP_POSES[0].id, 'sleep_chest_cuddle');
  assert.ok(SELFIE_POSES.length >= 6);
  const bfOnlyFar = getAvailableActivities('BOYFRIEND', EMPTY_PROXIMITY).map((a) => a.id);
  assert.deepEqual(bfOnlyFar, ['propose']);
  const gfOnlyFar = getAvailableActivities('GIRLFRIEND', EMPTY_PROXIMITY).map((a) => a.id);
  assert.deepEqual(gfOnlyFar, ['slap_bf']);
  assert.ok(getActivitiesForRole('BOYFRIEND').length >= 20);
});
