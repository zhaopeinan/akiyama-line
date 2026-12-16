<div align="center">

<img src="docs/media/hero.jpg" alt="A four-car commuter train running beside a mountain lake at golden dusk" width="100%">

# Akiyama Line · 秋山线

**A cinematic railway driving simulator that runs entirely in the browser.**

7.1 km mountain loop · 6 stations · four-car EMU · real traction and air-brake physics<br>
passenger operations · timetables and stop precision · career progression

[**▶ Play in Browser**](https://zhaopeinan.github.io/akiyama-line/) ·
[Quick start](#quick-start) ·
[Controls](#controls) ·
[Roadmap](ROADMAP.md) ·
[中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187-000000?style=flat-square&logo=three.js)](https://threejs.org/)
[![QA: 143 checks](https://img.shields.io/badge/QA-188%2F188-2ea44f?style=flat-square)](tools/qa_playtest.py)
[![Build: none](https://img.shields.io/badge/build-none-4c8eda?style=flat-square)](#quick-start)
[![QA workflow](https://github.com/zhaopeinan/akiyama-line/actions/workflows/qa.yml/badge.svg)](https://github.com/zhaopeinan/akiyama-line/actions/workflows/qa.yml)

</div>

> 黄昏，环湖山线，一列四节通勤电车。准点、平稳、分毫不差地停在停车标旁。

## The idea

Akiyama Line is a love letter to the Japanese commuter railway: a single lakeside loop, a fixed
timetable, and a train that has to be stopped with centimetre care. It is not a route collection or a
train catalogue. It is one line, learned until every curve, signal and braking point becomes familiar.

The simulation is deliberately honest. The train has mass; the air brake takes time to build and
release; rain reduces adhesion; gradients change the stopping distance; passengers change the mass.
The score does not care how the train looks on the way — only whether it arrives on time and stops in
the right place.

- **No build step.** Native ES modules and a vendored Three.js r187.
- **No server logic.** Runs from any static file host, including GitHub Pages.
- **No external runtime services.** Every asset is local; missing assets fall back to procedural art.

## What is inside

| | |
| --- | --- |
| **The line** | A 7.1 km hand-built loop with six stations, a tunnel, a level crossing, tight curves and a mountain lake. Speed limits change by segment. |
| **The train** | A 235 t four-car EMU: 190 kN starting tractive effort, 2.6 MW constant-power region, Davis resistance, seven-notch air brake and emergency brake. |
| **The stop** | Every station scores 100 points: 55% stop accuracy, 45% punctuality. A perfect stop is within 0.5 m. |
| **The passengers** | Twelve CC0 posed human GLBs (Quaternius) provide the standing/walking crowd, merged to vertex colours and instanced; two platforms add a Fab-licensed realistic hero attendant when the local optional asset is present (not redistributed); seated and alighting passengers use layered humanoids. Demand-driven boarding and alighting, dynamic dwell, door alignment, door obstruction, assisted boarding, left-behind passengers and comfort penalties. Passenger mass affects acceleration and braking. |
| **The job** | Three-service career shifts, contracts and streaks, five driver ranks, garage upgrades, vehicle wear and repairs, maintenance costs, shunting with rotating cargo types (container/steel/fragile), brake-hose/cargo-damage/freight contracts, and elite storm/fog specials. |
| **The network** | AI trains that stop at stations, block occupancy, selectable 1/2 platforms, dispatch choices with AI next-stop/ETA, red signals and automatic red-light protection. |
| **The challenges** | A ten-level campaign that unlocks one stage at a time, with required goals and optional stars; date- and week-seeded services, saved custom-run presets, share codes, fault-frequency and 2/4/6-stop settings, a local top-five leaderboard for every mode, and same-device driver + dispatcher play. |
| **The weather** | Dusk, night, rain, dense fog and thunderstorms with lightning, wet-rail adhesion, wipers and headlight beams. |
| **The presentation** | A CC-BY Transperth A-series exterior re-liveried for Akiyama Line, rotating wheels, animated doors, interior LOD, instanced meshes, a saloon camera and generated music/PA. |

## Screenshots

| Driver's cab | Passenger saloon |
| --- | --- |
| <img src="docs/media/cab.jpg" alt="Driver's cab with TCMS and timetable displays" width="100%"> | <img src="docs/media/saloon.jpg" alt="Passenger saloon with seats and interior lighting" width="100%"> |
| **Main menu** | **Exterior view** |
| <img src="docs/media/menu.jpg" alt="Akiyama Line main menu" width="100%"> | <img src="docs/media/chase.jpg" alt="Akiyama Line four-car train from outside" width="100%"> |

<img src="docs/media/campaign.jpg" alt="Ten-level campaign screen with required goals, stars and a start button" width="100%">

<sub>The ten-level campaign: one stage at a time, required goals to pass, optional goals for stars.</sub>

## Quick start

```bash
git clone https://github.com/zhaopeinan/akiyama-line.git
cd akiyama-line
python3 -m http.server 8123
# open http://127.0.0.1:8123/
```

Open it through HTTP, not by double-clicking `index.html`: ES modules require a server.
There is no `npm install`, no bundler and no build output. The same directory is the deployed site.

The first load streams the compact WebP runtime textures and the four-car GLB (about 25 MB); later loads are
served from the browser cache. Choose **Balanced** quality in the menu if you are on a slow link.

If your clone uses Git LFS for the older asset history, install Git LFS first. The current branch
stores the assets as ordinary files so the game can be served directly by GitHub Pages.

## Controls

| Key | Action |
| --- | --- |
| `W` / `S` or `↑` / `↓` | Traction notch +1 / −1 (0–8) |
| `A` / `D` or `←` / `→` | Brake notch +1 / −1 (0–7) |
| `X` | Release the brake |
| `Space` | Emergency brake; press again once stopped to release |
| `T` | Open doors at a station / close doors and depart |
| `H` | Horn (hold) |
| `U` | Connect the brake hose / uncouple in shunting |
| `F` | Reset a traction or door-isolation fault |
| `L` | Toggle headlights |
| `K` | Toggle windscreen wipers |
| `I` | Cycle cab lighting: off / dim / bright |
| `J` | Raise / lower the pantograph (traction interlock) |
| `Y` | Request rescue from dispatch when stopped |
| `B` | Broadcast a passenger apology |
| `?` | Show a contextual driving tip |
| `R` | Reverser (shunting only) |
| `V` | Cycle views: cab → saloon → exterior → nose |
| `C` | Photo mode |
| `P` / `Esc` | Pause / resume |
| `M` | Mute |
| Drag | Look around the cab or saloon / orbit the exterior view |
| Wheel | Exterior zoom |

Touch controls are available on the bottom of the screen. The HUD switch strip exposes headlights, wipers, cab lighting and pantograph as clickable buttons; the traction/brake notch bars are clickable too, a station on the route map shows its distance and scheduled arrival, and the Tip button offers state-aware driving advice.

## How it is built

```
src/
├── main.js         render loop, cameras, input, boot
├── game.js         timetable, station stops, scoring, career, shunting, dispatch
├── route.js        loop spline, speed limits, signals, stations
├── world.js        terrain, lake, track, catenary, stations, tunnel, forest, sky
├── train.js        train model, cab, traction/brake/grade physics, passengers
├── highSpecTrain.js Transperth four-car exterior, livery, wheels, LOD, doors
├── audio.js        procedural WebAudio, generated music, PA, ambient sound
├── ui.js           HUD, menus, modals, touch layout
└── tuning.js       all tunable physics and scoring constants
```

- Three.js r187 is vendored under `vendor/`, including only the addons this project uses.
- All geometry, hills, track, catenary, stations and effects are generated procedurally at runtime.
- Generated textures, posters and key art live under `assets/` with their source files; audio is
  pre-rendered or generated by the music pipeline.
- The high-spec train is the CC-BY Transperth A-series model (Mtafan / JoTrain), re-liveried at
  runtime. The procedural train remains the fallback if the GLB fails to load.
- `tools/qa_playtest.py` drives the game through Playwright: boot, every scenario, career chains,
  save/restore, shunting, AI dispatch, weather, passenger operations and runtime errors.

## Quality

The project ships with **188 headless regression checks** covering boot, the five base scenarios,
career shifts, garage upgrades, save/restore, night and photo modes, passenger/door operations,
shunting, AI dispatch, red-light protection, leaderboards and maintenance costs.

```bash
python3 tools/qa_playtest.py
```

The same suite runs on every push and pull request through GitHub Actions.

## Roadmap

The current gap-closing iteration is tracked in [ROADMAP.md](ROADMAP.md). The long-term direction is
a second line, a full freight yard, an in-browser scenario editor and online driver/dispatcher play.
See [CHANGELOG.md](CHANGELOG.md) for what has shipped.

## Credits

| Asset | Credit |
| --- | --- |
| Transperth A-series 90s EMU | “Transperth_a-series_90s_emu” by **Mtafan**, based on work by **JoTrain**, licensed **CC BY 4.0**. Runtime livery and modifications are documented in [`assets/models/CREDITS.md`](assets/models/CREDITS.md). |
| Background posed humans | “Background Posed Humans” by **Quaternius**, **CC0 1.0**; GLB conversions by **bstrauss23/quaternius-models**. Crowd integration notes in [`assets/models/CROWD.md`](assets/models/CROWD.md). |
| Fab hero passenger | “Riya-Realistic girl” by **giyas3dartist**, **Fab Standard License**, downloaded through the signed-in Epic/Fab account. The optimized GLB is a local-only optional asset (`?fab=1`, not redistributed). Conversion/credits in [`assets/models/CREDITS.md`](assets/models/CREDITS.md). |
| Fab platform bench | “Bench Model Free” by **Nicholas 3D**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_bench.glb`. |
| Fab platform bin | “Vintage Street Trash Bin” by **dimension Dazzle**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_bin.glb`. |
| Fab vending machine (local) | “Vending Machine 2 LOWPOLY” by **sixonetwo**, **Fab Standard License**; local-only `?fab=1` asset, not redistributed. |
| Fab street lamp | “Street Lamp” by **dimension Dazzle**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_lamp.glb`. |
| Fab foreground trees | “Realistic Trees Pack of 2 Free” by **Nicholas 3D**, **CC BY 4.0**; simplified GLB in `assets/models/crowd/fab_trees2.glb`. |
| Fab bicycle | “Bicycle Collection Free” by **Nicholas 3D**, **CC BY 4.0**; extracted single bike in `assets/models/crowd/fab_bike.glb`. |
| Fab potted plants | “[FREE] Pothos Potted Plant” by **AllQuad**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_plant.glb`. |
| Fab AI train | “Queensland Rail EMU (Low Poly)” by **Joshua Grech**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_emu.glb`. |
| Fab signal post (local) | “Indian Railways Signal Post” by **3D Artistry**, **Fab Standard License**; local-only `?fab=1` asset, not redistributed. |
| Fab concrete wall | “Dirty leaking concrete wall” by **SKRUNDA**, **CC BY 4.0**; textures in `assets/textures/fab_concrete_wall_*.webp`. |
| Fab waiting shelter | “Urban Bus Stop Shelter” by **AshenCut**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_shelter.glb`. |
| Fab ticket gates | “Train Ticket Gate” by **nheitzman**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_gate.glb`. |
| Fab station luggage | “Low poly suitcase prop pack” by **Lizard3D**, **CC BY 4.0**; one optimized suitcase in `assets/models/crowd/fab_suitcase.glb`. |
| Fab station clocks | “Bedside Wooden Clock” by **Glowbox3D**, **CC BY 4.0**; optimized GLB in `assets/models/crowd/fab_clock.glb`. |
| Fab station doors (local) | “Hinged door 03” by **Simple Assets Store**, **Fab Standard License**; local-only `?fab=1` asset, not redistributed. |
| Fab dead trees (local) | “Dead Tree Low-poly” by **Max3d**, **Fab Standard License**; local-only `?fab=1` asset, not redistributed. |
| Generated key art, textures and posters | Produced with **magicart-image-gen**; source files under `assets/*/source/`. |
| Generated music and result stings | Produced with **magicart-music-gen**; provenance in [`assets/audio/MANIFEST.md`](assets/audio/MANIFEST.md). |
| Station announcements | Pre-rendered with macOS `say -v Tingting`, processed with ffmpeg. |
| Three.js | MIT License. |

All game code is released under the [MIT License](LICENSE). Asset licenses are noted above and in
their respective directories.

---

<div align="center">
<sub>Made for the quiet pleasure of a train arriving exactly on time.</sub>
</div>
