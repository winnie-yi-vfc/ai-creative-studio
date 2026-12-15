# AI Creative Studio

Desktop-first React + TypeScript + Vite frontend prototype for creating, editing, and exporting brand artwork.

## Run locally

```bash
npm ci
npm run dev
```

Build with `npm run build` and preview the production bundle with `npm run preview`.

## Prototype behavior

- Static artwork is based on local SVG demo assets; this project does not connect to an AI image-generation backend.
- Project history and artwork versions are stored in the browser's local storage.
- Brand greeting cards use a horizontal 1200 × 675 (16:9) canvas; stickers use 1:1 and red packet covers use 3:4.
- Text, font, and color edits are layered over the static artwork. Static exports support PNG, JPG, and SVG; generated motion versions export as GIF.
- Reference images support multi-select uploads and per-image usage notes. Images are resized in the browser before being saved locally.
- Account details and sign-out are frontend-only demo interactions; no credentials or authentication tokens are collected.

## UX handoff

See [UX.md](./UX.md) for the creation flow, field rules, demo boundaries, and frontend/backend integration considerations (Chinese).
