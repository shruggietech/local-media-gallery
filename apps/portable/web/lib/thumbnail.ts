// SPDX-License-Identifier: Apache-2.0
import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { assetKey, mediaUrl } from "./api";
import { inspectImageMotion, isAnimationCandidate } from "./image-animation";
import type { Asset, MediaFacts } from "./types";

interface Preview {
  image: Blob;
  facts: MediaFacts;
  animated?: boolean;
}

type PreviewMode = "thumbnail" | "animation" | "frozen-thumbnail" | "frozen-viewer";
type PreviewResult = Preview | "original" | "animation" | null;

interface PreviewSource {
  url: string | null;
  animation?: string;
  failed: boolean;
}

interface Job {
  asset: Asset;
  key: string;
  mode: PreviewMode;
  signal: AbortSignal;
  resolve: (value: PreviewResult) => void;
}

const queue: Job[] = [];
const cache = new Map<string, NonNullable<PreviewResult>>();
const visibleAnimations = new Set<(playing: boolean) => void>();
const maxLiveLargePreviews = 4;
let active = 0;

function acquireFrame(item: Asset, signal: AbortSignal): Promise<Preview | null> {
  return new Promise((resolve) => {
    const video = item.kind === 1 ? document.createElement("video") : null;
    const image = video ? null : new Image();
    const media = video ?? image!;
    let finished = false;
    const finish = (result: Preview | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", cancelled);
      media.removeAttribute("src");
      video?.load();
      resolve(result);
    };
    const cancelled = () => finish(null);
    const timer = window.setTimeout(cancelled, 10000);
    const capture = (w: number, h: number, dur: number) => {
      if (!w || !h || finished) return;
      const scale = Math.min(1, 512 / Math.max(w, h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const context = canvas.getContext("2d");
      if (!context) return finish(null);
      try {
        context.drawImage(media, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => finish(blob ? { image: blob, facts: { w, h, dur } } : null), "image/webp", 0.78);
      } catch {
        finish(null);
      }
    };
    if (signal.aborted) return finish(null);
    signal.addEventListener("abort", cancelled, { once: true });
    media.onerror = cancelled;
    if (video) {
      video.preload = "auto";
      video.muted = true;
      video.playsInline = true;
      video.onloadeddata = () => {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        if (duration > 0.2) video.currentTime = Math.min(duration * 0.1, 3);
        else capture(video.videoWidth, video.videoHeight, duration);
      };
      video.onseeked = () => capture(video.videoWidth, video.videoHeight, video.duration);
    } else if (image) {
      image.onload = () => capture(image.naturalWidth, image.naturalHeight, 0);
    }
    media.src = mediaUrl(item);
  });
}

function needsThumbnail(asset: Asset) {
  return asset.kind === 1 || (asset.size > 192 * 1024 && asset.ext !== "svg");
}

function previewMode(asset: Asset, displayAnimatedImages: boolean, viewer: boolean): PreviewMode | null {
  const candidate = isAnimationCandidate(asset);
  if (candidate && !displayAnimatedImages) return viewer ? "frozen-viewer" : "frozen-thumbnail";
  if (viewer || !needsThumbnail(asset)) return null;
  return candidate ? "animation" : "thumbnail";
}

async function acquirePreview(asset: Asset, mode: PreviewMode, signal: AbortSignal): Promise<PreviewResult> {
  if (mode === "thumbnail") return acquireFrame(asset, signal);
  const inspected = await inspectImageMotion(asset, signal, mode === "frozen-viewer" ? undefined : 512);
  if (signal.aborted) return null;
  if (inspected.kind === "static") {
    if (mode === "frozen-viewer" || !needsThumbnail(asset)) return "original";
    return (await acquireFrame(asset, signal)) ?? "original";
  }
  const animated = mode === "animation";
  if (inspected.frame && inspected.facts) return { image: inspected.frame, facts: inspected.facts, animated };
  return animated ? "animation" : null;
}

function pump() {
  while (active < 2 && queue.length > 0) {
    const job = queue.pop()!;
    if (job.signal.aborted) {
      job.resolve(null);
      continue;
    }
    active++;
    void acquirePreview(job.asset, job.mode, job.signal).then((result) => {
      if (result && !job.signal.aborted && job.mode !== "frozen-viewer") {
        if (cache.size >= 192) cache.delete(cache.keys().next().value!);
        cache.set(job.key, result);
      }
      job.resolve(result);
    }).catch(() => {
      job.resolve(null);
    }).finally(() => {
      active--;
      pump();
    });
  }
}

function requestPreview(asset: Asset, mode: PreviewMode, key: string, signal: AbortSignal): Promise<PreviewResult> {
  const found = cache.get(key);
  if (found) return Promise.resolve(found);
  return new Promise((resolve) => {
    queue.push({ asset, key, mode, signal, resolve });
    pump();
  });
}

const pendingSource: PreviewSource = { url: null, failed: false };

function updateVisibleAnimations() {
  let remaining = maxLiveLargePreviews;
  for (const setPlaying of visibleAnimations) setPlaying(remaining-- > 0);
}

export function useAnimatedThumbnail(source: PreviewSource, container: RefObject<HTMLDivElement | null>) {
  const animation = source.animation;
  const [activeUrl, setActiveUrl] = useState<string | null>(null);
  if (activeUrl && activeUrl !== animation) setActiveUrl(null);
  useEffect(() => {
    const element = container.current;
    if (!animation || !element || typeof IntersectionObserver === "undefined") return;
    let connected = true;
    const setPlaying = (playing: boolean) => setActiveUrl(playing ? animation : null);
    const observer = new IntersectionObserver(([entry]) => {
      if (!connected) return;
      if (entry.isIntersecting && entry.intersectionRatio > 0) {
        visibleAnimations.add(setPlaying);
      } else {
        visibleAnimations.delete(setPlaying);
        setPlaying(false);
      }
      updateVisibleAnimations();
    }, { threshold: [0, 0.01] });
    observer.observe(element);
    return () => {
      connected = false;
      observer.disconnect();
      if (visibleAnimations.delete(setPlaying)) updateVisibleAnimations();
    };
  }, [animation, container]);
  return activeUrl && activeUrl === animation ? activeUrl : source.url;
}

export function usePreview(
  asset: Asset, onFacts: (asset: Asset, facts: MediaFacts) => void, displayAnimatedImages: boolean, viewer = false,
): PreviewSource {
  const mode = previewMode(asset, displayAnimatedImages, viewer);
  const key = assetKey(asset) + "/" + (mode ?? "original");
  const [preview, setPreview] = useState({ key, source: pendingSource });
  if (preview.key !== key) setPreview({ key, source: pendingSource });
  useEffect(() => {
    if (!mode) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void requestPreview(asset, mode, key, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      const frame = typeof result === "object" ? result : null;
      if (frame) {
        objectUrl = URL.createObjectURL(frame.image);
        onFacts(asset, frame.facts);
      }
      const animation = (result === "animation" || frame?.animated) ? mediaUrl(asset) : undefined;
      const fallback = result === "original" || (mode === "thumbnail" && asset.kind === 0);
      const url = objectUrl ?? (fallback ? mediaUrl(asset) : null);
      setPreview({ key, source: { url, animation, failed: !url && !animation } });
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  // Primitive identity prevents rescanning a preview when its measured dimensions arrive.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, mode, onFacts]);
  if (!mode) return { url: mediaUrl(asset), failed: false };
  return preview.key === key ? preview.source : pendingSource;
}
