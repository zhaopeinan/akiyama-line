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
