/**
 * Thermal-state machine skeleton for Geno's counter-UAS / SIGINT concept.
 *
 * Instead of tracking drone position via shaders or geometry, this machine
 * monitors the drone's thermal and RF emission signature. Heat is the only
 * signal that cannot be faked by skin or costume.
 *
 * Each flight behavior is a thermal state with a counter-angle / response
 * vector. Transitions fire on threshold crossings in the heat signature.
 * Real flight blurs states within a single thermal frame, so the model
 * must learn transition zones, not only steady states.
 *
 * TODO(simulation-to-IR pairing pipeline):
 *   Train and calibrate this evaluator on PairedThermalFrameRecord rows
 *   (simulated Gerber/KiCad maps next to real IR captures). Scaffold
 *   thresholds below are placeholders until that dataset exists.
 *
 * TODO(public-paper vs private-weights split):
 *   The state list, transition-zone idea, and counter-angle dispatch
 *   shape are public math. Learned thresholds, soft-weight models,
 *   trained weights, sensor fusion, and the integration layer stay
 *   private behind an API or an air-gapped box.
 */

import type { PropWashFingerprint } from './schema';

/** Flight / emission behaviors observed as thermal states. */
export enum ThermalState {
  /** Steady thermal halo. */
  HOVER = 'HOVER',
  /** Forward flight: stretched thermal streak. */
  STREAK = 'STREAK',
  /** Rising heat bloom. */
  ASCEND = 'ASCEND',
  /** Cold spot where mass/heat drops. */
  DESCEND = 'DESCEND',
  /** Sudden cold spot after a payload release. */
  PAYLOAD_DROP = 'PAYLOAD_DROP',
  /** Pulse in the heat map instead of a steady glow (emitter duty-cycle change). */
  JAM_SPOOF = 'JAM_SPOOF',
}

/**
 * One thermal (and optional RF / prop-wash) observation of a target.
 * Field units are scaffold units until the pairing pipeline calibrates them.
 */
export interface ThermalSignatureObservation {
  timestampMs: number;
  /** Mean apparent temperature of the airframe halo, Celsius. */
  haloMeanC: number;
  /** Peak apparent temperature in the frame, Celsius. */
  peakC: number;
  /**
   * Spatial stretch of the heat blob.
   * ~1 is a circular halo (HOVER); larger values are a streak (STREAK).
   */
  stretchRatio: number;
  /**
   * Vertical velocity of the heat-mass centroid.
   * Positive is rising (ASCEND); negative is falling (DESCEND).
   */
  verticalHeatVelocity: number;
  /**
   * Frame-to-frame change in integrated heat.
   * A large negative jump is the PAYLOAD_DROP / DESCEND cold-spot cue.
   */
  integratedHeatDelta: number;
  /**
   * Pulse metric for the heat map.
   * Near 0 is a steady glow; higher values indicate duty-cycle pulsing (JAM_SPOOF).
   */
  pulseDutyMetric: number;
  /** Optional RF companion power, dBm. */
  rfPowerDbm?: number;
  /** Optional prop-wash harmonic fingerprint. */
  propWash?: PropWashFingerprint;
}

/**
 * Thresholds that fire state transitions when the heat signature crosses them.
 *
 * PLACEHOLDER / SCAFFOLD DEFAULTS — not calibrated, not flight-tested.
 * TODO(simulation-to-IR pairing pipeline): replace every value from paired
 * simulated/real frames and from labeled transition-zone captures.
 */
export interface TransitionThresholds {
  /** Max halo variation still treated as a steady HOVER halo. */
  hoverHaloStabilityMax: number;
  /** Stretch ratio at or above which the blob is a STREAK. */
  streakStretchMin: number;
  /** Vertical heat velocity at or above which the bloom is ASCEND. */
  ascendVerticalVelocityMin: number;
  /** Vertical heat velocity at or below which the cold-spot drop is DESCEND. */
  descendVerticalVelocityMax: number;
  /** Integrated-heat delta at or below which the event is PAYLOAD_DROP. */
  payloadDropHeatDeltaMax: number;
  /** Pulse-duty metric at or above which the glow is treated as JAM_SPOOF. */
  jamSpoofPulseDutyMin: number;
}

/**
 * PLACEHOLDER / SCAFFOLD DEFAULTS.
 * These numbers exist so the evaluator can run; they are not measurements.
 */
export const SCAFFOLD_TRANSITION_THRESHOLDS: TransitionThresholds = {
  hoverHaloStabilityMax: 0.15,
  streakStretchMin: 1.35,
  ascendVerticalVelocityMin: 0.4,
  descendVerticalVelocityMax: -0.4,
  payloadDropHeatDeltaMax: -0.25,
  jamSpoofPulseDutyMin: 0.35,
};

/** Soft membership of one frame across every thermal state. Weights should sum to ~1. */
export type SoftStateWeights = { readonly [S in ThermalState]: number };

/**
 * Blurred transition-zone representation for a real thermal frame.
 * A single frame can sit between two (or more) behaviors; the machine
 * records that blur instead of forcing a hard label.
 */
export interface TransitionZoneMetadata {
  /** True when the frame is inside a learned transition band, not a steady state. */
  blurred: boolean;
  fromState: ThermalState | null;
  toState: ThermalState | null;
  weights: SoftStateWeights;
  /** Progress through the transition band, 0 at the origin state and 1 at the destination. */
  zoneProgress: number;
}

/**
 * Counter-angle / response vector for a thermal state.
 * Axes are scaffold placeholders until effectors and SIGINT responses are bound.
 */
export interface CounterAngleVector {
  azimuthDeg: number;
  elevationDeg: number;
  /** Optional RF notch associated with the response. */
  rfNotchHz?: number;
  /** How strongly the thermal cue should drive the response, 0..1. */
  thermalCueWeight: number;
  notes: string;
}

/** Handler that maps an observation + transition zone to a counter-angle. */
export type CounterAngleHandler = (
  observation: ThermalSignatureObservation,
  zone: TransitionZoneMetadata,
) => CounterAngleVector;

/** One stub (later: real) counter-angle handler per thermal state. */
export type CounterAngleHandlerMap = {
  readonly [S in ThermalState]: CounterAngleHandler;
};

function stubCounterAngle(
  state: ThermalState,
  observation: ThermalSignatureObservation,
  zone: TransitionZoneMetadata,
): CounterAngleVector {
  const blurNote = zone.blurred
    ? `transition-zone blur ${zone.fromState ?? 'none'} -> ${zone.toState ?? 'none'}`
    : 'steady-state frame';
  return {
    azimuthDeg: 0,
    elevationDeg: 0,
    thermalCueWeight: zone.weights[state],
    notes: `TODO: bind ${state} counter-angle. peakC=${observation.peakC}; ${blurNote}`,
  };
}

/** TODO: replace with the HOVER response (steady halo hold / track). */
export const handleHoverCounterAngle: CounterAngleHandler = (observation, zone) =>
  stubCounterAngle(ThermalState.HOVER, observation, zone);

/** TODO: replace with the STREAK response (lead the stretched thermal streak). */
export const handleStreakCounterAngle: CounterAngleHandler = (observation, zone) =>
  stubCounterAngle(ThermalState.STREAK, observation, zone);

/** TODO: replace with the ASCEND response (follow the rising heat bloom). */
export const handleAscendCounterAngle: CounterAngleHandler = (observation, zone) =>
  stubCounterAngle(ThermalState.ASCEND, observation, zone);

/** TODO: replace with the DESCEND response (track the cold-spot mass/heat drop). */
export const handleDescendCounterAngle: CounterAngleHandler = (observation, zone) =>
  stubCounterAngle(ThermalState.DESCEND, observation, zone);

/** TODO: replace with the PAYLOAD_DROP response (sudden cold-spot event). */
export const handlePayloadDropCounterAngle: CounterAngleHandler = (observation, zone) =>
  stubCounterAngle(ThermalState.PAYLOAD_DROP, observation, zone);

/** TODO: replace with the JAM_SPOOF response (emitter duty-cycle pulse). */
export const handleJamSpoofCounterAngle: CounterAngleHandler = (observation, zone) =>
  stubCounterAngle(ThermalState.JAM_SPOOF, observation, zone);

/** Stub counter-angle dispatch table covering every ThermalState. */
export const SCAFFOLD_COUNTER_ANGLE_HANDLERS: CounterAngleHandlerMap = {
  [ThermalState.HOVER]: handleHoverCounterAngle,
  [ThermalState.STREAK]: handleStreakCounterAngle,
  [ThermalState.ASCEND]: handleAscendCounterAngle,
  [ThermalState.DESCEND]: handleDescendCounterAngle,
  [ThermalState.PAYLOAD_DROP]: handlePayloadDropCounterAngle,
  [ThermalState.JAM_SPOOF]: handleJamSpoofCounterAngle,
};

/** Result of one ThermalStateMachine evaluation step. */
export interface ThermalStateEvaluation {
  previousState: ThermalState | null;
  state: ThermalState;
  transitioned: boolean;
  zone: TransitionZoneMetadata;
  counterAngle: CounterAngleVector;
}

const ALL_STATES: readonly ThermalState[] = [
  ThermalState.HOVER,
  ThermalState.STREAK,
  ThermalState.ASCEND,
  ThermalState.DESCEND,
  ThermalState.PAYLOAD_DROP,
  ThermalState.JAM_SPOOF,
];

function emptyWeights(): Record<ThermalState, number> {
  return {
    [ThermalState.HOVER]: 0,
    [ThermalState.STREAK]: 0,
    [ThermalState.ASCEND]: 0,
    [ThermalState.DESCEND]: 0,
    [ThermalState.PAYLOAD_DROP]: 0,
    [ThermalState.JAM_SPOOF]: 0,
  };
}

function hardWeights(state: ThermalState): SoftStateWeights {
  const weights = emptyWeights();
  weights[state] = 1;
  return weights;
}

/**
 * Score how strongly an observation matches each state.
 * PLACEHOLDER scoring — TODO: learn these scores from paired thermal frames.
 */
function scoreStates(
  observation: ThermalSignatureObservation,
  thresholds: TransitionThresholds,
): Record<ThermalState, number> {
  const scores = emptyWeights();

  const haloStability = Math.abs(observation.peakC - observation.haloMeanC);
  scores[ThermalState.HOVER] = Math.max(0, 1 - haloStability / Math.max(thresholds.hoverHaloStabilityMax, 1e-6));
  scores[ThermalState.STREAK] = Math.max(0, observation.stretchRatio - 1);
  scores[ThermalState.ASCEND] = Math.max(0, observation.verticalHeatVelocity);
  scores[ThermalState.DESCEND] = Math.max(0, -observation.verticalHeatVelocity);
  scores[ThermalState.PAYLOAD_DROP] = Math.max(0, -observation.integratedHeatDelta);
  scores[ThermalState.JAM_SPOOF] = Math.max(0, observation.pulseDutyMetric);

  return scores;
}

function normalizeWeights(scores: Record<ThermalState, number>): SoftStateWeights {
  let total = 0;
  for (const state of ALL_STATES) {
    total += scores[state];
  }
  if (total <= 0) {
    return hardWeights(ThermalState.HOVER);
  }
  const weights = emptyWeights();
  for (const state of ALL_STATES) {
    weights[state] = scores[state] / total;
  }
  return weights;
}

function dominantState(weights: SoftStateWeights): ThermalState {
  let best: ThermalState = ThermalState.HOVER;
  let bestWeight = weights[best];
  for (const state of ALL_STATES) {
    if (weights[state] > bestWeight) {
      best = state;
      bestWeight = weights[state];
    }
  }
  return best;
}

/**
 * True when a metric has crossed its threshold relative to the previous sample.
 * Used so transitions fire on crossings, not only on absolute labels.
 */
function crossed(previous: number | undefined, current: number, threshold: number, direction: 'above' | 'below'): boolean {
  if (previous === undefined) {
    return direction === 'above' ? current >= threshold : current <= threshold;
  }
  if (direction === 'above') {
    return previous < threshold && current >= threshold;
  }
  return previous > threshold && current <= threshold;
}

/**
 * Propose a hard state from threshold crossings in the heat signature.
 * PLACEHOLDER logic — TODO: replace with the calibrated transition model.
 */
function proposeStateFromThresholds(
  observation: ThermalSignatureObservation,
  previous: ThermalSignatureObservation | undefined,
  thresholds: TransitionThresholds,
): ThermalState {
  if (
    crossed(previous?.pulseDutyMetric, observation.pulseDutyMetric, thresholds.jamSpoofPulseDutyMin, 'above')
  ) {
    return ThermalState.JAM_SPOOF;
  }
  if (
    crossed(
      previous?.integratedHeatDelta,
      observation.integratedHeatDelta,
      thresholds.payloadDropHeatDeltaMax,
      'below',
    )
  ) {
    return ThermalState.PAYLOAD_DROP;
  }
  if (
    crossed(
      previous?.verticalHeatVelocity,
      observation.verticalHeatVelocity,
      thresholds.ascendVerticalVelocityMin,
      'above',
    )
  ) {
    return ThermalState.ASCEND;
  }
  if (
    crossed(
      previous?.verticalHeatVelocity,
      observation.verticalHeatVelocity,
      thresholds.descendVerticalVelocityMax,
      'below',
    )
  ) {
    return ThermalState.DESCEND;
  }
  if (crossed(previous?.stretchRatio, observation.stretchRatio, thresholds.streakStretchMin, 'above')) {
    return ThermalState.STREAK;
  }

  const haloStability = Math.abs(observation.peakC - observation.haloMeanC);
  if (haloStability <= thresholds.hoverHaloStabilityMax && observation.stretchRatio < thresholds.streakStretchMin) {
    return ThermalState.HOVER;
  }

  return dominantState(normalizeWeights(scoreStates(observation, thresholds)));
}

function buildTransitionZone(
  observation: ThermalSignatureObservation,
  previousState: ThermalState | null,
  proposedState: ThermalState,
  thresholds: TransitionThresholds,
): TransitionZoneMetadata {
  const weights = normalizeWeights(scoreStates(observation, thresholds));
  const top = dominantState(weights);
  const topWeight = weights[top];
  // A frame is blurred when no single state owns a clear majority.
  // TODO: learn this band from real frames that mix behaviors.
  const blurred = topWeight < 0.7 || (previousState !== null && previousState !== proposedState);
  const fromState = blurred ? previousState : proposedState;
  const toState = blurred ? proposedState : proposedState;
  const zoneProgress = blurred ? Math.min(1, Math.max(0, 1 - topWeight)) : 0;

  return {
    blurred,
    fromState,
    toState,
    weights: blurred ? weights : hardWeights(proposedState),
    zoneProgress,
  };
}

/**
 * Skeleton evaluator: threshold-crossing transitions plus stubbed
 * counter-angle dispatch for every ThermalState.
 *
 * TODO(simulation-to-IR pairing pipeline): fit thresholds and soft-weight
 * scoring on PairedThermalFrameRecord data.
 *
 * TODO(public-paper vs private-weights split): keep this class's public
 * math (states, crossings, counter-angle shape) publishable; inject
 * private weights / fusion through a boundary that is not in this file.
 */
export class ThermalStateMachine {
  readonly thresholds: TransitionThresholds;
  readonly handlers: CounterAngleHandlerMap;

  private currentState: ThermalState | null = null;
  private previousObservation: ThermalSignatureObservation | undefined;

  constructor(
    thresholds: TransitionThresholds = SCAFFOLD_TRANSITION_THRESHOLDS,
    handlers: CounterAngleHandlerMap = SCAFFOLD_COUNTER_ANGLE_HANDLERS,
  ) {
    this.thresholds = thresholds;
    this.handlers = handlers;
  }

  get state(): ThermalState | null {
    return this.currentState;
  }

  /**
   * Evaluate one thermal observation.
   * Transitions fire on threshold crossings; blurred frames keep soft weights.
   */
  evaluate(observation: ThermalSignatureObservation): ThermalStateEvaluation {
    const previousState = this.currentState;
    const proposed = proposeStateFromThresholds(observation, this.previousObservation, this.thresholds);
    const zone = buildTransitionZone(observation, previousState, proposed, this.thresholds);
    const nextState = zone.blurred ? dominantState(zone.weights) : proposed;
    const handler = this.handlers[nextState];
    const counterAngle = handler(observation, zone);

    this.previousObservation = observation;
    this.currentState = nextState;

    return {
      previousState,
      state: nextState,
      transitioned: previousState !== null && previousState !== nextState,
      zone,
      counterAngle,
    };
  }

  /** Dispatch the counter-angle handler for a known state without advancing. */
  dispatchCounterAngle(
    state: ThermalState,
    observation: ThermalSignatureObservation,
    zone: TransitionZoneMetadata,
  ): CounterAngleVector {
    return this.handlers[state](observation, zone);
  }

  reset(): void {
    this.currentState = null;
    this.previousObservation = undefined;
  }
}

/**
 * TODO(simulation-to-IR pairing pipeline):
 *   Wire ThermalStateMachine.evaluate to live IR frames and to
 *   PairedThermalFrameRecord replay once the pairing dataset exists.
 *
 * TODO(public-paper vs private-weights split):
 *   Publish ThermalState, TransitionThresholds, TransitionZoneMetadata,
 *   and CounterAngleVector. Load private weights behind an API or
 *   air-gapped box; do not commit them next to this skeleton.
 */
export const STATE_MACHINE_SCAFFOLD_STATUS = {
  pairingPipeline: 'TODO',
  publicPaperVsPrivateWeights: 'TODO',
} as const;
