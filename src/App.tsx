import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  Film,
  FolderOpen,
  ImagePlus,
  Layers,
  Maximize2,
  Pencil,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { renderMotionGif, type MotionPreset } from "./lib/gif-export";
import { composeArtwork, createEditableArtwork, type CopyField } from "./lib/copy-layer";

type Kind = "greeting" | "sticker" | "redpacket" | "poster";
type Panel = "input" | "questions" | "brief";
type LeftTool = "copy" | "export" | "motion" | null;
type MotionVariant = { id: string; versionId: string; idea: string; title: string; blob: string; created: string };
type ReferenceImage = { id: string; name: string; src: string; description: string };
type Input = {
  brand: string;
  customBrand: string;
  kind: Kind;
  style: string;
  description: string;
  referenceImages: ReferenceImage[];
  reference?: string;
  referenceName?: string;
  referenceDescription?: string;
  styleName: string;
  styleDescription: string;
  styleReference: string;
  styleReferenceName: string;
};
type Version = {
  id: string;
  number: number;
  stage: "initial" | "final";
  svg: string;
  input: Input;
  prompt: string;
  answers: string[];
  copy: CopyField[];
  created: string;
  staticConfirmed?: boolean;
  format?: "static" | "gif";
  gif?: string;
  sourceVersionId?: string;
  motionTitle?: string;
};
type Session = {
  id: string;
  input: Input;
  versions: Version[];
  selected: string;
  panel: Panel;
  detailsGenerated: boolean;
  answers: string[];
  question: number;
  prompt: string;
  promptSourceDirty: boolean;
  briefDirty: boolean;
  copyDirty: boolean;
  copy: CopyField[];
  staticConfirmed: boolean;
  motionStage: "confirm-static" | "ask" | "choose" | "done" | "";
  motionSelected: string[];
  motionVariants: MotionVariant[];
  previewMotionId: string;
};
type SavedProject = { id: string; title: string; created: string; updated: string; session: Session };
type ProjectWorkspace = { version: 1; activeProjectId: string; projects: SavedProject[] };
const kinds: { id: Kind; label: string; en: string; size: string; ratio: string; width: number; height: number }[] = [
  {
    id: "greeting",
    label: "品牌贺卡",
    en: "Greeting card",
    size: "1200 × 675",
    ratio: "16:9",
    width: 1200,
    height: 675,
  },
  {
    id: "sticker",
    label: "表情包 / 贴纸",
    en: "Meme & sticker",
    size: "900 × 900",
    ratio: "1:1",
    width: 900,
    height: 900,
  },
  {
    id: "redpacket",
    label: "红包封面",
    en: "Red packet cover",
    size: "957 × 1278",
    ratio: "3:4",
    width: 957,
    height: 1278,
  },
  { id: "poster", label: "活动海报", en: "Poster", size: "900 × 1200", ratio: "3:4", width: 900, height: 1200 },
];
function artworkKind(kind: Kind, svg: string) {
  const base = kinds.find((item) => item.id === kind)!;
  const raw = svg.match(/viewBox=["']([^"']+)["']/i)?.[1];
  const values = raw?.trim().split(/[\s,]+/).map(Number);
  const width = values?.length === 4 ? values[2] : NaN;
  const height = values?.length === 4 ? values[3] : NaN;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return base;
  let a = Math.round(width);
  let b = Math.round(height);
  while (b) [a, b] = [b, a % b];
  const divisor = a || 1;
  return {
    ...base,
    width,
    height,
    size: `${Math.round(width)} × ${Math.round(height)}`,
    ratio: `${Math.round(width / divisor)}:${Math.round(height / divisor)}`,
  };
}
const initialInput: Input = {
  brand: "VF集团",
  customBrand: "",
  kind: "greeting",
  style: "自然写意",
  description:
    "山野的宁静和新年的温度，保留东方留白与山形构图。",
  referenceImages: [],
  styleName: "",
  styleDescription: "",
  styleReference: "",
  styleReferenceName: "",
};
const styleOptions = [
  { id: "自然写意", name: "自然写意", image: "/styles/natural.svg" },
  { id: "极简现代", name: "极简现代", image: "/styles/modern.svg" },
  { id: "复古胶片", name: "复古胶片", image: "/styles/retro.svg" },
  { id: "大胆图形", name: "大胆图形", image: "/styles/bold.svg" },
  { id: "东方美学", name: "东方美学", image: "/styles/oriental.svg" },
  { id: "由品牌决定", name: "品牌适配", image: "/styles/brand.svg" },
] as const;
const motionIdeas: Record<Kind, Array<{ id: MotionPreset; title: string; detail: string }>> = {
  greeting: [
    { id: "snow", title: "轻雪缓落", detail: "细雪从画面上方轻轻掠过" },
    { id: "light-sweep", title: "晨光游移", detail: "一束暖光缓慢经过山线" },
    { id: "soft-zoom", title: "镜头轻推", detail: "画面慢慢靠近，再回到原位" },
    { id: "float", title: "山影浮动", detail: "山影轻轻上浮，呼吸般循环" },
  ],
  sticker: [
    { id: "float", title: "轻轻弹跳", detail: "贴纸柔和起伏，停留片刻" },
    { id: "soft-zoom", title: "节奏放大", detail: "图形轻推近后缓缓归位" },
    { id: "light-sweep", title: "亮面划过", detail: "一抹光沿贴纸表面掠过" },
    { id: "snow", title: "点点飘落", detail: "少量细点围绕主体落下" },
  ],
  redpacket: [
    { id: "light-sweep", title: "金光掠过", detail: "暖金光轻扫封面纹样" },
    { id: "soft-zoom", title: "封面微启", detail: "封面平缓靠近，突出祝福" },
    { id: "float", title: "祝福浮现", detail: "画面轻轻升起后自然停驻" },
    { id: "snow", title: "新岁飘雪", detail: "几片雪花慢慢落下" },
  ],
  poster: [
    { id: "soft-zoom", title: "镜头轻推", detail: "海报内容缓慢推近，再归位" },
    { id: "light-sweep", title: "光线流动", detail: "柔和光影扫过重点区域" },
    { id: "float", title: "层次浮动", detail: "构图轻轻漂浮，留住视线" },
    { id: "snow", title: "氛围粒子", detail: "细小粒子缓慢穿过画面" },
  ],
};
const questions: Record<
  Kind,
  { title: string; hint: string; options: string[] }[]
> = {
  greeting: [
    {
      title: "这份祝福，想送给谁？",
      hint: "不同的收件人，会影响文案的亲近程度。",
      options: ["品牌的朋友与顾客", "合作伙伴", "团队与同事"],
    },
    {
      title: "让哪种新年气氛留在画面里？",
      hint: "我们会据此调整画面的色彩与表达。",
      options: [
        "山野宁静，温暖克制",
        "热闹喜庆，有节日感",
        "轻松有趣，带一点惊喜",
      ],
    },
    {
      title: "贺卡画面更适合哪种构图？",
      hint: "文案可以在后续单独编辑。",
      options: [
        "雪峰为主，留白更多",
        "山径穿林，层次丰富",
        "日轮点景，画面简洁",
      ],
    },
  ],
  sticker: [
    {
      title: "贴纸最常出现在哪里？",
      hint: "选择使用场景，确定识别度与细节。",
      options: ["聊天表情", "社群互动", "线下贴纸"],
    },
    {
      title: "用哪一种情绪打招呼？",
      hint: "让品牌有一点自己的性格。",
      options: ["轻松俏皮", "坚定有态度", "温暖鼓励"],
    },
    {
      title: "贴纸画面偏好哪种构图？",
      hint: "文字可在后续单独编辑。",
      options: ["主体居中，方便裁切", "留白多一些", "图形更大胆"],
    },
  ],
  redpacket: [
    {
      title: "这份红包准备送给谁？",
      hint: "我们会调整品牌露出与祝福风格。",
      options: ["品牌顾客", "亲友与同事", "社群成员"],
    },
    {
      title: "你偏好哪种节日表达？",
      hint: "封面在小尺寸里也需要鲜明可辨。",
      options: ["经典朱红与金色", "山野绿与暖金", "大胆的现代图形"],
    },
    {
      title: "红包封面偏好哪种版式？",
      hint: "祝福文案稍后可以直接编辑。",
      options: ["中心徽章", "上下分区", "竖向留白"],
    },
  ],
  poster: [
    {
      title: "海报主要想让大家做什么？",
      hint: "明确行动，让信息更容易被看见。",
      options: ["参加品牌活动", "了解新品", "分享品牌故事"],
    },
    {
      title: "海报画面更突出什么？",
      hint: "文字可以在后续单独编辑。",
      options: ["山野风景", "品牌产品", "活动现场"],
    },
    {
      title: "海报会放在哪里？",
      hint: "不同渠道决定信息密度。",
      options: ["社交媒体", "门店展示", "活动现场"],
    },
  ],
};
const emptySession = (id = makeId()): Session => ({
  id,
  input: { ...initialInput },
  versions: [],
  selected: "",
  panel: "input",
  detailsGenerated: false,
  answers: [],
  question: 0,
  prompt: "",
  promptSourceDirty: true,
  briefDirty: false,
  copyDirty: false,
  copy: [],
  staticConfirmed: false,
  motionStage: "",
  motionSelected: [],
  motionVariants: [],
  previewMotionId: "",
});
const storageKey = "ridge-creative-studio-v1";
const projectStorageKey = "ridge-creative-projects-v2";

function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `project-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function legacyReferenceId(src: string) {
  let hash = 5381;
  for (let index = 0; index < src.length; index += 1) hash = (hash * 33) ^ src.charCodeAt(index);
  return `legacy-ref-${(hash >>> 0).toString(36)}`;
}

function validReferenceImage(value: unknown): value is ReferenceImage {
  const image = value as Partial<ReferenceImage> | null;
  return !!image && typeof image.id === "string" && typeof image.name === "string" &&
    typeof image.src === "string" && image.src.startsWith("data:image/") &&
    (image.description === undefined || typeof image.description === "string");
}

function validInput(value: unknown): value is Input {
  const v = value as Partial<Input> | null;
  return (
    !!v &&
    typeof v.brand === "string" &&
    typeof v.customBrand === "string" &&
    typeof v.style === "string" &&
    typeof v.description === "string" &&
    kinds.some((k) => k.id === v.kind)
  );
}

function normalizeInput(value: unknown): Input | null {
  if (!validInput(value)) return null;
  const raw = value as Input & { reference?: unknown; referenceName?: unknown; referenceDescription?: unknown };
  const { reference, referenceName, referenceDescription, ...current } = raw;
  const savedReferences = Array.isArray(raw.referenceImages)
    ? raw.referenceImages.filter(validReferenceImage).map((image) => ({ ...image, description: image.description || "" }))
    : [];
  const referenceImages = savedReferences.length
    ? savedReferences
    : typeof reference === "string" && reference.startsWith("data:image/")
      ? [{
        id: legacyReferenceId(reference),
        name: typeof referenceName === "string" ? referenceName : "参考图片",
        src: reference,
        description: typeof referenceDescription === "string" ? referenceDescription : "",
      }]
      : [];
  return {
    ...initialInput,
    ...current,
    brand: ["山间 / RIDGE", "山间"].includes(raw.brand) ? "VF集团" : raw.brand,
    referenceImages,
    styleName: typeof raw.styleName === "string" ? raw.styleName : "",
    styleDescription: typeof raw.styleDescription === "string" ? raw.styleDescription : "",
    styleReference: typeof raw.styleReference === "string" ? raw.styleReference : "",
    styleReferenceName: typeof raw.styleReferenceName === "string" ? raw.styleReferenceName : "",
  };
}

function validCopyField(value: unknown): value is CopyField {
  const field = value as CopyField | null;
  return !!field && typeof field.id === "string" && typeof field.label === "string" &&
    typeof field.value === "string" && (field.font === "serif" || field.font === "sans") &&
    /^#[0-9a-f]{6}$/i.test(field.color) && /^#[0-9a-f]{6}$/i.test(field.baseColor) &&
    ["brand", "headline", "body", "accent"].includes(field.role) &&
    [field.x, field.y, field.fontSize, field.maxWidth].every((n) => Number.isFinite(n)) &&
    typeof field.anchor === "string" && typeof field.fontWeight === "string" &&
    typeof field.letterSpacing === "string";
}

function validMotionStage(value: unknown): value is Session["motionStage"] {
  return value === "" || value === "confirm-static" || value === "ask" || value === "choose" || value === "done";
}

function normalizeVersion(value: unknown): Version | null {
  const version = value as Partial<Version> | null;
  const input = normalizeInput(version?.input);
  if (!version || typeof version.id !== "string" || !Number.isFinite(version.number) ||
      (version.stage !== "initial" && version.stage !== "final") || typeof version.svg !== "string" ||
      !version.svg.includes("<svg") || !input || typeof version.prompt !== "string" ||
      !Array.isArray(version.answers) || !version.answers.every((answer) => typeof answer === "string") ||
      typeof version.created !== "string" || Number.isNaN(Date.parse(version.created))) return null;
  const copy = Array.isArray(version.copy) ? version.copy.filter(validCopyField) : [];
  if (!copy.length) {
    try { copy.push(...createEditableArtwork(version.svg, input.style, input.kind).copy); } catch {}
  }
  if (version.format === "gif" && (typeof version.gif !== "string" || !version.gif.startsWith("data:image/gif"))) return null;
  return { ...version, input, copy, format: version.format === "gif" ? "gif" : "static", staticConfirmed: !!version.staticConfirmed } as Version;
}

function normalizeSession(value: unknown, idOverride?: string): Session | null {
  const raw = value as Partial<Session> | null;
  const input = normalizeInput(raw?.input);
  if (!raw || !input || !Array.isArray(raw.versions)) return null;
  const versions = raw.versions.map(normalizeVersion).filter((version): version is Version => !!version);
  const selected = versions.some((version) => version.id === raw.selected)
    ? String(raw.selected)
    : versions.at(-1)?.id ?? "";
  const selectedVersion = versions.find((version) => version.id === selected);
  const legacyCopy = Array.isArray(raw.copy) ? raw.copy.filter(validCopyField) : [];
  if (selectedVersion && raw.copyDirty && legacyCopy.length) {
    selectedVersion.copy = legacyCopy;
    const editedBrand = legacyCopy.find((field) => field.id === "brand-name")?.value;
    if (editedBrand !== undefined) selectedVersion.input = { ...selectedVersion.input, brand: "自定义品牌", customBrand: editedBrand.trim() };
  }
  const motionVariants = Array.isArray(raw.motionVariants)
    ? raw.motionVariants.filter((variant): variant is MotionVariant => {
      const item = variant as MotionVariant | null;
      return !!item && typeof item.id === "string" && versions.some((version) => version.id === item.versionId) &&
        typeof item.idea === "string" && typeof item.title === "string" &&
        typeof item.blob === "string" && item.blob.startsWith("data:image/gif") &&
        typeof item.created === "string" && !Number.isNaN(Date.parse(item.created));
    })
    : [];
  const panel: Panel = versions.length
    ? ["copy", "motion"].includes(String(raw.panel)) ? "brief"
      : ["input", "questions", "brief"].includes(String(raw.panel)) ? raw.panel as Panel : "brief"
    : "input";
  versions.forEach((version) => {
    if (motionVariants.some((item) => item.versionId === version.id)) version.staticConfirmed = true;
  });
  if (selectedVersion && raw.staticConfirmed) selectedVersion.staticConfirmed = true;
  if (selectedVersion && raw.copyDirty) {
    selectedVersion.staticConfirmed = false;
  }
  let nextNumber = Math.max(0, ...versions.map((version) => version.number)) + 1;
  motionVariants.forEach((variant) => {
    const source = versions.find((version) => version.id === variant.versionId);
    if (source && !versions.some((version) => version.id === variant.id)) {
      versions.push({ ...source, id: variant.id, number: nextNumber++, format: "gif", gif: variant.blob,
        sourceVersionId: source.id, motionTitle: variant.title, created: variant.created, staticConfirmed: true });
    }
  });
  const answers = Array.isArray(raw.answers) ? raw.answers.filter((answer): answer is string => typeof answer === "string") : [];
  const detailsGenerated = typeof raw.detailsGenerated === "boolean"
    ? raw.detailsGenerated
    : raw.panel === "questions" || raw.panel === "brief" || answers.length > 0 || versions.length > 0 ||
      (typeof raw.prompt === "string" && raw.prompt.length > 0);
  const prompt = typeof raw.prompt === "string" && raw.prompt
    ? raw.prompt
    : versions.length ? makePrompt(input, answers) : "";
  const promptSourceDirty = typeof raw.promptSourceDirty === "boolean" ? raw.promptSourceDirty : !prompt.trim();
  return {
    ...emptySession(idOverride || (typeof raw.id === "string" ? raw.id : makeId())),
    input,
    versions,
    selected,
    panel,
    detailsGenerated,
    answers,
    question: Number.isInteger(raw.question) && Number(raw.question) >= 0 && Number(raw.question) < questions[input.kind].length ? Number(raw.question) : 0,
    prompt,
    promptSourceDirty,
    briefDirty: !!raw.briefDirty,
    copyDirty: !!raw.copyDirty,
    copy: selectedVersion?.copy ?? [],
    staticConfirmed: !!selectedVersion?.staticConfirmed,
    motionStage: !selectedVersion ? "" : !selectedVersion.staticConfirmed ? "confirm-static"
      : motionVariants.some((variant) => variant.versionId === selected) ? "done"
      : validMotionStage(raw.motionStage) && ["ask", "choose", "done"].includes(String(raw.motionStage)) ? raw.motionStage! : "choose",
    motionSelected: Array.isArray(raw.motionSelected) ? raw.motionSelected.filter((value): value is string => typeof value === "string") : [],
    motionVariants: [],
    previewMotionId: "",
  };
}

function readSession(): Session {
  try {
    return normalizeSession(JSON.parse(localStorage.getItem(storageKey) || "null")) ?? emptySession();
  } catch {
    return emptySession();
  }
}

function projectTitle(session: Session) {
  const type = kinds.find((kind) => kind.id === session.input.kind)?.label ?? "创作";
  return `${brandName(session.input).trim() || "未命名品牌"} · ${type}`;
}

function readProjectWorkspace(): ProjectWorkspace {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(projectStorageKey);
    const stored = JSON.parse(raw || "null");
    if (stored?.version === 1 && Array.isArray(stored.projects)) {
      const projects: SavedProject[] = stored.projects.flatMap((project: Partial<SavedProject> | null) => {
        if (!project || typeof project.id !== "string" || typeof project.title !== "string" ||
            typeof project.created !== "string" || Number.isNaN(Date.parse(project.created)) ||
            typeof project.updated !== "string" || Number.isNaN(Date.parse(project.updated))) return [];
        const session = normalizeSession(project.session, project.id);
        return session ? [{ ...project, session } as SavedProject] : [];
      });
      if (projects.length !== stored.projects.length) {
        try { if (raw) localStorage.setItem(projectStorageKey + "-recovery", raw); } catch {}
      }
      const active = projects.some((project) => project.id === stored.activeProjectId)
        ? stored.activeProjectId
        : projects.at(-1)?.id ?? "";
      if (projects.length && active) return { version: 1, activeProjectId: active, projects };
    }
  } catch {}

  if (raw) {
    try { localStorage.setItem(projectStorageKey + "-recovery", raw); } catch {}
  }

  const legacy = readSession();
  const id = legacy.id || makeId();
  const migrated = { ...legacy, id };
  return {
    version: 1,
    activeProjectId: id,
    projects: [{ id, title: projectTitle(migrated), created: new Date().toISOString(), updated: new Date().toISOString(), session: migrated }],
  };
}
function brandName(input: Input) {
  return input.brand === "自定义品牌" ? input.customBrand.trim() : input.brand;
}
function makePrompt(input: Input, answers: string[]) {
  const styleLine = input.style === "自定义风格"
    ? `自定义风格：${input.styleName || "未命名"}。${input.styleDescription.trim()}`
    : `视觉风格：${input.style}。`;
  const referenceNote = input.referenceImages.length
    ? `\n参考图片：${input.referenceImages.map((image, index) => `参考图${index + 1}${image.description.trim() ? `（${image.description.trim()}）` : ""}`).join("；")}；借鉴其构图和色彩。`
    : "";
  return `为「${brandName(input)}」创作${kinds.find((k) => k.id === input.kind)!.label}的纯视觉画面。\n${styleLine}\n创作方向：${input.description.trim() || "结合品牌气质，以清晰构图、简洁色彩呈现。"}\n${questions[input.kind].map((q, i) => `${q.title} ${answers[i] || "由创作方向决定"}`).join("\n")}\n画面要求：不生成任何文字、字母或品牌标识；保持画面干净，为后续单独排版预留位置。${referenceNote}${input.style === "自定义风格" && input.styleReference ? "\n参考用户上传的视觉风格图片。" : ""}`;
}
function selectLoadingMessage(mode: "static" | "gif", input: Input) {
  if (mode === "gif") return "正在为这张静态作品制作动效版本…";
  const messages = [
    `正在为「${brandName(input)}」生成新的视觉画面…`,
    "画面正在慢慢成形…",
    "正在整理这次创作的色彩与构图…",
  ];
  return messages[Math.floor(Math.random() * messages.length)];
}
function imagePalette(input: Input, answers: string[]): Record<string, string> {
  if (input.style === "复古胶片") return { "#173D32": "#494B3D", "#B43D32": "#A35D3F", "#E2E9E2": "#DDDCCF" };
  if (input.style === "大胆图形" || answers[1]?.includes("现代图形")) return { "#173D32": "#153E70", "#B43D32": "#D24C32", "#E2E9E2": "#DAE4EF" };
  if (answers[1]?.includes("热闹喜庆")) return { "#173D32": "#8E2F2B", "#B43D32": "#C58F42", "#E2E9E2": "#F1DDD5" };
  if (input.kind === "redpacket" && answers[1]?.includes("山野绿")) return { "#B43D32": "#214E3A", "#173D32": "#153728" };
  return {};
}

function customizeSvg(svg: string, input: Input, answers: string[]) {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) throw Error("作品素材格式有误，请重试。");
  const brand = brandName(input);
  const isDefault = brand === "山间 / RIDGE";
  const brandLabel = isDefault ? "山间" : brand;
  doc.querySelectorAll('[data-field="brand-name"]').forEach((node) => {
    node.textContent = brandLabel;
  });
  if (!isDefault) {
    doc.querySelectorAll('[data-field="brand-footer"], [data-field="signature"]').forEach((node) => {
      node.textContent = (node.textContent || "").replaceAll("山间", brandLabel);
    });
  }
  const palette = imagePalette(input, answers);
  doc.querySelectorAll("[fill], [stroke]").forEach((node) => {
    for (const attribute of ["fill", "stroke"]) {
      const current = (node.getAttribute(attribute) || "").toUpperCase();
      if (palette[current]) node.setAttribute(attribute, palette[current]);
    }
  });
  return new XMLSerializer().serializeToString(doc.documentElement);
}

function mergeCopyFields(defaults: CopyField[], existing: CopyField[], input: Input) {
  const previous = new Map(existing.map((field) => [field.id, field]));
  return defaults.map((field) => {
    const override = previous.get(field.id);
    let next = override ? { ...field, ...override, id: field.id, label: field.label } : field;
    if (field.id === "brand-name") {
      const brand = brandName(input);
      next = { ...next, value: brand === "山间 / RIDGE" ? "山间" : brand };
    }
    if (field.id === "brand-en" && brandName(input) !== "山间 / RIDGE" && !override) {
      next = { ...next, value: "" };
    }
    if (field.id === "brand-footer") {
      const brand = brandName(input) === "山间 / RIDGE" ? "山间" : brandName(input);
      const separator = next.value.indexOf("·");
      next = { ...next, value: brand + (separator >= 0 ? `  ${next.value.slice(separator)}` : "") };
    }
    return next;
  });
}

async function artwork(
  input: Input,
  stage: "initial" | "final",
  alternate: boolean,
  answers: string[],
  prompt: string,
  currentCopy: CopyField[] = [],
): Promise<{ svg: string; copy: CopyField[] }> {
  const path = "/artworks/" + input.kind + "-" + (alternate ? "alternate" : stage) + ".svg";
  const res = await fetch(path);
  if (!res.ok) throw Error("作品素材暂时无法加载，请重试。");
  const source = await res.text();
  if (!source.includes("<svg")) throw Error("作品素材格式有误，请重试。");
  const styled = customizeSvg(source, input, answers);
  const prepared = createEditableArtwork(styled, input.style, input.kind);
  const copy = mergeCopyFields(prepared.copy, stage === "final" ? currentCopy : [], input);
  const doc = new DOMParser().parseFromString(prepared.svg, "image/svg+xml");
  const metadata = doc.createElementNS("http://www.w3.org/2000/svg", "metadata");
  metadata.textContent = JSON.stringify({
    brand: brandName(input),
    style: input.style,
    styleName: input.styleName,
    description: input.description,
    references: input.referenceImages.map(({ name, description }) => ({ name, description })),
    answers,
    prompt,
    stage,
    textLayer: "editable",
  });
  doc.documentElement.appendChild(metadata);
  return { svg: new XMLSerializer().serializeToString(doc.documentElement), copy };
}
function svgUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
function isGif(version: Version | undefined) {
  return version?.format === "gif" && !!version.gif;
}
function versionPreview(version: Version) {
  return isGif(version) ? version.gif! : svgUrl(composeArtwork(version.svg, version.copy));
}

export default function App() {
  const [workspace, setWorkspace] = useState<ProjectWorkspace>(readProjectWorkspace);
  const [recoveryAvailable] = useState(() => !!localStorage.getItem(projectStorageKey + "-recovery"));
  const workspaceRef = useRef(workspace);
  const activeProject = workspace.projects.find((project) => project.id === workspace.activeProjectId) ?? workspace.projects[0];
  const session = activeProject?.session ?? emptySession();
  const setSession = (update: Session | ((current: Session) => Session)) => {
    setWorkspace((currentWorkspace) => {
      const currentProject = currentWorkspace.projects.find((project) => project.id === currentWorkspace.activeProjectId);
      if (!currentProject) return currentWorkspace;
      const nextSession = typeof update === "function" ? update(currentProject.session) : update;
      const now = new Date().toISOString();
      const nextWorkspace = {
        ...currentWorkspace,
        projects: currentWorkspace.projects.map((project) => project.id === currentProject.id
          ? { ...project, title: projectTitle(nextSession), updated: now, session: { ...nextSession, id: project.id } }
          : project),
      };
      return nextWorkspace;
    });
  };
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [promptLoading, setPromptLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [styleUploadError, setStyleUploadError] = useState("");
  const [zoom, setZoom] = useState(false);
  const [previewOverrideId, setPreviewOverrideId] = useState("");
  const [saveStatus, setSaveStatus] = useState("已保存到本机");
  const [leftTool, setLeftTool] = useState<LeftTool>(null);
  const [toolError, setToolError] = useState("");
  const [projectMenu, setProjectMenu] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const [downloadFormat, setDownloadFormat] = useState<"png" | "jpg" | "svg">("png");
  const [loadingMessage, setLoadingMessage] = useState("");
  const baseTitle = useRef(document.title);
  const pendingCompletion = useRef("");
  const generation = useRef(0);
  const detailTransition = useRef(0);
  const promptTransition = useRef(0);
  const uploadGeneration = useRef(0);
  const uploadInput = useRef<HTMLInputElement>(null);
  const styleUploadInput = useRef<HTMLInputElement>(null);
  const versionList = useRef<HTMLDivElement>(null);
  const lastAction = useRef<{ stage: "initial" | "final"; alternate: boolean }>(
    { stage: "initial", alternate: false },
  );
  const selected = session.versions.find((v) => v.id === session.selected);
  const sortedProjects = [...workspace.projects].sort((a, b) => b.updated.localeCompare(a.updated));
  const currentKind = kinds.find((k) => k.id === session.input.kind)!;
  const currentKindVersions = session.versions.filter((version) => version.input.kind === session.input.kind && !isGif(version));
  const hasCurrentKindVersion = currentKindVersions.length > 0;
  const selectedKind = selected ? artworkKind(selected.input.kind, selected.svg) : currentKind;
  const showSelectedArtwork = !!selected && (selected.input.kind === session.input.kind || previewOverrideId === selected.id);
  const previewKind = showSelectedArtwork ? selectedKind : currentKind;
  const detailQuestions = questions[session.input.kind];
  useEffect(() => {
    try {
      localStorage.setItem(projectStorageKey, JSON.stringify(workspace));
      setSaveStatus(recoveryAvailable ? "已保留异常项目备份" : "已保存到本机");
    } catch {
      setSaveStatus("存储空间不足，请下载作品");
    }
  }, [workspace, recoveryAvailable]);
  useEffect(() => { workspaceRef.current = workspace; }, [workspace]);
  useEffect(() => {
    if (session.panel !== "brief" || !session.promptSourceDirty || promptLoading) return;
    openPromptReview();
  }, [session.id, session.panel, session.promptSourceDirty, promptLoading]);
  useEffect(() => {
    if (!selected || selected.input.kind === session.input.kind || previewOverrideId === selected.id) return;
    setSession((current) => current.selected === selected.id
      ? { ...current, selected: "", copy: [], copyDirty: false, staticConfirmed: false, motionStage: "", motionSelected: [], previewMotionId: "" }
      : current);
  }, [selected?.id, session.input.kind, previewOverrideId]);
  useEffect(() => {
    const target = Array.from(versionList.current?.querySelectorAll<HTMLElement>("[data-version-id]") ?? [])
      .find((element) => element.dataset.versionId === session.selected);
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [session.selected, session.versions.length]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) return;
      document.title = loading ? "正在生成 · AI Creative Studio" : baseTitle.current;
      if (!loading && pendingCompletion.current) {
        setToast(pendingCompletion.current);
        pendingCompletion.current = "";
      }
    };
    const onInteraction = () => {
      if (loading) return;
      document.title = baseTitle.current;
      pendingCompletion.current = "";
    };
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("pointerdown", onInteraction);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("pointerdown", onInteraction);
    };
  }, [loading]);
  useEffect(() => () => { document.title = baseTitle.current; }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(
    () => () => {
      generation.current++;
      detailTransition.current++;
      promptTransition.current++;
    },
    [],
  );
  useEffect(() => {
    if (!zoom && !leftTool && !projectMenu && !accountMenuOpen) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setZoom(false);
        setLeftTool(null);
        setProjectMenu(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [zoom, leftTool, projectMenu, accountMenuOpen]);
  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) setAccountMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [accountMenuOpen]);
  function updateInput(patch: Partial<Input>) {
    const nextKind = patch.kind || session.input.kind;
    const activeSelection = session.versions.find((version) => version.id === session.selected);
    if (activeSelection && activeSelection.input.kind !== nextKind) setPreviewOverrideId("");
    setSession((current) => {
      const input = { ...current.input, ...patch };
      const kindChanged = !!patch.kind && patch.kind !== current.input.kind;
      const answers = kindChanged ? [] : current.answers;
      const currentSelection = current.versions.find((version) => version.id === current.selected);
      const clearSelection = !!currentSelection && currentSelection.input.kind !== input.kind;
      return {
        ...current,
        input,
        selected: clearSelection ? "" : current.selected,
        copy: clearSelection ? [] : current.copy,
        copyDirty: clearSelection ? false : current.copyDirty,
        staticConfirmed: clearSelection ? false : current.staticConfirmed,
        motionStage: clearSelection ? "" : current.motionStage,
        motionSelected: clearSelection ? [] : current.motionSelected,
        previewMotionId: clearSelection ? "" : current.previewMotionId,
        answers,
        detailsGenerated: kindChanged ? false : current.detailsGenerated,
        question: kindChanged ? 0 : current.question,
        promptSourceDirty: true,
        briefDirty: true,
      };
    });
    setError("");
  }
  function startDetailsGeneration() {
    if (detailLoading) return;
    if (!brandName(session.input)) {
      setError("请填写品牌名称。");
      return;
    }
    const token = ++detailTransition.current;
    const projectId = workspaceRef.current.activeProjectId;
    setError("");
    setDetailLoading(true);
    setSession((current) => ({ ...current, panel: "questions", detailsGenerated: true, promptSourceDirty: true, question: 0 }));
    window.setTimeout(() => {
      if (token !== detailTransition.current || workspaceRef.current.activeProjectId !== projectId) return;
      setDetailLoading(false);
    }, 1250);
  }
  function openPromptReview() {
    if (promptLoading) return;
    if (!session.promptSourceDirty && session.prompt.trim()) {
      setSession((current) => ({ ...current, panel: "brief" }));
      return;
    }
    setError("");
    const token = ++promptTransition.current;
    const projectId = workspaceRef.current.activeProjectId;
    setPromptLoading(true);
    setSession((current) => ({ ...current, panel: "brief" }));
    window.setTimeout(() => {
      if (token !== promptTransition.current) return;
      if (workspaceRef.current.activeProjectId !== projectId) {
        setPromptLoading(false);
        return;
      }
      setSession((current) => ({
        ...current,
        panel: "brief",
        prompt: makePrompt(current.input, current.answers),
        promptSourceDirty: false,
        briefDirty: true,
      }));
      setPromptLoading(false);
    }, 650);
  }
  function notice(message: string) {
    setToast(message);
  }
  function complete(message: string) {
    notice(message);
    pendingCompletion.current = message;
    document.title = `✓ ${message} · AI Creative Studio`;
  }
  function cancel() {
    generation.current++;
    setLoading(false);
    pendingCompletion.current = "";
    document.title = baseTitle.current;
    notice("已取消生成，当前作品已保留。");
  }
  async function generate(stage: "initial" | "final", alternate = false) {
    if (!brandName(session.input)) {
      setError("请填写品牌名称。");
      return;
    }
    if (session.promptSourceDirty) {
      openPromptReview();
      return;
    }
    if (!session.prompt.trim()) {
      setError("请先确认创作提示词。");
      return;
    }
    const token = ++generation.current;
    lastAction.current = { stage, alternate };
    setLoadingMessage(selectLoadingMessage("static", session.input));
    pendingCompletion.current = "";
    document.title = "正在生成 · AI Creative Studio";
    setLoading(true);
    setError("");
    const input = { ...session.input },
      answers = [...session.answers],
      prompt = session.prompt.trim();
    try {
      await new Promise((r) => setTimeout(r, 2600));
      if (token !== generation.current) return;
      const output = await artwork(input, stage, alternate, answers, prompt);
      if (token !== generation.current) return;
      setSession((s) => {
        const version: Version = {
          id: crypto.randomUUID(),
          number: Math.max(0, ...s.versions.map((item) => item.number)) + 1,
          stage,
          svg: output.svg,
          input,
          prompt,
          answers,
          copy: output.copy,
          created: new Date().toISOString(),
          staticConfirmed: false,
          format: "static",
        };
        return {
          ...s,
          versions: [...s.versions, version],
          selected: version.id,
          copy: output.copy,
          panel: "brief",
          answers: s.answers,
          question: 0,
          prompt,
          promptSourceDirty: false,
          briefDirty: false,
          copyDirty: false,
          staticConfirmed: false,
          motionStage: "confirm-static",
          motionSelected: [],
          previewMotionId: "",
        };
      });
      setLeftTool(null);
      setToolError("");
      complete(
        stage === "initial"
          ? "作品已生成，可以继续修改提示词并再次生成。"
          : "新版本已生成，可以继续修改提示词并再次生成。",
      );
    } catch (e) {
      document.title = baseTitle.current;
      if (token === generation.current)
        setError(e instanceof Error ? e.message : "生成失败，请重试。");
    } finally {
      if (token === generation.current) setLoading(false);
    }
  }
  function updateAnswerAt(index: number, value: string) {
    setSession((current) => {
      const answers = Array.from(
        { length: Math.max(current.answers.length, index + 1) },
        (_, answerIndex) => answerIndex === index ? value : current.answers[answerIndex] || "",
      );
      return { ...current, answers, promptSourceDirty: true, briefDirty: true };
    });
    setError("");
  }
  async function upload(fileInput: File | FileList | undefined, target: "artwork" | "style" = "artwork") {
    const files = Array.from(fileInput instanceof File ? [fileInput] : fileInput ?? []);
    const selectedFiles = target === "style" ? files.slice(0, 1) : files;
    if (!selectedFiles.length) return;
    const setMessage = target === "style" ? setStyleUploadError : setUploadError;
    const supported = selectedFiles.filter((file) => ["image/png", "image/jpeg", "image/webp"].includes(file.type));
    const tooLarge = supported.filter((file) => file.size > 4 * 1024 * 1024);
    const validFiles = supported.filter((file) => file.size <= 4 * 1024 * 1024);
    const initialErrors = [
      ...selectedFiles.filter((file) => !["image/png", "image/jpeg", "image/webp"].includes(file.type)).map((file) => `${file.name}：支持 PNG、JPG 或 WebP。`),
      ...tooLarge.map((file) => `${file.name}：需小于 4 MB。`),
    ];
    setMessage(initialErrors.join(" "));
    if (!validFiles.length) return;

    const projectId = workspaceRef.current.activeProjectId;
    const uploadVersion = uploadGeneration.current;
    const processFile = (file: File) => new Promise<ReferenceImage>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(`${file.name} 无法读取，请重试。`));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error(`${file.name} 无法识别，请换一张试试。`));
        image.onload = () => {
          const scale = Math.min(1, 900 / Math.max(image.width, image.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error(`${file.name} 无法处理，请重试。`));
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve({ id: makeId(), name: file.name, src: canvas.toDataURL("image/jpeg", 0.72), description: "" });
        };
        image.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
    const results = await Promise.allSettled(validFiles.map(processFile));
    if (uploadVersion !== uploadGeneration.current || workspaceRef.current.activeProjectId !== projectId) return;
    const uploaded = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
    const processingErrors = results.flatMap((result) => result.status === "rejected" ? [result.reason instanceof Error ? result.reason.message : "有图片无法处理，请重试。"] : []);
    setMessage([...initialErrors, ...processingErrors].join(" "));
    if (!uploaded.length) return;

    if (target === "style") {
      const image = uploaded[0];
      setSession((current) => {
        const input = {
          ...current.input,
          style: "自定义风格",
          styleName: current.input.styleName || image.name.replace(/\.[^.]+$/, ""),
          styleReference: image.src,
          styleReferenceName: image.name,
        };
        return { ...current, input, promptSourceDirty: true, briefDirty: true };
      });
      return;
    }
    setSession((current) => {
      const input = { ...current.input, referenceImages: [...current.input.referenceImages, ...uploaded] };
      return { ...current, input, promptSourceDirty: true, briefDirty: true };
    });
  }

  function updateCopyField(id: string, patch: Partial<CopyField>) {
    setSession((current) => {
      const version = current.versions.find((item) => item.id === current.selected);
      if (!version || isGif(version)) return current;
      let copy = version.copy.map((field) => field.id === id ? { ...field, ...patch } : field);
      let input = version.input;
      if (id === "brand-name" && typeof patch.value === "string") {
        input = { ...input, brand: "自定义品牌", customBrand: patch.value.trim() };
        const footer = version.copy.find((field) => field.id === "brand-footer")?.value || "";
        const separator = footer.indexOf("·");
        copy = copy.map((field) => field.id === "brand-footer"
          ? { ...field, value: patch.value!.trim() + (separator >= 0 ? `  ${footer.slice(separator)}` : "") }
          : field.id === "brand-en" ? { ...field, value: "" } : field);
      }
      return {
        ...current,
        versions: current.versions.map((item) => item.id === version.id ? { ...item, input, copy, staticConfirmed: false } : item),
        copy, copyDirty: true, staticConfirmed: false, motionStage: "confirm-static", motionSelected: [], previewMotionId: "",
        motionVariants: current.motionVariants.filter((item) => item.versionId !== version.id),
      };
    });
    setToolError("");
  }

  function confirmStatic() {
    setSession((current) => ({
      ...current,
      versions: current.versions.map((version) => version.id === current.selected ? { ...version, staticConfirmed: true } : version),
      staticConfirmed: true, copyDirty: false, motionStage: "choose", previewMotionId: "", motionSelected: [],
    }));
  }

  function selectMotion(id: string) {
    setSession((current) => ({
      ...current,
      motionSelected: current.motionSelected.includes(id)
        ? current.motionSelected.filter((selectedId) => selectedId !== id)
        : [...current.motionSelected, id],
    }));
  }

  async function blobAsDataUrl(blob: Blob) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("GIF 暂存失败，请重试。"));
      reader.readAsDataURL(blob);
    });
  }

  async function generateMotionVariants(all = false) {
    if (!selected || isGif(selected) || !selected.staticConfirmed) return;
    const ideas = motionIdeas[selected.input.kind];
    const selectedIdeas = all ? ideas : ideas.filter((idea) => session.motionSelected.includes(idea.id));
    if (!selectedIdeas.length) {
      setToolError("请先选择一个动效方案，或选择全部生成。");
      return;
    }
    const token = ++generation.current;
    const projectId = workspace.activeProjectId;
    setLoadingMessage(selectLoadingMessage("gif", selected.input));
    pendingCompletion.current = "";
    document.title = "正在生成动效版本 · AI Creative Studio";
    setLoading(true);
    setToolError("");
    try {
      const svg = composeArtwork(selected.svg, selected.copy);
      const generated: Version[] = [];
      for (let index = 0; index < selectedIdeas.length; index += 1) {
        if (token !== generation.current || workspaceRef.current.activeProjectId !== projectId) return;
        const idea = selectedIdeas[index];
        await new Promise((resolve) => window.setTimeout(resolve, 300));
        if (token !== generation.current) return;
        const dimensions = artworkKind(selected.input.kind, selected.svg);
        const blob = await renderMotionGif(svg, dimensions.width, dimensions.height, idea.id);
        generated.push({
          ...selected,
          id: makeId(),
          number: 0,
          format: "gif",
          sourceVersionId: selected.id,
          motionTitle: idea.title,
          gif: await blobAsDataUrl(blob),
          created: new Date().toISOString(),
          staticConfirmed: true,
        });
      }
      if (token !== generation.current || workspaceRef.current.activeProjectId !== projectId) return;
      setSession((current) => {
        const startNumber = Math.max(0, ...current.versions.map((version) => version.number)) + 1;
        const added = generated.map((version, index) => ({ ...version, number: startNumber + index }));
        return { ...current, versions: [...current.versions, ...added], selected: added[0].id,
          copy: added[0].copy, copyDirty: false, staticConfirmed: true, motionStage: "done", motionSelected: [], motionVariants: [] };
      });
      setLeftTool(null);
      complete(generated.length === 1 ? "已新增一个 GIF 版本" : `已新增 ${generated.length} 个 GIF 版本`);
    } catch (cause) {
      if (token === generation.current) setToolError(cause instanceof Error ? cause.message : "GIF 生成失败，请重试。");
      document.title = baseTitle.current;
    } finally {
      if (token === generation.current) setLoading(false);
    }
  }

  function downloadStatic(version: Version | undefined = selected, format = downloadFormat) {
    if (!version) return;
    if (isGif(version)) { downloadGif(version); return; }
    const fields = version.copy ?? [];
    const svg = composeArtwork(version.svg, fields);
    const baseName = brandName(version.input).replace(/[/\\]/g, "-") + "-" + version.input.kind + "-v" + version.number;
    if (format === "svg") {
      triggerDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), baseName + ".svg");
      notice("已下载 SVG 静态图。");
      return;
    }
    const blobUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      try {
        const dimensions = artworkKind(version.input.kind, version.svg);
        const canvas = document.createElement("canvas");
        canvas.width = dimensions.width;
        canvas.height = dimensions.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("无法创建导出画布。");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngOrJpg) => {
          if (!pngOrJpg) {
            setToolError("静态图导出失败，请重试。");
            return;
          }
          triggerDownload(pngOrJpg, baseName + "." + format, format === "jpg" ? "image/jpeg" : "image/png");
          notice("已下载 " + format.toUpperCase() + " 静态图。");
        }, format === "jpg" ? "image/jpeg" : "image/png", 0.94);
      } catch (cause) {
        setToolError(cause instanceof Error ? cause.message : "静态图导出失败。");
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      setToolError("静态图暂时无法导出，请重试。");
    };
    image.src = blobUrl;
  }

  function downloadGif(version: Version) {
    if (!version.gif) return;
    const link = document.createElement("a");
    link.href = version.gif;
    link.download = brandName(version.input).replace(/[/\\]/g, "-") + "-v" + version.number + ".gif";
    link.click();
    notice("已下载 GIF。");
  }

  function triggerDownload(blob: Blob, name: string, _type?: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function openEdit() {
    if (!selected || isGif(selected)) return;
    setLeftTool("copy");
    setToolError("");
    setSession((current) => ({ ...current, copy: selected.copy }));
  }

  function openExport() {
    if (!selected) return;
    setLeftTool("export");
    setToolError("");
  }
  function openMotion() {
    if (!selected || isGif(selected)) return;
    setLeftTool("motion");
    setToolError("");
    setSession((current) => ({ ...current, motionStage: selected.staticConfirmed ? "choose" : "confirm-static" }));
  }

  function newProject() {
    generation.current++;
    detailTransition.current++;
    promptTransition.current++;
    uploadGeneration.current++;
    setPromptLoading(false);
    setPreviewOverrideId("");
    pendingCompletion.current = "";
    document.title = baseTitle.current;
    setLoading(false);
    setDetailLoading(false);
    const now = new Date().toISOString();
    const session = emptySession();
    const project: SavedProject = { id: session.id, title: projectTitle(session), created: now, updated: now, session };
    const nextWorkspace = {
      version: 1 as const,
      activeProjectId: project.id,
      projects: [...workspaceRef.current.projects, project],
    };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    setLeftTool(null);
    setToolError("");
    setProjectMenu(false);
    setError("");
    setUploadError("");
    setStyleUploadError("");
    notice("已新建项目。");
  }
  function openProject(projectId: string) {
    if (projectId === workspaceRef.current.activeProjectId) {
      setProjectMenu(false);
      return;
    }
    generation.current++;
    detailTransition.current++;
    promptTransition.current++;
    uploadGeneration.current++;
    setPromptLoading(false);
    setPreviewOverrideId("");
    pendingCompletion.current = "";
    document.title = baseTitle.current;
    setLoading(false);
    setDetailLoading(false);
    const nextWorkspace = { ...workspaceRef.current, activeProjectId: projectId };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    setProjectMenu(false);
    setLeftTool(null);
    setToolError("");
    setError("");
    setUploadError("");
    setStyleUploadError("");
    notice("已打开历史项目。");
  }
  let preview = "";
  if (showSelectedArtwork && selected) {
    try {
      preview = versionPreview(selected);
    } catch {
      preview = svgUrl(selected.svg);
    }
  }
  return (
    <div className="app">
      <header className="topbar">
        <div className="wordmark">
          <span className="logo-mark">A</span>
          <strong>AI Creative Studio</strong>

        </div>
        <div className="top-actions">
          {saveStatus !== "已保存到本机" && <span className="saved" role="status">
            <span className="saved-dot" />
            {saveStatus}
          </span>}
          <div className="menu-wrap">
            <button className="new-project" aria-label="项目" onClick={() => { setProjectMenu(!projectMenu); }}>
              <FolderOpen size={15} /><span className="project-menu-label">项目 {workspace.projects.length > 1 ? `(${workspace.projects.length})` : ""}</span>
            </button>
            {projectMenu && (
              <div className="dropdown project-dropdown">
                <div className="project-dropdown-title">历史项目</div>
                {sortedProjects.map((project) => (
                  <button key={project.id} className={`project-row ${project.id === workspace.activeProjectId ? "active" : ""}`} onClick={() => openProject(project.id)}>
                    <span>{project.title}</span>
                    <small>{new Date(project.updated).toLocaleDateString("zh-CN")}{project.id === workspace.activeProjectId ? " · 当前" : ""}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="new-project" aria-label="新建项目" onClick={newProject}>
            <Plus size={15} />
            <span className="new-project-label">新建项目</span>
          </button>
          <div className="menu-wrap account-menu-wrap" ref={accountMenuRef}>
            <button
              type="button"
              className="auth-entry"
              aria-haspopup="menu"
              aria-expanded={accountMenuOpen}
              onClick={() => {
                if (!signedIn) {
                  setSignedIn(true);
                  notice("已登录");
                  return;
                }
                setAccountMenuOpen((open) => !open);
              }}
            >
              {signedIn ? "Winnie Yi" : "log in"}
            </button>
            {accountMenuOpen && signedIn && (
              <div className="dropdown account-dropdown" role="menu">
                <span className="account-email">winnie_yi@vfc.com</span>
                <button
                  className="account-logout"
                  role="menuitem"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setSignedIn(false);
                    notice("已退出登录");
                  }}
                >
                  log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="workspace">
        <section className="canvas-area">
          <div className="canvas-toolbar">
            <div className="canvas-title">
              <Layers size={16} />
              <span>{showSelectedArtwork && selected ? `版本 ${selected.number}` : "创作预览"}</span>
              {showSelectedArtwork && isGif(selected) && <span className="phase-tag gif-badge">GIF</span>}
            </div>
            <div className="canvas-controls">
              <span>
                {showSelectedArtwork && selected
                  ? selectedKind.size
                  : currentKind.size}
              </span>
              <button
                className="icon-button"
                aria-label="放大预览"
                disabled={!showSelectedArtwork || loading || detailLoading}
                onClick={() => setZoom(true)}
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </div>
          <div className={`artboard-space ${loading ? "is-loading" : ""} ${leftTool ? "has-version-tools" : ""}`}>
            {showSelectedArtwork && selected ? (
              <img
                className={`artwork artwork-${selected.input.kind}`}
                src={preview}
                alt={`${brandName(selected.input)}的${previewKind.label}版本${selected.number}`}
              />
            ) : (
              <div className="artboard-placeholder" role="img" aria-label="作品尚未生成">
                <span className="artboard-placeholder-icon"><Layers size={20} /></span>
                <span>作品将在这里呈现</span>
              </div>
            )}

            {loading && (
              <div className="generation-overlay" role="status" aria-live="polite">
                <p className="generation-message">{loadingMessage}</p>
                <button className="button secondary compact" onClick={cancel}>
                  取消生成
                </button>
              </div>
            )}
          </div>
          {showSelectedArtwork && selected && <div className="artwork-actions">
            <span>
              {showSelectedArtwork && selected
                ? isGif(selected) ? selected.motionTitle : session.copyDirty ? "文案已实时保存到当前版本" : `创建于 ${new Date(selected.created).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`
                : ""}
            </span>
            {showSelectedArtwork && selected && (
              <div className="artwork-action-buttons">
                <button
                  disabled={loading || isGif(selected)}
                  className="text-button"
                  onClick={openEdit}
                >
                  <Pencil size={15} />
                  编辑文字
                </button>
                <button disabled={loading || isGif(selected)} className="text-button" onClick={openMotion} title={isGif(selected) ? "选择静态版本生成动效" : "为当前静态版本生成动效"}>
                  <Film size={15} />生成动效
                </button>
                <button disabled={loading} className="button secondary compact" onClick={openExport}>
                  <Download size={15} />下载
                </button>
              </div>
            )}
          </div>}
          {leftTool && showSelectedArtwork && selected && (
            <section className="version-tool-panel" aria-label={`版本 ${selected.number}${leftTool === "copy" ? "文案编辑" : leftTool === "motion" ? "生成动效" : "下载格式"}`}>
              <div className="version-tool-header">
                <strong>{leftTool === "copy" ? "编辑文字" : leftTool === "motion" ? "生成动效" : "下载作品"}<small> · 版本 {selected.number}</small></strong>
                <button className="icon-button" aria-label="关闭版本工具" onClick={() => setLeftTool(null)}><X size={17} /></button>
              </div>
              <fieldset className="version-tool-body" disabled={loading}>
                {leftTool === "copy" ? (
                  <div className="copy-editor">
                    <p className="copy-editor-note">编辑当前版本的文字，画面即时更新。</p>
                    {selected.copy.map((field) => (
                      <section className="copy-field" key={field.id}>
                        <label htmlFor={`copy-${field.id}`}>{field.label}</label>
                        <textarea id={`copy-${field.id}`} rows={Math.min(3, Math.max(1, field.value.split("\n").length))}
                          maxLength={field.role === "headline" ? 36 : 120} value={field.value}
                          onChange={(event) => updateCopyField(field.id, { value: event.target.value })} />
                        <div className="copy-field-tools">
                          <label><span>字体</span>
                            <select aria-label={`${field.label}字体`} value={field.font}
                              onChange={(event) => updateCopyField(field.id, { font: event.target.value as CopyField["font"] })}>
                              <option value="serif">衬线</option><option value="sans">无衬线</option>
                            </select>
                          </label>
                          <label className="copy-color-control"><span>颜色</span>
                            <input type="color" aria-label={`${field.label}颜色`} value={field.color}
                              onChange={(event) => updateCopyField(field.id, { color: event.target.value })} />
                            <small>{field.color.toUpperCase()}</small>
                          </label>
                        </div>
                      </section>
                    ))}
                  </div>
                ) : leftTool === "export" ? (
                  <>
                    <span className="field-label">选择下载格式</span>
                    <div className={`download-format-options ${isGif(selected) ? "gif-format" : ""}`} role="group" aria-label="下载格式">
                      {isGif(selected) ? (
                        <button className="download-format-button active" aria-pressed="true"><strong>GIF</strong><small>动效图片</small></button>
                      ) : (["png", "jpg", "svg"] as const).map((format) => (
                        <button key={format} className="download-format-button" aria-pressed={downloadFormat === format} onClick={() => setDownloadFormat(format)}>
                          <strong>{format.toUpperCase()}</strong><small>{format === "png" ? "清晰位图" : format === "jpg" ? "通用图片" : "矢量图"}</small>
                        </button>
                      ))}
                    </div>
                    <p className="download-note">{isGif(selected) ? selected.motionTitle : `${selectedKind.size} px · ${selectedKind.ratio}`}</p>
                  </>
                ) : (
                  <div className="motion-panel">
                    {!selected.staticConfirmed ? (
                      <div className="motion-stage">
                        <h2>先确认这张静态图</h2>
                        <p>确认画面与文案后，再选择动效。每个 GIF 都会新增为一个作品版本。</p>
                        <div className="motion-spec"><span>{selectedKind.label}</span><strong>{selectedKind.ratio}</strong><small>{selectedKind.size} px</small></div>
                      </div>
                    ) : (
                      <div className="motion-stage">
                        <h2>选择动效想法</h2>
                        <p>可多选，也可以全部生成后在作品版本中比较效果。</p>
                        <div className="motion-ideas" role="group" aria-label="动效想法，可多选">
                          {motionIdeas[selected.input.kind].map((idea) => (
                            <button key={idea.id} className={session.motionSelected.includes(idea.id) ? "selected" : ""}
                              aria-pressed={session.motionSelected.includes(idea.id)} onClick={() => selectMotion(idea.id)}>
                              <span className="motion-checkbox">{session.motionSelected.includes(idea.id) && <Check size={11} />}</span>
                              <span><strong>{idea.title}</strong><small>{idea.detail}</small></span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </fieldset>
              <div className="version-tool-footer">
                {toolError && <div role="alert" className="error-box"><span>{toolError}</span></div>}
                {leftTool === "copy" ? (
                  <button className="button primary full" disabled={loading} onClick={() => { setSession((current) => ({ ...current, copyDirty: false })); setLeftTool(null); notice("当前版本文案已保存。"); }}><Check size={16} />完成编辑</button>
                ) : leftTool === "export" ? (
                  <button className="button primary full" disabled={loading} onClick={() => isGif(selected) ? downloadGif(selected) : downloadStatic()}><Download size={16} />下载 {isGif(selected) ? "GIF" : downloadFormat.toUpperCase()}</button>
                ) : !selected.staticConfirmed ? (
                  <>
                    <button className="button primary full" disabled={loading} onClick={confirmStatic}><Check size={16} />确认静态图并继续</button>
                    <button className="text-button footer-secondary" disabled={loading} onClick={openEdit}>继续编辑文案</button>
                  </>
                ) : (
                  <div className="motion-action-row">
                    <button className="button secondary" disabled={loading} onClick={() => generateMotionVariants(true)}>全部生成</button>
                    <button className="button primary" disabled={loading || !session.motionSelected.length} onClick={() => generateMotionVariants(false)}><Film size={15} />生成所选</button>
                  </div>
                )}
              </div>
            </section>
          )}
          <div className="version-section">
            <div className="version-heading">
              <span>
                作品版本{" "}
                {session.versions.length > 0 && (
                  <em>{session.versions.length}</em>
                )}
              </span>

            </div>
            <div ref={versionList} className="version-list">
              {session.versions.length === 0 ? (
                <div className="version-empty">
                  <div className="empty-thumb">
                    <Layers size={19} />
                  </div>
                  <span>暂无版本</span>
                </div>
              ) : (
                session.versions.map((v) => (
                  <button
                    key={v.id}
                    data-version-id={v.id}
                    className={`version-item ${session.selected === v.id ? "selected" : ""}`}
                    aria-pressed={session.selected === v.id}
                    disabled={loading}
                    onClick={() => {
                      setPreviewOverrideId(v.id);
                      setSession((s) => ({
                        ...s,
                        selected: v.id,
                        copy: v.copy ?? [],
                        copyDirty: false,
                        staticConfirmed: !!v.staticConfirmed,
                        motionStage: v.staticConfirmed ? "choose" : "confirm-static",
                        motionSelected: [],
                        previewMotionId: "",
                      }));
                      if (isGif(v) && leftTool !== "export") setLeftTool(null);
                      setToolError("");
                      notice(`正在查看版本 ${v.number}`);
                    }}
                  >
                    <div className="version-thumb">
                      <img src={versionPreview(v)} alt={`版本 ${v.number}${isGif(v) ? " GIF · " + v.motionTitle : ""}缩略图`} />
                      {session.selected === v.id && (
                        <span>
                          <Check size={12} />
                        </span>
                      )}
                    </div>
                    <span>
                      版本 {v.number}
                      {isGif(v) && <small className="gif-badge">GIF</small>}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>
        <aside className="side-panel">
          <nav className="panel-tabs" aria-label="创作流程">
            <button
              disabled={loading || detailLoading || promptLoading}
              className={session.panel === "input" && !detailLoading ? "active" : ""}
              onClick={() => setSession((s) => ({ ...s, panel: "input" }))}
            >
              创作方向
            </button>
            <button
              disabled={loading || detailLoading || promptLoading}
              className={session.panel === "questions" ? "active" : ""}
              onClick={() => {
                if (session.panel === "input" && !session.detailsGenerated) startDetailsGeneration();
                else setSession((s) => ({ ...s, panel: "questions" }));
              }}
            >
              完善细节
            </button>
            <button
              disabled={loading || detailLoading || promptLoading || (session.panel === "input" && !hasCurrentKindVersion && !session.answers.length && !session.detailsGenerated)}
              className={session.panel === "brief" ? "active" : ""}
              onClick={openPromptReview}
              aria-label="提示词"
            >
              <span aria-hidden="true">✨</span>提示词
            </button>
          </nav>
          <fieldset className="panel-content" disabled={loading || detailLoading || promptLoading}>
            {detailLoading || promptLoading ? (
              <div className="panel-loading" role="status" aria-live="polite">
                <p className="generation-message">{detailLoading ? "正在根据创作方向生成细节问题…" : "正在根据最新的创作方向和完善细节更新提示词…"}</p>
              </div>
            ) : session.panel === "input" ? (
              <>

                <label className="field-label" htmlFor="brand">
                  品牌
                </label>
                <div className="select-wrap">
                  <select
                    id="brand"
                    value={session.input.brand}
                    onChange={(e) => updateInput({ brand: e.target.value })}
                  >
                    {[
                      "VF集团",
                      "The North Face",
                      "Timberland",
                      "Vans",
                      "自定义品牌",
                    ].map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} />
                </div>
                {session.input.brand === "自定义品牌" && (
                  <input
                    className="custom-brand"
                    aria-label="自定义品牌名称"
                    placeholder="输入品牌名称"
                    maxLength={40}
                    value={session.input.customBrand}
                    onChange={(e) =>
                      updateInput({ customBrand: e.target.value })
                    }
                  />
                )}
                <span className="field-label">作品类型</span>
                <div className="kind-grid">
                  {kinds.map((k) => (
                    <button
                      key={k.id}
                      className={session.input.kind === k.id ? "active" : ""}
                      aria-pressed={session.input.kind === k.id}
                      onClick={() => updateInput({ kind: k.id })}
                    >
                      <span className="kind-title">
                        <span>{k.label}</span>
                        <small className="kind-ratio">{k.ratio}</small>
                      </span>
                      <small className="kind-size">{k.size} px</small>
                    </button>
                  ))}
                </div>
                <span className="field-label">视觉风格 <span>选填</span></span>
                <div className="style-grid" role="group" aria-label="视觉风格">
                  {styleOptions.map((option) => (
                    <button
                      type="button"
                      key={option.id}
                      className={`style-card ${session.input.style === option.id ? "active" : ""}`}
                      aria-pressed={session.input.style === option.id}
                      onClick={() => updateInput({ style: option.id, styleName: "", styleDescription: "" })}
                    >
                      <img src={option.image} alt="" />
                      <span>{option.name}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`style-card custom-style-card ${session.input.style === "自定义风格" ? "active" : ""}`}
                    aria-pressed={session.input.style === "自定义风格"}
                    onClick={() => updateInput({ style: "自定义风格" })}
                  >
                    {session.input.styleReference
                      ? <img src={session.input.styleReference} alt="" />
                      : <span className="style-upload-placeholder"><ImagePlus size={18} /></span>}
                    <span>自定义</span>
                  </button>
                </div>
                {session.input.style === "自定义风格" && (
                  <div className="custom-style-fields">
                    <input
                      aria-label="自定义风格名称"
                      maxLength={40}
                      placeholder="风格名称"
                      value={session.input.styleName}
                      onChange={(e) => updateInput({ styleName: e.target.value })}
                    />
                    <textarea
                      aria-label="自定义风格描述"
                      maxLength={300}
                      rows={2}
                      placeholder="描述色彩、材质或排版感觉"
                      value={session.input.styleDescription}
                      onChange={(e) => updateInput({ styleDescription: e.target.value })}
                    />
                    <input
                      ref={styleUploadInput}
                      type="file"
                      className="visually-hidden"
                      accept="image/png,image/jpeg,image/webp"
                      aria-label="上传风格参考图"
                      onChange={(e) => {
                        void upload(e.currentTarget.files?.[0], "style");
                        e.currentTarget.value = "";
                      }}
                    />
                    {session.input.styleReference ? (
                      <div className="style-reference-row">
                        <img src={session.input.styleReference} alt="风格参考" />
                        <span title={session.input.styleReferenceName}>{session.input.styleReferenceName || "风格参考图"}</span>
                        <button type="button" className="icon-button" aria-label="移除风格参考图" onClick={() => updateInput({ styleReference: "", styleReferenceName: "" })}><X size={14} /></button>
                      </div>
                    ) : (
                      <button type="button" className="style-reference-upload" onClick={() => styleUploadInput.current?.click()}>
                        <ImagePlus size={15} /> 上传一张风格参考图
                      </button>
                    )}
                    {styleUploadError && <p className="field-error">{styleUploadError}</p>}
                  </div>
                )}
                <span className="field-label">
                  参考图片 <span>选填</span>
                </span>
                <input
                  ref={uploadInput}
                  type="file"
                  className="visually-hidden"
                  aria-label="上传参考图片"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  onChange={(e) => {
                    void upload(e.currentTarget.files || undefined);
                    e.currentTarget.value = "";
                  }}
                />
                {session.input.referenceImages.length > 0 && (
                  <div className="reference-gallery">
                    {session.input.referenceImages.map((image, index) => (
                      <article className="reference-card" key={image.id}>
                        <img src={image.src} alt={`参考图片 ${index + 1}`} />
                        <div className="reference-card-details">
                          <span className="reference-card-name" title={image.name}>{image.name}</span>
                          <label htmlFor={`reference-description-${image.id}`}>说明 / 用途 <small>选填</small></label>
                          <textarea
                            id={`reference-description-${image.id}`}
                            rows={2}
                            maxLength={240}
                            value={image.description}
                            onChange={(e) => updateInput({ referenceImages: session.input.referenceImages.map((item) => item.id === image.id ? { ...item, description: e.target.value } : item) })}
                            placeholder="例如：只参考配色，不照搬构图"
                          />
                        </div>
                      <button
                        type="button"
                        aria-label={`移除参考图片 ${image.name}`}
                        className="icon-button"
                        onClick={() => updateInput({ referenceImages: session.input.referenceImages.filter((item) => item.id !== image.id) })}
                      >
                        <X size={15} />
                      </button>
                      </article>
                    ))}
                  </div>
                )}
                <button
                  className="upload-zone add-reference-zone"
                  onClick={() => uploadInput.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void upload(e.dataTransfer.files);
                  }}
                >
                  <ImagePlus size={18} />
                  <span>{session.input.referenceImages.length ? "继续上传参考图片" : "上传参考图片"}</span>
                  <small>可多选 · JPG、PNG、WebP · 单张最大 4 MB</small>
                </button>
                {uploadError && <p className="field-error">{uploadError}</p>}
                <label className="field-label" htmlFor="description">
                  创作方向 <span>选填</span>
                </label>
                <textarea
                  id="description"
                  maxLength={1000}
                  rows={4}
                  value={session.input.description}
                  onChange={(e) => updateInput({ description: e.target.value })}
                  placeholder="想传递怎样的情绪？有哪些希望出现的元素？"
                />
                <div className="input-help">

                  <span>{session.input.description.length}/1000</span>
                </div>
              </>
            ) : session.panel === "questions" ? (
              <>
                <div className="details-question-list">
                  {detailQuestions.map((question, index) => {
                    const value = session.answers[index] || "";
                    const selectedOption = question.options.includes(value);
                    return (
                      <section className="detail-question" key={question.title}>
                        <div className="detail-question-heading">
                          <p className="question-label detail-question-title">{question.title}</p>
                          <span className="detail-question-optional">选填</span>
                        </div>
                        <p className="detail-question-hint">{question.hint}</p>
                        <div className="answer-options">
                          {question.options.map((option) => (
                            <button
                              className={value === option ? "selected" : ""}
                              aria-pressed={value === option}
                              key={option}
                              onClick={() => updateAnswerAt(index, option)}
                            >
                              <span className="radio-dot" />
                              <span>{option}</span>
                              {value === option && <Check size={16} />}
                            </button>
                          ))}
                        </div>
                        <div className="custom-answer">
                          <label htmlFor={`custom-answer-${index}`}>自定义回答</label>
                          <textarea
                            id={`custom-answer-${index}`}
                            value={selectedOption ? "" : value}
                            maxLength={160}
                            rows={2}
                            onChange={(event) => updateAnswerAt(index, event.target.value)}
                            placeholder="写下你的想法…"
                          />
                        </div>
                      </section>
                    );
                  })}
                </div>
              </>
            ) : session.panel === "brief" ? (
              <>
                <div className="prompt-guidance">
                  <h2 className="prompt-guidance-title">生成创意前，请确认你的提示词。</h2>
                  <p className="prompt-guidance-copy">⚠️ 提示词根据「创作方向」和「完善细节」自动生成，你可以直接修改或调整选项</p>
                </div>
                <label className="field-label prompt-field-label" htmlFor="prompt">
                  <span>提示词</span>
                  <span className="prompt-editable-indicator"><Pencil size={11} aria-hidden="true" />可直接编辑</span>
                </label>
                <textarea
                  className="prompt-editor"
                  id="prompt"
                  rows={8}
                  maxLength={2000}
                  value={session.prompt}
                  onChange={(e) =>
                    setSession((s) => ({
                      ...s,
                      prompt: e.target.value,
                      briefDirty: true,
                    }))
                  }
                />

              </>

            ) : null}
          </fieldset>
          {!detailLoading && !promptLoading && <div className="panel-footer">
            {error && (
              <div role="alert" className="error-box">
                <span>{error}</span>
                <button
                  disabled={loading}
                  onClick={() =>
                    generate(
                      lastAction.current.stage,
                      lastAction.current.alternate,
                    )
                  }
                >
                  重试
                </button>
              </div>
            )}
            {session.panel === "input" ? (
              <>
                <button
                  className="button primary full"
                  disabled={loading || detailLoading || promptLoading}
                  onClick={() => {
                    if (!session.detailsGenerated) {
                      startDetailsGeneration();
                      return;
                    }
                    openPromptReview();
                  }}
                >
                  {session.detailsGenerated ? "查看提示词" : "继续完善细节"}
                </button>

              </>
            ) : session.panel === "questions" ? (
              <>
                <button
                  className="button primary full"
                  disabled={loading}
                  onClick={openPromptReview}
                >
                  查看提示词
                </button>
              </>
            ) : session.panel === "brief" ? (
              <>
                <button
                  className="button primary full"
                  disabled={loading || promptLoading || session.promptSourceDirty || !session.prompt.trim()}
                  onClick={() =>
                    generate(
                      hasCurrentKindVersion ? "final" : "initial",
                      currentKindVersions.filter((version) => version.stage === "final").length % 2 === 1,
                    )
                  }
                >
                  <Sparkles size={16} />
                  立即生成
                </button>
              </>
            ) : null}
          </div>}
        </aside>
      </main>

      {toast && (
        <div className="toast" role="status">
          <Check size={15} />
          {toast}
        </div>
      )}
      {zoom && showSelectedArtwork && selected && (
        <div className="modal-backdrop" onClick={() => setZoom(false)}>
          <div
            className="zoom-modal"
            role="dialog"
            aria-modal="true"
            aria-label="作品放大预览"
          >
            <button
              className="modal-close icon-button"
              aria-label="关闭预览"
              onClick={() => setZoom(false)}
            >
              <X size={22} />
            </button>
            <img src={preview} alt="作品放大预览" />
          </div>
        </div>
      )}
    </div>
  );
}
