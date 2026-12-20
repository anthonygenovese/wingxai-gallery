/**
 * Paired thermal-frame record schema for Geno's thermal-state machine
 * counter-UAS / SIGINT concept.
 *
 * A paired record sits a simulated thermal map (Gerber/KiCad geometry run
 * through a board thermal simulator) next to a real infrared capture of the
 * same board. Thermal maps are treated as receipts and digital x-rays:
 * they prove current flowed where the netlist said, and they expose
 * return-path discontinuities.
 *
 * TODO(simulation-to-IR pairing pipeline):
 *   Ingest Gerber/KiCad revisions, run KiBSim or ST PCB Thermal Simulator,
 *   capture a real IR frame of the same board under recorded ambient
 *   conditions, align the two grids, and write a PairedThermalFrameRecord.
 *   Nobody currently ships automatic thermal-receipt checks per build;
 *   this paired dataset is the training-data moat.
 *
 * TODO(public-paper vs private-weights split):
 *   The receipt format, field names, and verification assertions in this
 *   file are intended as public literature so the math cannot be patented
 *   around. Trained weights, the sensor-fusion pipeline, and the
 *   integration layer stay behind an API or an air-gapped box and must
 *   not be serialized into these records.
 */

/** Simulator used to produce a thermal map from board geometry. */
export type SimulatorTool = 'KiBSim' | 'ST_PCB_Thermal_Simulator';

/** CAD source of the board geometry that was simulated. */
export type BoardGeometrySource = 'Gerber' | 'KiCad';

/** Units stored in a thermal grid artifact. */
export type ThermalGridUnit = 'celsius' | 'kelvin' | 'normalized';

/**
 * Reference to a thermal grid or other thermal artifact.
 * The grid itself is not inlined here; pairing jobs resolve `artifactRef`.
 */
export interface ThermalGridRef {
  /** URI or path of the stored thermal grid / image artifact. */
  artifactRef: string;
  width: number;
  height: number;
  unit: ThermalGridUnit;
}

/** Board and netlist identity for a simulated thermal map. */
export interface BoardNetlistRevision {
  source: BoardGeometrySource;
  boardId: string;
  /** Netlist revision the receipt assertions were written against. */
  netlistRevision: string;
  /** Geometry revision (Gerber plot or KiCad board) that was simulated. */
  geometryRevision: string;
}

/**
 * Expected current-path assertion taken from the netlist.
 * A thermal receipt is supposed to show heat along this path when current flows.
 */
export interface CurrentPathReceiptAssertion {
  netName: string;
  expectedCurrentAmps: number;
  /** Ordered pad / via / copper identifiers along the intended current path. */
  expectedPath: readonly string[];
}

/**
 * Expected return-path assertion taken from the netlist.
 * Discontinuities on this path are the "digital x-ray" finding.
 */
export interface ReturnPathReceiptAssertion {
  netName: string;
  expectedReturnPath: readonly string[];
  /** When true, any observed break on this return path fails the receipt. */
  discontinuityForbidden: boolean;
}

/**
 * Simulated thermal map produced from Gerber/KiCad geometry.
 *
 * TODO(simulation-to-IR pairing pipeline): persist simulator settings
 * (mesh, copper thickness, ambient, power map) beside this record so a
 * later pairing job can reproduce the grid.
 */
export interface SimulatedThermalMap {
  board: BoardNetlistRevision;
  simulator: SimulatorTool;
  thermalGrid: ThermalGridRef;
  /** Expected current-path receipt assertions from the netlist. */
  currentPathAssertions: readonly CurrentPathReceiptAssertion[];
  /** Expected return-path receipt assertions from the netlist. */
  returnPathAssertions: readonly ReturnPathReceiptAssertion[];
}

/** Infrared camera identity for a real capture. */
export interface InfraredCameraMetadata {
  make: string;
  model: string;
  serialNumber?: string;
  /** Spectral band of the camera, micrometres. */
  spectralBandUm: {
    min: number;
    max: number;
  };
  resolution: {
    width: number;
    height: number;
  };
}

/** Radiometric calibration and emissivity used for a real IR capture. */
export interface CalibrationEmissivity {
  /** Surface emissivity assumed for the board / airframe, 0..1. */
  emissivity: number;
  reflectedApparentTempC: number;
  distanceM: number;
  relativeHumidity: number;
}

/** Ambient conditions recorded with a real IR capture. */
export interface AmbientConditions {
  ambientTempC: number;
  windSpeedMps?: number;
  humidityPercent?: number;
}

/**
 * Real infrared capture of the same board (or airframe) as the simulated map.
 *
 * TODO(simulation-to-IR pairing pipeline): require a capture protocol
 * (camera pose, focus, NUC timing) so simulated and real grids can be
 * registered without hand alignment.
 */
export interface RealInfraredCapture {
  camera: InfraredCameraMetadata;
  calibration: CalibrationEmissivity;
  /** ISO-8601 timestamp of the capture. */
  timestamp: string;
  ambient: AmbientConditions;
  thermalGrid: ThermalGridRef;
}

/**
 * Prop-wash harmonic fingerprint.
 * Motor count, blade count, RPM, and payload weight shift the spectrum.
 * Heat remains the unfakeable channel; the fingerprint is the RF/acoustic
 * companion used to corroborate the thermal state.
 */
export interface PropWashFingerprint {
  motorCount: number;
  bladeCount: number;
  rpm: number;
  payloadMassKg: number;
  /** Magnitude (or power) bins of the prop-wash harmonic spectrum. */
  spectrumBins: readonly number[];
}

/** Per-net result of checking that current flowed where the netlist said. */
export interface NetlistCurrentFlowVerification {
  netName: string;
  expectedCurrentAmps: number;
  /**
   * Thermal proxy for current on this net (scaffold units).
   * TODO: replace with a calibrated temperature-rise-to-current mapping.
   */
  observedThermalProxy: number;
  passed: boolean;
}

/** Flag raised when a return path looks broken in the thermal map. */
export interface ReturnPathDiscontinuityFlag {
  netName: string;
  /** Coarse location hint (pad, via, copper island, or grid cell). */
  locationHint: string;
  severity: 'low' | 'medium' | 'high';
}

/**
 * Thermal receipt verification result: current-flow checks plus
 * return-path discontinuity flags.
 *
 * TODO(simulation-to-IR pairing pipeline): run this check automatically
 * for every build once paired simulated/real frames exist at scale.
 */
export interface ThermalReceiptCheck {
  currentFlow: readonly NetlistCurrentFlowVerification[];
  returnPathDiscontinuities: readonly ReturnPathDiscontinuityFlag[];
  passed: boolean;
}

/**
 * One paired thermal-frame record: simulated map + real IR capture,
 * optional prop-wash fingerprint, and the receipt check.
 *
 * TODO(public-paper vs private-weights split): this record format is
 * public. Do not attach model weights, fusion features, or integration
 * secrets to PairedThermalFrameRecord.
 */
export interface PairedThermalFrameRecord {
  id: string;
  simulated: SimulatedThermalMap;
  real: RealInfraredCapture;
  /** Optional airborne companion fingerprint; absent for bench board shots. */
  propWash?: PropWashFingerprint;
  receipt: ThermalReceiptCheck;
}

/**
 * TODO(simulation-to-IR pairing pipeline):
 * Implement the pairing job that:
 *   1. Reads a Gerber/KiCad revision.
 *   2. Runs KiBSim or ST PCB Thermal Simulator to a SimulatedThermalMap.
 *   3. Captures RealInfraredCapture of the same board.
 *   4. Aligns grids, writes ThermalReceiptCheck, and stores
 *      PairedThermalFrameRecord at dataset scale.
 *
 * TODO(public-paper vs private-weights split):
 * Publish this schema and the receipt format. Keep dataset storage
 * credentials, trained weights, and the fusion/integration layer private.
 */
export const SCHEMA_SCAFFOLD_STATUS = {
  pairingPipeline: 'TODO',
  publicPaperVsPrivateWeights: 'TODO',
} as const;
