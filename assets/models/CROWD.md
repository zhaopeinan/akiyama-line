# Crowd / human model notes

The station crowd has two layers:

1. **Current runtime crowd** — ten static posed human GLBs from Quaternius
   (CC0) are merged into one vertex-coloured mesh per pose and drawn as
   instanced meshes: male/female standing, hips, walking, looking-up, waving and covering-eyes poses. They
   replace the standing procedural silhouettes. The procedural humanoid
   remains the fallback and is still used for seated and alighting passengers,
   plus umbrellas and accessories.
2. **A future licensed GLB** — a downloaded Epic/Fab character can replace
   the Quaternius pose set once its licence and import settings are checked in.

## Shipped CC0 crowd

- **Pack**: Background Posed Humans by Quaternius
- **Source**: https://quaternius.com/packs/backgroundposedhumans.html
- **GLB conversions**: https://github.com/bstrauss23/quaternius-models
- **Licence**: CC0 1.0 Universal (public domain)
- **Files**: `assets/models/crowd/*.glb` (ten poses)
- **Note**: static posed meshes, no armature or animation clips; standing
  poses are scaled to 1.80 m by the converter.

## Epic-related sources (checked 2026-12-15)

Fab is Epic's marketplace and hosts free realistic human base meshes, for
example:

- `https://www.fab.com/listings/e04094c0-6e2c-4b16-ae25-b1034a7e34d3`
  — “Realistic Man Base Mesh rigged and ready with muscular build free”
- `https://www.fab.com/listings/4c7b0092-b1ce-4fd5-807d-5ca11c875819`
  — “Farah - Realistic Middle Age Women Free”

Sketchfab (also owned by Epic) exposes a public search API, but the download
endpoint requires an authenticated token:

```text
GET https://api.sketchfab.com/v3/search?type=models&q=person&downloadable=true  → 200
GET https://api.sketchfab.com/v3/models/<uid>/download                         → 401
```

Fab listings likewise do not expose direct model URLs to anonymous clients.
**Do not commit a Fab/Sketchfab asset until its licence, attribution and
redistribution terms have been checked.** A free download still has a licence;
free does not mean CC0.

## Import checklist for a replacement character

- Prefer a GLB with a humanoid scale of roughly 1.6–1.8 m and feet at the
  origin, facing +Z.
- Keep the source file and licence text under `assets/models/` and update
  `assets/models/CREDITS.md`.
- Compress with Draco/meshopt and keep the triangle count appropriate for an
  instanced platform crowd (target well under 10k triangles per character).
- The current four-part instancing can be swapped for one mesh only after the
  licence and colour-variation strategy are settled; do not lose the fallback.


## Fab hero passenger

Two platforms use the Fab Standard-License **Riya-Realistic girl** asset as a
hero attendant. The source Blender file was posed with the bundled `Poses`
action, baked to static geometry, decimated, and compressed to
`crowd/fab_riya_hero.glb` (~2.2 MB, optional local file). The GLB is not
committed to the public repository: Fab requires the asset to be embedded in a
project and not redistributed on a standalone basis. The 12 CC0 poses remain the
scalable crowd and the public fallback.
