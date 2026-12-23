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

## BlueRetroTC additions

**DualSense trigger click settings.** In stock BlueRetro the click only works when rumble is on. Here it has its own settings, stored separately from the regular config so the official BlueRetro web config still works:
- **Trigger click:** follow rumble (stock behavior, the default), always on, or off
- **Feel:** Classic (stock resistance curve) or Snap (the DualSense "weapon" effect, which gives way at the click point like a GameCube trigger)
- **Strength:** 1–8 (8 matches stock Classic)
- **Click point:** per trigger, either the mapping's digital threshold (stock) or a fixed 1–99%

Changes apply to connected DualSense controllers right away. On the config channel these are commands `0xC0` (read, 16-byte `struct tc_cfg`) and `0xC1` (write). See `main/adapter/tc_cfg.h`.

**Controller tester.** Firmware command `0xC2 <port>` returns what the console receives on that port (struct `tc_live` in `main/adapter/tc_cfg.h`): the controller after mapping, with buttons as generic bits and axes scaled to that console's range. The site's **Controller Tester** page draws it live as a GameCube, N64, Dreamcast or TurboGrafx-16 controller, or as a labeled button list for any other system. Connect the site before turning the controller on, because the adapter stops advertising once a Bluetooth Classic controller connects. Add `?demo` to the page URL to see the drawings with fake data. The GameCube view is drawn over an adapted copy of Alphathon's CC BY-SA 3.0 diagram. The N64, Dreamcast and TurboGrafx-16 views use Evan-Amos's public-domain photos from Wikimedia Commons, with brand logos covered. The Pages build downloads the photos (`webcfg/scripts/fetch-tester-art.sh`; run it yourself before `pnpm dev`). Credits are in `webcfg/static/tester/CREDITS.md`.

**Remap Buttons page.** Your controller and the console's controller side by side: drag a button from the GameCube (N64, Dreamcast, TG-16) controller onto the button on your controller that should do it, or click one then the other, or press the button on the controller. Tags on your controller's picture show what each button does on the console (orange = changed). Controllers are drawn as button-layout diagrams (PlayStation, Xbox and Nintendo layouts, only the buttons that controller has; the Switch 2 GameCube pad uses the GameCube picture), `webcfg/src/lib/mapping/CtrlPad.svelte`. If that button already had another job you choose to swap, move or keep both. A list shows only what differs from the default, with undo per button and Reset all, and fine-tuning (turbo, deadzone, analog scaling) is folded away per button. "Try it live" shows what the console receives. Click areas are worked out from the tester pictures, so every console the tester draws gets them. It edits the same input config as before, so it works with stock firmware (minus press-to-assign and Try it live); the old row editor is kept as **Advanced Mapping**, and shortcut combos and entries for other ports are never touched. Press-to-assign uses firmware command `0xC5 <port>` (struct `tc_src` in `main/adapter/tc_cfg.h`): the controller's buttons before mapping, plus its type and USB ids to detect the controller. Add `?demo` to try the page without an adapter. Logic: `webcfg/src/lib/mapping/`.

**Button hold times.** Stock BlueRetro put factory reset only 3 seconds after pairing on the button (pairing 3–6 s, wipe at 6 s). BlueRetroTC spaces them out:

| Hold | Internal mod | External adapter |
|---|---|---|
| Tap | Reset the console | Pairing on/off |
| 1.5 s | Pairing on/off | Pairing on/off |
| 10 s | Disconnect all controllers | Disconnect all controllers |
| 20 s | Factory reset (settings and mappings) | Factory reset |
| 30 s | Factory reset and firmware rollback | Same |

The LEDs blink slowly (once a second) at the pairing step, then fast at 10 s and faster at 20 s, so let go once they start blinking slowly. The controller shortcut works too: hold L + R + Capture (touchpad on a DualSense) on the GameCube build, or L + R + Start elsewhere, press the right face button, then release. The site's **System → Buttons & Shortcuts** page shows all of this per system (internal or external, and with your controller's button names), reading the shortcut buttons from the connected adapter. Code: `boot_btn_hdl` in `main/system/manager.c`; the times are `sw_io0_hold_thres_ms` in `main/adapter/config.c`.

**Signal strength.** Firmware command `0xC3` measures each link's signal, both the config page's link and each port's controller (struct `tc_rssi` in `main/adapter/tc_cfg.h`). The site shows it in the connection box, refreshing every few seconds on the home page, and per controller in the Controller Tester. LE links are shown in dBm. Bluetooth Classic controllers report relative to the radio's "golden range", so 0 means solidly in range.

**Faster firmware updates.** BlueRetroTC firmware accepts the image as streamed BLE writes, without an acknowledgement for each 244-byte piece. It reports its byte count (config command `0xC4`, struct `tc_ota_status`), which the site checks every ~8 KB; on any mismatch the update is aborted and redone the stock way. The adapter also asks the PC for 7.5–15 ms connection intervals during the transfer, and erases only as much flash as the image needs (the site appends the size to the start command; stock firmware ignores it). The speed-up applies when the adapter is *already* on BlueRetroTC firmware; stock adapters update the old way. The logic is in `webcfg/src/lib/ota/otaUpdate.ts`.

**Config site (`webcfg/`).** A copy of darthcloud's newer web config ([BlueRetroWebCfg_Beta](https://github.com/darthcloud/BlueRetroWebCfg_Beta), Apache-2.0; source commit in `webcfg/UPSTREAM_COMMIT`) with **DualSense Triggers**, **Controller Tester** and a new **Remap Buttons** page added. Every other page works as before, with stock firmware too. `.github/workflows/webcfg.yml` publishes it to GitHub Pages when `webcfg/` changes on `main`. To turn it on, go to Settings > Pages > Source and choose "GitHub Actions". It uses Web Bluetooth, so open it in Chrome or Edge on desktop or Android.

To run it locally:

```
cd webcfg
pnpm install
pnpm dev
```

**Desktop app (`desktop/`).** The config site as a Windows app, built with Electron. It has its own Chromium, so Web Bluetooth works without a particular browser or flags, and it has its own picker for choosing an adapter. `.github/workflows/desktop.yml` builds an installer and a portable exe whenever `webcfg/` or `desktop/` changes. Download them from the run's **BlueRetroTC-Config-Windows** artifact. To run it from a checkout:

```
cd desktop
npm install
npm run site
npm start
```

## Releases

Finished builds are on the repo's **Releases** page: a flashable `.bin` for every system on HW1 and HW2, full zips with the bootloader files for USB flashing, and the Windows desktop app (installer and portable). To publish a new release, change the version in `RELEASE_VERSION` (e.g. `1.0.1`) and push to `main`, or run the **release** workflow from the Actions tab. `.github/workflows/release.yml` builds everything and tags it `v<version>`.

## Reference branches

The untouched source forks are kept as branches under `forks/`, and upstream's branches are kept under `upstream/`, so you can compare against them or cherry-pick more.

## Building

CI (`.github/workflows/build.yml`) runs on every push to `main` and builds every system for HW1 and HW2. Download `hw2_gamecube` (or `hw1_gamecube`) from the run's artifacts. To build locally, use ESP-IDF in the `ghcr.io/darthcloud/idf-blueretro:v5.5.0_2024-12-02` container:

```
cp configs/hw2/gamecube sdkconfig
BR_HW=_hw2 BR_SYS=_gamecube idf.py reconfigure build
```

---

