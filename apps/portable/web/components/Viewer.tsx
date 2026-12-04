// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Button, IconButton } from "@brand/web/react/server";
import { api, assetKey, mediaUrl } from "@/lib/api";
import type { SidecarDetails, SidecarFile } from "@/lib/api";
import { wrapDialogTab } from "@/lib/dialog";
import { fmtDateTime, fmtDur, fmtSize } from "@/lib/format";
import type { Asset, MediaFacts } from "@/lib/types";
import Icon from "./Icon";
import SidecarDialog from "./SidecarDialog";

interface Props {
  asset: Asset;
  stretchToFill: boolean;
  repeatShortVideos: boolean;
  isLoop: boolean;
  position: number;
  count: number;
  previous?: () => void;
  next?: () => void;
  close: () => void;
  favorite: (asset: Asset) => void;
  facts: (asset: Asset, facts: MediaFacts) => void;
}

function initialMediaState(key: string) {
  return { key, failed: false, canSeek: false, shortVideo: false, scaleStep: 0 };
}

function canSeekWithin(video: HTMLVideoElement) {
  return Number.isFinite(video.duration) && video.duration > 0 && video.seekable.length > 0;
}

function enableImagePan(stage: HTMLDivElement, image: HTMLImageElement) {
  let drag: { pointerId: number; x: number; y: number } | undefined;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const overflows = () => stage.scrollWidth > stage.clientWidth || stage.scrollHeight > stage.clientHeight;

  function stop() {
    if (!drag) return;
    const { pointerId } = drag;
    drag = undefined;
    if (image.hasPointerCapture(pointerId)) image.releasePointerCapture(pointerId);
  }

  function updateCursor() {
    if (!overflows()) {
      stop();
      delete stage.dataset.pan;
      return;
    }
    stage.dataset.pan = drag ? "dragging" : "ready";
  }

  function finish(event: PointerEvent) {
    if (drag?.pointerId !== event.pointerId) return;
    stop();
    updateCursor();
  }

  image.addEventListener("pointerdown", event => {
    if (event.pointerType !== "mouse" || event.button !== 0 || drag || !overflows()) return;
    event.preventDefault();
    image.setPointerCapture(event.pointerId);
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    stage.focus({ preventScroll: true });
    updateCursor();
  }, options);
  image.addEventListener("pointermove", event => {
    if (drag?.pointerId !== event.pointerId) return;
    if (!(event.buttons & 1)) {
      finish(event);
      return;
    }
    stage.scrollBy(drag.x - event.clientX, drag.y - event.clientY);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }, options);
  image.addEventListener("pointerup", finish, options);
  image.addEventListener("pointercancel", finish, options);
  image.addEventListener("lostpointercapture", finish, options);

  const observer = new ResizeObserver(updateCursor);
  observer.observe(stage);
  observer.observe(image);
  updateCursor();
  return () => {
    observer.disconnect();
    listeners.abort();
    stop();
    delete stage.dataset.pan;
  };
}

function MediaDetails({ asset, onView }: {
  asset: Asset;
  onView: (file: SidecarFile, trigger: HTMLButtonElement) => void;
}) {
  const [metadata, setMetadata] = useState<SidecarDetails>();
  const { generation, id, revision } = asset;
  useEffect(() => {
    const controller = new AbortController();
    void api.metadata({ generation, id, revision }, controller.signal).then(details => {
      if (!controller.signal.aborted) setMetadata(details);
    }).catch(() => {});
    return () => controller.abort();
  }, [generation, id, revision]);

  return <>
    <dl>
      <dt>Path</dt><dd>{asset.path}</dd>
      {metadata?.originalFilename && <><dt>Original filename</dt><dd>{metadata.originalFilename}</dd></>}
      <dt>Type</dt><dd>{asset.ext.toUpperCase()}</dd>
      {asset.w > 0 && <><dt>Dimensions</dt><dd>{asset.w} × {asset.h}</dd></>}
      {asset.kind === 1 && asset.dur > 0 && <><dt>Duration</dt><dd>{fmtDur(asset.dur)}</dd></>}
      <dt>Size</dt><dd>{fmtSize(asset.size)}</dd>
      <dt>Modified</dt><dd>{fmtDateTime(asset.mtime)}</dd>
    </dl>
    {!!metadata?.sidecars?.length && <section className="viewer-sidecars" aria-labelledby="viewer-sidecars-title">
      <h3 id="viewer-sidecars-title">Sidecar files</h3>
      <ul>{metadata.sidecars.map(file => <li key={file.id}>
        <Button variant="secondary" aria-label={`View ${file.fileName}`} aria-haspopup="dialog"
          onClick={event => onView(file, event.currentTarget)}>{file.fileName}</Button>
      </li>)}</ul>
    </section>}
  </>;
}

export default function Viewer({
  asset, stretchToFill, repeatShortVideos, isLoop, position, count, previous, next, close, favorite, facts,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [info, setInfo] = useState(false);
  const [selection, setSelection] = useState<{
    asset: string;
    file: SidecarFile;
    trigger: HTMLButtonElement;
  }>();
  const key = assetKey(asset);
  const selectedSidecar = selection?.asset === key ? selection : undefined;
  const [media, setMedia] = useState(() => initialMediaState(key));
  if (media.key !== key) setMedia(initialMediaState(key));
  const isVideo = asset.kind === 1;
  const hasDimensions = asset.w > 0 && asset.h > 0;
  const zoomable = (!isVideo || isLoop) && hasDimensions && !media.failed;
  const zoomedIn = media.scaleStep > 0 && zoomable;
  const imagePanEnabled = zoomedIn && !isVideo;
  const mediaClass = "viewer-media" + (hasDimensions ? " viewer-media--sized" : "")
    + (!isVideo && stretchToFill ? " viewer-media--fill" : "");
  const mediaStyle = hasDimensions ? {
    "--viewer-ratio": asset.w / asset.h,
    "--viewer-native-inline": `${asset.w}px`,
    "--viewer-scale": 1.2 ** media.scaleStep,
  } as CSSProperties : undefined;
  const favoriteLabel = asset.fav ? "Remove from favorites" : "Add to favorites";

  useEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>("#viewer-close")?.focus();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.scrollTo(0, 0);
  }, [key]);

  useEffect(() => {
    const stage = stageRef.current;
    const image = imageRef.current;
    if (imagePanEnabled && stage && image) return enableImagePan(stage, image);
  }, [key, imagePanEnabled]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !zoomable) return;
    function zoom(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || event.deltaY === 0) return;
      event.preventDefault();
      const direction = event.deltaY < 0 ? 1 : -1;
      setMedia(current => {
        if (current.key !== key) return current;
        const scaleStep = Math.max(-3, Math.min(6, current.scaleStep + direction));
        return current.scaleStep === scaleStep ? current : { ...current, scaleStep };
      });
    }
    stage.addEventListener("wheel", zoom, { passive: false });
    return () => stage.removeEventListener("wheel", zoom);
  }, [key, zoomable]);

  const markFailed = () => setMedia(current => current.key === key ? { ...current, failed: true, canSeek: false } : current);
  function syncVideoState(video: HTMLVideoElement) {
    const canSeek = canSeekWithin(video);
    const shortVideo = video.duration > 0 && video.duration < 60;
    setMedia(current => {
      if (current.key !== key || (current.canSeek === canSeek && current.shortVideo === shortVideo)) return current;
      return { ...current, canSeek, shortVideo };
    });
  }
  function seekBy(seconds: number) {
    const video = videoRef.current;
    if (!video || !canSeekWithin(video)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
  }

  return <>
    <dialog ref={ref} className="viewer" aria-labelledby="viewer-title"
      onCancel={e => { e.preventDefault(); close(); }}
      onKeyDown={e => {
        wrapDialogTab(e);
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLVideoElement) return;
        if (zoomedIn && e.target === stageRef.current) return;
        const navigate = e.key === "ArrowLeft" ? previous : e.key === "ArrowRight" ? next : undefined;
        if (navigate) {
          e.preventDefault();
          navigate();
        }
      }}>
      <header className="viewer-bar">
        <strong className="viewer-name" id="viewer-title" title={asset.name}>{asset.name}</strong>
        <div className="viewer-group" role="group" aria-label="Viewer actions">
          <IconButton label={favoriteLabel} title={favoriteLabel}
            icon={<Icon name="star" fill={asset.fav ? "currentColor" : "none"} />} onClick={() => favorite(asset)} />
          <IconButton label="Details" title="Details" aria-expanded={info} aria-controls="viewer-details"
            onClick={() => setInfo(value => !value)} icon={<Icon name="info" />} />
          <IconButton id="viewer-close" label="Close viewer" title="Close viewer" icon={<Icon name="close" />} onClick={close} />
        </div>
      </header>
      <div className={info ? "viewer-body viewer-body--with-details" : "viewer-body"}>
        <div className="viewer-media-area">
          <div className="viewer-stage" ref={stageRef} tabIndex={zoomedIn ? 0 : undefined}
            role={zoomedIn ? "region" : undefined} aria-label={zoomedIn ? "Zoomed media" : undefined}>
            {media.failed ? <p role="status">Media unavailable. The file may have moved or its format may require a different browser.</p>
              : isVideo ? <video className={mediaClass} style={mediaStyle} key={key} ref={videoRef} controls autoPlay playsInline src={mediaUrl(asset)}
                loop={repeatShortVideos && media.shortVideo}
                onError={markFailed}
                onDurationChange={e => syncVideoState(e.currentTarget)}
                onProgress={e => syncVideoState(e.currentTarget)}
                onCanPlay={e => syncVideoState(e.currentTarget)}
                onLoadedMetadata={e => {
                  const v = e.currentTarget;
                  syncVideoState(v);
                  facts(asset, { w: v.videoWidth, h: v.videoHeight, dur: Number.isFinite(v.duration) ? v.duration : 0 });
                }} />
              : <img className={mediaClass} style={mediaStyle} key={key} ref={imageRef} alt={asset.name} src={mediaUrl(asset)} draggable={false}
                onError={markFailed} onLoad={e => {
                  const img = e.currentTarget;
                  facts(asset, { w: img.naturalWidth, h: img.naturalHeight, dur: 0 });
                }} />}
          </div>
          <footer className="viewer-controls">
            {isVideo && <div className="viewer-group" role="group" aria-label="Video seeking">
              <IconButton label="Back 10 seconds" title="Back 10 seconds" disabled={!media.canSeek}
                icon={<span className="mono">−10</span>} onClick={() => seekBy(-10)} />
              <IconButton label="Forward 10 seconds" title="Forward 10 seconds" disabled={!media.canSeek}
                icon={<span className="mono">+10</span>} onClick={() => seekBy(10)} />
            </div>}
            <div className="viewer-group" role="group" aria-label="Media navigation">
              <IconButton label="Previous" title="Previous" aria-disabled={!previous} icon={<Icon name="left" />} onClick={previous} />
              <span className="viewer-position mono" aria-live="polite">{position} / {count}</span>
              <IconButton label="Next" title="Next" aria-disabled={!next} icon={<Icon name="right" />} onClick={next} />
            </div>
          </footer>
        </div>
        <aside className="viewer-info" id="viewer-details" aria-label="Media details" tabIndex={0} hidden={!info}>
          {info && <MediaDetails key={key} asset={asset}
            onView={(file, trigger) => setSelection({ asset: key, file, trigger })} />}
        </aside>
      </div>
    </dialog>
    {selectedSidecar && <SidecarDialog file={selectedSidecar.file}
      onClose={() => {
        setSelection(undefined);
        selectedSidecar.trigger.focus({ preventScroll: true });
      }} />}
  </>;
}
