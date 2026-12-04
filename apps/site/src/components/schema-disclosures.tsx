// SPDX-License-Identifier: Apache-2.0
'use client';
import { useEffect } from 'react';

export function SchemaDisclosures() {
  useEffect(() => {
    const tree = document.querySelector<HTMLDetailsElement>('[data-schema-disclosures]');
    if (!tree) return;

    const reveal = (fragment: string) => {
      if (!/^#schema-(?:[0-9a-f]{2})+$/.test(fragment)) return false;
      const target = document.getElementById(fragment.slice(1));
      if (!target || !tree.contains(target)) return false;

      for (let node: HTMLElement | null = target; node && tree.contains(node); node = node.parentElement) {
        if (node instanceof HTMLDetailsElement) node.open = true;
      }
      const focus = target instanceof HTMLDetailsElement ? target.querySelector('summary') : target;
      focus?.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      return true;
    };

    const revealFragment = () => reveal(window.location.hash);
    const repeatLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href^="#schema-"]') : null;
      const fragment = link?.getAttribute('href');
      if (fragment && fragment === window.location.hash && reveal(fragment)) event.preventDefault();
    };

    revealFragment();
    window.addEventListener('hashchange', revealFragment);
    tree.addEventListener('click', repeatLink);
    return () => {
      window.removeEventListener('hashchange', revealFragment);
      tree.removeEventListener('click', repeatLink);
    };
  }, []);
  return null;
}
