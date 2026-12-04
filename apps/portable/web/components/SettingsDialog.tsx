// SPDX-License-Identifier: Apache-2.0
"use client";

import { useRef, useState, type ReactNode } from "react";
import { Button, IconButton } from "@brand/web/react/server";
import { wrapDialogTab } from "@/lib/dialog";
import Icon from "./Icon";

export default function SettingsDialog({ children, onQuit }: { children: ReactNode; onQuit: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return <>
    <Button variant="secondary" aria-haspopup="dialog" aria-expanded={open} aria-controls="gallery-settings"
      onClick={() => {
        dialog.current?.showModal();
        setOpen(true);
      }}>Settings</Button>
    <dialog ref={dialog} id="gallery-settings" className="bb-dialog gallery-modal settings-dialog" closedby="any"
      aria-labelledby="settings-title" aria-describedby="settings-description"
      onKeyDown={wrapDialogTab} onClose={() => setOpen(false)}>
      <header className="settings-header">
        <div>
          <h2 id="settings-title">Settings</h2>
          <p id="settings-description">Preferences for this gallery.</p>
        </div>
        <IconButton label="Close Settings" title="Close Settings" icon={<Icon name="close" />}
          onClick={() => dialog.current?.close()} />
      </header>
      {open && <div className="settings-body">{children}</div>}
      <footer className="settings-session">
        <Button variant="destructive" onClick={onQuit}>Quit</Button>
      </footer>
    </dialog>
  </>;
}
