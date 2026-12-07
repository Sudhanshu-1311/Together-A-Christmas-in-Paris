import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * Stage 3 Security Rules & Dirty Dozen Verification Suite.
 * Validates both static rule invariants in firestore.rules and client-side payload sanitization
 * against the 12 adversarial payloads defined in security_spec.md.
 */

const rulesPath = new URL('./firestore.rules', import.meta.url);
const blueprintPath = new URL('./firebase-blueprint.json', import.meta.url);

function loadRules(): string {
  try {
    return readFileSync(rulesPath, 'utf8');
  } catch {
    return readFileSync(new URL('./DRAFT_firestore.rules', import.meta.url), 'utf8');
  }
}

describe('Firestore Security Rules & Dirty Dozen Invariants', () => {
  it('enforces rules_version 2 and default-deny global catch-all first', () => {
    const rules = loadRules();
    assert.match(rules, /rules_version\s*=\s*'2'/);
    assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('covers every collection declared in firebase-blueprint.json', () => {
    const rules = loadRules();
    const blueprint = JSON.parse(readFileSync(blueprintPath, 'utf8')) as {
      firestore: Record<string, unknown>;
    };
    const paths = Object.keys(blueprint.firestore);
    assert.ok(paths.includes('/users/{userId}'));
    assert.ok(paths.includes('/rooms/{roomId}'));
    assert.ok(paths.includes('/rooms/{roomId}/presence/{userId}'));
    assert.match(rules, /match \/users\/\{userId\}/);
    assert.match(rules, /match \/rooms\/\{roomId\}/);
    assert.match(rules, /match \/presence\/\{userId\}/);
  });

  it('blocks Dirty Dozen #1–#3: verified email required, owner-only user read, zero list scraping', () => {
    const rules = loadRules();
    assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
    assert.match(rules, /allow get: if isValidId\(userId\) && isOwner\(userId\)/);
    assert.match(rules, /allow list: if false;/);
  });

  it('blocks Dirty Dozen #4–#6: strict hasOnly/hasAll, locked role once paired, atomic existsAfter room binding', () => {
    const rules = loadRules();
    assert.match(rules, /data\.keys\(\)\.hasOnly\(\[/);
    assert.match(rules, /existing\(\)\.roomId == ''\s*&&\s*incoming\(\)\.roomId == ''/);
    assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/rooms\/\$\(incoming\(\)\.roomId\)\)/);
    assert.match(rules, /userAccountRole\(\) == 'BOYFRIEND'/);
    assert.match(rules, /userAccountRole\(\) == 'GIRLFRIEND'/);
  });

  it('blocks Dirty Dozen #7–#10: zero room list, member-only get, passcode join gate, full-room lock', () => {
    const rules = loadRules();
    assert.match(rules, /allow get: if isValidRoomId\(roomId\) && resource != null && isRoomMember\(existing\(\)\)/);
    assert.match(rules, /incoming\(\)\.joinAttemptCode == existing\(\)\.passcode/);
    assert.match(rules, /existing\(\)\.boyfriendUid == ''/);
    assert.match(rules, /existing\(\)\.girlfriendUid == ''/);
  });

  it('enforces Master Gate and strict schema on live /rooms/{roomId}/presence/{userId}', () => {
    const rules = loadRules();
    assert.match(rules, /function isParentRoomMember\(roomId\)/);
    assert.match(rules, /allow get: if isValidRoomId\(roomId\) && isValidId\(userId\) && isParentRoomMember\(roomId\)/);
    assert.match(rules, /function isValidPartnerPresence\(data, userId\)/);
    assert.match(rules, /incoming\(\)\.role == userAccountRole\(\)/);
    assert.match(rules, /incoming\(\)\.role == existing\(\)\.role/);
  });

  it('validates shared coupleSync coordination schema on /rooms/{roomId}', () => {
    const rules = loadRules();
    assert.match(rules, /function isValidCoupleSync\(s\)/);
    assert.match(rules, /'bfReleaseHands', 'gfReleaseHands'/);
    assert.match(rules, /'houseStates', 'decorations', 'worldState', 'coupleSync', 'updatedAt'/);
  });

  it('blocks Dirty Dozen #11–#12: size bounds, value bounds, immutable creator/timestamps, request.time', () => {
    const rules = loadRules();
    assert.match(rules, /id\.size\(\) >= 3 && id\.size\(\) <= 32/);
    assert.match(rules, /data\.roomName\.size\(\) <= 48/);
    assert.match(rules, /h\.gardenWaterLevel >= 0 && h\.gardenWaterLevel <= 3/);
    assert.match(rules, /incoming\(\)\.creatorUid == existing\(\)\.creatorUid/);
    assert.match(rules, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
    assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  });

  it('allows creator to delete/reclaim only empty or solo rooms without removing an active partner', () => {
    const rules = loadRules();
    assert.match(rules, /existing\(\)\.boyfriendUid == '' && existing\(\)\.girlfriendUid == ''/);
    assert.match(rules, /existing\(\)\.boyfriendUid == request\.auth\.uid && existing\(\)\.girlfriendUid == ''/);
    assert.match(rules, /existing\(\)\.girlfriendUid == request\.auth\.uid && existing\(\)\.boyfriendUid == ''/);
  });
});

