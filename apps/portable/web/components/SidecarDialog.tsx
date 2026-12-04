// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@brand/web/react/server";
import type { SidecarFile } from "@/lib/api";
import { wrapDialogTab } from "@/lib/dialog";
import Icon from "./Icon";
import SidecarJson from "./SidecarJson";

export default function SidecarDialog({ file, onClose }: {
  file: SidecarFile;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function copy(text: string, kind: "Path" | "Data") {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(`${kind} copied.`);
    } catch {
      setStatus(`Could not copy ${kind.toLowerCase()} to the clipboard.`);
    }
  }

  return <dialog ref={dialogRef} id="sidecar-viewer"
    className="bb-dialog gallery-modal sidecar-viewer" closedby="any"
    aria-labelledby="sidecar-viewer-title" onKeyDown={wrapDialogTab}
    onClose={event => {
      if (!event.currentTarget.open) onClose();
    }}>
    <header className="sidecar-viewer-header">
      <h2 id="sidecar-viewer-title" title={file.fileName}>{file.fileName}</h2>
      <div className="sidecar-viewer-actions">
        <Button variant="secondary" onClick={() => void copy(file.fullPath, "Path")}>Copy Path</Button>
        <Button variant="secondary" onClick={() => void copy(file.json, "Data")}>Copy Data</Button>
        <IconButton label="Close sidecar" title="Close sidecar" icon={<Icon name="close" />}
          onClick={() => dialogRef.current?.close()} />
      </div>
      <p className="sidecar-copy-status" role="status">{status}</p>
    </header>
    <div className="sidecar-viewer-body">
      {file.exifToolJson && <details className="sidecar-exif">
        <summary>Advanced ExifTool</summary>
        <SidecarJson source={file.exifToolJson} label="ExifTool JSON" />
      </details>}
      <SidecarJson source={file.json} />
    </div>
  </dialog>;
}
