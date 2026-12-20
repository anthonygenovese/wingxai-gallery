/**
 * Barrel re-export for Geno's thermal-state machine counter-UAS / SIGINT scaffold.
 *
 * TODO(simulation-to-IR pairing pipeline): export the pairing-job entry
 * points here once simulated Gerber/KiCad maps and real IR captures are
 * written as PairedThermalFrameRecord rows.
 *
 * TODO(public-paper vs private-weights split): this barrel is the public
 * surface. Do not re-export private weights, fusion internals, or
 * integration secrets from this module.
 */

export {
  SCHEMA_SCAFFOLD_STATUS,
  type AmbientConditions,
  type BoardGeometrySource,
  type BoardNetlistRevision,
  type CalibrationEmissivity,
  type CurrentPathReceiptAssertion,
  type InfraredCameraMetadata,
  type NetlistCurrentFlowVerification,
  type PairedThermalFrameRecord,
  type PropWashFingerprint,
  type RealInfraredCapture,
  type ReturnPathDiscontinuityFlag,
  type ReturnPathReceiptAssertion,
  type SimulatedThermalMap,
  type SimulatorTool,
  type ThermalGridRef,
  type ThermalGridUnit,
  type ThermalReceiptCheck,
} from './schema';

export {
  SCAFFOLD_COUNTER_ANGLE_HANDLERS,
  SCAFFOLD_TRANSITION_THRESHOLDS,
  STATE_MACHINE_SCAFFOLD_STATUS,
  ThermalState,
  ThermalStateMachine,
  handleAscendCounterAngle,
  handleDescendCounterAngle,
  handleHoverCounterAngle,
  handleJamSpoofCounterAngle,
  handlePayloadDropCounterAngle,
  handleStreakCounterAngle,
  type CounterAngleHandler,
  type CounterAngleHandlerMap,
  type CounterAngleVector,
  type SoftStateWeights,
  type ThermalSignatureObservation,
  type ThermalStateEvaluation,
  type TransitionThresholds,
  type TransitionZoneMetadata,
} from './state-machine';
