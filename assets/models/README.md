# High-spec 3D asset evaluation

## EP2D DMC (Sketchfab)

- **Source**: https://sketchfab.com/3d-models/2-aa7238523234419299c590df251c4828
- **Author**: FunnyLamp9704
- **License**: CC BY 4.0
- **Downloaded**: 2026-12-15
- **Local source**: `source/ep2d_dmc/2.zip` (ignored by Git; 59 MB)
- **Format**: GLB, 56.3 MB, embedded textures
- **Geometry**: 480,356 triangles; one mesh; 35 material primitives; no skins; no animations
- **Dimensions**: approx. 385.5 × 25.0 × 16.6 source units
- **Content**: long double-cab EP2D consist, detailed exterior, cab/window/door materials, pantograph detail

### Evaluation

Not integrated. This is a display/portfolio model, not a game-ready vehicle:

- All geometry is a single mesh; doors, wheels, pantographs and cabs are not separate animatable nodes.
- No animation clips or skeleton.
- The consist is far longer than the game's 100 m four-car train and its source proportions do not map cleanly to 3.1 m width / 4.3 m height without non-uniform distortion.
- 480k triangles exceed the game's LOD0 target (80–150k) and would need retopology/decimation.
- The model has 35 materials and 34 embedded textures; needs material consolidation, texture compression and LODs.

### Possible follow-up

1. Prefer a shorter, properly scaled model with separate door/window/bogie/pantograph nodes (or source parts).
2. Use this model only as a visual reference or background/static prop.
3. If forced to use it, cut a four-car section in Blender, normalize axes/scale, decimate, bake textures, and accept provisional static doors/wheels. Quality and proportions would be compromised.

License attribution required if any derivative is distributed:

> “ЭП2Д ДМЦ” by FunnyLamp9704, licensed under CC BY 4.0.

## Transperth A-series 90s EMU — selected and integrated

- **Source**: https://sketchfab.com/3d-models/transperth-a-series-90s-emu-742f4a075a4d4cb5803ef5dda5ec818e
- **Author**: Mtafan (Ogfmh), credit to JoTrain
- **License**: CC BY 4.0
- **Shipped asset**: `game/transperth_2car.glb`
- **Geometry**: 132,956 triangles, 6 materials, 12 textures, one `Doors` animation
- **Dimensions**: 49.22 m × 3.02 m × 3.9 m body (pantograph reaches ~6.18 m)
- **Transform**: model length is X; runtime rotates each two-car set ±90° so the train runs along Z. Two sets form a four-car, ~99 m train.
- **Doors**: `Doors` clip is paused and scrubbed from 0 (closed) to 1.52 s (open) by the train's existing `doorProgress`.
- **Livery**: base-color atlas is recolored at runtime to a cream body with red/blue waistlines; `秋山线 / AKIYAMA LINE` side plaques are generated on a canvas.
- **Wheels**: 16 wheel groups are driven by the train's cumulative wheel rotation.
- **Instancing**: door leaves and wheels are rendered through four InstancedMeshes; the original animated nodes stay in the graph and feed per-instance matrices. Draw calls fell from 473 to about 382 in the low-quality chase test.
- **Front**: canvas destination board「秋山环线」and an「秋」roundel are added at the cab front; paint is tinted cream.
- **LOD/shadow**: interior meshes are hidden when the camera is more than 120 m away (60 m on low quality); interior/glass/emissive meshes do not cast shadows. A single invisible box proxy supplies the shadow silhouette.
- **Gangway**: textured corrugated rubber, steel end frames, roof cap and continuous red/blue waistlines.
- **Quality tiers**: low quality downsizes all material textures to 512 px; balanced uses 768 px; high keeps 1024 px base color but downsizes secondary PBR maps to 512 px.
- **Far LOD**: beyond 450 m the detailed model is replaced by the procedural four-car shell.
- **Fallback**: if the GLB fails to load, the procedural train exterior remains visible.

Attribution required if this asset or a derivative is distributed:

> “Transperth_a-series_90s_emu” by Mtafan, based on work by JoTrain, licensed under CC BY 4.0.

