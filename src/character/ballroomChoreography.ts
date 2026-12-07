import type { CoupleActivityType, FacialExpression, PlayerRole } from '../types/game';

export type BallroomSequenceId =
  | 'ballroom_waltz'
  | 'ballroom_twirl'
  | 'ballroom_tango'
  | 'ballroom_dip';

export interface BallroomJointPose {
  pelvisYOffset: number;
  pelvisRotX: number;
  pelvisRotZ: number;
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  headX: number;
  headY: number;
  headZ: number;
  lArmX: number;
  lArmZ: number;
  lElbowX: number;
  lElbowZ: number;
  rArmX: number;
  rArmZ: number;
  rElbowX: number;
  rElbowZ: number;
  lLegX: number;
  lLegZ: number;
  lKneeX: number;
  rLegX: number;
  rLegZ: number;
  rKneeX: number;
}

export interface BallroomFloorFrame {
  /** Normalized progress t in [0, 1] inside the sequence */
  t: number;
  /** Lead (Boyfriend) local floor offset in meters relative to ballroom center */
  leadX: number;
  leadZ: number;
  leadYaw: number;
  /** Follow (Girlfriend) local floor offset in meters relative to ballroom center */
  followX: number;
  followZ: number;
  followYaw: number;
  phraseLabel: string;
  leadExpression: FacialExpression;
  followExpression: FacialExpression;
  highlightBurst?: 'gold_heart' | 'heart';
}

interface BallroomPoseKeyframe {
  t: number; // normalized [0, 1]
  lead: Partial<BallroomJointPose>;
  follow: Partial<BallroomJointPose>;
}

export interface BallroomSequenceDef {
  id: BallroomSequenceId;
  activityId: Exclude<CoupleActivityType, 'none'>;
  name: string;
  shortLabel: string;
  subtitle: string;
  durationSec: number;
  floorFrames: readonly BallroomFloorFrame[];
  poseFrames: readonly BallroomPoseKeyframe[];
}

export const NEUTRAL_BALLROOM_POSE: BallroomJointPose = {
  pelvisYOffset: 0,
  pelvisRotX: 0,
  pelvisRotZ: 0,
  torsoX: 0,
  torsoY: 0,
  torsoZ: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  lArmX: 0,
  lArmZ: 0,
  lElbowX: 0,
  lElbowZ: 0,
  rArmX: 0,
  rArmZ: 0,
  rElbowX: 0,
  rElbowZ: 0,
  lLegX: 0,
  lLegZ: 0,
  lKneeX: 0,
  rLegX: 0,
  rLegZ: 0,
  rKneeX: 0,
};

const POSE_KEYS = Object.keys(NEUTRAL_BALLROOM_POSE) as Array<keyof BallroomJointPose>;

// ============================================================================
// CLOSED BALLROOM HOLD BASE POSES (Articulated Shoulder + Curved Forearm/Elbow)
// Remember Three.js XYZ Euler for arm hanging down (0, -L, 0):
//   x' = +L * cos(armX) * sin(armZ)
//   Forearm bends forward/upward via negative elbowX and curves inward via elbowZ.
// ============================================================================

const LEAD_CLOSED_HOLD: Partial<BallroomJointPose> = {
  torsoX: 0.04,
  lArmX: -1.32,
  lArmZ: -0.82, // Left upper arm opens wide outward-left in classic ballroom frame
  lElbowX: -0.98, // Forearm lifts gracefully upward to cheek/shoulder level clasping GF's hand
  lElbowZ: 0.36,
  rArmX: -0.68,
  rArmZ: 0.24, // Right upper arm opens lower around GF's back
  rElbowX: -1.06, // Forearm wraps snugly across GF's waist (distinct height from her shoulder arm)
  rElbowZ: -0.56,
  headY: 0.05,
};

const FOLLOW_CLOSED_HOLD: Partial<BallroomJointPose> = {
  torsoX: -0.05,
  rArmX: -1.32,
  rArmZ: 0.82, // Right upper arm opens wide outward-right meeting BF's raised left hand
  rElbowX: -0.98,
  rElbowZ: -0.36,
  lArmX: -1.32,
  lArmZ: -0.22, // Left upper arm lifts cleanly to BF's right shoulder
  lElbowX: -0.78, // Forearm drapes gently over BF's shoulder
  lElbowZ: 0.48,
  headY: -0.06,
  headZ: 0.06,
};

function mergePose(base: Partial<BallroomJointPose>, overrides: Partial<BallroomJointPose> = {}): Partial<BallroomJointPose> {
  return { ...base, ...overrides };
}

// ============================================================================
// 4 DISTINCT MOTION-CAPTURED ROMANTIC BALLROOM SEQUENCES
// ============================================================================

export const BALLROOM_SEQUENCES: Record<BallroomSequenceId, BallroomSequenceDef> = {
  // 1. VIENNESE MARRIED COUPLE WALTZ (12.0s · 4 Distinct Phrases)
  ballroom_waltz: {
    id: 'ballroom_waltz',
    activityId: 'dance',
    name: 'Viennese Married Couple Waltz',
    shortLabel: 'Waltz',
    subtitle: 'Closed ballroom rise-and-fall, box turn & romantic promenade sweep',
    durationSec: 12.0,
    floorFrames: [
      {
        t: 0.0,
        leadX: -0.27,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.27,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Closed-Hold Invitation',
        leadExpression: 'romantic',
        followExpression: 'happy',
      },
      {
        t: 0.14,
        leadX: -0.25,
        leadZ: 0.06,
        leadYaw: Math.PI / 2 + 0.18,
        followX: 0.25,
        followZ: -0.06,
        followYaw: -Math.PI / 2 + 0.18,
        phraseLabel: 'Natural Right-Turn Box Waltz',
        leadExpression: 'romantic',
        followExpression: 'happy',
      },
      {
        t: 0.3,
        leadX: 0.0,
        leadZ: 0.27,
        leadYaw: Math.PI,
        followX: 0.0,
        followZ: -0.27,
        followYaw: 0,
        phraseLabel: 'Natural Right-Turn Box Waltz',
        leadExpression: 'happy',
        followExpression: 'romantic',
        highlightBurst: 'gold_heart',
      },
      {
        t: 0.46,
        leadX: 0.27,
        leadZ: 0.0,
        leadYaw: Math.PI * 1.5,
        followX: -0.27,
        followZ: 0.0,
        followYaw: Math.PI * 0.5,
        phraseLabel: 'Waltz Rise & Glide',
        leadExpression: 'romantic',
        followExpression: 'happy',
      },
      {
        t: 0.62,
        leadX: 0.18,
        leadZ: -0.28,
        leadYaw: Math.PI * 1.82,
        followX: -0.28,
        followZ: -0.26,
        followYaw: Math.PI * 0.14,
        phraseLabel: 'Promenade Open Sweep',
        leadExpression: 'happy',
        followExpression: 'happy',
        highlightBurst: 'gold_heart',
      },
      {
        t: 0.78,
        leadX: -0.04,
        leadZ: -0.27,
        leadYaw: Math.PI * 2.02,
        followX: 0.04,
        followZ: 0.27,
        followYaw: Math.PI,
        phraseLabel: 'Close-Embrace Sway',
        leadExpression: 'romantic',
        followExpression: 'shy',
      },
      {
        t: 0.9,
        leadX: -0.23,
        leadZ: -0.14,
        leadYaw: Math.PI * 2.32,
        followX: 0.23,
        followZ: 0.14,
        followYaw: Math.PI * 1.32,
        phraseLabel: 'Close-Embrace Sway',
        leadExpression: 'romantic',
        followExpression: 'romantic',
      },
      {
        t: 1.0,
        leadX: -0.27,
        leadZ: 0.0,
        leadYaw: Math.PI * 2.5,
        followX: 0.27,
        followZ: 0.0,
        followYaw: Math.PI * 1.5,
        phraseLabel: 'Closed-Hold Invitation',
        leadExpression: 'romantic',
        followExpression: 'happy',
      },
    ],
    poseFrames: [
      {
        t: 0.0,
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.02,
          torsoX: 0.09,
          headX: 0.1,
          lLegX: -0.14,
          rLegX: 0.12,
          lKneeX: 0.18,
          rKneeX: 0.12,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.02,
          torsoX: -0.04,
          headX: -0.04,
          lLegX: 0.14,
          rLegX: -0.12,
          lKneeX: 0.14,
          rKneeX: 0.18,
        }),
      },
      {
        t: 0.16,
        // Beat 1->2 Waltz Rise! Weight transfers forward, pelvis rises, right sway opens
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.045,
          pelvisRotZ: -0.05,
          torsoY: 0.14,
          torsoZ: -0.1,
          headZ: -0.08,
          lLegX: 0.34,
          lLegZ: -0.1,
          rLegX: -0.26,
          lKneeX: 0.08,
          rKneeX: 0.22,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.048,
          pelvisRotZ: 0.06,
          torsoY: -0.14,
          torsoZ: 0.13,
          torsoX: -0.09,
          headZ: 0.14,
          lLegX: -0.32,
          rLegX: 0.28,
          rLegZ: 0.1,
          lKneeX: 0.2,
          rKneeX: 0.08,
        }),
      },
      {
        t: 0.32,
        // Lowering soft knee bend on beat 3, counter-sway to the left
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.04,
          pelvisRotZ: 0.06,
          torsoY: -0.12,
          torsoZ: 0.11,
          headZ: 0.08,
          lLegX: -0.28,
          rLegX: 0.32,
          rLegZ: 0.12,
          lKneeX: 0.28,
          rKneeX: 0.16,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.038,
          pelvisRotZ: -0.06,
          torsoY: 0.12,
          torsoZ: -0.12,
          headZ: -0.06,
          lLegX: 0.3,
          lLegZ: -0.12,
          rLegX: -0.28,
          lKneeX: 0.16,
          rKneeX: 0.28,
        }),
      },
      {
        t: 0.48,
        // Sweeping Waltz Peak Rise on 180-deg turn!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.055,
          torsoY: 0.16,
          torsoZ: -0.12,
          lArmX: -1.32,
          lArmZ: -0.64,
          lElbowX: -0.84,
          lLegX: 0.3,
          rLegX: -0.24,
          lKneeX: 0.06,
          rKneeX: 0.16,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.058,
          torsoX: -0.11,
          torsoY: -0.16,
          torsoZ: 0.15,
          rArmX: -1.32,
          rArmZ: 0.64,
          rElbowX: -0.84,
          headZ: 0.18,
          lLegX: -0.28,
          rLegX: 0.26,
          lKneeX: 0.16,
          rKneeX: 0.06,
        }),
      },
      {
        t: 0.62,
        // PROMENADE OPEN SWEEP: both turn heads proudly outward in V-promenade!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.03,
          torsoY: -0.26,
          torsoZ: -0.08,
          headY: -0.42,
          headX: -0.06,
          lArmX: -1.36,
          lArmZ: -0.78,
          lElbowX: -0.48,
          rArmX: -0.82,
          rElbowX: -0.72,
          lLegX: 0.38,
          rLegX: -0.32,
          lKneeX: 0.12,
          rKneeX: 0.16,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.032,
          torsoX: -0.08,
          torsoY: 0.3,
          torsoZ: 0.1,
          headY: 0.44,
          headX: -0.08,
          headZ: 0.12,
          rArmX: -1.36,
          rArmZ: 0.78,
          rElbowX: -0.48,
          lArmX: -0.95,
          lElbowX: -0.68,
          lLegX: -0.34,
          rLegX: 0.38,
          lKneeX: 0.18,
          rKneeX: 0.1,
        }),
      },
      {
        t: 0.8,
        // Tender Close-Embrace Sway returning cheek-to-cheek
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.02,
          torsoX: 0.08,
          torsoZ: 0.1,
          headY: 0.12,
          headZ: 0.1,
          rArmX: -0.95,
          rElbowX: -1.04,
          rElbowZ: -0.62,
          lLegX: -0.14,
          rLegX: 0.18,
          lKneeX: 0.16,
          rKneeX: 0.14,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.02,
          torsoX: 0.04,
          torsoZ: -0.1,
          headY: -0.14,
          headZ: -0.12,
          lArmX: -1.16,
          lElbowX: -0.98,
          lElbowZ: 0.56,
          lLegX: 0.18,
          rLegX: -0.14,
          lKneeX: 0.14,
          rKneeX: 0.16,
        }),
      },
      {
        t: 1.0,
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.02,
          torsoX: 0.09,
          headX: 0.1,
          lLegX: -0.14,
          rLegX: 0.12,
          lKneeX: 0.18,
          rKneeX: 0.12,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.02,
          torsoX: -0.04,
          headX: -0.04,
          lLegX: 0.14,
          rLegX: -0.12,
          lKneeX: 0.14,
          rKneeX: 0.18,
        }),
      },
    ],
  },

  // 2. UNDERARM TWIRL & CATCH (10.5s · Full 360° Pirouette Under Lead's Raised Hand!)
  ballroom_twirl: {
    id: 'ballroom_twirl',
    activityId: 'ballroom_twirl',
    name: 'Underarm Twirl & Catch',
    shortLabel: 'Twirl',
    subtitle: 'Lead raises an arch while Girlfriend executes a graceful 360° pirouette & waist catch',
    durationSec: 10.5,
    floorFrames: [
      {
        t: 0.0,
        leadX: -0.27,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.27,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Ballroom Arch Preparation',
        leadExpression: 'happy',
        followExpression: 'happy',
      },
      {
        t: 0.2,
        leadX: -0.32,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.38,
        followZ: 0.04,
        followYaw: -Math.PI / 2 + 0.35,
        phraseLabel: 'Arch Lift & Step-Out',
        leadExpression: 'happy',
        followExpression: 'happy',
      },
      {
        t: 0.36,
        leadX: -0.32,
        leadZ: 0.02,
        leadYaw: Math.PI / 2 - 0.1,
        followX: 0.44,
        followZ: 0.18,
        followYaw: -Math.PI / 2 + Math.PI * 0.72,
        phraseLabel: '360° Underarm Pirouette',
        leadExpression: 'romantic',
        followExpression: 'happy',
        highlightBurst: 'gold_heart',
      },
      {
        t: 0.52,
        leadX: -0.3,
        leadZ: 0.02,
        leadYaw: Math.PI / 2,
        followX: 0.42,
        followZ: -0.12,
        followYaw: -Math.PI / 2 + Math.PI * 1.48,
        phraseLabel: '360° Underarm Pirouette',
        leadExpression: 'happy',
        followExpression: 'happy',
      },
      {
        t: 0.68,
        leadX: -0.26,
        leadZ: 0.0,
        leadYaw: Math.PI / 2 + 0.12,
        followX: 0.26,
        followZ: -0.02,
        followYaw: -Math.PI / 2 + Math.PI * 2.0,
        phraseLabel: 'Sweeping Waist Catch',
        leadExpression: 'romantic',
        followExpression: 'shy',
        highlightBurst: 'heart',
      },
      {
        t: 0.86,
        leadX: -0.22,
        leadZ: 0.12,
        leadYaw: Math.PI / 2 + 0.42,
        followX: 0.22,
        followZ: -0.12,
        followYaw: -Math.PI / 2 + Math.PI * 2.0 + 0.42,
        phraseLabel: 'Cheek-to-Cheek Sway',
        leadExpression: 'romantic',
        followExpression: 'romantic',
      },
      {
        t: 1.0,
        leadX: -0.27,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.27,
        followZ: 0.0,
        followYaw: -Math.PI / 2 + Math.PI * 2.0,
        phraseLabel: 'Ballroom Arch Preparation',
        leadExpression: 'happy',
        followExpression: 'happy',
      },
    ],
    poseFrames: [
      {
        t: 0.0,
        lead: mergePose(LEAD_CLOSED_HOLD, { pelvisYOffset: 0 }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, { pelvisYOffset: 0 }),
      },
      {
        t: 0.2,
        // Lead lifts left arm high into an overhead ballroom arch; right arm opens cleanly!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.025,
          torsoY: -0.14,
          torsoZ: -0.08,
          lArmX: -2.42,
          lArmZ: 0.28, // cos(-2.42) < 0 -> +Z reaches slightly outward-left overhead!
          lElbowX: -0.45,
          lElbowZ: 0.18,
          rArmX: -0.32,
          rArmZ: 0.28,
          rElbowX: -0.42,
          rElbowZ: 0,
          lLegX: -0.18,
          rLegX: 0.2,
          lKneeX: 0.16,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.035,
          torsoY: 0.18,
          torsoZ: 0.08,
          rArmX: -2.48,
          rArmZ: -0.26, // Raised overhead clasping Lead's hand for spin pivot!
          rElbowX: -0.35,
          lArmX: -0.65,
          lArmZ: -0.62, // Free arm gracefully extended outward like a dancer!
          lElbowX: -0.22,
          lLegX: 0.24,
          rLegX: -0.2,
          lKneeX: 0.12,
        }),
      },
      {
        t: 0.44,
        // Mid-pirouette: Girlfriend spins on toe with lifted knee & flowing extended arm while Lead admires her!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.03,
          torsoY: 0.12,
          torsoZ: 0.06,
          headY: 0.16,
          headX: -0.08,
          lArmX: -2.55,
          lArmZ: 0.18,
          lElbowX: -0.38,
          rArmX: -0.58,
          rArmZ: 0.34,
          rElbowX: -0.55,
          lLegX: 0.14,
          rLegX: -0.14,
          rKneeX: 0.14,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.062, // Relevé rise during spin!
          pelvisRotZ: 0.08,
          torsoX: -0.07,
          torsoZ: 0.14,
          headZ: 0.14,
          rArmX: -2.62,
          rArmZ: -0.16,
          rElbowX: -0.28,
          lArmX: -1.05,
          lArmZ: -0.88, // Balletic outward flourish!
          lElbowX: -0.18,
          lLegX: -0.28,
          lKneeX: 0.62, // Classic passé / pirouette lifted foot!
          rLegX: 0.06,
          rKneeX: 0.04,
        }),
      },
      {
        t: 0.68,
        // Dramatic waist catch-in! Soft cushioned knee bounce as she glides into his arms
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.045,
          torsoX: 0.12,
          torsoZ: -0.1,
          headX: 0.08,
          headZ: -0.08,
          lArmX: -1.24,
          lArmZ: -0.56,
          lElbowX: -0.88,
          rArmX: -0.96,
          rArmZ: 0.24,
          rElbowX: -1.08,
          rElbowZ: -0.62,
          lLegX: -0.26,
          rLegX: 0.26,
          lKneeX: 0.34,
          rKneeX: 0.22,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.04,
          torsoX: -0.14,
          torsoZ: 0.14,
          headX: -0.1,
          headZ: 0.18,
          rArmX: -1.24,
          rArmZ: 0.56,
          rElbowX: -0.88,
          lArmX: -1.16,
          lElbowX: -0.94,
          lElbowZ: 0.52,
          lLegX: 0.24,
          rLegX: -0.26,
          lKneeX: 0.22,
          rKneeX: 0.32,
        }),
      },
      {
        t: 0.86,
        // Tender Cheek-to-Cheek Sway
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.015,
          torsoZ: 0.1,
          headZ: 0.12,
          lLegX: 0.16,
          rLegX: -0.14,
          lKneeX: 0.1,
          rKneeX: 0.14,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.015,
          torsoZ: -0.1,
          headZ: -0.12,
          lLegX: -0.14,
          rLegX: 0.16,
          lKneeX: 0.14,
          rKneeX: 0.1,
        }),
      },
      {
        t: 1.0,
        lead: mergePose(LEAD_CLOSED_HOLD, { pelvisYOffset: 0 }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, { pelvisYOffset: 0 }),
      },
    ],
  },

  // 3. PARISIAN MIDNIGHT TANGO (11.0s · Sharp Stalk, Promenade Head-Snap Corte, Ochos & Tango Dip!)
  ballroom_tango: {
    id: 'ballroom_tango',
    activityId: 'ballroom_tango',
    name: 'Parisian Midnight Tango',
    shortLabel: 'Tango',
    subtitle: 'Passionate stalk strides, crisp head-snap promenade corte & dramatic tango dip',
    durationSec: 11.0,
    floorFrames: [
      {
        t: 0.0,
        leadX: -0.35,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.19,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Tango Closed-Frame Stalk',
        leadExpression: 'romantic',
        followExpression: 'romantic',
      },
      {
        t: 0.24,
        leadX: 0.08,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.62,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Tango Closed-Frame Stalk',
        leadExpression: 'romantic',
        followExpression: 'shy',
      },
      {
        t: 0.42,
        leadX: 0.12,
        leadZ: -0.12,
        leadYaw: Math.PI / 2 + 0.52,
        followX: 0.42,
        followZ: 0.24,
        followYaw: -Math.PI / 2 - 0.52,
        phraseLabel: 'Sharp Promenade Corte',
        leadExpression: 'shocked',
        followExpression: 'romantic',
        highlightBurst: 'gold_heart',
      },
      {
        t: 0.64,
        leadX: -0.18,
        leadZ: 0.1,
        leadYaw: Math.PI / 2 - 0.35,
        followX: 0.32,
        followZ: -0.14,
        followYaw: -Math.PI / 2 + 0.45,
        phraseLabel: 'Syncopated Ochos Sweep',
        leadExpression: 'romantic',
        followExpression: 'happy',
      },
      {
        t: 0.84,
        leadX: -0.26,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.24,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Dramatic Tango Dip Hold',
        leadExpression: 'romantic',
        followExpression: 'shy',
        highlightBurst: 'heart',
      },
      {
        t: 1.0,
        leadX: -0.35,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.19,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Tango Closed-Frame Stalk',
        leadExpression: 'romantic',
        followExpression: 'romantic',
      },
    ],
    poseFrames: [
      {
        t: 0.0,
        // Low intense Tango stance (bent knees, strong upper frame)
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.06,
          torsoX: 0.14,
          lArmX: -1.32,
          lArmZ: -0.68,
          lElbowX: -0.68,
          lLegX: 0.44,
          rLegX: -0.36,
          lKneeX: 0.36,
          rKneeX: 0.24,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.06,
          torsoX: -0.08,
          rArmX: -1.32,
          rArmZ: 0.68,
          rElbowX: -0.68,
          lLegX: -0.42,
          rLegX: 0.36,
          lKneeX: 0.24,
          rKneeX: 0.36,
        }),
      },
      {
        t: 0.22,
        // Powerful second stalk stride
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.075,
          torsoX: 0.16,
          torsoY: -0.12,
          lArmX: -1.34,
          lArmZ: -0.66,
          lElbowX: -0.65,
          lLegX: -0.4,
          rLegX: 0.46,
          lKneeX: 0.26,
          rKneeX: 0.38,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.075,
          torsoX: -0.1,
          torsoY: 0.14,
          rArmX: -1.34,
          rArmZ: 0.66,
          rElbowX: -0.65,
          lLegX: 0.44,
          rLegX: -0.38,
          lKneeX: 0.38,
          rKneeX: 0.26,
        }),
      },
      {
        t: 0.42,
        // SHARP HEAD-SNAP PROMENADE CORTE! Crisp theatrical head flicks!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.09,
          torsoX: 0.08,
          torsoY: -0.34,
          torsoZ: -0.14,
          headY: -0.68,
          headZ: -0.1,
          lArmX: -1.48,
          lArmZ: -0.86,
          lElbowX: -0.34,
          rArmX: -0.92,
          rElbowX: -0.96,
          lLegX: 0.48,
          rLegX: -0.42,
          lKneeX: 0.46,
          rKneeX: 0.16,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.085,
          torsoX: -0.14,
          torsoY: 0.38,
          torsoZ: 0.18,
          headY: 0.72,
          headZ: 0.14,
          rArmX: -1.48,
          rArmZ: 0.86,
          rElbowX: -0.34,
          lArmX: -1.12,
          lElbowX: -0.82,
          lLegX: -0.44,
          rLegX: 0.48,
          lKneeX: 0.18,
          rKneeX: 0.44,
        }),
      },
      {
        t: 0.64,
        // Syncopated Ochos with flared inner leg flick!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.05,
          torsoY: 0.28,
          torsoZ: 0.12,
          headY: 0.35,
          lLegX: -0.26,
          lLegZ: -0.18,
          rLegX: 0.34,
          lKneeX: 0.24,
          rKneeX: 0.22,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.04,
          pelvisRotZ: -0.12,
          torsoY: -0.32,
          torsoZ: -0.14,
          headY: -0.36,
          lLegX: 0.56, // Dramatic Tango leg flick (gancho/ocho)!
          lLegZ: -0.22,
          lKneeX: 0.42,
          rLegX: -0.18,
          rKneeX: 0.22,
        }),
      },
      {
        t: 0.84,
        // Dramatic Tango Dip Hold (lower lunge, fierce head turn!)
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.13,
          torsoX: 0.28,
          torsoZ: -0.08,
          headX: 0.2,
          headY: 0.08,
          rArmX: -1.15,
          rElbowX: -1.12,
          rElbowZ: -0.58,
          lArmX: -1.4,
          lArmZ: -0.52,
          lElbowX: -0.6,
          lLegX: -0.46,
          lKneeX: 0.56,
          rLegX: 0.44,
          rKneeX: 0.24,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.14,
          pelvisRotX: -0.34,
          torsoX: -0.3,
          torsoZ: 0.12,
          headX: -0.16,
          headY: 0.38,
          headZ: 0.22,
          rArmX: -1.42,
          rArmZ: 0.65,
          rElbowX: -0.42,
          lArmX: -1.45,
          lElbowX: -0.78,
          lLegX: -0.18,
          rLegX: 0.62,
          rKneeX: 0.72,
        }),
      },
      {
        t: 1.0,
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.06,
          torsoX: 0.14,
          lArmX: -1.32,
          lArmZ: -0.68,
          lElbowX: -0.68,
          lLegX: 0.44,
          rLegX: -0.36,
          lKneeX: 0.36,
          rKneeX: 0.24,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.06,
          torsoX: -0.08,
          rArmX: -1.32,
          rArmZ: 0.68,
          rElbowX: -0.68,
          lLegX: -0.42,
          rLegX: 0.36,
          lKneeX: 0.24,
          rKneeX: 0.36,
        }),
      },
    ],
  },

  // 4. GRAND WEDDING FINALE & DIP (10.5s · Spin Preparation -> Deep Supported Dip -> Forehead Lift-Up!)
  ballroom_dip: {
    id: 'ballroom_dip',
    activityId: 'romantic_dip',
    name: 'Wedding Finale & Dip',
    shortLabel: 'Dip',
    subtitle: 'Sweeping half-spin entry into a deep storybook wedding dip and tender lift-up',
    durationSec: 10.5,
    floorFrames: [
      {
        t: 0.0,
        leadX: -0.28,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.28,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Sweeping Waltz Entry',
        leadExpression: 'romantic',
        followExpression: 'happy',
      },
      {
        t: 0.24,
        leadX: -0.16,
        leadZ: 0.22,
        leadYaw: Math.PI * 0.78,
        followX: 0.18,
        followZ: -0.24,
        followYaw: -Math.PI * 0.22,
        phraseLabel: 'Half-Spin Presentation',
        leadExpression: 'happy',
        followExpression: 'happy',
      },
      {
        t: 0.46,
        leadX: -0.25,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.28,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Deep Wedding Arch Dip',
        leadExpression: 'romantic',
        followExpression: 'happy',
        highlightBurst: 'gold_heart',
      },
      {
        t: 0.72,
        leadX: -0.25,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.28,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Deep Wedding Arch Dip',
        leadExpression: 'romantic',
        followExpression: 'romantic',
        highlightBurst: 'gold_heart',
      },
      {
        t: 0.88,
        leadX: -0.21,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.21,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Tender Lift-Up & Forehead Touch',
        leadExpression: 'romantic',
        followExpression: 'shy',
        highlightBurst: 'heart',
      },
      {
        t: 1.0,
        leadX: -0.28,
        leadZ: 0.0,
        leadYaw: Math.PI / 2,
        followX: 0.28,
        followZ: 0.0,
        followYaw: -Math.PI / 2,
        phraseLabel: 'Sweeping Waltz Entry',
        leadExpression: 'romantic',
        followExpression: 'happy',
      },
    ],
    poseFrames: [
      {
        t: 0.0,
        lead: mergePose(LEAD_CLOSED_HOLD, { pelvisYOffset: 0.01 }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, { pelvisYOffset: 0.01 }),
      },
      {
        t: 0.24,
        // Sweeping preparatory rise & flourish before the dip!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.05,
          torsoY: 0.2,
          torsoZ: -0.1,
          lArmX: -1.42,
          lArmZ: -0.72,
          lElbowX: -0.62,
          lLegX: 0.32,
          rLegX: -0.26,
          lKneeX: 0.1,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.055,
          torsoY: -0.22,
          torsoZ: 0.14,
          rArmX: -1.42,
          rArmZ: 0.72,
          rElbowX: -0.62,
          lLegX: -0.3,
          rLegX: 0.3,
          rKneeX: 0.1,
        }),
      },
      {
        t: 0.5,
        // DEEP WEDDING ARCH DIP — Boyfriend deep knee lunge cradling her back; Girlfriend grand back arch + lifted leg!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.16,
          torsoX: 0.36,
          torsoZ: -0.06,
          headX: 0.26,
          headY: 0,
          lArmX: -1.32,
          lArmZ: -0.34,
          lElbowX: -0.82,
          rArmX: -1.24,
          rArmZ: 0.14,
          rElbowX: -1.16,
          rElbowZ: -0.58,
          lLegX: -0.5,
          lKneeX: 0.62,
          rLegX: 0.46,
          rKneeX: 0.24,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.18,
          pelvisRotX: -0.44,
          torsoX: -0.38,
          torsoZ: 0.1,
          headX: -0.22,
          headZ: 0.16,
          lArmX: -1.58,
          lArmZ: -0.14,
          lElbowX: -0.88,
          lElbowZ: 0.48,
          rArmX: -0.82,
          rArmZ: 0.92, // Free arm sweeps gracefully outward in classic wedding dip!
          rElbowX: -0.24,
          lLegX: -0.14,
          lKneeX: 0.12,
          rLegX: 0.66, // Extended lifted leg flourish!
          rKneeX: 0.68,
        }),
      },
      {
        t: 0.72,
        // Romantic held dip breath (subtle sway while gazing into each other's eyes!)
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: -0.15,
          torsoX: 0.34,
          torsoZ: 0.04,
          headX: 0.25,
          lArmX: -1.3,
          lArmZ: -0.32,
          lElbowX: -0.8,
          rArmX: -1.22,
          rArmZ: 0.14,
          rElbowX: -1.14,
          rElbowZ: -0.58,
          lLegX: -0.48,
          lKneeX: 0.6,
          rLegX: 0.44,
          rKneeX: 0.24,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: -0.17,
          pelvisRotX: -0.42,
          torsoX: -0.35,
          torsoZ: 0.14,
          headX: -0.2,
          headZ: 0.2,
          lArmX: -1.55,
          lArmZ: -0.14,
          lElbowX: -0.88,
          lElbowZ: 0.48,
          rArmX: -0.78,
          rArmZ: 0.96,
          rElbowX: -0.22,
          lLegX: -0.14,
          lKneeX: 0.12,
          rLegX: 0.64,
          rKneeX: 0.66,
        }),
      },
      {
        t: 0.88,
        // Tender Lift-Up & Forehead Touch!
        lead: mergePose(LEAD_CLOSED_HOLD, {
          pelvisYOffset: 0.01,
          torsoX: 0.14,
          headX: 0.16,
          headY: 0,
          lArmX: -1.08,
          lArmZ: -0.22,
          lElbowX: -0.95,
          rArmX: -1.08,
          rArmZ: 0.22,
          rElbowX: -0.95,
          rElbowZ: -0.45,
          lLegX: -0.08,
          rLegX: 0.08,
        }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, {
          pelvisYOffset: 0.0,
          torsoX: 0.06,
          headX: -0.12,
          headY: 0,
          headZ: 0.08,
          lArmX: -1.24,
          lArmZ: -0.18,
          lElbowX: -0.95,
          lElbowZ: 0.45,
          rArmX: -1.24,
          rArmZ: 0.18,
          rElbowX: -0.95,
          rElbowZ: -0.45,
          lLegX: 0.08,
          rLegX: -0.08,
        }),
      },
      {
        t: 1.0,
        lead: mergePose(LEAD_CLOSED_HOLD, { pelvisYOffset: 0.01 }),
        follow: mergePose(FOLLOW_CLOSED_HOLD, { pelvisYOffset: 0.01 }),
      },
    ],
  },
};

export const BALLROOM_SEQUENCE_LIST: readonly BallroomSequenceDef[] = [
  BALLROOM_SEQUENCES.ballroom_waltz,
  BALLROOM_SEQUENCES.ballroom_twirl,
  BALLROOM_SEQUENCES.ballroom_tango,
  BALLROOM_SEQUENCES.ballroom_dip,
];

export function activityToBallroomSequence(activity: CoupleActivityType): BallroomSequenceId | null {
  switch (activity) {
    case 'dance':
      return 'ballroom_waltz';
    case 'ballroom_twirl':
      return 'ballroom_twirl';
    case 'ballroom_tango':
      return 'ballroom_tango';
    case 'romantic_dip':
      return 'ballroom_dip';
    default:
      return null;
  }
}

/**
 * Smooth Catmull-Rom / cubic Hermite interpolation over 4 samples (p0, p1, p2, p3)
 * with local segment fraction u in [0, 1]. Eliminates robotic linear corners.
 */
function catmullRom(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

function resolveFullPose(partial: Partial<BallroomJointPose>): BallroomJointPose {
  return { ...NEUTRAL_BALLROOM_POSE, ...partial };
}

/**
 * Samples the motion-captured Ballroom joint pose for Lead (BOYFRIEND) or Follow (GIRLFRIEND)
 * at any playback timestamp `timeSec` using smooth cubic Catmull-Rom spline interpolation.
 */
export function sampleBallroomPose(
  sequenceId: BallroomSequenceId,
  timeSec: number,
  role: PlayerRole,
): BallroomJointPose {
  const seq = BALLROOM_SEQUENCES[sequenceId];
  const frames = seq.poseFrames;
  const safeTime = Number.isFinite(timeSec) ? Math.max(0, timeSec) : 0;
  const normT = (safeTime % seq.durationSec) / seq.durationSec;

  // Locate bounding segment [i, i + 1]
  let idx = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (normT >= frames[i].t && normT <= frames[i + 1].t) {
      idx = i;
      break;
    }
  }

  const f1 = frames[idx];
  const f2 = frames[Math.min(idx + 1, frames.length - 1)];
  const span = Math.max(1e-5, f2.t - f1.t);
  const u = Math.max(0, Math.min(1, (normT - f1.t) / span));

  const f0 = frames[Math.max(0, idx - 1)];
  const f3 = frames[Math.min(frames.length - 1, idx + 2)];

  const track = role === 'BOYFRIEND' ? 'lead' : 'follow';
  const p0 = resolveFullPose(f0[track]);
  const p1 = resolveFullPose(f1[track]);
  const p2 = resolveFullPose(f2[track]);
  const p3 = resolveFullPose(f3[track]);

  const out: BallroomJointPose = { ...NEUTRAL_BALLROOM_POSE };
  for (let k = 0; k < POSE_KEYS.length; k++) {
    const key = POSE_KEYS[k];
    out[key] = catmullRom(p0[key], p1[key], p2[key], p3[key], u);
  }
  return out;
}

export interface SampledBallroomFloor {
  leadX: number;
  leadZ: number;
  leadYaw: number;
  followX: number;
  followZ: number;
  followYaw: number;
  phraseLabel: string;
  leadExpression: FacialExpression;
  followExpression: FacialExpression;
  highlightBurst: 'gold_heart' | 'heart' | null;
  progress: number;
}

/**
 * Samples the synchronized world-relative floor trajectory for both Lead and Follow
 * dancers at `timeSec` so turns, promenades, pirouettes, and dips stay physically aligned.
 */
export function sampleBallroomTrajectories(
  sequenceId: BallroomSequenceId,
  timeSec: number,
): SampledBallroomFloor {
  const seq = BALLROOM_SEQUENCES[sequenceId];
  const frames = seq.floorFrames;
  const safeTime = Number.isFinite(timeSec) ? Math.max(0, timeSec) : 0;
  const normT = (safeTime % seq.durationSec) / seq.durationSec;

  let idx = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (normT >= frames[i].t && normT <= frames[i + 1].t) {
      idx = i;
      break;
    }
  }

  const f1 = frames[idx];
  const f2 = frames[Math.min(idx + 1, frames.length - 1)];
  const f0 = frames[Math.max(0, idx - 1)];
  const f3 = frames[Math.min(frames.length - 1, idx + 2)];
  const span = Math.max(1e-5, f2.t - f1.t);
  const u = Math.max(0, Math.min(1, (normT - f1.t) / span));

  // Smooth Hermite ease for yaw angles to avoid Catmull-Rom overshoot on 2pi pirouettes
  const smoothU = u * u * (3 - 2 * u);

  return {
    leadX: catmullRom(f0.leadX, f1.leadX, f2.leadX, f3.leadX, u),
    leadZ: catmullRom(f0.leadZ, f1.leadZ, f2.leadZ, f3.leadZ, u),
    leadYaw: f1.leadYaw + (f2.leadYaw - f1.leadYaw) * smoothU,
    followX: catmullRom(f0.followX, f1.followX, f2.followX, f3.followX, u),
    followZ: catmullRom(f0.followZ, f1.followZ, f2.followZ, f3.followZ, u),
    followYaw: f1.followYaw + (f2.followYaw - f1.followYaw) * smoothU,
    phraseLabel: f1.phraseLabel,
    leadExpression: f1.leadExpression,
    followExpression: f1.followExpression,
    highlightBurst: f1.highlightBurst ?? null,
    progress: normT,
  };
}
