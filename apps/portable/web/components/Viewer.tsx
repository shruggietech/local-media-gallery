// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { IconButton } from "@brand/web/react/server";
import { assetKey, mediaUrl } from "@/lib/api";
import { wrapDialogTab } from "@/lib/dialog";
import { fmtDateTime, fmtDur, fmtSize } from "@/lib/format";
import type { Asset, MediaFacts } from "@/lib/types";
import Icon from "./Icon";

interface Props {
  asset: Asset;
  position: number;
  count: number;
  previous?: () => void;
  next?: () => void;
  close: () => void;
  favorite: (asset: Asset) => void;
  facts: (asset: Asset, facts: MediaFacts) => void;
}

export default function Viewer({ asset, position, count, previous, next, close, favorite, facts }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [info, setInfo] = useState(false);
  const [failed, setFailed] = useState("");
  const key = assetKey(asset);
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

  return <dialog ref={ref} className="viewer" aria-labelledby="viewer-title"
    onCancel={e => { e.preventDefault(); close(); }}
    onKeyDown={e => {
      wrapDialogTab(e);
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLVideoElement) return;
      const navigate = e.key === "ArrowLeft" ? previous : e.key === "ArrowRight" ? next : undefined;
      if (navigate) {
        e.preventDefault();
        navigate();
      }
    }}>
    <header className="viewer-bar">
      <strong className="viewer-name" id="viewer-title">{asset.name}</strong>
      <div className="viewer-controls">
        <div className="viewer-group" role="group" aria-label="Media navigation">
          <IconButton label="Previous" title="Previous" aria-disabled={!previous} icon={<Icon name="left" />} onClick={previous} />
          <span className="viewer-position mono" aria-live="polite">{position} / {count}</span>
          <IconButton label="Next" title="Next" aria-disabled={!next} icon={<Icon name="right" />} onClick={next} />
        </div>
        <div className="viewer-group" role="group" aria-label="Viewer actions">
          <IconButton label={favoriteLabel} title={favoriteLabel}
            icon={<Icon name="star" fill={asset.fav ? "currentColor" : "none"} />} onClick={() => favorite(asset)} />
          <IconButton label="Details" title="Details" aria-expanded={info} aria-controls="viewer-details"
            onClick={() => setInfo(value => !value)} icon={<Icon name="info" />} />
          <IconButton id="viewer-close" label="Close viewer" title="Close viewer" icon={<Icon name="close" />} onClick={close} />
        </div>
      </div>
    </header>
    <div className={info ? "viewer-body viewer-body--with-details" : "viewer-body"}>
      <div className="viewer-stage">
        {failed === key ? <p role="status">Media unavailable. The file may have moved or its format may require a different browser.</p>
          : asset.kind === 1 ? <video className="viewer-media" key={key} controls autoPlay playsInline src={mediaUrl(asset)}
            onError={() => setFailed(key)} onLoadedMetadata={e => {
              const v = e.currentTarget;
              facts(asset, { w: v.videoWidth, h: v.videoHeight, dur: Number.isFinite(v.duration) ? v.duration : 0 });
            }} />
          : <img className="viewer-media" key={key} alt={asset.name} src={mediaUrl(asset)} draggable={false}
            onError={() => setFailed(key)} onLoad={e => {
              const img = e.currentTarget;
              facts(asset, { w: img.naturalWidth, h: img.naturalHeight, dur: 0 });
            }} />}
      </div>
      <aside className="viewer-info" id="viewer-details" aria-label="Media details" tabIndex={0} hidden={!info}>
        <dl>
          <dt>Path</dt><dd>{asset.path}</dd>
          <dt>Type</dt><dd>{asset.ext.toUpperCase()}</dd>
          {asset.w > 0 && <><dt>Dimensions</dt><dd>{asset.w} × {asset.h}</dd></>}
          {asset.kind === 1 && asset.dur > 0 && <><dt>Duration</dt><dd>{fmtDur(asset.dur)}</dd></>}
          <dt>Size</dt><dd>{fmtSize(asset.size)}</dd>
          <dt>Modified</dt><dd>{fmtDateTime(asset.mtime)}</dd>
        </dl>
      </aside>
    </div>
  </dialog>;
}
