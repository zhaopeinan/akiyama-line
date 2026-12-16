# 3D asset credits

## ЭП2Д ДМЦ

- **Author**: FunnyLamp9704
- **Source**: https://sketchfab.com/3d-models/2-aa7238523234419299c590df251c4828
- **License**: CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/
- **Downloaded**: 2026-12-15
- **Original archive**: `source/ep2d_dmc/2.zip`
- **Extracted**: `source/ep2d_dmc/extracted/`
- **Format**: GLB, 56.3 MB
- **Geometry**: 480,356 triangles, 1 mesh, 35 material primitives, no skins/animations
- **Intended use**: source/reference for a future higher-spec train exterior. Not currently shipped in the game build.

Attribution required if this asset or a derivative is distributed:

> “ЭП2Д ДМЦ” by FunnyLamp9704, licensed under CC BY 4.0.

## Transperth A-series 90s EMU

- **Author**: Mtafan (Ogfmh), with credit to JoTrain / JoTrain The Aussie
- **Source**: https://sketchfab.com/3d-models/transperth-a-series-90s-emu-742f4a075a4d4cb5803ef5dda5ec818e
- **License**: CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/
- **Downloaded**: 2026-12-15
- **Original archive**: `source/transperth_a_series/transperth-a-series-90s-emu.zip` (ignored by Git)
- **Extracted**: `source/transperth_a_series/extracted/` (ignored by Git)
- **Shipped game asset**: `game/transperth_2car.glb` (14 MB)
- **Geometry**: 132,956 triangles, 6 materials, 12 textures, 1 animation (`Doors`)
- **Use**: two 2-car sets are placed end-to-end to make the game's four-car train; the two inner cab ends are covered by a custom gangway cover. The model's door clip is scrubbed by the game's door state. The exterior is re-liveried at runtime (cream body, red/blue waistlines, Akiyama side plaques), and 16 wheel groups rotate with train speed; the cab interior remains the game's procedural dashboard.

Attribution required if this asset or a derivative is distributed:

> “Transperth_a-series_90s_emu” by Mtafan, based on work by JoTrain, licensed under CC BY 4.0.



## Background Posed Humans (station crowd)

- **Author**: Quaternius
- **Source**: https://quaternius.com/packs/backgroundposedhumans.html
- **GLB conversions**: https://github.com/bstrauss23/quaternius-models
- **License**: CC0 1.0 Universal — https://creativecommons.org/publicdomain/zero/1.0/
- **Shipped files**: `crowd/Male_Standing.glb`, `Male_Standing_Hips.glb`,
  `Male_Walking.glb`, `Female_Standing.glb`, `Female_Standing_Hips.glb`,
  `Female_Walking.glb`, `Male_LookingUp.glb`, `Female_LookingUp.glb`, `Male_Standing_Waving.glb`, `Female_Standing_CoveringEyes.glb`
- **Use**: static posed standing/walking passengers, merged to vertex colours
  and instanced at runtime. The procedural humanoid remains the fallback and
  continues to serve seated and alighting passengers.

Credit (optional under CC0): *Background characters by Quaternius (CC0).*

## Riya — Realistic Girl (Fab hero passenger)

- **Author**: giyas3dartist
- **Source**: https://www.fab.com/listings/40fcda7b-ca5b-4d0a-a8d1-eef4d79867e7
- **License**: Fab Standard License (accepted via the signed-in Epic/Fab account)
- **Local optional asset**: `crowd/fab_riya_hero.glb` (optimized from the Blender download; kept out of the public repository because the Fab Standard License does not clearly permit standalone redistribution)
- **Original downloads**: `assets/models/fab_riya_blend.zip` and `fab_riya_textures.zip`
  were used only during conversion and are not committed.
- **Use**: two hero platform passengers at Qingchuan and Songgu, static posed
  mesh (Poses action, frame 20), decimated and texture-compressed with
  glTF-Transform for web delivery.
- **Attribution**: “Riya-Realistic girl” by giyas3dartist, Fab Standard License.

## Bench Model Free (platform benches)

- **Author**: Nicholas 3D
- **Source**: https://www.fab.com/listings/e44502a7-c3dc-4bf2-896f-01396c5560ee
- **License**: Creative Commons Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/
- **Shipped asset**: `crowd/fab_bench.glb` (optimized with glTF-Transform; textures compressed)
- **Use**: one additional detailed bench per station platform, alongside the procedural benches used by seated passengers.

Attribution: “Bench Model Free” by Nicholas 3D, licensed CC BY 4.0.

## Vintage Street Trash Bin (platform bins)

- **Author**: dimension Dazzle
- **Source**: https://www.fab.com/listings/12b2c3c9-1edd-4e91-acd4-df2ebaf3c4fa
- **License**: Creative Commons Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/
- **Shipped asset**: `crowd/fab_bin.glb` (optimized with glTF-Transform)
- **Use**: replaces the procedural cylinder bin at each station platform.

Attribution: “Vintage Street Trash Bin” by dimension Dazzle, licensed CC BY 4.0.

## Dead Tree Low-poly (local optional vegetation)

- **Author**: Max3d
- **Source**: https://www.fab.com/listings/f8746734-0af9-4bf4-9748-208dc6d8f4cb
- **License**: Fab Standard License
- **Local optional asset**: `crowd/fab_tree.glb` (optimized; not committed or redistributed)
- **Use**: ten dead-tree instances near the line when running locally with `?fab=1`.

Attribution: “Dead Tree Low-poly” by Max3d, Fab Standard License.

## Street Lamp (platform lamps)

- **Author**: dimension Dazzle
- **Source**: https://www.fab.com/listings/fa4d389e-818e-46d3-a78b-35eaa30de5bc
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_lamp.glb` (optimized + simplified with glTF-Transform)
- **Use**: one detailed lamp post per station platform.

Attribution: “Street Lamp” by dimension Dazzle, licensed CC BY 4.0.

## Realistic Trees Pack of 2 Free (foreground trees)

- **Author**: Nicholas 3D
- **Source**: https://www.fab.com/listings/b988606a-788e-4032-abf4-f50fccada472
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_trees2.glb` (aggressively simplified + 256px WebP textures)
- **Use**: four foreground tree clusters beside the line.

Attribution: “Realistic Trees Pack of 2 Free” by Nicholas 3D, licensed CC BY 4.0.

## Bicycle Collection Free (platform bicycles)

- **Author**: Nicholas 3D
- **Source**: https://www.fab.com/listings/0dd4f277-143a-48ea-b9d4-025e7e2b2084
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_bike.glb` (single bicycle extracted and optimized)
- **Use**: one bicycle at each platform rack; procedural bike hidden after load.

Attribution: “Bicycle Collection Free” by Nicholas 3D, licensed CC BY 4.0.

## Vending Machine 2 LOWPOLY (local optional vending machines)

- **Author**: sixonetwo
- **Source**: https://www.fab.com/listings/0553ddb8-8da4-4c65-8736-4219fd5220d3
- **License**: Fab Standard License (Personal tier selected)
- **Local optional asset**: `crowd/fab_vending.glb` (not committed or redistributed)
- **Use**: one vending machine per station behind `?fab=1`; procedural machine hidden after load.

Attribution: “Vending Machine 2 LOWPOLY” by sixonetwo, Fab Standard License.

## Pothos Potted Plant — Money Plant (platform plants)

- **Author**: AllQuad
- **Source**: https://www.fab.com/listings/e4628735-9b65-48de-8fec-751e2257aa69
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_plant.glb` (optimized/simplified)
- **Use**: two potted plants per station near the platform furniture.

Attribution: “[FREE] Pothos Potted Plant - Money Plant” by AllQuad, licensed CC BY 4.0.

## Riya in the saloon (local optional interior passenger)

- Uses the same local-only `crowd/fab_riya_hero.glb` Fab Standard License asset.
- Placed once in the high-spec saloon at aisle position (0.42, 0.86, 31), scale 0.82, behind `?fab=1`.
- Not redistributed with the public repository.

## Queensland Rail EMU (network AI train)

- **Author**: Joshua Grech
- **Source**: https://www.fab.com/listings/30085791-fb00-4e83-a3cc-f545f2659afb
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_emu.glb` (GLTF converted to GLB, optimized/simplified)
- **Use**: replaces the procedural AI train body on the network; non-uniform scale (2.5, 2.0, 1.0) normalizes the rolling-line model to the route.

Attribution: “Queensland Rail EMU (Low Poly)” by Joshua Grech, licensed CC BY 4.0.

## Indian Railways Signal Post (local optional signal scenery)

- **Author**: 3D Artistry
- **Source**: https://www.fab.com/listings/ffee8449-795c-407e-8a73-20adb20cfb77
- **License**: Fab Standard License (Personal tier selected)
- **Local optional asset**: `crowd/fab_signal.glb` (optimized/simplified; not committed)
- **Use**: one detailed static signal post near each station behind `?fab=1`; gameplay signals remain procedural.

Attribution: “Indian Railways Signal Post - Light Signal” by 3D Artistry, Fab Standard License.

## Dirty leaking concrete wall (station building material)

- **Author**: SKRUNDA
- **Source**: https://www.fab.com/listings/3b5bc07b-fadb-488b-a9b8-9cf23084487a
- **License**: Creative Commons Attribution 4.0
- **Shipped assets**: `assets/textures/fab_concrete_wall_1.webp`, `fab_concrete_wall_2.webp` (extracted from the optimized GLB)
- **Use**: station building wall base-colour texture, replacing the generic concrete map.

Attribution: “Dirty leaking concrete wall” by SKRUNDA, licensed CC BY 4.0.

## Urban Bus Stop Shelter (Songgu waiting shelter)

- **Author**: AshenCut
- **Source**: https://www.fab.com/listings/bc19a34f-d66d-43d0-bfd2-2388b6fb3a79
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_shelter.glb` (optimized/simplified)
- **Use**: one waiting shelter near Songgu station as a station-forecourt prop.

Attribution: “Urban Bus Stop Shelter” by AshenCut, licensed CC BY 4.0.

## Train Ticket Gate (station entrances)

- **Author**: nheitzman
- **Source**: https://www.fab.com/listings/f5a534ea-e532-4bcc-8782-d4920300a1e2
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_gate.glb` (optimized/simplified)
- **Use**: one ticket gate per station entrance, instanced and scaled from the model's centimetre-like units.

Attribution: “Train Ticket Gate” by nheitzman, licensed CC BY 4.0.

## Low poly suitcase prop pack (station luggage)

- **Author**: Lizard3D
- **Source**: https://www.fab.com/listings/1b967312-b5f3-4b6b-8a5f-5bcd12f5f89d
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_suitcase.glb` (one suitcase exported from the FBX pack and optimized)
- **Use**: replaces the procedural station luggage instances, scaled to platform size.

Attribution: “Low poly suitcase prop pack (5 variants)” by Lizard3D, licensed CC BY 4.0.

## Low poly suitcase in the saloon

- Uses the same CC BY 4.0 `crowd/fab_suitcase.glb` asset as the platform luggage.
- Two instances are placed in the high-spec saloon at aisle positions (0.58, 0.86, 30.2) and (-0.52, 0.86, 32.1), scale 0.42.

## Bedside Wooden Clock (station building clocks)

- **Author**: Glowbox3D
- **Source**: https://www.fab.com/listings/cd92a19a-013b-455a-9c0e-9b874e834ec0
- **License**: Creative Commons Attribution 4.0
- **Shipped asset**: `crowd/fab_clock.glb` (optimized/simplified)
- **Use**: one wall clock above each station building entrance, scaled to building size.

Attribution: “Bedside Wooden Clock” by Glowbox3D, licensed CC BY 4.0.

## Hinged door 03 (local optional station entrance doors)

- **Author**: Simple Assets Store
- **Source**: https://www.fab.com/listings/630481aa-f86c-439b-9aca-3e6dcfbdee2f
- **License**: Fab Standard License (Personal tier selected)
- **Local optional asset**: `crowd/fab_door.glb` (optimized/simplified; not committed)
- **Use**: one entrance door mounted in front of each station building behind `?fab=1`; procedural door remains the fallback.

Attribution: “Hinged door 03” by Simple Assets Store, Fab Standard License.
