// gifenc is a small browser-compatible encoder, but it does not ship TypeScript declarations.
// @ts-expect-error gifenc has no published type declarations; its API is verified in its README.
import { GIFEncoder, applyPalette, quantize } from "gifenc";

export type MotionPreset = "soft-zoom" | "snow" | "light-sweep" | "float";

const FRAME_COUNT = 10;
const FRAME_DELAY_MS = 90;
const MAX_DIMENSION = 640;

type RgbColor = [number, number, number, number?];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function hasExternalUrl(value: string): boolean {
  const references = value.match(/url\s*\([^)]*\)/gi) ?? [];
  if (/url\s*\(/i.test(value) && references.length === 0) return true;
  return references.some((reference) => {
    const target = reference.slice(reference.indexOf("(") + 1, -1).trim().replace(/^['"]|['"]$/g, "");
    return !target.startsWith("#");
  });
}

function isSafeImageDataUrl(value: string): boolean {
  return /^data:image\/(?:png|jpe?g|webp|avif|gif)(?:;base64)?,/i.test(value);
}

function prepareSvg(markup: string, width: number, height: number): string {
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
  if (parsed.querySelector("parsererror")) {
    throw new Error("The artwork is not valid SVG markup.");
  }

  const root = parsed.documentElement;
  if (root.localName !== "svg" || root.namespaceURI !== "http://www.w3.org/2000/svg") {
    throw new Error("The artwork must have an SVG root element.");
  }

  // The renderer only needs static artwork. Strip executable or embedded browsing
  // content, handlers, and references that could trigger external network requests.
  root.querySelectorAll("script, foreignObject, iframe, object, embed, audio, video").forEach((node) => node.remove());
  [root, ...Array.from(root.querySelectorAll("*"))].forEach((element) => {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (name.startsWith("on")) {
        element.removeAttribute(attribute.name);
      } else if ((name === "href" || name.endsWith(":href")) && value && !value.startsWith("#") && !isSafeImageDataUrl(value)) {
        element.removeAttribute(attribute.name);
      } else if (/@import/i.test(value) || hasExternalUrl(value)) {
        element.removeAttribute(attribute.name);
      }
    }
  });
  root.querySelectorAll("style").forEach((style) => {
    const text = style.textContent ?? "";
    if (/@import/i.test(text) || hasExternalUrl(text)) style.remove();
  });

  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  return new XMLSerializer().serializeToString(root);
}

function createCanvas(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser could not create a 2D canvas context.");
  return { canvas, context };
}

function getFramePosition(preset: MotionPreset, progress: number, width: number, height: number) {
  switch (preset) {
    case "soft-zoom": {
      const scale = 1 + (1 - Math.cos(progress * Math.PI * 2)) * 0.017;
      return { scale, x: 0, y: 0 };
    }
    case "float":
      return { scale: 1, x: 0, y: Math.sin(progress * Math.PI * 2) * Math.min(4, height * 0.006) };
    default:
      return { scale: 1, x: 0, y: 0 };
  }
}

function drawSnow(context: CanvasRenderingContext2D, frame: number, width: number, height: number) {
  const phase = (frame / FRAME_COUNT) * Math.PI * 2;
  context.save();
  context.fillStyle = "rgba(255, 255, 255, 0.82)";
  for (let i = 0; i < 18; i += 1) {
    const seed = i * 0.61803398875;
    const radius = 1 + (i % 3) * 0.55;
    const x = ((seed * width + Math.cos(phase + i) * width * 0.018) % width + width) % width;
    const y = ((i * 0.347 * height + Math.sin(phase + i * 0.7) * height * 0.035) % height + height) % height;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawLightSweep(context: CanvasRenderingContext2D, frame: number, width: number, height: number) {
  // A slow, low-opacity highlight travels across and back so the loop has no jump.
  const progress = frame / FRAME_COUNT;
  const center = (0.5 - 0.5 * Math.cos(progress * Math.PI * 2)) * width;
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(-0.24);
  const sweepWidth = Math.max(24, width * 0.17);
  const gradient = context.createLinearGradient(center - width / 2 - sweepWidth, 0, center - width / 2 + sweepWidth, 0);
  gradient.addColorStop(0, "rgba(255, 250, 224, 0)");
  gradient.addColorStop(0.5, "rgba(255, 250, 224, 0.18)");
  gradient.addColorStop(1, "rgba(255, 250, 224, 0)");
  context.fillStyle = gradient;
  context.fillRect(-width * 1.5, -height * 1.5, width * 3, height * 3);
  context.restore();
}

export async function renderMotionGif(
  svgMarkup: string,
  width: number,
  height: number,
  preset: MotionPreset,
): Promise<Blob> {
  if (typeof document === "undefined" || typeof DOMParser === "undefined" || typeof URL?.createObjectURL !== "function") {
    throw new Error("GIF export requires a browser with SVG and canvas support.");
  }
  if (!svgMarkup.trim()) throw new Error("The artwork SVG is empty.");
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("GIF export needs positive artwork dimensions.");
  }
  if (!["soft-zoom", "snow", "light-sweep", "float"].includes(preset)) {
    throw new Error(`Unknown motion preset: ${String(preset)}.`);
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const outputWidth = Math.max(1, Math.round(width * scale));
  const outputHeight = Math.max(1, Math.round(height * scale));
  const { canvas, context } = createCanvas(outputWidth, outputHeight);
  let objectUrl: string | undefined;

  try {
    const safeSvg = prepareSvg(svgMarkup, width, height);
    objectUrl = URL.createObjectURL(new Blob([safeSvg], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.decoding = "async";
    image.src = objectUrl;
    await image.decode();

    const frames: Uint8ClampedArray[] = [];
    for (let frame = 0; frame < FRAME_COUNT; frame += 1) {
      const progress = frame / FRAME_COUNT;
      context.clearRect(0, 0, outputWidth, outputHeight);
      const position = getFramePosition(preset, progress, outputWidth, outputHeight);
      context.save();
      context.translate(outputWidth / 2 + position.x, outputHeight / 2 + position.y);
      context.scale(position.scale, position.scale);
      context.drawImage(image, -outputWidth / 2, -outputHeight / 2, outputWidth, outputHeight);
      context.restore();

      if (preset === "snow") drawSnow(context, frame, outputWidth, outputHeight);
      if (preset === "light-sweep") drawLightSweep(context, frame, outputWidth, outputHeight);
      frames.push(context.getImageData(0, 0, outputWidth, outputHeight).data);
    }

    // Sample every 16th pixel from every frame to build one stable palette for the loop.
    const pixelCount = outputWidth * outputHeight;
    const sampleCount = Math.ceil(pixelCount / 16) * FRAME_COUNT;
    const samples = new Uint8Array(sampleCount * 4);
    let sampleOffset = 0;
    frames.forEach((frameData, frameIndex) => {
      const start = (frameIndex * 7) % 16;
      for (let pixel = start; pixel < pixelCount; pixel += 16) {
        const byteOffset = pixel * 4;
        samples[sampleOffset++] = frameData[byteOffset];
        samples[sampleOffset++] = frameData[byteOffset + 1];
        samples[sampleOffset++] = frameData[byteOffset + 2];
        samples[sampleOffset++] = frameData[byteOffset + 3];
      }
    });
    const paletteSamples = samples.subarray(0, sampleOffset);
    const palette = quantize(paletteSamples, 256, { format: "rgba4444", oneBitAlpha: true }) as RgbColor[];
    const transparentIndex = palette.findIndex((color) => (color[3] ?? 255) <= 127);
    const hasTransparency = transparentIndex >= 0;
    const encoder = GIFEncoder();

    frames.forEach((frameData, frameIndex) => {
      const indexed = applyPalette(frameData, palette, "rgba4444");
      encoder.writeFrame(indexed, outputWidth, outputHeight, {
        palette,
        delay: FRAME_DELAY_MS,
        repeat: frameIndex === 0 ? 0 : undefined,
        transparent: hasTransparency,
        transparentIndex: hasTransparency ? transparentIndex : 0,
        dispose: hasTransparency ? 2 : -1,
      });
    });
    encoder.finish();
    const bytes = encoder.bytes();
    return new Blob([bytes], { type: "image/gif" });
  } catch (error) {
    throw new Error(`Could not render animated GIF: ${errorMessage(error)}`, { cause: error });
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
