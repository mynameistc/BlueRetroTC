# BlueRetroTC

Personal working fork of [darthcloud/BlueRetro](https://github.com/darthcloud/BlueRetro), which was archived on 2025-12-14. `main` starts from upstream's final commit (`e1a9831`, "Farewell") and adds fixes gathered from community forks, mainly for GameCube internal installs.

All credit for BlueRetro goes to Jacques Gagnon (darthcloud). Each fork's commits are cherry-picked with `-x`, so every commit keeps its original author and names its source.

## What `main` adds on top of upstream

**Switch 2 / NSO GameCube controller**
- [RyanCopley/BlueRetro](https://github.com/RyanCopley/BlueRetro): SW2 SPI reads matched to their request (fixes the "only one NSO GC pad ever works" bug), clears the stale LE key when a link drops before HID init, unfiltered passive LE scan, per-device ACL reassembly and a longer LE timeout, a monitor heap-overflow fix, and Melee-safe combo defaults on GameCube builds.
- [Last-Colossi/BlueRetro](https://github.com/Last-Colossi/BlueRetro) (`fix/sw2-phantom-stick-input`): fixes the phantom stick and unreliable reconnection, a longer pre-calibration timeout, implausible calibration values rejected, and a static deadzone on the NSO GC analog triggers.
- [barrenechea/BlueRetro](https://github.com/barrenechea/BlueRetro): trigger deadzone trimmed from 9 to 8, and the usual axis pull-back applied to the NSO GC triggers.
- [bjerreman/BlueRetro-Switch2Fix](https://github.com/bjerreman/BlueRetro-Switch2Fix): up to 4 Switch 2 controllers at once (inbound reconnects get a proper slot, plus an LE LTK request handler and re-advertising while slots are free). Where this overlapped with Ryan Copley's fixes, Ryan's version was kept.

**PS5 DualSense**
- [rpf16rj/BlueRetro](https://github.com/rpf16rj/BlueRetro) (`fix/ps-rumble-per-poll`): DualSense "vibration v2" (accurate haptics) mode instead of DS4-compatible rumble. Needs DualSense firmware 2.21 or later.

The upstream DualSense GameCube trigger click (adaptive trigger resistance, tied to the rumble setting) is unchanged.

## Reference branches

The untouched source forks are kept as branches under `forks/`, and upstream's branches are kept under `upstream/`, so you can compare against them or cherry-pick more.

## Building

CI (`.github/workflows/build.yml`) runs on every push to `main` and builds every system for HW1 and HW2. Download `hw2_gamecube` (or `hw1_gamecube`) from the run's artifacts. To build locally, use ESP-IDF in the `ghcr.io/darthcloud/idf-blueretro:v5.5.0_2024-12-02` container:

```
cp configs/hw2/gamecube sdkconfig
BR_HW=_hw2 BR_SYS=_gamecube idf.py reconfigure build
```

---

