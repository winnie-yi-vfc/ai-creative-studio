import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Check,
  ChevronDown,
  Download,
  ArrowRight,
  ArrowUp,
  FileText,
  MoreHorizontal,
  Film,
  FolderOpen,
  ImagePlus,
  Layers,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import { renderMotionGif, type MotionPreset } from "./lib/gif-export";
import { composeArtwork, createEditableArtwork, type CopyField } from "./lib/copy-layer";
import { CommunityView, type CommunityArtwork } from "./CommunityView";

type Kind = "greeting" | "sticker" | "redpacket" | "poster";
type Panel = "input" | "questions" | "brief";
type LeftTool = "export" | "motion" | null;
type UiTheme = "classic" | "colorwash";
type MotionVariant = { id: string; versionId: string; idea: string; title: string; blob: string; created: string };
type ReferenceImage = { id: string; name: string; src: string; description: string };
type ConversationAttachment =
  | { id: string; kind: "image"; name: string; src: string; description: string }
  | { id: string; kind: "file"; name: string; mimeType: string; size: number };
type ConversationMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  created: string;
  references: ConversationAttachment[];
  versionId?: string;
};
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
  kindChosen: boolean;
  inspirationReady: boolean;
  inspirationAnalysisRequested: boolean;
  inspirationReadyKinds?: Kind[];
  answers: string[];
  conversation: ConversationMessage[];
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
type SavedProject = {
  id: string;
  title: string;
  titleCustomized?: boolean;
  copiedFromCommunity?: boolean;
  created: string;
  updated: string;
  session: Session;
};
type ProjectWorkspace = { version: 1; activeProjectId: string; projects: SavedProject[] };
type CommunityPost = CommunityArtwork & {
  input: Input;
  answers: string[];
  svg?: string;
  copy?: CopyField[];
  format?: Version["format"];
  gif?: string;
  stage?: Version["stage"];
  motionTitle?: string;
  imagePath?: string;
  staticConfirmed?: boolean;
};
const uiThemeStorageKey = "acs-ui-theme-v2";
const communityStorageKey = "ridge-community-posts-v1";
function readUiTheme(): UiTheme {
  try {
    const savedTheme = localStorage.getItem(uiThemeStorageKey);
    return savedTheme === "classic" ? "classic" : "colorwash";
  } catch {
    return "colorwash";
  }
}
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
  brand: "",
  customBrand: "",
  kind: "greeting",
  style: "",
  description: "",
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
  kindChosen: false,
  inspirationReady: false,
  inspirationAnalysisRequested: false,
  answers: [],
  conversation: [],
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

function communitySeedPosts(): CommunityPost[] {
  const seed = (
    id: string,
    title: string,
    creator: string,
    brand: string,
    kind: Kind,
    style: string,
    description: string,
    answers: string[],
    likes: number,
    imagePath: string,
    createdAt: string,
  ): CommunityPost => {
    const input: Input = { ...initialInput, brand, kind, style, description };
    return {
      id, title, creator, brand, kind: kinds.find((item) => item.id === kind)!.label,
      ratio: kinds.find((item) => item.id === kind)!.ratio, style,
      thumbnail: imagePath, likes, liked: false, description, createdAt,
      detailSummary: answers.filter(Boolean).join(" · "), input, answers, imagePath, stage: "initial",
    };
  };
  return [
    seed("community-vf-greeting", "新岁，循山而行", "Winnie Yi", "VF集团", "greeting", "自然写意", "制作一张简洁的新年贺卡，用山线和暖阳传达新的开始。", ["合作伙伴", "山野宁静，温暖克制", "雪峰为主，留白更多"], 128, "/artworks/greeting-initial.svg", "2026-12-15T09:30:00+08:00"),
    seed("community-tnf-poster", "向山而行", "Ava Lin", "The North Face", "poster", "极简现代", "为冬季徒步活动制作一张清晰醒目的社交媒体海报。", ["参加品牌活动", "山野风景", "社交媒体"], 96, "/artworks/poster-final.svg", "2026-12-14T14:10:00+08:00"),
    seed("community-timberland-redpacket", "把新春带进山里", "Leo Chen", "Timberland", "redpacket", "东方美学", "为新年红包封面加入自然山形与温暖祝福感。", ["亲友与同事", "山野绿与暖金", "中心徽章"], 84, "/artworks/redpacket-initial.svg", "2026-12-13T11:20:00+08:00"),
    seed("community-vans-sticker", "周末去野", "Mia Zhou", "Vans", "sticker", "大胆图形", "做一组适合社群互动的轻松户外贴纸。", ["社群互动", "轻松俏皮", "图形更大胆"], 72, "/artworks/sticker-final.svg", "2026-12-12T16:45:00+08:00"),
    seed("community-vf-poster", "一起把好事做大", "Winnie Yi", "VF集团", "poster", "大胆图形", "为品牌合作活动设计有节奏感的现场海报。", ["了解新品", "品牌产品", "活动现场"], 65, "/artworks/poster-initial.svg", "2026-12-11T10:05:00+08:00"),
    seed("community-timberland-greeting", "冬日有暖意", "Noah Wu", "Timberland", "greeting", "复古胶片", "制作一张有胶片色调的冬季感谢贺卡。", ["品牌的朋友与顾客", "轻松有趣，带一点惊喜", "日轮点景，画面简洁"], 58, "/artworks/greeting-final.svg", "2026-12-10T08:30:00+08:00"),
  ];
}

function readCommunityPosts(): CommunityPost[] {
  try {
    const value = JSON.parse(localStorage.getItem(communityStorageKey) || "null");
    if (Array.isArray(value) && value.every((item) => item && typeof item.id === "string" && typeof item.thumbnail === "string")) return value as CommunityPost[];
  } catch {}
  return communitySeedPosts();
}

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

function normalizeConversationMessage(value: unknown): ConversationMessage | null {
  const message = value as Partial<ConversationMessage> | null;
  if (!message || typeof message.id !== "string" ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.text !== "string" || typeof message.created !== "string" || Number.isNaN(Date.parse(message.created))) return null;
  return {
    id: message.id,
    role: message.role,
    text: message.text,
    created: message.created,
    references: Array.isArray(message.references) ? message.references.flatMap((value): ConversationAttachment[] => {
      const attachment = value as Partial<ConversationAttachment> | null;
      if (attachment?.kind === "file" && typeof attachment.id === "string" && typeof attachment.name === "string" &&
          typeof attachment.mimeType === "string" && Number.isFinite(attachment.size)) {
        return [{ id: attachment.id, kind: "file", name: attachment.name, mimeType: attachment.mimeType, size: Number(attachment.size) }];
      }
      if (validReferenceImage(value)) return [{ ...value, kind: "image" }];
      return [];
    }) : [],
    versionId: typeof message.versionId === "string" ? message.versionId : undefined,
  };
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
  const conversation = Array.isArray(raw.conversation)
    ? raw.conversation.map(normalizeConversationMessage).filter((message): message is ConversationMessage => !!message)
    : [];
  const detailsGenerated = typeof raw.detailsGenerated === "boolean"
    ? raw.detailsGenerated
    : raw.panel === "questions" || raw.panel === "brief" || answers.length > 0 || versions.length > 0 ||
      (typeof raw.prompt === "string" && raw.prompt.length > 0);
  const legacyReadyKinds = Array.isArray(raw.inspirationReadyKinds)
    ? raw.inspirationReadyKinds.filter((kind): kind is Kind => kinds.some((item) => item.id === kind))
    : null;
  const inspirationReady = typeof raw.inspirationReady === "boolean"
    ? raw.inspirationReady
    : legacyReadyKinds ? legacyReadyKinds.length > 0 : versions.some((version) => !isGif(version));
  const kindChosen = typeof raw.kindChosen === "boolean" ? raw.kindChosen : true;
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
    kindChosen,
    inspirationReady,
    inspirationAnalysisRequested: false,
    answers,
    conversation,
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
  const type = session.kindChosen ? kinds.find((kind) => kind.id === session.input.kind)?.label ?? "创作" : "创作";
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
        return session ? [{
          ...project,
          titleCustomized: project.titleCustomized === true,
          copiedFromCommunity: project.copiedFromCommunity === true,
          session,
        } as SavedProject] : [];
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
  const styleLine = !input.style
    ? "视觉风格：不额外限定。"
    : input.style === "自定义风格"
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
function stripArtworkMetadata(svg: string) {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  doc.querySelector("metadata")?.remove();
  return new XMLSerializer().serializeToString(doc.documentElement);
}
function isGif(version: Version | undefined) {
  return version?.format === "gif" && !!version.gif;
}
function versionPreview(version: Version) {
  return isGif(version) ? version.gif! : svgUrl(composeArtwork(version.svg, version.copy));
}
function conversationReferenceLabel(references: ConversationAttachment[], index: number) {
  const kind = references[index].kind;
  const ordinal = references.slice(0, index + 1).filter((reference) => reference.kind === kind).length;
  return `${kind === "image" ? "图" : "文件"}${ordinal}`;
}
function nextConversationImageLabel(references: ConversationAttachment[], id: string) {
  const existingIndex = references.findIndex((reference) => reference.id === id);
  if (existingIndex >= 0) return conversationReferenceLabel(references, existingIndex);
  return `图${references.filter((reference) => reference.kind === "image").length + 1}`;
}
function useMotionPresence(open: boolean, duration = 180) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const timer = window.setTimeout(() => setMounted(false), reduceMotion ? 0 : duration);
    return () => window.clearTimeout(timer);
  }, [open, mounted, duration]);
  return { mounted, open };
}

export default function App() {
  const [workspace, setWorkspace] = useState<ProjectWorkspace>(readProjectWorkspace);
  const [uiTheme, setUiTheme] = useState<UiTheme>(readUiTheme);
  const [communityView, setCommunityView] = useState(false);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>(readCommunityPosts);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishSource, setPublishSource] = useState<"canvas" | "community">("canvas");
  const [publishTitle, setPublishTitle] = useState("");
  const [publishProjectId, setPublishProjectId] = useState("");
  const [publishVersionId, setPublishVersionId] = useState("");
  const [renamingProjectId, setRenamingProjectId] = useState("");
  const [projectTitleDraft, setProjectTitleDraft] = useState("");
  const [projectActionsOpenId, setProjectActionsOpenId] = useState("");
  const projectActionsInitialFocus = useRef<"first" | "last">("first");
  const [projectToDeleteId, setProjectToDeleteId] = useState("");
  const [activePanelTab, setActivePanelTab] = useState<"direction" | "conversation">("direction");
  const [conversationDraft, setConversationDraft] = useState("");
  const [conversationReferences, setConversationReferences] = useState<ConversationAttachment[]>([]);
  const [conversationUploadError, setConversationUploadError] = useState("");
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [narrowLayout, setNarrowLayout] = useState(false);
  const [shortLayout, setShortLayout] = useState(false);
  const appRef = useRef<HTMLDivElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const themeTriggerRef = useRef<HTMLButtonElement>(null);
  const sidebarBreakpoint = useRef<boolean | null>(null);
  const [recoveryAvailable] = useState(() => !!localStorage.getItem(projectStorageKey + "-recovery"));
  const workspaceRef = useRef(workspace);
  const activeProject = workspace.projects.find((project) => project.id === workspace.activeProjectId) ?? workspace.projects[0];
  const projectToDelete = workspace.projects.find((project) => project.id === projectToDeleteId);
  const publishProject = workspace.projects.find((project) => project.id === publishProjectId);
  const publishVersion = publishProject?.session.versions.find((version) => version.id === publishVersionId);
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
          ? { ...project, title: project.titleCustomized ? project.title : projectTitle(nextSession), updated: now, session: { ...nextSession, id: project.id } }
          : project),
      };
      return nextWorkspace;
    });
  };
  const [loading, setLoading] = useState(false);
  const [inspirationReveal, setInspirationReveal] = useState<{ projectId: string; kind: Kind; phase: "loading" | "revealing"; visibleCount: number } | null>(null);
  const inspirationJobKey = useRef("");
  const inspirationGeneration = useRef(0);
  const anchorScrollFallback = useRef<number | null>(null);
  const [creationConfirmation, setCreationConfirmation] = useState<{ stage: "initial" | "final"; alternate: boolean } | null>(null);
  const panelContentRef = useRef<HTMLFieldSetElement>(null);
  const directionSectionRef = useRef<HTMLElement>(null);
  const detailsSectionRef = useRef<HTMLElement>(null);
  const creationConfirmRef = useRef<HTMLDialogElement>(null);
  const confirmationTriggerRef = useRef<HTMLElement | null>(null);
  const publishDialogRef = useRef<HTMLDialogElement>(null);
  const publishTriggerRef = useRef<HTMLElement | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [lastToast, setLastToast] = useState("");
  const [toastAction, setToastAction] = useState<"community" | null>(null);
  const [lastToastAction, setLastToastAction] = useState<"community" | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [styleUploadError, setStyleUploadError] = useState("");
  const [zoom, setZoom] = useState(false);
  const [previewOverrideId, setPreviewOverrideId] = useState("");
  const [saveStatus, setSaveStatus] = useState("已保存到本机");
  const [leftTool, setLeftTool] = useState<LeftTool>(null);
  const [renderedLeftTool, setRenderedLeftTool] = useState<LeftTool>(null);
  const [toolError, setToolError] = useState("");
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const projectNavigationRef = useRef<HTMLElement>(null);
  const renameFocusProjectId = useRef("");
  const projectDeleteDialogRef = useRef<HTMLDialogElement>(null);
  const projectDeleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const conversationUploadInput = useRef<HTMLInputElement>(null);
  const conversationHistoryRef = useRef<HTMLDivElement>(null);
  const [downloadFormat, setDownloadFormat] = useState<"png" | "jpg" | "svg">("png");
  const [loadingMessage, setLoadingMessage] = useState("");
  const baseTitle = useRef(document.title);
  const pendingCompletion = useRef("");
  const pendingConversationMessageId = useRef("");
  const generation = useRef(0);
  const uploadGeneration = useRef(0);
  const uploadInput = useRef<HTMLInputElement>(null);
  const styleUploadInput = useRef<HTMLInputElement>(null);
  const versionList = useRef<HTMLDivElement>(null);
  const selected = session.versions.find((v) => v.id === session.selected);
  const conversationSourceKind = selected?.input.kind ?? session.input.kind;
  const conversationSource = selected && !isGif(selected)
    ? selected
    : [...session.versions].reverse().find((version) => !isGif(version) && version.input.kind === conversationSourceKind);
  const sortedProjects = [...workspace.projects].sort((a, b) => b.updated.localeCompare(a.updated));
  const currentKind = kinds.find((k) => k.id === session.input.kind)!;
  const currentKindVersions = session.versions.filter((version) => version.input.kind === session.input.kind && !isGif(version));
  const hasCurrentKindVersion = currentKindVersions.length > 0;
  const inspirationReady = typeof session.inspirationReady === "boolean"
    ? session.inspirationReady
    : session.inspirationReadyKinds ? session.inspirationReadyKinds.length > 0 : session.versions.some((version) => !isGif(version));
  const currentInspirationReveal = inspirationReveal?.projectId === activeProject?.id && inspirationReveal.kind === session.input.kind ? inspirationReveal : null;
  const inspirationBusy = session.inspirationAnalysisRequested || !!currentInspirationReveal;
  const inspirationVisibleCount = inspirationReady ? questions[session.input.kind].length : currentInspirationReveal?.visibleCount ?? 0;
  const showInspirationSection = inspirationReady || session.inspirationAnalysisRequested || !!currentInspirationReveal;
  const selectedKind = selected ? artworkKind(selected.input.kind, selected.svg) : currentKind;
  const showSelectedArtwork = !!selected && (selected.input.kind === session.input.kind || previewOverrideId === selected.id);
  const previewKind = showSelectedArtwork ? selectedKind : currentKind;
  const detailQuestions = questions[session.input.kind];
  const detailLabels: Record<Kind, string[]> = {
    greeting: ["祝福对象", "画面氛围", "构图偏好"],
    sticker: ["使用场景", "情绪表达", "构图偏好"],
    redpacket: ["赠送对象", "节日表达", "版式偏好"],
    poster: ["活动目标", "画面重点", "展示场景"],
  };
  const colorwashMotion = uiTheme === "colorwash";
  const themeMenuPresence = useMotionPresence(themeMenuOpen && colorwashMotion);
  const leftToolPresence = useMotionPresence(!!leftTool && showSelectedArtwork && !!selected && colorwashMotion);
  const generationPresence = useMotionPresence(loading && colorwashMotion);
  const zoomPresence = useMotionPresence(zoom && showSelectedArtwork && !!selected && colorwashMotion);
  const toastPresence = useMotionPresence(!!toast && colorwashMotion);
  const showThemeMenu = colorwashMotion ? themeMenuPresence.mounted : themeMenuOpen;
  const showVersionTool = colorwashMotion
    ? leftToolPresence.mounted && showSelectedArtwork && !!selected
    : !!leftTool && showSelectedArtwork && !!selected;
  const displayedLeftTool = leftTool ?? (colorwashMotion && leftToolPresence.mounted ? renderedLeftTool : null);
  const showGenerationOverlay = colorwashMotion ? generationPresence.mounted : loading;
  const showZoom = colorwashMotion ? zoomPresence.mounted && showSelectedArtwork && !!selected : zoom && showSelectedArtwork && !!selected;
  const showToast = colorwashMotion ? toastPresence.mounted : !!toast;
  const displayedToast = toast || (colorwashMotion && toastPresence.mounted ? lastToast : "");
  const displayedToastAction = toast ? toastAction : colorwashMotion && toastPresence.mounted ? lastToastAction : null;
  useEffect(() => {
    try {
      localStorage.setItem(projectStorageKey, JSON.stringify(workspace));
      setSaveStatus(recoveryAvailable ? "已保留异常项目备份" : "已保存到本机");
    } catch {
      setSaveStatus("存储空间不足，请下载作品");
    }
  }, [workspace, recoveryAvailable]);
  useEffect(() => {
    try { localStorage.setItem(communityStorageKey, JSON.stringify(communityPosts)); } catch {}
  }, [communityPosts]);
  useEffect(() => {
    if (renamingProjectId || !renameFocusProjectId.current) return;
    const focusId = renameFocusProjectId.current;
    const trigger = Array.from(projectNavigationRef.current?.querySelectorAll<HTMLButtonElement>(".sidebar-project-menu-trigger") ?? [])
      .find((button) => button.dataset.projectId === focusId);
    trigger?.focus();
    renameFocusProjectId.current = "";
  }, [renamingProjectId]);
  useEffect(() => { workspaceRef.current = workspace; }, [workspace]);
  useEffect(() => {
    if (!projectActionsOpenId) return;
    const getMenuItems = () => {
      const actions = Array.from(projectNavigationRef.current?.querySelectorAll<HTMLElement>("[data-project-actions]") ?? [])
        .find((element) => element.dataset.projectActions === projectActionsOpenId);
      return Array.from(actions?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    };
    const focusFrame = window.requestAnimationFrame(() => {
      const items = getMenuItems();
      const target = projectActionsInitialFocus.current === "last" ? items.at(-1) : items[0];
      items.forEach((item) => { item.tabIndex = -1; });
      if (target) { target.tabIndex = 0; target.focus(); }
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      const actions = event.target.closest<HTMLElement>("[data-project-actions]");
      if (actions?.dataset.projectActions !== projectActionsOpenId) setProjectActionsOpenId("");
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        const trigger = Array.from(projectNavigationRef.current?.querySelectorAll<HTMLButtonElement>(".sidebar-project-menu-trigger") ?? [])
          .find((button) => button.dataset.projectId === projectActionsOpenId);
        setProjectActionsOpenId("");
        trigger?.focus();
        return;
      }
      if (event.key === "Tab" && event.target instanceof Node && getMenuItems().includes(event.target as HTMLButtonElement)) {
        setProjectActionsOpenId("");
        return;
      }
      if (!event.target || !(event.target instanceof Element) || !event.target.closest('[role="menu"]') || !["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
      const items = getMenuItems();
      if (!items.length) return;
      const focusItem = (item: HTMLButtonElement) => {
        items.forEach((candidate) => { candidate.tabIndex = -1; });
        item.tabIndex = 0;
        item.focus();
      };
      event.preventDefault();
      if (event.key === "Home") { focusItem(items[0]); return; }
      if (event.key === "End") { const lastItem = items.at(-1); if (lastItem) focusItem(lastItem); return; }
      const currentIndex = items.indexOf(event.target as HTMLButtonElement);
      const direction = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
      focusItem(items[(currentIndex + direction + items.length) % items.length]);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [projectActionsOpenId]);
  useEffect(() => {
    const dialog = projectDeleteDialogRef.current;
    if (!dialog) return;
    if (projectToDeleteId) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
      const trigger = projectDeleteTriggerRef.current;
      if (trigger?.isConnected) trigger.focus();
      else sidebarToggleRef.current?.focus();
    }
  }, [projectToDeleteId]);
  useEffect(() => {
    const element = appRef.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      const compact = width < 960;
      setNarrowLayout(width < 760);
      setShortLayout(height < 560);
      if (sidebarBreakpoint.current === null || sidebarBreakpoint.current !== compact) {
        sidebarBreakpoint.current = compact;
        setSidebarCollapsed(compact);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (leftTool) setRenderedLeftTool(leftTool); }, [leftTool]);
  useEffect(() => {
    if (toast) {
      setLastToast(toast);
      setLastToastAction(toastAction);
    }
  }, [toast, toastAction]);
  useEffect(() => {
    document.documentElement.dataset.uiTheme = uiTheme;
    try {
      localStorage.setItem(uiThemeStorageKey, uiTheme);
    } catch {
      // Keep the active theme for this session when browser storage is unavailable.
    }
  }, [uiTheme]);
  useEffect(() => {
    inspirationGeneration.current++;
    inspirationJobKey.current = "";
    setInspirationReveal(null);
    if (anchorScrollFallback.current !== null) window.clearTimeout(anchorScrollFallback.current);
    anchorScrollFallback.current = null;
    setCreationConfirmation(null);
    if (panelContentRef.current) panelContentRef.current.scrollTop = 0;
    if (narrowLayout) panelContentRef.current?.closest<HTMLElement>(".workspace")?.scrollTo({ top: 0 });
    setActivePanelTab("direction");
    setConversationDraft("");
    setConversationReferences([]);
    setConversationUploadError("");
  }, [session.id]);
  useEffect(() => {
    const projectId = activeProject?.id;
    const kind = session.input.kind;
    if (!projectId || !session.inspirationAnalysisRequested || inspirationReady || loading || communityView || activePanelTab !== "direction") return;
    const key = `${projectId}:${kind}`;
    if (inspirationJobKey.current === key) return;
    inspirationJobKey.current = key;
    const token = ++inspirationGeneration.current;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const timers: number[] = [];
    const frames: number[] = [];
    const scrollFrame = window.requestAnimationFrame(() => scrollToSection("questions"));
    frames.push(scrollFrame);
    const reveal = (visibleCount: number) => {
      if (token === inspirationGeneration.current && inspirationJobKey.current === key)
        setInspirationReveal({ projectId, kind, phase: "revealing", visibleCount });
    };
    const finish = () => {
      if (token !== inspirationGeneration.current || workspaceRef.current.activeProjectId !== projectId) return;
      scrollToSection("questions");
      setSession((current) => current.id === projectId
        ? { ...current, detailsGenerated: true, inspirationReady: true, inspirationAnalysisRequested: false }
        : current);
      setInspirationReveal(null);
      inspirationJobKey.current = "";
      setActivePanelTab("direction");
    };
    setInspirationReveal({ projectId, kind, phase: "loading", visibleCount: 0 });
    if (reduceMotion) {
      timers.push(window.setTimeout(() => {
        reveal(questions[kind].length);
        timers.push(window.setTimeout(finish, 120));
      }, 900));
    } else {
      timers.push(window.setTimeout(() => reveal(1), 900));
      timers.push(window.setTimeout(() => reveal(2), 1650));
      timers.push(window.setTimeout(() => reveal(questions[kind].length), 2400));
      timers.push(window.setTimeout(finish, 3250));
    }
    return () => {
      frames.forEach((frame) => window.cancelAnimationFrame(frame));
      timers.forEach((timer) => window.clearTimeout(timer));
      if (inspirationGeneration.current === token) inspirationGeneration.current++;
      if (inspirationJobKey.current === key) inspirationJobKey.current = "";
      setInspirationReveal((current) => current?.projectId === projectId && current.kind === kind ? null : current);
    };
  }, [activeProject?.id, session.input.kind, session.inspirationAnalysisRequested, inspirationReady, loading, communityView, activePanelTab]);
  useEffect(() => {
    if (activePanelTab !== "conversation") return;
    const history = conversationHistoryRef.current;
    if (history) history.scrollTo({ top: history.scrollHeight, behavior: "smooth" });
  }, [activePanelTab, session.conversation.length, loading]);
  useEffect(() => {
    const dialog = creationConfirmRef.current;
    if (!dialog) return;
    if (creationConfirmation) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
      confirmationTriggerRef.current?.focus();
    }
  }, [creationConfirmation]);
  useEffect(() => {
    const dialog = publishDialogRef.current;
    if (!dialog) return;
    if (publishOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
      publishTriggerRef.current?.focus();
    }
  }, [publishOpen]);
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
        notice(pendingCompletion.current);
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
    const timer = setTimeout(() => { setToast(""); setToastAction(null); }, 3000);
    return () => clearTimeout(timer);
  }, [toast, toastAction]);
  useEffect(
    () => () => {
      generation.current++;
      if (anchorScrollFallback.current !== null) window.clearTimeout(anchorScrollFallback.current);
    },
    [],
  );
  useEffect(() => {
    if (!zoom && !leftTool && !themeMenuOpen && !(narrowLayout && !sidebarCollapsed)) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setZoom(false);
        setLeftTool(null);
        setThemeMenuOpen(false);
        if (narrowLayout && !sidebarCollapsed) {
          setSidebarCollapsed(true);
          sidebarToggleRef.current?.focus();
        } else if (themeMenuOpen) {
          themeTriggerRef.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [zoom, leftTool, themeMenuOpen, narrowLayout, sidebarCollapsed]);
  useEffect(() => {
    if (!themeMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!themeMenuRef.current?.contains(event.target as Node)) setThemeMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [themeMenuOpen]);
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
        kindChosen: patch.kind ? true : current.kindChosen,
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
  function finishAnchorScroll() {
    if (anchorScrollFallback.current !== null) window.clearTimeout(anchorScrollFallback.current);
    anchorScrollFallback.current = null;
  }
  function interruptAnchorScroll() {
    if (anchorScrollFallback.current !== null) window.clearTimeout(anchorScrollFallback.current);
    anchorScrollFallback.current = null;
  }
  function scrollToSection(section: "input" | "questions") {
    const panel = panelContentRef.current;
    const target = section === "input" ? directionSectionRef.current : detailsSectionRef.current;
    interruptAnchorScroll();
    if (!panel || !target) return;
    const scroller = narrowLayout ? panel.closest<HTMLElement>(".workspace") ?? panel : panel;
    const stickyTabs = narrowLayout ? panel.closest<HTMLElement>(".side-panel")?.querySelector<HTMLElement>(".panel-tabs") : null;
    const sectionPadding = section === "questions" ? Number.parseFloat(window.getComputedStyle(target).paddingTop) || 0 : 0;
    const targetOffset = section === "questions" && narrowLayout
      ? Math.max(0, (stickyTabs?.getBoundingClientRect().height ?? 48) - sectionPadding + 4)
      : 20;
    scroller.scrollTo({
      top: section === "input" && !narrowLayout ? 0 : scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - targetOffset,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    anchorScrollFallback.current = window.setTimeout(finishAnchorScroll, 1500);
  }
  function validateRequiredFields() {
    if (!session.kindChosen) {
      setError("请先选择作品类型。");
      scrollToSection("input");
      panelContentRef.current?.querySelector<HTMLButtonElement>(".kind-grid button")?.focus();
      return false;
    }
    if (!brandName(session.input)) {
      setError("请填写品牌名称。");
      scrollToSection("input");
      (session.input.brand === "自定义品牌"
        ? panelContentRef.current?.querySelector<HTMLInputElement>(".custom-brand")
        : panelContentRef.current?.querySelector<HTMLSelectElement>("#brand"))?.focus();
      return false;
    }
    setError("");
    return true;
  }
  function startInspirationAnalysis() {
    if (loading || inspirationBusy || session.inspirationAnalysisRequested || session.inspirationReady) return;
    if (!validateRequiredFields()) return;
    setSession((current) => ({ ...current, inspirationAnalysisRequested: true }));
  }
  function openCreationConfirmation(action = {
    stage: hasCurrentKindVersion ? "final" as const : "initial" as const,
    alternate: currentKindVersions.filter((version) => version.stage === "final").length % 2 === 1,
  }) {
    if (loading || !validateRequiredFields()) return;
    confirmationTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCreationConfirmation(action);
  }
  function notice(message: string, action: "community" | null = null) {
    setToastAction(action);
    setToast(message);
  }
  function openCommunityView() {
    setCommunityView(true);
    cancelProjectRename(false);
    setLeftTool(null);
    setThemeMenuOpen(false);
  }
  function openCommunityFromToast() {
    openCommunityView();
    setToast("");
    setToastAction(null);
  }
  function complete(message: string) {
    notice(message);
    pendingCompletion.current = message;
    document.title = `✓ ${message} · AI Creative Studio`;
  }
  function finishPendingConversation(text: string) {
    const pendingId = pendingConversationMessageId.current;
    if (!pendingId) return;
    pendingConversationMessageId.current = "";
    const currentWorkspace = workspaceRef.current;
    const activeProjectId = currentWorkspace.activeProjectId;
    const active = currentWorkspace.projects.find((project) => project.id === activeProjectId);
    if (!active) return;
    const now = new Date().toISOString();
    const nextSession = {
      ...active.session,
      conversation: active.session.conversation.map((message) => message.id === pendingId ? { ...message, text, versionId: undefined } : message),
    };
    const nextWorkspace = {
      ...currentWorkspace,
      projects: currentWorkspace.projects.map((project) => project.id === activeProjectId
        ? { ...project, updated: now, session: nextSession }
        : project),
    };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
  }
  function cancel() {
    generation.current++;
    setLoading(false);
    pendingCompletion.current = "";
    document.title = baseTitle.current;
    finishPendingConversation("生成已取消。你可以调整描述后再次尝试。");
    notice("已取消生成，当前作品已保留。");
  }
  async function generate(stage: "initial" | "final", alternate = false) {
    if (!validateRequiredFields()) return;
    const token = ++generation.current;
    setLoadingMessage(selectLoadingMessage("static", session.input));
    pendingCompletion.current = "";
    document.title = "正在生成 · AI Creative Studio";
    setLoading(true);
    setError("");
    const input = { ...session.input },
      answers = [...session.answers],
      prompt = makePrompt(input, answers);
    try {
      await new Promise((r) => setTimeout(r, 2600));
      if (token !== generation.current) return;
      const output = await artwork(input, stage, alternate, answers, prompt);
      if (token !== generation.current) return;
      setSession((s) => {
        const created = new Date().toISOString();
        const version: Version = {
          id: crypto.randomUUID(),
          number: Math.max(0, ...s.versions.map((item) => item.number)) + 1,
          stage,
          svg: output.svg,
          input,
          prompt,
          answers,
          copy: output.copy,
          created,
          staticConfirmed: false,
          format: "static",
        };
        return {
          ...s,
          versions: [...s.versions, version],
          selected: version.id,
          copy: output.copy,
          panel: "input",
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
          conversation: [...s.conversation, {
            id: makeId(),
            role: "assistant",
            text: "作品已生成，可以继续描述修改。",
            created,
            references: [],
            versionId: version.id,
          }],
        };
      });
      setLeftTool(null);
      setToolError("");
      if (inspirationReady) setActivePanelTab("conversation");
      complete(
        stage === "initial"
          ? "作品已生成，可以继续调整创作需求并再次生成。"
          : "新版本已生成，可以继续调整创作需求并再次生成。",
      );
    } catch (e) {
      document.title = baseTitle.current;
      if (token === generation.current)
        setError(e instanceof Error ? e.message : "生成失败，请重试。");
    } finally {
      if (token === generation.current) setLoading(false);
    }
  }
  function useVersionAsReference(version: Version) {
    const referenceId = `version-reference-${version.id}`;
    const reference: ReferenceImage = {
      id: referenceId,
      name: `作品版本 ${version.number}${isGif(version) ? " GIF" : ""}`,
      src: isGif(version) ? version.gif! : svgUrl(composeArtwork(version.svg, version.copy)),
      description: "作为对话调整参考图",
    };
    const label = nextConversationImageLabel(conversationReferences, referenceId);
    setConversationReferences((current) => current.some((item) => item.id === referenceId)
      ? current
      : [...current, { ...reference, kind: "image" }]);
    setActivePanelTab("conversation");
    notice(`已添加${label}到输入框。`);
  }
  function openConversationPanel() {
    if ((!selected || isGif(selected)) && conversationSource) {
      const source = conversationSource;
      setPreviewOverrideId(source.id);
      setSession((current) => {
        const currentSelection = current.versions.find((version) => version.id === current.selected);
        if (currentSelection && !isGif(currentSelection)) return current;
        const currentSource = current.versions.find((version) => version.id === source.id);
        if (!currentSource) return current;
        return {
          ...current,
          selected: currentSource.id,
          copy: currentSource.copy ?? [],
          copyDirty: false,
          staticConfirmed: !!currentSource.staticConfirmed,
          motionStage: currentSource.staticConfirmed ? "choose" : "confirm-static",
          motionSelected: [],
          previewMotionId: "",
        };
      });
    }
    setActivePanelTab("conversation");
  }
  async function submitConversationAdjustment() {
    const text = conversationDraft.trim();
    if (!text || loading) return;
    const sourceVersion = conversationSource;
    if (!sourceVersion) {
      setActivePanelTab("direction");
      return;
    }

    const references = [...conversationReferences];
    const userMessage: ConversationMessage = { id: makeId(), role: "user", text, created: new Date().toISOString(), references };
    const assistantMessage: ConversationMessage = { id: makeId(), role: "assistant", text: "正在根据你的描述生成调整版本…", created: new Date().toISOString(), references: [] };
    pendingConversationMessageId.current = assistantMessage.id;
    setSession((current) => ({ ...current, conversation: [...current.conversation, userMessage, assistantMessage] }));
    setConversationDraft("");
    setConversationReferences([]);
    setConversationUploadError("");
    setError("");

    const input: Input = {
      ...sourceVersion.input,
      description: [sourceVersion.input.description, text].filter(Boolean).join("\n"),
      referenceImages: [...sourceVersion.input.referenceImages, ...references.filter((reference): reference is Extract<ConversationAttachment, { kind: "image" }> => reference.kind === "image")],
    };
    const answers = [...sourceVersion.answers];
    const prompt = makePrompt(input, answers);
    let refinementDepth = 0;
    let ancestor = sourceVersion;
    const visitedVersions = new Set<string>([sourceVersion.id]);
    while (ancestor.sourceVersionId && !visitedVersions.has(ancestor.sourceVersionId)) {
      visitedVersions.add(ancestor.sourceVersionId);
      const parent = session.versions.find((version) => version.id === ancestor.sourceVersionId);
      if (!parent) break;
      refinementDepth += 1;
      ancestor = parent;
    }
    const alternate = refinementDepth % 2 === 0;
    const token = ++generation.current;
    const projectId = workspaceRef.current.activeProjectId;
    setLoadingMessage(selectLoadingMessage("static", input));
    pendingCompletion.current = "";
    document.title = "正在生成调整版本 · AI Creative Studio";
    setLoading(true);

    try {
      await new Promise((resolve) => window.setTimeout(resolve, 2200));
      if (token !== generation.current || workspaceRef.current.activeProjectId !== projectId) return;
      const output = await artwork(input, "final", alternate, answers, prompt);
      if (token !== generation.current || workspaceRef.current.activeProjectId !== projectId) return;
      const versionId = makeId();
      const created = new Date().toISOString();
      setSession((current) => {
        const version: Version = {
          id: versionId,
          number: Math.max(0, ...current.versions.map((item) => item.number)) + 1,
          stage: "final",
          svg: output.svg,
          input,
          prompt,
          answers,
          copy: output.copy,
          created,
          staticConfirmed: false,
          format: "static",
          sourceVersionId: sourceVersion.id,
        };
        return {
          ...current,
          versions: [...current.versions, version],
          selected: version.id,
          copy: output.copy,
          prompt,
          promptSourceDirty: false,
          briefDirty: false,
          copyDirty: false,
          staticConfirmed: false,
          motionStage: "confirm-static",
          motionSelected: [],
          previewMotionId: "",
          conversation: current.conversation.map((message) => message.id === assistantMessage.id
            ? { ...message, text: "已生成一个新版本。你可以继续描述想调整的地方，或将图片用作参考图。", versionId: version.id }
            : message),
        };
      });
      pendingConversationMessageId.current = "";
      setLeftTool(null);
      setToolError("");
      complete("新版本已生成，可以继续描述修改。");
    } catch (cause) {
      if (token === generation.current) {
        pendingConversationMessageId.current = "";
        setSession((current) => ({
          ...current,
          conversation: current.conversation.map((message) => message.id === assistantMessage.id
            ? { ...message, text: "这次没有生成成功。请修改描述后重试，之前的作品仍然保留。" }
            : message),
        }));
        setError(cause instanceof Error ? cause.message : "生成调整版失败，请重试。");
        document.title = baseTitle.current;
      }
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
  async function upload(fileInput: File | FileList | File[] | undefined, target: "artwork" | "style" | "conversation" = "artwork") {
    const files = Array.from(fileInput instanceof File ? [fileInput] : fileInput ?? []);
    const setMessage = target === "style" ? setStyleUploadError : target === "conversation" ? setConversationUploadError : setUploadError;
    const artworkSlots = Math.max(0, 10 - session.input.referenceImages.length);
    const selectedFiles = target === "style" ? files.slice(0, 1) : target === "artwork" ? files.slice(0, artworkSlots) : files;
    const countMessage = target === "artwork" && files.length > artworkSlots
      ? artworkSlots ? `参考图片最多 10 张，本次最多还能添加 ${artworkSlots} 张。` : "参考图片最多 10 张。"
      : "";
    if (!files.length) return;
    if (!selectedFiles.length) { setMessage(countMessage); return; }
    const imageTypes = ["image/png", "image/jpeg", "image/webp"];
    const sizeLimit = target === "artwork" ? 20 : 4;
    const sizeLimitBytes = sizeLimit * 1024 * 1024;
    const supported = selectedFiles.filter((file) => imageTypes.includes(file.type));
    const tooLarge = selectedFiles.filter((file) => file.size > sizeLimitBytes);
    const validFiles = supported.filter((file) => file.size <= sizeLimitBytes);
    const initialErrors = [
      ...(countMessage ? [countMessage] : []),
      ...(target === "conversation" ? [] : selectedFiles.filter((file) => !imageTypes.includes(file.type)).map((file) => `${file.name}：支持 PNG、JPG 或 WebP。`)),
      ...tooLarge.map((file) => `${file.name}：单张最大 ${sizeLimit} MB。`),
    ];
    setMessage(initialErrors.join(" "));
    const fileAttachments: ConversationAttachment[] = target === "conversation"
      ? selectedFiles.filter((file) => !imageTypes.includes(file.type) && file.size <= sizeLimitBytes).map((file) => ({
        id: makeId(), kind: "file", name: file.name, mimeType: file.type || "application/octet-stream", size: file.size,
      }))
      : [];
    if (!validFiles.length && !fileAttachments.length) return;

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
    if (!uploaded.length && !fileAttachments.length) return;

    if (target === "conversation") {
      const conversationsImages: ConversationAttachment[] = uploaded.map((image) => ({ ...image, kind: "image" }));
      setConversationReferences((current) => [...current, ...conversationsImages, ...fileAttachments]);
      return;
    }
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
      const remainingSlots = Math.max(0, 10 - current.input.referenceImages.length);
      const input = { ...current.input, referenceImages: [...current.input.referenceImages, ...uploaded.slice(0, remainingSlots)] };
      return { ...current, input, promptSourceDirty: true, briefDirty: true };
    });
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

  function openPublishDialog() {
    if (!selected) return;
    setPublishSource("canvas");
    publishTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const title = selected.copy.find((field) => field.role === "headline" && field.value.trim())?.value.trim();
    setPublishProjectId(workspaceRef.current.activeProjectId);
    setPublishVersionId(selected.id);
    setPublishTitle(title || `${brandName(selected.input)} · ${kinds.find((item) => item.id === selected.input.kind)?.label ?? "作品"}`);
    setPublishOpen(true);
  }

  function openPublishDialogForProject(projectId: string, trigger: HTMLElement | null) {
    const project = workspaceRef.current.projects.find((item) => item.id === projectId);
    const version = project?.session.versions.find((item) => item.id === project.session.selected) ?? project?.session.versions.at(-1);
    if (!project || !version) {
      notice("这个项目还没有作品，请先生成一张图片。");
      return;
    }
    setPublishSource("community");
    publishTriggerRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const title = version.copy.find((field) => field.role === "headline" && field.value.trim())?.value.trim();
    setPublishProjectId(project.id);
    setPublishVersionId(version.id);
    setPublishTitle(title || `${brandName(version.input)} · ${kinds.find((item) => item.id === version.input.kind)?.label ?? "作品"}`);
    setPublishOpen(true);
  }

  function publishToCommunity() {
    if (!publishVersion) return;
    const canvasOrigin = publishSource === "canvas";
    const version = publishVersion;
    const input: Input = {
      ...version.input,
      referenceImages: [],
      styleReference: "",
      styleReferenceName: "",
    };
    const answers = [...(version.answers ?? [])];
    const kind = kinds.find((item) => item.id === input.kind)!;
    const detailSummary = answers.filter((answer) => answer.trim()).join(" · ");
    const safeSvg = stripArtworkMetadata(version.svg);
    const item: CommunityPost = {
      id: makeId(),
      title: publishTitle.trim() || `${brandName(input)} · ${kind.label}`,
      creator: "Winnie Yi",
      brand: brandName(input),
      kind: kind.label,
      ratio: kind.ratio,
      style: input.style === "自定义风格" ? input.styleName || "自定义风格" : input.style,
      thumbnail: isGif(version) ? version.gif! : svgUrl(composeArtwork(safeSvg, version.copy ?? [])),
      likes: 0,
      liked: false,
      description: input.description,
      createdAt: new Date().toISOString(),
      detailSummary,
      input,
      answers,
      svg: safeSvg,
      copy: version.copy ?? [],
      format: version.format,
      gif: version.gif,
      stage: version.stage,
      motionTitle: version.motionTitle,
      staticConfirmed: version.staticConfirmed,
    };
    setCommunityPosts((current) => [item, ...current]);
    setPublishOpen(false);
    setPublishTitle("");
    setPublishProjectId("");
    setPublishVersionId("");
    setLeftTool(null);
    if (!canvasOrigin) setCommunityView(true);
    notice("作品已发布到社区。", canvasOrigin ? "community" : null);
  }

  function likeCommunityPost(id: string) {
    setCommunityPosts((current) => current.map((item) => item.id === id
      ? { ...item, likes: Math.max(0, item.likes + (item.liked ? -1 : 1)), liked: !item.liked }
      : item));
  }

  async function copyCommunityPostToProject(item: CommunityPost) {
    try {
      let svg = item.svg;
      let copy = item.copy ?? [];
      if (!svg) {
        const source = await fetch(item.imagePath || `/artworks/${item.input.kind}-${item.stage ?? "initial"}.svg`);
        if (!source.ok) throw new Error("社区作品暂时无法复制，请稍后重试。");
        const styled = customizeSvg(await source.text(), item.input, item.answers);
        const prepared = createEditableArtwork(styled, item.input.style, item.input.kind);
        svg = prepared.svg;
        copy = prepared.copy;
      }
      const now = new Date().toISOString();
      const prompt = makePrompt(item.input, item.answers);
      const versionId = makeId();
      const projectId = makeId();
      const version: Version = {
        id: versionId,
        number: 1,
        stage: item.stage ?? "initial",
        svg,
        input: { ...item.input, referenceImages: [] },
        prompt,
        answers: [...item.answers],
        copy: copy.map((field) => ({ ...field })),
        created: now,
        staticConfirmed: item.staticConfirmed ?? false,
        format: item.format,
        gif: item.gif,
        motionTitle: item.motionTitle,
      };
      const nextSession: Session = {
        ...emptySession(projectId),
        input: { ...item.input, referenceImages: [] },
        versions: [version],
        selected: version.id,
        kindChosen: true,
        answers: [...item.answers],
        inspirationReady: !isGif(version),
        prompt,
        promptSourceDirty: false,
        briefDirty: false,
        copyDirty: false,
        copy: version.copy,
        staticConfirmed: version.staticConfirmed ?? false,
        motionStage: item.format === "gif" ? "done" : version.staticConfirmed ? "choose" : "confirm-static",
      };
      const project: SavedProject = {
        id: projectId,
        title: projectTitle(nextSession),
        copiedFromCommunity: true,
        created: now,
        updated: now,
        session: nextSession,
      };
      const nextWorkspace = { ...workspaceRef.current, activeProjectId: projectId, projects: [...workspaceRef.current.projects, project] };
      generation.current++;
      uploadGeneration.current++;
      workspaceRef.current = nextWorkspace;
      setWorkspace(nextWorkspace);
      setPreviewOverrideId("");
      setCommunityView(false);
      setLeftTool(null);
      setToolError("");
      setError("");
      notice("已复制到我的项目，创作方向和细节偏好已保留。");
    } catch (cause) {
      notice(cause instanceof Error ? cause.message : "复制社区作品失败，请重试。");
    }
  }

  async function downloadCommunityPost(item: CommunityPost) {
    if (item.format === "gif" && item.gif) {
      const link = document.createElement("a");
      link.href = item.gif;
      link.download = `${item.brand}-${item.title}.gif`.replace(/[\\/:*?"<>|]/g, "-");
      link.click();
      notice("已下载 GIF。");
      return;
    }
    let svg = item.svg;
    if (!svg) {
      const source = await fetch(item.imagePath || `/artworks/${item.input.kind}-${item.stage ?? "initial"}.svg`);
      if (!source.ok) {
        notice("社区作品暂时无法下载，请稍后重试。");
        return;
      }
      svg = await source.text();
    }
    downloadStatic({
      id: item.id,
      number: 1,
      stage: item.stage ?? "initial",
      svg,
      input: item.input,
      prompt: makePrompt(item.input, item.answers),
      answers: item.answers,
      copy: item.copy ?? [],
      created: item.createdAt,
    }, "png");
  }

  function beginProjectRename(project: SavedProject) {
    setProjectActionsOpenId("");
    renameFocusProjectId.current = project.id;
    setProjectTitleDraft(project.title);
    setRenamingProjectId(project.id);
  }

  function cancelProjectRename(restoreFocus = true) {
    if (!restoreFocus) renameFocusProjectId.current = "";
    setRenamingProjectId("");
    setProjectTitleDraft("");
  }

  function saveProjectTitle(projectId: string) {
    const title = projectTitleDraft.trim();
    if (!title) {
      notice("项目标题不能为空。");
      return;
    }
    const now = new Date().toISOString();
    const nextWorkspace = {
      ...workspaceRef.current,
      projects: workspaceRef.current.projects.map((project) => project.id === projectId
        ? { ...project, title, titleCustomized: true, updated: now }
        : project),
    };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    cancelProjectRename();
    notice("项目标题已更新。");
  }

  function requestProjectDelete(project: SavedProject) {
    projectDeleteTriggerRef.current = Array.from(projectNavigationRef.current?.querySelectorAll<HTMLButtonElement>(".sidebar-project-menu-trigger") ?? [])
      .find((button) => button.dataset.projectId === project.id) ?? null;
    setProjectActionsOpenId("");
    setProjectToDeleteId(project.id);
  }

  function confirmProjectDelete() {
    if (!projectToDeleteId) return;
    const deletingActiveProject = workspaceRef.current.activeProjectId === projectToDeleteId;
    if (deletingActiveProject) finishPendingConversation("项目已切换，已停止这次生成。");
    const currentWorkspace = workspaceRef.current;
    const remainingProjects = currentWorkspace.projects.filter((project) => project.id !== projectToDeleteId);
    let nextProjects = remainingProjects;
    let nextActiveProjectId = currentWorkspace.activeProjectId;

    if (deletingActiveProject) {
      generation.current++;
      uploadGeneration.current++;
      pendingCompletion.current = "";
      document.title = baseTitle.current;
      setLoading(false);
      setCreationConfirmation(null);
      setZoom(false);
      setPreviewOverrideId("");
      setLeftTool(null);
      setToolError("");
      setError("");
      setUploadError("");
      setStyleUploadError("");

      if (remainingProjects.length) {
        nextActiveProjectId = [...remainingProjects].sort((a, b) => b.updated.localeCompare(a.updated))[0].id;
      } else {
        const now = new Date().toISOString();
        const fallbackSession = emptySession();
        const fallbackProject: SavedProject = {
          id: fallbackSession.id,
          title: projectTitle(fallbackSession),
          created: now,
          updated: now,
          session: fallbackSession,
        };
        nextProjects = [fallbackProject];
        nextActiveProjectId = fallbackProject.id;
      }
    }

    const nextWorkspace = { ...currentWorkspace, activeProjectId: nextActiveProjectId, projects: nextProjects };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    setProjectToDeleteId("");
    notice("项目已删除。");
  }

  function triggerDownload(blob: Blob, name: string, _type?: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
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
    if (inspirationBusy) return;
    setProjectActionsOpenId("");
    setCommunityView(false);
    cancelProjectRename(false);
    finishPendingConversation("已停止在此项目中的生成。");
    generation.current++;
    uploadGeneration.current++;
    setPreviewOverrideId("");
    pendingCompletion.current = "";
    document.title = baseTitle.current;
    setLoading(false);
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
    setError("");
    setUploadError("");
    setStyleUploadError("");
    notice("已新建项目。");
  }
  function openProject(projectId: string) {
    if (inspirationBusy) return;
    setProjectActionsOpenId("");
    setCommunityView(false);
    cancelProjectRename(false);
    if (projectId === workspaceRef.current.activeProjectId) return;
    finishPendingConversation("已停止在此项目中的生成。");
    generation.current++;
    uploadGeneration.current++;
    setPreviewOverrideId("");
    pendingCompletion.current = "";
    document.title = baseTitle.current;
    setLoading(false);
    const nextWorkspace = { ...workspaceRef.current, activeProjectId: projectId };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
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
    <div ref={appRef} className="app" data-theme={uiTheme} data-sidebar-collapsed={sidebarCollapsed} data-narrow={narrowLayout} data-short={shortLayout}>
      <aside className={`project-sidebar ${sidebarCollapsed ? "is-collapsed" : "is-expanded"}`} aria-label="项目导航">
        <header className="sidebar-header">
          <div className="sidebar-brand">
            <strong>AI CREATIVE STUDIO</strong>
          </div>
          <button
            type="button"
            ref={sidebarToggleRef}
            className="sidebar-toggle"
            aria-label={sidebarCollapsed ? "展开导航" : "收起导航"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="project-navigation"
            title={sidebarCollapsed ? "展开导航" : "收起导航"}
            onClick={() => { setThemeMenuOpen(false); setSidebarCollapsed((collapsed) => !collapsed); }}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
          </button>
        </header>
        <button type="button" className="sidebar-new-project button primary" aria-label="新建项目" title="新建项目" disabled={inspirationBusy} onClick={() => { newProject(); if (narrowLayout) { setSidebarCollapsed(true); sidebarToggleRef.current?.focus(); } }}>
          <Plus size={16} aria-hidden="true" />
          <span>新建项目</span>
        </button>
        <button type="button" className="sidebar-history-toggle" aria-label="历史项目" title="历史项目" aria-controls="project-navigation" onClick={() => { setSidebarCollapsed(false); sidebarToggleRef.current?.focus(); }}>
          <FolderOpen size={17} aria-hidden="true" />
        </button>
        <nav id="project-navigation" ref={projectNavigationRef} className="sidebar-projects" aria-label="历史项目">
          <div className="sidebar-section-label">历史项目</div>
          {sortedProjects.map((project) => {
            const active = project.id === workspace.activeProjectId;
            const updated = new Date(project.updated).toLocaleDateString("zh-CN");
            return (
              <div key={project.id} className={`sidebar-project-row ${active ? "active" : ""}`}>
                {renamingProjectId === project.id ? (
                  <form className="sidebar-project-rename-form" onSubmit={(event) => { event.preventDefault(); saveProjectTitle(project.id); }}>
                    <input
                      autoFocus
                      aria-label={`项目名称，当前为${project.title}`}
                      maxLength={80}
                      value={projectTitleDraft}
                      onChange={(event) => setProjectTitleDraft(event.target.value)}
                      onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); cancelProjectRename(); } }}
                    />
                    {project.copiedFromCommunity && <span className="sidebar-copy-badge" title="从社区复制">Copy</span>}
                    <button type="submit" className="sidebar-rename-action" aria-label="保存项目名称" title="保存" disabled={!projectTitleDraft.trim()}><Check size={14} aria-hidden="true" /></button>
                    <button type="button" className="sidebar-rename-action" aria-label="取消重命名" title="取消" onClick={() => cancelProjectRename()}><X size={14} aria-hidden="true" /></button>
                  </form>
                ) : (
                  <div className="sidebar-project-row-main">
                    <button
                      type="button"
                      className="sidebar-project-open"
                      aria-current={active ? "page" : undefined}
                      aria-label={project.copiedFromCommunity ? `${project.title}，社区复制项目` : project.title}
                      title={project.title}
                      disabled={inspirationBusy}
                      onClick={() => { setCommunityView(false); openProject(project.id); if (narrowLayout) { setSidebarCollapsed(true); sidebarToggleRef.current?.focus(); } }}
                    >
                      <span className="sidebar-project-copy">
                        <span className="sidebar-project-title-row">
                          <strong>{project.title}</strong>
                          {project.copiedFromCommunity && <small className="sidebar-copy-badge" title="从社区复制">Copy</small>}
                        </span>
                        <small>{updated}</small>
                      </span>
                    </button>
                    <div className="sidebar-project-actions" data-project-actions={project.id}>
                      <button
                        type="button"
                        className="sidebar-project-menu-trigger"
                        data-project-id={project.id}
                        aria-label={`更多项目操作：${project.title}`}
                        aria-haspopup="menu"
                        aria-expanded={projectActionsOpenId === project.id}
                        aria-controls={`project-actions-${project.id}`}
                        title="项目操作"
                        disabled={inspirationBusy}
                        onClick={() => {
                          projectActionsInitialFocus.current = "first";
                          setProjectActionsOpenId((openId) => openId === project.id ? "" : project.id);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                          event.preventDefault();
                          projectActionsInitialFocus.current = event.key === "ArrowUp" ? "last" : "first";
                          setProjectActionsOpenId(project.id);
                        }}
                      >
                        <MoreHorizontal size={16} aria-hidden="true" />
                      </button>
                      {projectActionsOpenId === project.id && (
                        <div id={`project-actions-${project.id}`} className="sidebar-project-actions-menu" role="menu" aria-orientation="horizontal" aria-label={`项目操作：${project.title}`}>
                          <button type="button" role="menuitem" aria-label="编辑名称" title="编辑名称" tabIndex={-1} onClick={() => beginProjectRename(project)}>
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button type="button" role="menuitem" aria-label="删除项目" title="删除项目" tabIndex={-1} className="is-danger" onClick={() => requestProjectDelete(project)}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <footer className="sidebar-footer">
          {saveStatus !== "已保存到本机" && <span className="saved" role="status" title={saveStatus} aria-label={saveStatus}>
            <span className="saved-dot" />
            {saveStatus}
          </span>}
          <button
            type="button"
            className={`sidebar-community ${communityView ? "active" : ""}`}
            disabled={inspirationBusy}
            aria-current={communityView ? "page" : undefined}
            aria-label="灵感社区"
            title="灵感社区"
            onClick={openCommunityView}
          >
            <UsersRound size={15} aria-hidden="true" />
            <span>社区</span>
          </button>
          <div className="menu-wrap theme-menu-wrap" ref={themeMenuRef}>
            <button
              type="button"
              ref={themeTriggerRef}
              className="theme-trigger"
              title="界面风格"
              aria-label={`界面风格，当前为${uiTheme === "classic" ? "简洁" : "浅彩渐变"}`}
              aria-expanded={themeMenuOpen}
              aria-controls="ui-theme-options"
              onClick={() => setThemeMenuOpen((open) => !open)}
            >
              <Palette size={15} aria-hidden="true" />
              <span className="theme-trigger-label">界面风格</span>
              <span className={`theme-indicator ${uiTheme}`} aria-hidden="true" />
              <ChevronDown size={12} aria-hidden="true" />
            </button>
            {showThemeMenu && (
              <div
                id="ui-theme-options"
                className={`dropdown theme-dropdown ${colorwashMotion ? `motion-presence ${themeMenuOpen ? "is-open" : "is-closing"}` : ""}`}
                role="group"
                aria-label="选择界面风格"
                aria-hidden={!themeMenuOpen}
                inert={!themeMenuOpen ? true : undefined}
              >
                <div className="theme-dropdown-title">界面风格</div>
                <button
                  type="button"
                  className={`theme-option ${uiTheme === "classic" ? "active" : ""}`}
                  aria-pressed={uiTheme === "classic"}
                  onClick={() => { setUiTheme("classic"); setThemeMenuOpen(false); }}
                >
                  <span className="theme-option-swatch theme-option-classic" aria-hidden="true" />
                  <span className="theme-option-copy"><strong>简洁</strong><small>原有界面</small></span>
                  {uiTheme === "classic" && <Check size={15} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  className={`theme-option ${uiTheme === "colorwash" ? "active" : ""}`}
                  aria-pressed={uiTheme === "colorwash"}
                  onClick={() => { setUiTheme("colorwash"); setThemeMenuOpen(false); }}
                >
                  <span className="theme-option-swatch theme-option-colorwash" aria-hidden="true" />
                  <span className="theme-option-copy"><strong>浅彩渐变</strong><small>柔和彩色氛围</small></span>
                  {uiTheme === "colorwash" && <Check size={15} aria-hidden="true" />}
                </button>
              </div>
            )}
          </div>
        </footer>
      </aside>
      <main
        className={`workspace ${communityView ? "workspace-community" : ""}`}
        onScrollEnd={narrowLayout && !communityView ? finishAnchorScroll : undefined}
        onPointerDown={narrowLayout && !communityView ? interruptAnchorScroll : undefined}
        onWheel={narrowLayout && !communityView ? interruptAnchorScroll : undefined}
        onTouchStart={narrowLayout && !communityView ? interruptAnchorScroll : undefined}
      >
        {communityView ? (
          <CommunityView
            items={communityPosts}
            projects={sortedProjects.map((project) => {
              const publishVersion = project.session.versions.find((version) => version.id === project.session.selected)
                ?? project.session.versions.at(-1);
              const publishKind = publishVersion?.input.kind ?? project.session.input.kind;
              return {
                id: project.id,
                title: project.title,
                updated: project.updated,
                kindLabel: kinds.find((kind) => kind.id === publishKind)?.label ?? "创作",
                versionCount: project.session.versions.length,
              };
            })}
            onLike={likeCommunityPost}
            onCopy={(item) => { const post = communityPosts.find((entry) => entry.id === item.id); if (post) void copyCommunityPostToProject(post); }}
            onDownload={(item) => { const post = communityPosts.find((entry) => entry.id === item.id); if (post) void downloadCommunityPost(post); }}
            onPublishProject={openPublishDialogForProject}
          />
        ) : (
          <>
        <section className="canvas-area">
          <div className="canvas-toolbar">
            <div className="canvas-title">
              <Layers size={16} />
              <span>{showSelectedArtwork && selected ? `版本 ${selected.number}` : "创作预览"}</span>
              {showSelectedArtwork && isGif(selected) && <span className="phase-tag gif-badge">GIF</span>}
            </div>
            <div className="canvas-controls">
              {((showSelectedArtwork && selected) || session.kindChosen) && (
                <span>{showSelectedArtwork && selected ? selectedKind.size : currentKind.size}</span>
              )}
              <button
                className="icon-button"
                aria-label="放大预览"
                disabled={!showSelectedArtwork || loading}
                onClick={() => setZoom(true)}
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </div>
          <div className={`artboard-space ${loading ? "is-loading" : ""} ${showVersionTool ? "has-version-tools" : ""}`}>
            {showSelectedArtwork && selected ? (
              <img
                className={`artwork artwork-${selected.input.kind}`}
                src={preview}
                alt={`${brandName(selected.input)}的${previewKind.label}版本${selected.number}`}
              />
            ) : session.versions.length === 0 && !loading ? (
              <div className="artboard-onboarding">
                <h2>开始创作吧 <span aria-hidden="true">🪄</span></h2>
                <ol>
                  <li><span className="onboarding-step-number" aria-hidden="true">01</span><span>选择或简单描述你的创作方向</span></li>
                  <li><span className="onboarding-step-number" aria-hidden="true">02</span><span>AI 帮你补充灵感，一起完善想法</span></li>
                  <li><span className="onboarding-step-number" aria-hidden="true">03</span><span>用自然语言，随时微调作品</span></li>
                </ol>
                <button
                  type="button"
                  className="artboard-onboarding-community"
                  aria-label="前往社区，寻找灵感或发布你的创作"
                  title="前往社区"
                  disabled={inspirationBusy}
                  onClick={openCommunityView}
                >
                  <span>✨ 前往社区，寻找灵感或发布你的创作～</span>
                  <span className="artboard-onboarding-community-arrow" aria-hidden="true">
                    <ArrowRight size={17} aria-hidden="true" />
                  </span>
                </button>
              </div>
            ) : (
              <div className="artboard-placeholder" role="img" aria-label="作品尚未生成">
                <span className="artboard-placeholder-icon"><Layers size={20} /></span>
                <span>作品将在这里呈现</span>
              </div>
            )}

            {showSelectedArtwork && selected && !loading && !showVersionTool && (
              <button
                type="button"
                className="canvas-add-to-chat"
                aria-label={`添加版本 ${selected.number} 到对话`}
                onClick={() => useVersionAsReference(selected)}
              >
                <ImagePlus size={14} aria-hidden="true" />
                <span>添加到对话</span>
              </button>
            )}

            {showGenerationOverlay && (
              <div
                className={`generation-overlay ${colorwashMotion ? `motion-presence ${loading ? "is-open" : "is-closing"}` : ""}`}
                role="status"
                aria-live="polite"
                aria-hidden={!loading}
                inert={!loading ? true : undefined}
              >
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
                ? isGif(selected) ? selected.motionTitle : `创建于 ${new Date(selected.created).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`
                : ""}
            </span>
            {showSelectedArtwork && selected && (
              <div className="artwork-action-buttons">
                <button
                  disabled={loading}
                  className="text-button"
                  onClick={openPublishDialog}
                >
                  <Share2 size={15} />
                  发布到社区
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
          {showVersionTool && displayedLeftTool && selected && (
            <section
              className={`version-tool-panel ${colorwashMotion ? `motion-presence ${leftTool ? "is-open" : "is-closing"}` : ""}`}
              aria-label={`版本 ${selected.number}${displayedLeftTool === "motion" ? "生成动效" : "下载格式"}`}
              aria-hidden={!leftTool}
              inert={!leftTool ? true : undefined}
            >
              <div className="version-tool-header">
                <strong>{displayedLeftTool === "motion" ? "生成动效" : "下载作品"}<small> · 版本 {selected.number}</small></strong>
                <button className="icon-button" aria-label="关闭版本工具" onClick={() => setLeftTool(null)}><X size={17} /></button>
              </div>
              <fieldset className="version-tool-body" disabled={loading || !leftTool}>
                {displayedLeftTool === "export" ? (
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
                        <p>确认静态作品后，再选择动效。每个 GIF 都会新增为一个作品版本。</p>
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
                {displayedLeftTool === "export" ? (
                  <button className="button primary full" disabled={loading} onClick={() => isGif(selected) ? downloadGif(selected) : downloadStatic()}><Download size={16} />下载 {isGif(selected) ? "GIF" : downloadFormat.toUpperCase()}</button>
                ) : !selected.staticConfirmed ? (
                  <>
                    <button className="button primary full" disabled={loading} onClick={confirmStatic}><Check size={16} />确认静态图并继续</button>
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
                  <div key={v.id} className={`version-item ${session.selected === v.id ? "selected" : ""}`}>
                    <button
                      type="button"
                      data-version-id={v.id}
                      className="version-select"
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
                          <span className="version-selected-mark">
                            <Check size={12} />
                          </span>
                        )}
                      </div>
                      <span>
                        版本 {v.number}
                        {isGif(v) && <small className="gif-badge">GIF</small>}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="version-add-to-chat"
                      aria-label={`添加版本 ${v.number} 到对话`}
                      title="添加到对话"
                      disabled={loading}
                      onClick={() => useVersionAsReference(v)}
                    >
                      <ImagePlus size={13} aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
        <aside className="side-panel">
          <nav className="panel-tabs" aria-label="创作方式">
            <button type="button" className={activePanelTab === "direction" ? "active" : ""} aria-current={activePanelTab === "direction" ? "page" : undefined} disabled={loading || inspirationBusy} onClick={() => setActivePanelTab("direction")}>创作方向</button>
            <button type="button" className={activePanelTab === "conversation" ? "active" : ""} aria-current={activePanelTab === "conversation" ? "page" : undefined} disabled={loading || inspirationBusy} onClick={openConversationPanel}>对话调整</button>
          </nav>
          {activePanelTab === "direction" ? (
            <>
          <fieldset
            className="panel-content"
            ref={panelContentRef}
            aria-busy={inspirationBusy}
            onScrollEnd={!narrowLayout ? finishAnchorScroll : undefined}
            onPointerDown={!narrowLayout ? interruptAnchorScroll : undefined}
            onWheel={!narrowLayout ? interruptAnchorScroll : undefined}
            onTouchStart={!narrowLayout ? interruptAnchorScroll : undefined}
            disabled={loading || inspirationBusy}
          >
            <header className="creation-panel-heading"><h2>创作方向</h2></header>
            <section className="creation-section direction-section" ref={directionSectionRef} id="creation-direction">
              <div className="direction-core-fields">
                <div className="direction-core-field">
                <label className="field-label" htmlFor="brand">
                  品牌
                </label>
                <div className="select-wrap">
                  <select
                    id="brand"
                    value={session.input.brand}
                    onChange={(e) => updateInput({ brand: e.target.value })}
                  >
                    <option value="" disabled>选择品牌</option>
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
                </div>
                <div className="direction-core-field">
                <span className="field-label">作品类型</span>
                <div className="kind-grid">
                  {kinds.map((k) => (
                    <button
                      key={k.id}
                      className={session.kindChosen && session.input.kind === k.id ? "active" : ""}
                      aria-pressed={session.kindChosen && session.input.kind === k.id}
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
                </div>
              </div>
              <div className="direction-optional-fields">
                <div className="direction-optional-field">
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
                </div>
                <div className="direction-optional-field">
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
                  <small>可多选 · JPG、PNG、WebP · 最多 10 张 · 单张最大 20 MB</small>
                </button>
                {uploadError && <p className="field-error">{uploadError}</p>}
                </div>
                <div className="direction-optional-field">
                <label className="field-label" htmlFor="description">
                  创作方向 <span>选填</span>
                </label>
                <textarea
                  id="description"
                  maxLength={1000}
                  rows={4}
                  value={session.input.description}
                  onChange={(e) => updateInput({ description: e.target.value })}
                  placeholder="例如：山野的宁静和新年的温度，保留东方留白与山形构图。"
                />
                <div className="input-help">

                  <span>{session.input.description.length}/1000</span>
                </div>
                {hasCurrentKindVersion && session.input.description.trim() && !session.answers.some((answer) => answer.trim()) && (
                  <button type="button" className="ai-details-nudge" onClick={() => scrollToSection("questions")}>
                    <span className="ai-details-nudge-icon"><Sparkles size={14} aria-hidden="true" /></span>
                    <span className="ai-details-nudge-copy"><strong>想让 AI 更贴近你的想法？</strong><small>添加一两项氛围或构图偏好即可，选填。</small></span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                )}
                </div>
              </div>
            </section>
            {showInspirationSection && <section className="creation-section details-section" ref={detailsSectionRef} id="creation-details">
              <div className={`ai-details-card${inspirationBusy && currentInspirationReveal?.phase === "revealing" ? " is-revealing" : ""}`} aria-busy={!inspirationReady}>
                <header className="ai-details-header">
                  <span className="ai-details-icon"><Sparkles size={16} aria-hidden="true" /></span>
                  <div>
                    <div className="ai-details-title"><strong>AI 灵感补充</strong><small>选填</small></div>
                  </div>
                </header>
                <div className="detail-preferences">
                  {detailQuestions.map((question, index) => {
                    if (index >= inspirationVisibleCount) return null;
                    const value = session.answers[index] || "";
                    const selectedOption = question.options.includes(value);
                  const hasCustomPreference = !selectedOption && !!value.trim();
                    const label = detailLabels[session.input.kind][index];
                    const isTyping = inspirationBusy && currentInspirationReveal?.phase === "revealing";
                    return (
                      <div className={`detail-preference${inspirationBusy && currentInspirationReveal?.phase === "revealing" ? " is-revealing" : ""}`} key={`${session.input.kind}-${index}`}>
                      <div className={`detail-preference-label${isTyping ? " is-typing" : ""}`} style={isTyping ? { "--type-steps": Array.from(label).length } as CSSProperties : undefined}>{label}</div>
                        <div className="preference-options" role="group" aria-label={label}>
                          {question.options.map((option, optionIndex) => (
                            <button
                              type="button"
                              className={`${value === option ? "selected" : ""}${isTyping ? " is-generating" : ""}`}
                              aria-pressed={value === option}
                              key={option}
                              onClick={() => updateAnswerAt(index, value === option ? "" : option)}
                              style={isTyping ? { "--type-steps": Array.from(option).length, "--option-delay": `${optionIndex * 100}ms` } as CSSProperties : undefined}
                            ><span className={`preference-option-copy${isTyping ? " is-typing" : ""}`}>{option}</span></button>
                          ))}
                        {hasCustomPreference && <button type="button" className="preference-custom-selected selected" aria-label={`已选自定义偏好：${value}`} aria-pressed="true" onClick={() => updateAnswerAt(index, "")}><Check size={12} aria-hidden="true" />自定义</button>}
                        </div>
                        <input className="preference-custom" id={`custom-answer-${index}`} aria-label={`${label}自定义偏好`} value={selectedOption ? "" : value} maxLength={160} onChange={(event) => updateAnswerAt(index, event.target.value)} placeholder="或填写你的偏好" />
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>}
          </fieldset>
          <div className="panel-footer">
            {error && <div role="alert" className="error-box"><span>{error}</span></div>}
            <button className="button primary full" disabled={loading || inspirationBusy} onClick={() => inspirationReady ? openCreationConfirmation() : startInspirationAnalysis()}><Sparkles size={16} aria-hidden="true" />{inspirationReady ? "立即生成" : "AI分析"}</button>
          </div>
            </>
          ) : (
            <section className="conversation-panel" aria-label="对话调整">
              {!conversationSource ? (
                <div className="conversation-empty">
                  <span className="conversation-empty-icon"><Sparkles size={18} aria-hidden="true" /></span>
                  <h2>{session.versions.length ? "先生成当前类型的作品" : "先生成第一张作品"}</h2>
                  <p>{session.versions.length ? "当前项目还没有这种作品。完成创作方向并生成后，就可以在这里继续调整。" : "完成创作方向并生成后，你可以在这里用文字继续调整，也可以添加参考图。"}</p>
                  <button type="button" className="button secondary" onClick={() => setActivePanelTab("direction")}>去创作方向</button>
                </div>
              ) : (
                <>
                  <div className="conversation-history" ref={conversationHistoryRef} aria-live="polite">
                    {session.conversation.length === 0 && conversationSource && (
                      <div className="conversation-welcome">
                        <p>想改哪里？直接告诉我。</p>
                        <article className="conversation-output-card">
                          <img src={versionPreview(conversationSource)} alt={`当前作品版本 ${conversationSource.number}`} />
                          <div className="conversation-output-meta">
                            <span>参考版本 · {conversationSource.number}</span>
                            <button type="button" onClick={() => useVersionAsReference(conversationSource)}><ImagePlus size={13} aria-hidden="true" />添加为参考图</button>
                          </div>
                        </article>
                      </div>
                    )}
                    {session.conversation.map((message) => {
                      const messageVersion = message.versionId ? session.versions.find((version) => version.id === message.versionId) : undefined;
                      return (
                        <article className={`conversation-message ${message.role === "user" ? "is-user" : "is-assistant"}`} key={message.id}>
                          {message.role === "assistant" && <span className="conversation-avatar" aria-hidden="true"><Sparkles size={13} /></span>}
                          <div className="conversation-message-body">
                            <p>{message.text}</p>
                            {message.references.length > 0 && <div className="conversation-message-references">
                              {message.references.map((reference, index) => <span key={reference.id}>
                                {reference.kind === "image" ? <img src={reference.src} alt="" /> : <i className="conversation-reference-file-icon"><FileText size={13} aria-hidden="true" /></i>}
                                {conversationReferenceLabel(message.references, index)}
                              </span>)}
                            </div>}
                            {messageVersion && <article className="conversation-output-card">
                              <img src={versionPreview(messageVersion)} alt={`调整后的作品版本 ${messageVersion.number}`} />
                              <div className="conversation-output-meta">
                                <span>新版本 · {messageVersion.number}</span>
                                {!isGif(messageVersion) && <button type="button" onClick={() => useVersionAsReference(messageVersion)}><ImagePlus size={13} aria-hidden="true" />添加为参考图</button>}
                              </div>
                            </article>}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  <div className="conversation-composer" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void upload(event.dataTransfer.files, "conversation"); }}>
                    {conversationReferences.length > 0 && <div className="conversation-reference-list" aria-label="已添加的图片和文件">
                      {conversationReferences.map((reference, index) => <div className="conversation-reference-chip" key={reference.id}>
                        {reference.kind === "image" ? <img src={reference.src} alt="" /> : <i className="conversation-reference-file-icon"><FileText size={14} aria-hidden="true" /></i>}
                        <span title={reference.name}>{conversationReferenceLabel(conversationReferences, index)}</span>
                        <button type="button" aria-label={`移除${conversationReferenceLabel(conversationReferences, index)}`} onClick={() => setConversationReferences((current) => current.filter((item) => item.id !== reference.id))}><X size={12} aria-hidden="true" /></button>
                      </div>)}
                    </div>}
                    <input
                      ref={conversationUploadInput}
                      className="visually-hidden"
                      type="file"
                      aria-label="添加图片或文件"
                      accept="image/png,image/jpeg,image/webp,.pdf,.txt,.doc,.docx,.ppt,.pptx,application/pdf,text/plain"
                      multiple
                      onChange={(event) => { void upload(event.currentTarget.files || undefined, "conversation"); event.currentTarget.value = ""; }}
                    />
                    <div className="conversation-composer-box">
                      <button type="button" className="conversation-attach-button" aria-label="添加图片或文件" title="添加图片或文件" onClick={() => conversationUploadInput.current?.click()}><Plus size={17} aria-hidden="true" /></button>
                      <textarea
                        aria-label="描述要调整的内容"
                        value={conversationDraft}
                        maxLength={1000}
                        rows={3}
                        placeholder="说说你想怎么调整这张图…"
                        onChange={(event) => setConversationDraft(event.target.value)}
                        onPaste={(event) => {
                          const files = Array.from(event.clipboardData.files);
                          if (files.length) { event.preventDefault(); void upload(files, "conversation"); }
                        }}
                        onKeyDown={(event) => {
                          const nativeEvent = event.nativeEvent;
                          if (event.key === "Enter" && event.shiftKey && !nativeEvent.isComposing && nativeEvent.keyCode !== 229) {
                            event.preventDefault();
                            void submitConversationAdjustment();
                          }
                        }}
                      />
                      <button type="button" className="conversation-submit-button" aria-label="发送" title="发送" disabled={loading || !conversationDraft.trim()} onClick={() => void submitConversationAdjustment()}><ArrowUp size={17} aria-hidden="true" /></button>
                    </div>
                    {conversationUploadError && <p className="field-error">{conversationUploadError}</p>}
                    {error && <p className="field-error" role="alert">{error}</p>}
                    <div className="conversation-composer-hint"><span>Enter 换行 · Shift + Enter 发送</span><span>{conversationDraft.length}/1000</span></div>
                  </div>
                </>
              )}
            </section>
          )}
          {(currentInspirationReveal?.phase === "loading" || session.inspirationAnalysisRequested) && (
            <div className="inspiration-loading-overlay" role="status" aria-live="polite" aria-atomic="true">
              <span className="inspiration-loading-mark" aria-hidden="true"><Sparkles size={18} /></span>
              <span>AI 正在分析你的创作方向…</span>
            </div>
          )}
        </aside>
          </>
        )}
      </main>

      <dialog className="creation-confirm-dialog" ref={creationConfirmRef} aria-labelledby="creation-confirm-title" onCancel={(event) => { event.preventDefault(); setCreationConfirmation(null); }} onClose={() => setCreationConfirmation(null)}>
        <div className="creation-confirm-header">
          <strong id="creation-confirm-title">确认创作</strong>
          <button type="button" className="icon-button" aria-label="关闭创作确认" onClick={() => setCreationConfirmation(null)}><X size={18} /></button>
        </div>
        <p className="creation-confirm-note">确认以下内容后，即可生成图片。</p>
        <dl className="creation-confirm-summary">
          <div><dt>品牌</dt><dd>{brandName(session.input)}</dd></div>
          <div><dt>作品类型</dt><dd>{currentKind.label} · {currentKind.ratio} · {currentKind.size} px</dd></div>
          <div><dt>视觉风格</dt><dd>{session.input.style === "自定义风格" ? [session.input.styleName || "自定义风格", session.input.styleDescription].filter(Boolean).join(" · ") : session.input.style || "由创作方向决定"}</dd></div>
                <div><dt>创作方向</dt><dd>{session.input.description.trim() || "未填写；AI 将结合品牌与选填偏好生成。"}</dd></div>
          {detailQuestions.map((_, index) => session.answers[index]?.trim() ? <div key={index}><dt>{detailLabels[session.input.kind][index]}</dt><dd>{session.answers[index]}</dd></div> : null)}
          {(session.input.referenceImages.length > 0 || (session.input.style === "自定义风格" && !!session.input.styleReference)) && <div><dt>参考图片</dt><dd>{session.input.referenceImages.length + (session.input.style === "自定义风格" && session.input.styleReference ? 1 : 0)} 张</dd></div>}
        </dl>
        <div className="creation-confirm-actions">
          <button type="button" className="button secondary" autoFocus onClick={() => setCreationConfirmation(null)}>继续修改</button>
          <button type="button" className="button primary" disabled={loading || !creationConfirmation} onClick={() => {
            if (!creationConfirmation) return;
            const action = creationConfirmation;
            setCreationConfirmation(null);
            void generate(action.stage, action.alternate);
          }}><Sparkles size={16} />立即生成</button>
        </div>
      </dialog>

      <dialog className="community-publish-dialog" ref={publishDialogRef} aria-labelledby="community-publish-title" onCancel={(event) => { event.preventDefault(); setPublishOpen(false); }} onClose={() => setPublishOpen(false)}>
        <div className="community-publish-header">
          <div><span className="community-publish-icon"><Share2 size={16} aria-hidden="true" /></span><strong id="community-publish-title">发布到社区</strong></div>
          <button type="button" className="icon-button" aria-label="关闭发布确认" onClick={() => setPublishOpen(false)}><X size={18} /></button>
        </div>
        <p className="community-publish-note">发布后，大家可以查看作品、创作方向和细节偏好，并复制到自己的 Canvas。参考图片不会公开。</p>
        <label className="community-publish-field" htmlFor="community-publish-name">作品名称</label>
        <input id="community-publish-name" className="community-publish-input" maxLength={80} value={publishTitle} onChange={(event) => setPublishTitle(event.target.value)} />
        {publishVersion && <dl className="community-publish-summary">
          <div><dt>项目</dt><dd>{publishProject?.title}</dd></div>
          <div className="community-publish-version-row">
            <dt>作品版本</dt>
            <dd>
              <img src={versionPreview(publishVersion)} alt="" width="76" height="54" />
              <span>版本 {publishVersion.number} · {isGif(publishVersion) ? "GIF 动效" : "静态图"}</span>
            </dd>
          </div>
          <div><dt>品牌</dt><dd>{brandName(publishVersion.input)}</dd></div>
          <div><dt>类型</dt><dd>{kinds.find((item) => item.id === publishVersion.input.kind)?.label} · {kinds.find((item) => item.id === publishVersion.input.kind)?.ratio}</dd></div>
          <div><dt>视觉风格</dt><dd>{publishVersion.input.style === "自定义风格" ? publishVersion.input.styleName || "自定义风格" : publishVersion.input.style}</dd></div>
          <div><dt>创作方向</dt><dd>{publishVersion.input.description}</dd></div>
          {publishVersion.answers.map((answer, index) => answer.trim() ? <div key={index}><dt>{detailLabels[publishVersion.input.kind][index]}</dt><dd>{answer}</dd></div> : null)}
        </dl>}
        <div className="community-publish-actions">
          <button type="button" className="button secondary" onClick={() => setPublishOpen(false)}>取消</button>
          <button type="button" className="button primary" disabled={!publishTitle.trim() || !publishVersion} onClick={publishToCommunity}><Share2 size={15} aria-hidden="true" />发布作品</button>
        </div>
      </dialog>

      <dialog
        className="delete-project-dialog"
        ref={projectDeleteDialogRef}
        aria-labelledby="delete-project-title"
        onCancel={(event) => { event.preventDefault(); setProjectToDeleteId(""); }}
        onClose={() => setProjectToDeleteId("")}
      >
        <div className="delete-project-header">
          <strong id="delete-project-title">删除项目？</strong>
          <button type="button" className="icon-button" aria-label="取消删除" onClick={() => setProjectToDeleteId("")}><X size={18} aria-hidden="true" /></button>
        </div>
        <p className="delete-project-copy">“{projectToDelete?.title ?? "此项目"}”及其中的创作记录和作品版本会从此浏览器移除，此操作无法撤销。已发布到社区的作品不会一起删除。</p>
        <div className="delete-project-actions">
          <button type="button" className="button secondary" autoFocus onClick={() => setProjectToDeleteId("")}>取消</button>
          <button type="button" className="button danger" onClick={confirmProjectDelete}>删除项目</button>
        </div>
      </dialog>

      {showToast && (
        <div
          className={`toast ${colorwashMotion ? `motion-presence ${toast ? "is-open" : "is-closing"}` : ""}`}
          role={displayedToastAction ? undefined : "status"}
          aria-live="polite"
          aria-hidden={!toast}
          inert={!toast ? true : undefined}
        >
          <Check size={15} />
          <span className="toast-message">{displayedToast}</span>
          {displayedToastAction === "community" && <button type="button" className="toast-action" onClick={openCommunityFromToast}>前往社区</button>}
        </div>
      )}
      {showZoom && selected && (
        <div
          className={`modal-backdrop ${colorwashMotion ? `motion-presence ${zoom ? "is-open" : "is-closing"}` : ""}`}
          aria-hidden={!zoom}
          inert={!zoom ? true : undefined}
          onClick={() => setZoom(false)}
        >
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
