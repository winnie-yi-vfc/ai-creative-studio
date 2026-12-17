# AI Creative Studio — Design System

## Visual modes

- **简洁** — the existing neutral interface.
- **浅彩渐变** — 默认视觉风格，以白色渐隐到中性灰紫雾面的底图、系统字体栈和克制的像素细节构成。两种模式共用相同布局、内容和交互。
- The sidebar's style control stores the preference in browser storage under `acs-ui-theme-v2`. New users see 浅彩渐变 by default; a style change never alters project or artwork data.

## Color and material

The colorwash theme uses a very low-saturation cool gray-lilac haze near the bottom that dissolves irregularly upward into white. The bottom tone is `#E9E8EF`, blending through `#F2F1F5` to `#FFFFFF`; keep the purple undertone subtle and avoid pink or green.

| Token | Value | Use |
| --- | --- | --- |
| `--studio-base` | `#FFFFFF` | Page ground beneath the color wash |
| `--studio-ink` | `#080B11` | Main text and high-contrast actions |
| `--studio-accent` | `#7F6B98` | Muted violet pixel marks and interaction accents |
| `--studio-selected-bg` | `#F0EBF8` | Selected cards, history rows, and format choices |
| `--studio-selected-border` | `#7F6B98` | Selection outlines and indicators |
| `--studio-mist` | `#E9E8EF` | Neutral cool gray-lilac haze at the bottom |
| `--studio-mist-light` | `#F2F1F5` | Lighter transition toward white |

Panels use translucent white, a fine white edge, and 24–32 px backdrop blur. The canvas stage uses the same translucent white fill and backdrop blur as the side panel, with no separate purple tint. Keep generated artwork fully opaque and unfiltered; the ambient wash belongs behind the panels, never on the artwork itself.

The gradient is painted inside a bounded background layer and never contributes to page width or height. Keep color strongest along the lower edge and let it dissolve upward with overlapping, off-center haze rather than regular bands or spots. The application fills the embedding container with a 16 px outer inset and gap. A 200 px project sidebar sits beside the canvas and creation panel; the sidebar collapses to a 60 px rail when container width is below 960 px. Below 760 px, the canvas and creation panel stack inside a scrolling workspace, and expanded navigation overlays that workspace. Short containers use compact chrome. The outer page does not scroll.

Keep the workspace wrapper transparent and unfiltered. Apply glass once to each main material surface: the creation panel, canvas toolbar, artwork actions, version strip, AI preference module, community publishing dialog, and dropdowns. Tabs and footers inside an already blurred panel use translucent fills. The project sidebar's glass lives on its own pseudo-element, so its bottom dropdown can blur the workspace behind it. The host supplies native navigation and authentication; the studio has no top bar or account controls.

## Typography and component shape

- The `简洁` theme retains its existing Noto Sans SC stack. `浅彩渐变` uses a native system UI stack for Latin and Chinese, with the operating system's monospace stack for technical labels and numeric metadata.
- Chinese body copy: 14 px, regular, about 1.68 line-height, subtle tracking. Field labels: 13 px/500–600. The primary direction section uses 15 px/600. AI preferences use a pale pink-purple glass panel, a 14 px/600 title with one `选填` tag, and 12 px glass choice chips. Keep the color restrained and avoid additional explanation labels.
- Panels, cards, controls, tags, preview images, and dropdowns use a consistent 2 px corner radius. Radio indicators retain their conventional circular shape.
- The empty canvas places content directly over a blurred translucent glass surface. Keep a visible violet dot grid and a restrained edge/shadow to distinguish the stage without an opaque white fill. Keep artwork opaque, crisp, and unfiltered. Do not show placeholder size text before a type is chosen. Center onboarding as one compact group with quiet unboxed `01`–`03` markers; put a `👉` after the first instruction to point toward the creation panel. Style the community callout as a low-priority ghost button with a fine border and light fill; avoid directional arrows that could point users toward the adjacent panel. Empty-version and custom-style placeholders use neutral white/lilac surfaces. Reference-image uploads support up to 10 images at 20 MB each and retain generous padding.
- Use conventional rectangular controls and small square indicators on primary actions and selected states. Keep body text and icons conventional so the visual detail never obscures the action. The classic theme's selected type card uses a stronger violet border, tinted fill, and small dot; it does not use a checkmark.
- Primary actions stay near-black with a muted violet pixel mark and a restrained hover glow. Colorwash selected states use `#F0EBF8` fills and `#7F6B98` borders; text remains dark grey. These interaction tokens are independent of the background gradient stops.
- The creation panel has no `完善细节` navigation tab. On a new canvas, leave brand and artwork type unselected and leave visual style empty; preserve existing selections in saved projects. The sticky footer begins with `AI分析`. Its click does not generate artwork: show a non-cancelable, single-line indeterminate AI state over the whole right panel, then anchor the expanded module below the sticky tabs. Type each preference label character by character and reveal its choice chips in sequence; after the final line, realign the module using the expanded layout. Stay on `创作方向` and change the footer action to `立即生成`; subsequent generation uses that action directly. Do not show percentages. Respect reduced motion with a static loading state and no typewriter motion. The AI module uses a pale pink-purple surface and glass choice chips, and shows `选填` only beside its title.
- The `对话调整` tab keeps each turn and generated result in chronological order. After generation finishes, select and scroll to this tab; its timeline includes the generated result. Composer attachments are removable and numbered by type (`图1`/`图2` for uploaded or generated images; `文件1`/`文件2` for other uploaded files). The current canvas preview and every version thumbnail have a bottom-right `添加到对话` entry that adds that exact static or GIF version as an image reference. Use a clearly labeled multiline composer capped at 1000 characters, a short placeholder, and an explicit `发送` button. Enter inserts a newline; Shift+Enter sends. When the active canvas version is empty or GIF, select the latest static version of the current type as the conversation source. Keep composer unavailable until a compatible static image exists.
- Community cards keep the artwork as the main visual. Show only title, ratio, creator, and like/copy actions below the thumbnail; put brand, type, and style in the detail view. The modal uses a large, crisp preview on the left and title, creator, metadata, comments, likes, download, and a prominent copy action on the right. Keep the muted grey-purple accent and 2 px corners, including when the modal is portaled outside the app shell.
- The Community `发布作品` trigger is a near-black control with a leading plus icon and no trailing chevron; preserve its existing dropdown behavior. A canvas-origin publish stays on Canvas and shows a glass success toast with an underlined text action `前往社区`; community-origin publish stays in Community.
- Project navigation collapses and expands with a short grid-width transition and a soft fade/slide for labels and project history. Respect reduced motion by disabling the transition.
- Project history rows expose a quiet `…` action on hover/focus. Its compact horizontal icon menu contains edit and red delete actions; confirm deletion before removing a project from local history. Community-derived rows carry a small `Copy` badge beside the title; keep the badge legible when titles truncate.
- Artwork text is a fixed layer in this demo; do not add a text-edit surface. The canvas action is `发布到社区`.

## Motion and accessibility

- Hover: lift controls and cards by at most 1–2 px, with 140–180 ms eased color, shadow, and border transitions.
- Popovers and floating tools enter with a short fade and 4–5 px rise. Generation uses the existing single breathing status line; never add a percentage or fake progress.
- Respect `prefers-reduced-motion` by disabling decorative animation and transforms while preserving visible state changes.
- Keep visible focus rings and semantic warning/error colors. Do not change the UI copy or interaction flow as part of this design system.
