# AI Creative Studio — Design System

## Visual modes

- **简洁** — the existing neutral interface and default for new browsers.
- **浅彩渐变** — 默认视觉风格，以轻柔粉白紫底图、Noomo 几何感字体和克制的像素细节构成。两种模式共用相同布局、内容和交互。
- The sidebar's style control stores the preference in browser storage under `acs-ui-theme-v2`. New users see 浅彩渐变 by default; a style change never alters project or artwork data.

## Color and material

The colorwash theme uses an irregular pink-purple haze along the bottom that fades upward into white. Its background contains no green: blush `#F2D3E5`, lilac `#DFD0F0`, and periwinkle `#EFE6F6` over `#FFFFFF`.

| Token | Value | Use |
| --- | --- | --- |
| `--studio-base` | `#FFFFFF` | Page ground beneath the color wash |
| `--studio-ink` | `#080B11` | Main text and high-contrast actions |
| `--studio-accent` | `#7F6B98` | Muted violet pixel marks and interaction accents |
| `--studio-selected-bg` | `#F0EBF8` | Selected cards, history rows, and format choices |
| `--studio-selected-border` | `#7F6B98` | Selection outlines and indicators |
| `--studio-blush` | `#F2D3E5` | Subtle pink wash at the bottom |
| `--studio-lilac` | `#DFD0F0` | Soft purple wash at the bottom |
| `--studio-periwinkle` | `#EFE6F6` | Cool lilac wash |

Panels use translucent white, a fine white edge, and 24–32 px backdrop blur. The canvas stage uses the same white glass surface and blur as the side panel. Keep generated artwork fully opaque and unfiltered; the ambient wash belongs behind the panels, never on the artwork itself.

The gradient is painted inside a bounded background layer and never contributes to page width or height. Keep color strongest along the lower edge and let it dissolve upward with overlapping, off-center haze rather than regular bands or spots. The application fills the embedding container with a 16 px outer inset and gap. A 200 px project sidebar sits beside the canvas and creation panel; the sidebar collapses to a 60 px rail when container width is below 960 px. Below 760 px, the canvas and creation panel stack inside a scrolling workspace, and expanded navigation overlays that workspace. Short containers use compact chrome. The outer page does not scroll.

Keep the workspace wrapper transparent and unfiltered. Apply glass once to each main material surface: the creation panel, canvas toolbar, artwork actions, version strip, AI preference module, community publishing dialog, and dropdowns. Tabs and footers inside an already blurred panel use translucent fills. The project sidebar's glass lives on its own pseudo-element, so its bottom dropdown can blur the workspace behind it. The host supplies native navigation and authentication; the studio has no top bar or account controls.

## Typography and component shape

- Display Latin: Space Grotesk. Technical labels and numeric metadata: IBM Plex Mono. Chinese body and headings: Noto Sans SC.
- Chinese body copy: 14 px, regular, about 1.68 line-height, subtle tracking. Field labels: 13 px/500–600. The primary direction section uses 15 px/600. AI preferences use a pale pink-purple glass panel, a 14 px/600 title with one `选填` tag, and 12 px glass choice chips. Keep the color restrained and avoid additional explanation labels.
- Panels, cards, controls, tags, preview images, and dropdowns use a consistent 2 px corner radius. Radio indicators retain their conventional circular shape.
- Use conventional rectangular controls and small square indicators on primary actions and selected states. Keep body text and icons conventional so the visual detail never obscures the action.
- Primary actions stay near-black with a muted violet pixel mark and a restrained hover glow. Selected states use `#F0EBF8` fills and `#7F6B98` borders; text remains dark grey. These interaction tokens are independent of the background gradient stops.
- The creation panel has no `完善细节` navigation tab. Keep the optional direction field visually primary and separate the AI preference module with whitespace and a fine divider. The AI module uses a pale pink-purple surface and glass choice chips rather than matching the regular form or using questionnaire cards. Show `选填` only beside its title. When custom preference text exists, highlight a `自定义` choice; choosing a preset replaces that custom value. After direction is entered, show one quiet in-form hint linking to the module. The sticky footer has one `立即生成` action.
- The `对话调整` tab keeps each turn and generated result in chronological order. Reference images appear as removable thumbnails above the composer; each generated result offers an explicit `用作参考图` action. Keep the composer unavailable until the first image exists and explain how to start from `创作方向`.
- Community cards keep the artwork as the main visual. Show only title, ratio, creator, and like/copy actions below the thumbnail; put brand, type, and style in the detail view. The modal uses a large, crisp preview on the left and title, creator, metadata, comments, likes, download, and a prominent copy action on the right. Keep the muted grey-purple accent and 2 px corners, including when the modal is portaled outside the app shell.
- Project history rows expose a quiet `…` action on hover/focus, with `编辑名称` and `删除项目` actions. Confirm deletion before removing a project from local history. Community-derived rows carry a small `Copy` badge beside the title; keep the badge legible when titles truncate.
- Artwork text is a fixed layer in this demo; do not add a text-edit surface. The canvas action is `发布到社区`.

## Motion and accessibility

- Hover: lift controls and cards by at most 1–2 px, with 140–180 ms eased color, shadow, and border transitions.
- Popovers and floating tools enter with a short fade and 4–5 px rise. Generation uses the existing single breathing status line; never add a percentage or fake progress.
- Respect `prefers-reduced-motion` by disabling decorative animation and transforms while preserving visible state changes.
- Keep visible focus rings and semantic warning/error colors. Do not change the UI copy or interaction flow as part of this design system.
