// SPDX-License-Identifier: Apache-2.0
import type { KeyboardEvent } from "react";

export function wrapDialogTab(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab" || event.defaultPrevented || event.target instanceof HTMLVideoElement) return;
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    "button, input, select, textarea, summary, video[controls], [tabindex='0']",
  )).filter(control => control.tabIndex >= 0 && !control.matches(":disabled")
    && !control.closest("details:not([open]) > :not(summary)") && control.getClientRects().length);
  const first = controls[0];
  const last = controls.at(-1);
  if (event.shiftKey ? event.target === first : event.target === last) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}
