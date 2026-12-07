import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activityToBallroomSequence,
  BALLROOM_SEQUENCE_LIST,
  BALLROOM_SEQUENCES,
  sampleBallroomPose,
  sampleBallroomTrajectories,
} from './ballroomChoreography';

test('all 4 distinct Romantic Ballroom sequences produce finite, bounded Catmull-Rom poses for Lead and Follow', () => {
  assert.equal(BALLROOM_SEQUENCE_LIST.length, 4);

  for (const seq of BALLROOM_SEQUENCE_LIST) {
    assert.ok(seq.durationSec >= 10, `${seq.id} should be a full multi-phrase sequence (>= 10s)`);
    assert.ok(seq.poseFrames.length >= 6, `${seq.id} should have rich keyframe phrasing`);

    const distinctPhrases = new Set(seq.floorFrames.map((f) => f.phraseLabel));
    assert.ok(distinctPhrases.size >= 3, `${seq.id} should contain at least 3 distinct choreography phrases`);

    for (let step = 0; step <= 40; step++) {
      const t = (step / 40) * seq.durationSec;
      for (const role of ['BOYFRIEND', 'GIRLFRIEND'] as const) {
        const pose = sampleBallroomPose(seq.id, t, role);
        for (const [k, v] of Object.entries(pose)) {
          assert.equal(Number.isFinite(v), true, `${seq.id} ${role}.${k} at t=${t} must be finite`);
          assert.ok(Math.abs(v) < 3.6, `${seq.id} ${role}.${k}=${v} out of realistic joint bounds`);
        }
      }
      const floor = sampleBallroomTrajectories(seq.id, t);
      assert.equal(Number.isFinite(floor.leadX), true);
      assert.equal(Number.isFinite(floor.followYaw), true);
      assert.ok(floor.phraseLabel.length > 0);
    }
  }
});

test('Underarm Twirl executes a full 360-degree pirouette for Girlfriend while Lead raises overhead arch', () => {
  const seq = BALLROOM_SEQUENCES.ballroom_twirl;
  const startFloor = sampleBallroomTrajectories('ballroom_twirl', 0);
  const endFloor = sampleBallroomTrajectories('ballroom_twirl', seq.durationSec - 0.01);
  const deltaFollowYaw = Math.abs(endFloor.followYaw - startFloor.followYaw);
  assert.ok(deltaFollowYaw > Math.PI * 1.85, `Expected full ~2pi pirouette spin, got ${deltaFollowYaw}`);

  const midLead = sampleBallroomPose('ballroom_twirl', seq.durationSec * 0.44, 'BOYFRIEND');
  const midFollow = sampleBallroomPose('ballroom_twirl', seq.durationSec * 0.44, 'GIRLFRIEND');
  assert.ok(midLead.lArmX < -2.2, 'Lead left arm must raise high into overhead twirl arch');
  assert.ok(midFollow.rArmX < -2.2, 'Follow right arm must lift overhead into spin pivot');
  assert.ok(midFollow.lKneeX > 0.45, 'Follow knee should lift cleanly in pirouette passé');
});

test('Parisian Midnight Tango exhibits sharp head-snap promenade corte and low grounded knees', () => {
  const seq = BALLROOM_SEQUENCES.ballroom_tango;
  const corteLead = sampleBallroomPose('ballroom_tango', seq.durationSec * 0.42, 'BOYFRIEND');
  const corteFollow = sampleBallroomPose('ballroom_tango', seq.durationSec * 0.42, 'GIRLFRIEND');
  assert.ok(corteLead.headY < -0.5, 'Lead should snap head sharply into Tango promenade');
  assert.ok(corteFollow.headY > 0.5, 'Follow should snap head sharply into Tango promenade');
  assert.ok(corteLead.pelvisYOffset < -0.05, 'Tango stance must drop center of gravity');
});

test('Wedding Finale Dip achieves deep supported arch for Follow and supportive knee lunge for Lead', () => {
  const seq = BALLROOM_SEQUENCES.ballroom_dip;
  const dipLead = sampleBallroomPose('ballroom_dip', seq.durationSec * 0.52, 'BOYFRIEND');
  const dipFollow = sampleBallroomPose('ballroom_dip', seq.durationSec * 0.52, 'GIRLFRIEND');
  assert.ok(dipLead.lKneeX > 0.5, 'Lead must bend deeply into supportive lunge');
  assert.ok(dipFollow.pelvisRotX < -0.35 && dipFollow.torsoX < -0.3, 'Follow must arch gracefully backward in wedding dip');
  assert.ok(dipFollow.rLegX > 0.5, 'Follow extends lifted leg during wedding dip');
});

test('activityToBallroomSequence maps all 4 ballroom activities cleanly and returns null for non-dance activities', () => {
  assert.equal(activityToBallroomSequence('dance'), 'ballroom_waltz');
  assert.equal(activityToBallroomSequence('ballroom_twirl'), 'ballroom_twirl');
  assert.equal(activityToBallroomSequence('ballroom_tango'), 'ballroom_tango');
  assert.equal(activityToBallroomSequence('romantic_dip'), 'ballroom_dip');
  assert.equal(activityToBallroomSequence('kiss'), null);
  assert.equal(activityToBallroomSequence('cook_together'), null);
});
