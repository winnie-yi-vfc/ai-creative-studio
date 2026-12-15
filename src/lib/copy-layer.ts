export type CopyFont = "serif" | "sans";
export type CopyRole = "brand" | "headline" | "body" | "accent";
export type CopyField = {
  id: string;
  label: string;
  value: string;
  font: CopyFont;
  color: string;
  baseColor: string;
  role: CopyRole;
  x: number;
  y: number;
  anchor: string;
  fontSize: number;
  fontWeight: string;
  letterSpacing: string;
  maxWidth: number;
};

const labels: Record<string, string> = {
  "brand-name": "品牌名称",
  "brand-en": "英文标识",
  headline: "主标题",
  "headline-line2": "主标题第二行",
  eyebrow: "眉题",
  subtitle: "副标题",
  recipient: "问候对象",
  "message-1": "文案 1",
  "message-2": "文案 2",
  "message-3": "文案 3",
  signature: "落款",
  "brand-footer": "底部署名",
  year: "年份",
};

function fontForStyle(style: string, role: CopyRole): CopyFont {
  if (style === "极简现代" || style === "大胆图形") return "sans";
  if (["自然写意", "复古胶片", "东方美学"].includes(style)) return "serif";
  return role === "headline" ? "serif" : "sans";
}

function paletteForStyle(style: string) {
  if (style === "极简现代") return { main: "#263238", secondary: "#65727A", accent: "#386477" };
  if (style === "复古胶片") return { main: "#514538", secondary: "#796B5A", accent: "#A35D3F" };
  if (style === "大胆图形") return { main: "#153E70", secondary: "#35485F", accent: "#D24C32" };
  if (style === "东方美学") return { main: "#183B32", secondary: "#66746A", accent: "#B43D32" };
  return { main: "#173D32", secondary: "#607168", accent: "#B43D32" };
}

function colorForStyle(style: string, role: CopyRole, kind: string, baseColor: string) {
  if ((kind === "sticker" || kind === "redpacket") && ["#FFFDF8", "#F5E6D8"].includes(baseColor.toUpperCase())) return baseColor;
  const palette = paletteForStyle(style);
  if (role === "brand" || role === "headline") return palette.main;
  if (role === "accent") return palette.accent;
  return palette.secondary;
}

export function restyleCopy(fields: CopyField[], style: string, kind: string): CopyField[] {
  return fields.map((field) => ({
    ...field,
    font: fontForStyle(style, field.role),
    color: colorForStyle(style, field.role, kind, field.baseColor),
  }));
}

function roleForField(id: string): CopyRole {
  if (id.startsWith("brand-")) return "brand";
  if (id.startsWith("headline") || id === "eyebrow") return "headline";
  if (id === "emblem") return "accent";
  return "body";
}

function labelForField(id: string, index: number, count: number) {
  return labels[id] || "文案 " + String(index + 1).padStart(2, "0") + (count > 1 ? " · " + (index + 1) : "");
}

function extractFields(doc: Document, style: string, kind: string): CopyField[] {
  const nodes = Array.from(doc.querySelectorAll("text[data-field]"));
  const groups = new Map<string, Element[]>();
  nodes.forEach((node, index) => {
    const id = node.getAttribute("data-field") || "copy-" + index;
    groups.set(id, [...(groups.get(id) || []), node]);
  });
  const root = doc.documentElement;
  const viewBox = (root.getAttribute("viewBox") || "").split(/[ ,]+/).map(Number);
  const width = viewBox.length === 4 && viewBox.every(Number.isFinite) ? viewBox[2] : Number(root.getAttribute("width") || 900);
  const fields = [...groups.entries()].map(([id, elements], index) => {
    const first = elements[0];
    const x = Number(first.getAttribute("x") || width / 2);
    const anchor = first.getAttribute("text-anchor") || "start";
    const margin = width * 0.08;
    const maxWidth = anchor === "middle" ? width - margin * 2 : anchor === "end" ? Math.max(120, x - margin) : Math.max(120, width - x - margin);
    const baseColor = first.getAttribute("fill") || "#173D32";
    const role = roleForField(id);
    const values = elements.map((node) => node.textContent || "");
    const value = values.every((part) => part === values[0]) ? values[0] : values.join("\n");
    return {
      id,
      label: labelForField(id, index, groups.size),
      value,
      font: fontForStyle(style, role),
      color: colorForStyle(style, role, kind, baseColor),
      baseColor,
      role,
      x,
      y: Number(first.getAttribute("y") || 80),
      anchor,
      fontSize: Number(first.getAttribute("font-size") || 24),
      fontWeight: first.getAttribute("font-weight") || "400",
      letterSpacing: first.getAttribute("letter-spacing") || "0",
      maxWidth,
    } satisfies CopyField;
  });
  return fields;
}

function widthForCharacter(character: string, fontSize: number) {
  return /[\u0000-\u00ff]/.test(character) ? fontSize * 0.58 : fontSize;
}

function wrapLine(line: string, maxWidth: number, fontSize: number) {
  const wrapped: string[] = [];
  let part = "";
  let partWidth = 0;
  for (const character of Array.from(line)) {
    const characterWidth = widthForCharacter(character, fontSize);
    if (part && partWidth + characterWidth > maxWidth) {
      wrapped.push(part);
      part = "";
      partWidth = 0;
    }
    part += character;
    partWidth += characterWidth;
  }
  wrapped.push(part);
  return wrapped;
}

export function createEditableArtwork(svg: string, style: string, kind: string) {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) throw new Error("作品素材格式有误，请重试。");
  const fields = extractFields(doc, style, kind);
  const root = doc.documentElement;
  const content = root.querySelector(":scope > g[data-artwork-content]");
  const group = content || doc.createElementNS("http://www.w3.org/2000/svg", "g");
  if (!content) {
    const keep = new Set(["title", "desc", "metadata"]);
    Array.from(root.children).forEach((child) => {
      if (keep.has(child.localName)) return;
      child.remove();
      if (child.localName !== "text") group.appendChild(child);
    });
    group.setAttribute("data-artwork-content", "true");
    root.appendChild(group);
  } else {
    group.querySelectorAll("text").forEach((node) => node.remove());
  }
  const title = root.querySelector("title");
  if (title) title.textContent = "品牌视觉插画";
  const description = root.querySelector("desc");
  if (description) description.textContent = "独立插画底图；所有文案均可分别排版与编辑。";
  return { svg: new XMLSerializer().serializeToString(root), copy: fields };
}

export function composeArtwork(svg: string, fields: CopyField[]) {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const group = doc.documentElement.querySelector(":scope > g[data-artwork-content]") || doc.documentElement;
  for (const field of fields) {
    const node = doc.createElementNS("http://www.w3.org/2000/svg", "text");
    node.setAttribute("data-field", field.id);
    node.setAttribute("x", String(field.x));
    node.setAttribute("y", String(field.y));
    node.setAttribute("text-anchor", field.anchor);
    node.setAttribute("fill", field.color);
    node.setAttribute("font-family", field.font === "sans" ? "Noto Sans CJK SC, PingFang SC, Arial, sans-serif" : "Noto Serif CJK SC, Songti SC, Georgia, serif");
    node.setAttribute("font-size", String(Math.max(14, field.fontSize)));
    node.setAttribute("font-weight", field.role === "headline" && field.font === "sans" ? "600" : field.fontWeight);
    node.setAttribute("letter-spacing", field.letterSpacing);
    const lines = field.value.split("\n").flatMap((line) => wrapLine(line, field.maxWidth, Math.max(14, field.fontSize)));
    lines.forEach((line, index) => {
      const span = doc.createElementNS("http://www.w3.org/2000/svg", "tspan");
      span.setAttribute("x", String(field.x));
      if (index) span.setAttribute("dy", String(Math.round(Math.max(14, field.fontSize) * 1.2)));
      span.textContent = line;
      node.appendChild(span);
    });
    group.appendChild(node);
  }
  return new XMLSerializer().serializeToString(doc.documentElement);
}
