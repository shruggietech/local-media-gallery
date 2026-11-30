// SPDX-License-Identifier: Apache-2.0
"use client";

import { Dialog } from "@brand/web/react/client";
import { Button, FormControls, IconButton } from "@brand/web/react/server";
import type { ReactNode, RefObject } from "react";
import type { Config, KindFilter, SortKey, ViewMode } from "@/lib/types";
import Icon from "./Icon";

interface Props {
  cfg: Config;
  update: (p: Partial<Config>) => void;
  query: string;
  setQuery: (q: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  shown: number;
  total: number;
  scanning: boolean;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  root: string;
  onOpenFolder: () => void;
  onRefresh: () => void;
  settings: ReactNode;
  status: string;
  problem?: string;
  dismiss?: () => void;
}

const views: { id: ViewMode; label: string }[] = [
  { id: "grid", label: "Grid" },
  { id: "tiled", label: "Tiled" },
  { id: "list", label: "List" },
];

const kinds: { id: KindFilter; label: string }[] = [
  { id: "all", label: "All media" },
  { id: "image", label: "Photos" },
  { id: "video", label: "Videos" },
  { id: "favorites", label: "Favorites" },
];

const sorts: { id: SortKey; label: string }[] = [
  { id: "name", label: "Name" },
  { id: "date", label: "Date Modified" },
  { id: "size", label: "File Size" },
  { id: "type", label: "Type" },
  { id: "path", label: "Folder Path" },
];

export default function Toolbar(p: Props) {
  const { cfg, update } = p;
  const slider =
    cfg.view === "grid"
      ? { label: "Thumbnail Size", min: 100, max: 400, step: 10, value: cfg.gridSize, set: (v: number) => update({ gridSize: v }), text: `${cfg.gridSize}px` }
      : cfg.view === "tiled"
        ? { label: "Maximum columns", min: 0, max: 10, step: 1, value: cfg.tileColumns, set: (v: number) => update({ tileColumns: v }), text: cfg.tileColumns === 0 ? "Auto" : String(cfg.tileColumns) }
        : { label: "Row Size", min: 40, max: 120, step: 8, value: cfg.listSize, set: (v: number) => update({ listSize: v }), text: `${cfg.listSize}px` };

  return (
    <header className="toolbar">
      <div className="toolbar-row toolbar-primary">
        <div className="toolbar-command">
          <div className="toolbar-group" role="group" aria-label="Folder actions">
            <Button id="gallery-open-folder" variant="secondary" onClick={p.onOpenFolder}>Open folder</Button>
            <IconButton id="gallery-folders-toggle" label="Toggle folders" title="Folders"
              aria-expanded={p.sidebarOpen} aria-controls={p.sidebarOpen ? "gallery-folders" : undefined}
              icon={<Icon name="sidebar" />} onClick={p.toggleSidebar} />
            <IconButton label="Refresh" title="Refresh" icon={<Icon name="refresh" />}
              disabled={!p.root || p.scanning} onClick={p.onRefresh} />
          </div>
          <Dialog triggerLabel="Settings" title="Settings" description="Preferences for this gallery.">
            <div className="settings-body">{p.settings}</div>
          </Dialog>
        </div>

        <div className="toolbar-group toolbar-query" role="group" aria-label="Search and filter">
          <label className="search">
            <Icon name="search" size={16} />
            <input
              ref={p.searchRef}
              type="search"
              placeholder="Search media"
              title="Search files and folders (Ctrl+/)"
              value={p.query}
              onChange={e => p.setQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Escape" && p.query) {
                  e.preventDefault();
                  p.setQuery("");
                }
              }}
              aria-label="Search"
              aria-keyshortcuts="Control+/ Meta+/"
            />
          </label>
          <FormControls.Select disabled={!p.root} value={cfg.kind}
            onChange={e => update({ kind: e.target.value as KindFilter })} aria-label="Media filter">
            {kinds.map(kind => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
          </FormControls.Select>
        </div>
      </div>

      <div className="toolbar-row toolbar-display">
        <div className="toolbar-group toolbar-view" role="group" aria-label="Layout">
          <label className="toolbar-field">
            <span>View</span>
            <FormControls.Select disabled={!p.root} value={cfg.view}
              onChange={e => update({ view: e.target.value as ViewMode })}>
              {views.map(view => <option key={view.id} value={view.id}>{view.label}</option>)}
            </FormControls.Select>
          </label>
          <label className="slider">
            <span>{cfg.view === "grid" ? "Size" : slider.label}</span>
            <input type="range" disabled={!p.root} min={slider.min} max={slider.max} step={slider.step} value={slider.value}
              onChange={e => slider.set(+e.target.value)} aria-label={slider.label} aria-valuetext={slider.text} />
            <span className="slider-val mono" aria-hidden="true">{slider.text}</span>
          </label>
        </div>
        <div className="toolbar-group toolbar-sort" role="group" aria-label="Sorting">
          <label className="toolbar-field">
            <span>Sort by</span>
            <FormControls.Select disabled={!p.root} value={cfg.sortKey} onChange={e => update({ sortKey: e.target.value as SortKey })}>
              {sorts.map(sort => <option key={sort.id} value={sort.id}>{sort.label}</option>)}
            </FormControls.Select>
          </label>
          <IconButton label="Descending order" title={cfg.sortDir === "desc" ? "Descending order" : "Ascending order"}
            aria-pressed={cfg.sortDir === "desc"} disabled={!p.root}
            icon={<Icon name={cfg.sortDir === "asc" ? "up" : "down"} />}
            onClick={() => update({ sortDir: cfg.sortDir === "asc" ? "desc" : "asc" })} />
        </div>
      </div>
      {p.root && <div className="toolbar-status">
        <span className="gallery-location mono" title={p.root}>{p.root}</span>
        <span className="count mono" aria-live="polite">
          {p.shown === p.total ? `${p.total.toLocaleString()} items` : `${p.shown.toLocaleString()} of ${p.total.toLocaleString()}`}
        </span>
      </div>}
      {p.status && <div className="gallery-message" role="status">{p.status}</div>}
      {p.problem && <div className="gallery-message error-text">
        <span role="alert">{p.problem}</span>
        {p.dismiss && <IconButton label="Dismiss" title="Dismiss message" icon={<Icon name="close" />} onClick={() => {
          p.dismiss?.();
          document.getElementById("gallery-open-folder")?.focus();
        }} />}
      </div>}
    </header>
  );
}
