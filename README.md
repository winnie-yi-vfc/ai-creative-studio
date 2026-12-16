# AI Creative Studio

Desktop-first React + TypeScript + Vite frontend prototype for creating, sharing, and exporting brand artwork.

## Run locally

```bash
npm ci
npm run dev
```

Build with `npm run build` and preview the production bundle with `npm run preview`.

## Prototype behavior

- Static artwork is based on local SVG demo assets; this project does not connect to an AI image-generation backend.
- Project history and artwork versions are stored in the browser's local storage. Project titles can be renamed; community copies keep a `Copy` badge in history.
- Direction and optional detail preferences share one continuous form with two anchor links. Users confirm a human-readable summary before generating; model prompts are assembled internally and are not displayed.
- Optional AI detail preferences use a distinct inspiration panel. After a direction is entered, a contextual link guides users to those preferences; the sticky footer has one `立即生成` action.
- New projects show a short three-step guide on the empty canvas. Direction starts blank and is optional; brand remains required.
- Brand greeting cards use a horizontal 1200 × 675 (16:9) canvas; stickers use 1:1 and red packet covers use 3:4.
- Text is part of the local SVG demo artwork; the studio does not expose a text editor. Static exports support PNG, JPG, and SVG; generated motion versions export as GIF.
- Reference images support multi-select uploads and per-image usage notes. Images are resized in the browser before being saved locally.
- The community gallery supports browsing, type filters, sorting, likes, comments, downloads, publishing, and copying an artwork into a new project with its direction and detail preferences. Its cards omit brand, type, and style metadata; those appear in the artwork detail view. Community posts and likes are local demo data; comments stay in the current page session.
- The studio embeds in a host application. Native navigation and authentication belong to the host; project history and interface style controls live in the studio's left sidebar.

## UX handoff

See [UX.md](./UX.md) for the creation flow, field rules, demo boundaries, and frontend/backend integration considerations (Chinese).
