# Crowd / human model notes

The station crowd has two layers:

1. **Current runtime crowd** — a procedural humanoid built from a coat mesh
   (torso, shoulders, arms), a trousers mesh (hips, legs, shoes), a head mesh
   (neck, head, ears) and a hair cap. The four parts are instanced separately
   so each passenger can have an individual coat, trouser, skin and hair
   colour without extra draw calls. Passengers also vary in height and build.
2. **A future licensed GLB** — a downloaded character model can replace the
   procedural silhouette once its licence and import settings are checked in.
   The game does not yet auto-load a crowd GLB.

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
