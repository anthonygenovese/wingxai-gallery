# Thermal-state machine for counter-UAS / SIGINT

Scaffold for Geno's concept. This directory captures the idea and a TypeScript skeleton. It is not a deployed detector, not a trained model, and not an integration with the WingXAI gallery or MCP server.

Heat is the sensing channel. Position tracking from shaders or geometry is the usual approach; this concept watches the drone's thermal and RF emission signature instead. Skin and costume can fake a visual outline. Heat is the signal that cannot be faked that way.

## Core idea

A counter-UAS / SIGINT stack that treats each flight behavior as a **thermal state**. The machine does not start from a mesh, a shader, or a geometric track. It starts from:

1. The airframe's **thermal signature** (halo, streak, bloom, cold spot, pulse).
2. The **RF / prop-wash** companion (motor count, blade count, RPM, payload mass).
3. A **counter-angle / response vector** bound to the current thermal state.

Transitions fire when the heat signature crosses thresholds. Real flight blurs states inside a single thermal frame, so the model has to learn **transition zones**, not only steady-state snapshots.

## Prop-wash harmonic fingerprint

Rotor wash leaves a harmonic fingerprint in the emission spectrum. The fingerprint shifts with:

- motor count
- blade count
- RPM
- payload weight

That spectrum is corroborating evidence next to the thermal state. The schema type is `PropWashFingerprint` in [`schema.ts`](schema.ts).

## Thermal maps as receipts and digital x-rays

A thermal map of a board is a **receipt** and a **digital x-ray**:

- **Receipt:** prove that current flowed where the netlist said it would.
- **Digital x-ray:** expose return-path discontinuities that a visual inspection or a continuity beep can miss.

The same idea scales from a bench board (Gerber/KiCad geometry, simulated heat, real IR shot) to an airframe in flight (halo, streak, bloom, cold spot, pulse). `ThermalReceiptCheck` records netlist current-flow verification and return-path discontinuity flags.

## State machine

Each flight behavior is a thermal state. Each state carries a counter-angle / response vector.

| State | Thermal picture | Meaning |
|---|---|---|
| `HOVER` | Steady thermal halo | Hold; the heat blob stays compact and stable. |
| `STREAK` | Stretched thermal streak | Forward flight; the halo elongates along the track. |
| `ASCEND` | Rising heat bloom | Climb; the heat mass blooms upward. |
| `DESCEND` | Cold spot where mass/heat drops | Descent; mass and heat fall away from the previous centroid. |
| `PAYLOAD_DROP` | Sudden cold spot | Payload release; integrated heat drops in one step. |
| `JAM_SPOOF` | Pulse in the heat map instead of a steady glow | Emitter duty-cycle change; the glow pulses rather than holding. |

`PAYLOAD_DROP` is the payload-drop event. `JAM_SPOOF` is the jam/spoof event.

### Transitions and blurred frames

A transition fires on a **threshold crossing** in the heat signature (stretch, vertical heat velocity, integrated-heat delta, pulse-duty metric, halo stability). Steady-state labels are not enough. A real IR frame often contains the end of one behavior and the start of the next, so one frame can sit in a **transition zone**. The skeleton represents that blur with:

- soft state weights across every `ThermalState`
- transition-zone metadata (`fromState`, `toState`, `zoneProgress`, `blurred`)

The evaluator in [`state-machine.ts`](state-machine.ts) is a scaffold: placeholder thresholds, placeholder scoring, and stub counter-angle handlers for `HOVER`, `STREAK`, `ASCEND`, `DESCEND`, `PAYLOAD_DROP`, and `JAM_SPOOF`.

## Training data gap (the moat)

The scarce asset is a **paired dataset**:

- simulated thermal maps from Gerber/KiCad geometry, produced by simulators such as **KiBSim** and **ST PCB Thermal Simulator**
- real infrared captures of the **same board**
- at scale: simulated heat next to the real camera shot

Nobody currently ships automatic thermal-receipt checks per build. A pipeline that pairs simulation to IR, then checks the receipt on every revision, is the moat. `PairedThermalFrameRecord` is the row format for that dataset.

## Public-but-untouchable strategy

Publish the math so it cannot be patented around:

- the state machine
- the counter-angle logic
- the receipt format

Keep the operational pieces private:

- trained weights
- the sensor-fusion pipeline
- the integration layer

Those stay behind an API or an air-gapped box. Public literature makes the idea citable and hard to enclose. Private weights and fusion keep the working system from being copied out of a paper.

## Layout

| File | Role |
|---|---|
| [`README.md`](README.md) | This concept note. |
| [`schema.ts`](schema.ts) | Paired thermal-frame records, receipts, prop-wash fingerprint. |
| [`state-machine.ts`](state-machine.ts) | `ThermalState`, thresholds, transition zones, counter-angle stubs, `ThermalStateMachine`. |
| [`index.ts`](index.ts) | Barrel re-export. |
| [`tsconfig.json`](tsconfig.json) | Self-contained strict TypeScript config. |

Typecheck this scaffold without touching the rest of the repo:

```bash
# from the repository root, using the MCP server's installed TypeScript
./mcp-server/node_modules/.bin/tsc --noEmit -p thermal-sigint/tsconfig.json
```

## TODO: simulation-to-IR pairing pipeline

- [ ] Ingest a Gerber or KiCad board/netlist revision.
- [ ] Run KiBSim or ST PCB Thermal Simulator and store a `SimulatedThermalMap`.
- [ ] Capture a real IR frame of the same board with camera metadata, calibration/emissivity, timestamp, and ambient conditions (`RealInfraredCapture`).
- [ ] Register simulated and real thermal grids.
- [ ] Write `ThermalReceiptCheck` (current-flow verification and return-path discontinuity flags).
- [ ] Optionally attach a `PropWashFingerprint` when the capture is airborne.
- [ ] Persist `PairedThermalFrameRecord` rows at dataset scale.
- [ ] Replay those rows through `ThermalStateMachine` and replace the scaffold thresholds.
- [ ] Learn transition zones from frames that blur `HOVER` / `STREAK` / `ASCEND` / `DESCEND` / `PAYLOAD_DROP` / `JAM_SPOOF`.

## TODO: public-paper vs private-weights split

- [ ] Publish the state machine, counter-angle logic, and receipt format as public literature / a paper.
- [ ] Keep trained weights off this repository and off the public paper.
- [ ] Keep the sensor-fusion pipeline behind an API or an air-gapped box.
- [ ] Keep the integration layer behind that same private boundary.
- [ ] Treat `schema.ts` and the public types in `state-machine.ts` as the citable surface.
- [ ] Do not serialize private weights, fusion features, or integration secrets into `PairedThermalFrameRecord`.

## Out of scope for this scaffold

- No gallery, MCP, Vercel, or GitHub Actions changes.
- No deployment.
- No trained weights, no live sensors, no effector binding.
- Counter-angle handlers return stub vectors until a private response layer exists.
