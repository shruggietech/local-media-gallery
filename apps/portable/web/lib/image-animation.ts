// SPDX-License-Identifier: Apache-2.0
import { mediaUrl } from "./api";
import type { Asset, MediaFacts } from "./types";

const animationTypes: Readonly<Record<string, string>> = {
  gif: "image/gif",
  png: "image/png",
  apng: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

interface FrozenFrame {
  frame: Blob;
  facts: MediaFacts;
}

export type ImageMotion = { kind: "static" } | ({ kind: "animated" | "unknown" } & Partial<FrozenFrame>);

// Some TypeScript DOM libraries do not declare the WebCodecs image interfaces.
interface RasterDecoder {
  readonly completed: Promise<void>;
  readonly tracks: {
    readonly ready: Promise<void>;
    readonly selectedTrack: { readonly animated: boolean; readonly frameCount: number } | null;
  };
  decode(options: { frameIndex: number }): Promise<{ image: VideoFrame }>;
  close(): void;
}

interface RasterDecoderConstructor {
  new (init: { type: string; data: ReadableStream<Uint8Array>; preferAnimation: boolean }): RasterDecoder;
  isTypeSupported(type: string): Promise<boolean>;
}

export function isAnimationCandidate(asset: Asset) {
  return asset.kind === 0 && Object.hasOwn(animationTypes, asset.ext);
}

async function encodeStill(
  source: VideoFrame | ImageBitmap,
  w: number,
  h: number,
  maxDimension: number | undefined,
  signal: AbortSignal,
): Promise<FrozenFrame | undefined> {
  const canvas = document.createElement("canvas");
  try {
    if (signal.aborted || !w || !h) return;
    const scale = maxDimension === undefined ? 1 : Math.min(1, maxDimension / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
  } finally {
    source.close();
  }

  try {
    const frame = await new Promise<Blob | null>(resolve => {
      const finish = (value: Blob | null) => {
        signal.removeEventListener("abort", abort);
        resolve(value);
      };
      const abort = () => finish(null);
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) return abort();
      try {
        canvas.toBlob(finish, "image/png");
      } catch {
        finish(null);
      }
    });
    if (frame && !signal.aborted) return { frame, facts: { w, h, dur: 0 } };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function inspectTrack(
  Decoder: RasterDecoderConstructor,
  type: string,
  data: ReadableStream<Uint8Array>,
  freeze: boolean,
  maxDimension: number | undefined,
  signal: AbortSignal,
): Promise<ImageMotion> {
  const decoder = new Decoder({ type, data, preferAnimation: true });
  const complete = decoder.completed;
  void complete.catch(() => {});
  const close = () => decoder.close();
  signal.addEventListener("abort", close, { once: true });
  try {
    if (signal.aborted) return { kind: "unknown" };
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    if (!track) return { kind: "unknown" };
    // A streamed image can report only its first frame until later chunks arrive.
    if (track.frameCount === 0 || (track.animated && track.frameCount === 1)) await complete;
    if (track.frameCount === 0) return { kind: "unknown" };
    if (track.frameCount === 1) return { kind: "static" };
    if (!freeze) return { kind: "animated" };
    const { image } = await decoder.decode({ frameIndex: 0 });
    const first = await encodeStill(image, image.displayWidth, image.displayHeight, maxDimension, signal);
    return { kind: "animated", ...first };
  } finally {
    signal.removeEventListener("abort", close);
    close();
  }
}

export async function inspectImageMotion(
  asset: Asset,
  freeze: boolean,
  signal: AbortSignal,
  maxDimension?: number,
): Promise<ImageMotion> {
  if (!isAnimationCandidate(asset)) return { kind: "static" };
  if (signal.aborted) return { kind: "unknown" };
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = window.setTimeout(cancel, 10000);
  signal.addEventListener("abort", cancel, { once: true });
  const load = () => fetch(mediaUrl(asset), { signal: controller.signal });
  try {
    const Decoder = (globalThis as typeof globalThis & { ImageDecoder?: RasterDecoderConstructor }).ImageDecoder;
    const type = animationTypes[asset.ext];
    if (Decoder && await Decoder.isTypeSupported(type)) {
      const response = await load();
      if (!response.ok || !response.body) return { kind: "unknown" };
      return await inspectTrack(Decoder, type, response.body, freeze, maxDimension, controller.signal);
    }
    if (freeze) {
      // The bitmap API decodes the format's default still image or its first frame.
      const response = await load();
      if (!response.ok) return { kind: "unknown" };
      const bytes = await response.blob();
      if (controller.signal.aborted) return { kind: "unknown" };
      const image = await createImageBitmap(bytes);
      const first = await encodeStill(image, image.width, image.height, maxDimension, controller.signal);
      return { kind: "unknown", ...first };
    }
    return { kind: "unknown" };
  } catch {
    return { kind: "unknown" };
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}
