import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareableInviteText,
  formatAuthSignInError,
  generatePrivatePasscode,
  generatePrivateRoomCode,
  isFirestoreNotFoundError,
  isFirestorePermissionOrExistsError,
  isValidPasscodeFormat,
  isValidRoomIdFormat,
  normalizeYawRadians,
  parsePastedInviteText,
  roomNameToRoomCode,
  sanitizeCustomization,
  sanitizeDisplayName,
  sanitizePartnerPresence,
  sanitizePasscode,
  sanitizePosition,
  sanitizePreferences,
  sanitizeRoomId,
  sanitizeWorldState,
} from './accountSanitizer';

describe('Stage 3 Payload Sanitizer & Blueprint Bounds', () => {
  it('generates valid high-entropy room codes and passcodes matching blueprint regex', () => {
    const code = generatePrivateRoomCode();
    const pass = generatePrivatePasscode();
    assert.ok(isValidRoomIdFormat(code), `Invalid room code: ${code}`);
    assert.ok(isValidPasscodeFormat(pass), `Invalid passcode: ${pass}`);
    assert.notEqual(generatePrivateRoomCode(), generatePrivateRoomCode());
  });

  it('converts room names directly into easy valid Room Codes (3–32 chars)', () => {
    assert.equal(roomNameToRoomCode('Sudhanshu Priya'), 'SUDHANSHU-PRIYA');
    assert.equal(roomNameToRoomCode('  Our & Paris / Home!!  '), 'OUR-PARIS-HOME');
    assert.equal(roomNameToRoomCode('Love'), 'LOVE');
    assert.equal(isValidRoomIdFormat(roomNameToRoomCode('Love')), true);
    assert.equal(isValidRoomIdFormat(roomNameToRoomCode('Sudhanshu Priya')), true);
    assert.equal(isValidRoomIdFormat('AB'), false);
  });

  it('truncates oversized strings and strips illegal ID characters', () => {
    const longName = 'A'.repeat(120);
    assert.equal(sanitizeDisplayName(longName).length, 40);
    assert.equal(sanitizeDisplayName('   ', 'Guest'), 'Guest');
    assert.equal(sanitizeRoomId(' paris-1234!$@ '), 'PARIS-1234');
    assert.equal(sanitizePasscode(' noel 99!! '), 'NOEL99');
  });

  it('rejects invalid hex colors and falls back to role defaults', () => {
    const custom = sanitizeCustomization(
      { hairColor: 'not-a-color', coatColor: '#AABBCC', hairStyle: 'classic' },
      'GIRLFRIEND',
    );
    assert.equal(custom.hairColor, '#613c32');
    assert.equal(custom.coatColor, '#aabbcc');
  });

  it('clamps coordinates/settings and wraps yaw cleanly inside [-PI, PI]', () => {
    const pos = sanitizePosition({ x: 999, y: -50, z: -200, yaw: 42 });
    assert.equal(pos.x, 90);
    assert.equal(pos.y, -2);
    assert.equal(pos.z, -90);
    assert.ok(pos.yaw >= -Math.PI && pos.yaw <= Math.PI, `Expected wrapped yaw, got ${pos.yaw}`);
    assert.ok(Math.abs(normalizeYawRadians(Math.PI * 2 + 0.5) - 0.5) < 1e-6);

    const pref = sanitizePreferences({ cameraSensitivity: 9.5, controlSensitivity: 0.1 });
    assert.equal(pref.cameraSensitivity, 2.0);
    assert.equal(pref.controlSensitivity, 0.5);

    const world = sanitizeWorldState({ parkSnowmanStage: 99 });
    assert.equal(world.parkSnowmanStage, 3);
  });

  it('sanitizes live partner presence payloads to match /rooms/{roomId}/presence/{userId} rules', () => {
    const clean = sanitizePartnerPresence({
      uid: 'uid_partner_123',
      role: 'BOYFRIEND',
      displayName: '   ',
      x: 420,
      y: -99,
      z: -300,
      yaw: 25,
      speed: 99,
      animation: 'BAD ANIM!' as never,
      expression: 'invalid' as never,
      activeCoupleActivity: 'hold_hands',
      sleepPose: 'unknown' as never,
      holdingItem: 'invalid' as never,
      holdHandsReleaseRequested: true,
      heartbeatMs: -50,
    });
    assert.equal(clean.uid, 'uid_partner_123');
    assert.equal(clean.displayName, 'Boyfriend');
    assert.equal(clean.x, 90);
    assert.equal(clean.y, -2);
    assert.equal(clean.z, -90);
    assert.ok(clean.yaw >= -Math.PI && clean.yaw <= Math.PI);
    assert.equal(clean.speed, 16);
    assert.equal(clean.animation, 'idle');
    assert.equal(clean.expression, 'neutral');
    assert.equal(clean.activeCoupleActivity, 'hold_hands');
    assert.equal(clean.sleepPose, 'sleep_chest_cuddle');
    assert.equal(clean.holdingItem, 'none');
    assert.equal(clean.holdHandsReleaseRequested, true);
    assert.equal(clean.heartbeatMs, 0);
  });

  it('detects Firebase Web SDK permission-denied, already-exists, and not-found errors by code or message', () => {
    assert.equal(
      isFirestorePermissionOrExistsError({
        code: 'permission-denied',
        message: 'Missing or insufficient permissions.',
      }),
      true,
    );
    assert.equal(
      isFirestorePermissionOrExistsError(new Error('Missing or insufficient permissions.')),
      true,
    );
    assert.equal(
      isFirestorePermissionOrExistsError({ code: 'already-exists', message: 'Document exists' }),
      true,
    );
    assert.equal(
      isFirestorePermissionOrExistsError(new Error('Network offline')),
      false,
    );
    assert.equal(
      isFirestoreNotFoundError({ code: 'not-found', message: 'No document to update' }),
      true,
    );
    assert.equal(
      isFirestoreNotFoundError(new Error('No document to update: projects/.../rooms/ABC')),
      true,
    );
    assert.equal(
      isFirestoreNotFoundError(new Error('Missing or insufficient permissions.')),
      false,
    );
  });

  it('formats Google sign-in auth errors accurately and suppresses user-cancelled popup noise', () => {
    assert.equal(formatAuthSignInError({ code: 'auth/popup-closed-by-user', message: '' }), null);
    assert.equal(formatAuthSignInError({ code: 'auth/cancelled-popup-request', message: '' }), null);
    assert.match(
      formatAuthSignInError({ code: 'auth/popup-blocked', message: '' }) ?? '',
      /blocked/i,
    );
    assert.match(
      formatAuthSignInError({ code: 'auth/unauthorized-domain', message: '' }) ?? '',
      /Authorized Domains/i,
    );
    assert.match(
      formatAuthSignInError({ code: 'auth/network-request-failed', message: '' }) ?? '',
      /Network/i,
    );
  });

  it('builds and parses shareable couple invite messages and direct join URLs', () => {
    const invite = buildShareableInviteText('SUDHANSHU', 'NOEL-7K9P', 'https://paris.example.com/');
    assert.match(invite, /Room Code: SUDHANSHU/);
    assert.match(invite, /Passcode: NOEL-7K9P/);
    assert.match(invite, /room=SUDHANSHU&pass=NOEL-7K9P/);

    const parsedFromText = parsePastedInviteText(invite);
    assert.deepEqual(parsedFromText, { roomCode: 'SUDHANSHU', passcode: 'NOEL-7K9P' });

    const parsedFromUrl = parsePastedInviteText('https://paris.example.com/?room=our+paris&pass=noel-1234');
    assert.deepEqual(parsedFromUrl, { roomCode: 'OUR-PARIS', passcode: 'NOEL-1234' });

    assert.equal(parsePastedInviteText('SUDHANSHU'), null);
  });
});

