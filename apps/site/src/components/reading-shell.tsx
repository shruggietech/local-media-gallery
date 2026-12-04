// SPDX-License-Identifier: Apache-2.0
'use client';
import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type CSSProperties } from 'react';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { SidebarItem } from 'fumadocs-ui/components/sidebar/base';
import {
  Sidebar,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
  type SidebarProps,
} from 'fumadocs-ui/layouts/docs/slots/sidebar';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { DocsPage, DocsBody } from 'fumadocs-ui/page';
import type { Item, Root } from 'fumadocs-core/page-tree';
import type { TOCItemType } from 'fumadocs-core/toc';
import { Button } from '@brand/web/react/server';
import { DiagramTools } from './diagrams';
import { CodeTools } from './code-tools';
import { DocsSearch } from './docs-controls';

const ActiveTopic = createContext('');

function TopicLink({ item }: { item: Item }) {
  const active = useContext(ActiveTopic) === item.url;
  return (
    <SidebarItem className="docs-topic-link" href={item.url} active={active} aria-current={active ? 'page' : undefined}>
      {item.name}
    </SidebarItem>
  );
}

function AccessibleSidebar(props: SidebarProps) {
  const { open, setOpen, mode } = useSidebar();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element || mode !== 'drawer') return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open, mode]);
  if (mode !== 'drawer') return <Sidebar {...props} />;
  // Native modal behavior owns focus containment, Escape and background inertness.
  return (
    <dialog
      ref={dialog}
      className="mobile-docs-dialog"
      aria-label="Documentation navigation"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const items = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>('button, a[href], select, input, [tabindex="0"]'),
        ).filter(
          (element) =>
            !element.hasAttribute('disabled') &&
            getComputedStyle(element).visibility !== 'hidden' &&
            element.getClientRects().length,
        );
        const first = items[0],
          last = items.at(-1),
          current = document.activeElement;
        if (
          current === event.currentTarget ||
          (event.shiftKey && current === first) ||
          (!event.shiftKey && current === last)
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      onCancel={() => setOpen(false)}
      onClose={() => setOpen(false)}
    >
      <Sidebar {...props} />
    </dialog>
  );
}

function ReadingToc({ items, compact = false }: { items: TOCItemType[]; compact?: boolean }) {
  const [active, setActive] = useState(items[0]?.url ?? '');
  const list = useRef<HTMLOListElement>(null);
  const [marker, setMarker] = useState({ top: 0, height: 0 });
  useEffect(() => {
    const scroll = document.querySelector<HTMLElement>('.bb-app-frame__scroll');
    if (!scroll) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = scroll.getBoundingClientRect().top + 110;
        let current = items[0]?.url ?? '';
        for (const item of items) {
          const heading = document.getElementById(item.url.slice(1));
          if (heading && heading.getBoundingClientRect().top <= top) current = item.url;
        }
        const article = document.querySelector('.source-content');
        if (article && article.getBoundingClientRect().bottom <= scroll.getBoundingClientRect().bottom + 1)
          current = items.at(-1)?.url ?? current;
        setActive(current);
      });
    };
    update();
    scroll.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      scroll.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [items]);
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const container = element.parentElement!;
    const measure = () => {
      const link = element.querySelector<HTMLElement>('[aria-current="location"]');
      if (!link) return;
      setMarker({ top: link.offsetTop, height: link.offsetHeight });
      if (
        link.offsetTop < container.scrollTop ||
        link.offsetTop + link.offsetHeight > container.scrollTop + container.clientHeight
      )
        container.scrollTo({
          top: Math.max(0, link.offsetTop - container.clientHeight / 2),
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(container);
    return () => observer.disconnect();
  }, [active]);
  const links = (
    <nav aria-label={compact ? 'Page contents compact' : 'Page contents'}>
      <ol ref={list}>
        <li className="toc-marker" aria-hidden="true" style={{ top: marker.top, height: marker.height }} />
        {items.map((item) => (
          <li key={item.url} data-depth={item.depth}>
            <a
              href={item.url}
              aria-current={active === item.url ? 'location' : undefined}
              onClick={(event) => {
                if (compact) event.currentTarget.closest('details')?.removeAttribute('open');
              }}
            >
              {item.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
  if (!items.length) return null;
  return compact ? (
    <details className="compact-toc">
      <summary>On this page</summary>
      {links}
    </details>
  ) : (
    <aside className="reading-toc">
      <p>On this page</p>
      {links}
    </aside>
  );
}
function ReadingArticle(props: ComponentProps<'article'>) {
  return <article {...props} id="nd-page" className="reading-article" />;
}
export function ReadingShell({
  tree,
  toc,
  controls,
  children,
  indexHref,
  activeHref,
  version,
}: {
  tree: Root;
  toc: TOCItemType[];
  controls: React.ReactNode;
  children: React.ReactNode;
  indexHref: string;
  activeHref: string;
  version: string;
}) {
  const searchDialog = useRef<HTMLDialogElement>(null);
  const [searchRequested, setSearchRequested] = useState(false);
  return (
    <RootProvider theme={{ enabled: false }} search={{ enabled: false }}>
      <ActiveTopic.Provider value={activeHref}>
        <DocsLayout
          slots={{
            sidebar: {
              provider: SidebarProvider,
              root: AccessibleSidebar,
              trigger: SidebarTrigger,
              useSidebar,
            },
          }}
          tree={tree}
          tabs={false}
          searchToggle={{ enabled: false }}
          themeSwitch={{ enabled: false }}
          nav={{
            title: (props) => <a {...props}>Documentation</a>,
            url: indexHref,
            transparentMode: 'none',
            children: (
              <div className="docs-search-entry">
                <Button
                  variant="secondary"
                  onClick={(event) => {
                    const dialog = searchDialog.current;
                    if (!dialog || dialog.open) return;
                    event.currentTarget.focus();
                    dialog.showModal();
                    dialog.querySelector('input')?.focus();
                    setSearchRequested(true);
                  }}
                >
                  Search
                </Button>
              </div>
            ),
          }}
          sidebar={{ collapsible: false, prefetch: false, banner: controls, components: { Item: TopicLink } }}
          containerProps={{
            className: 'documentation-shell',
            style: { '--fd-docs-height': 'var(--site-scroll-height, calc(100dvh - 5rem))' } as CSSProperties,
          }}
        >
          <DocsPage
            slots={{ container: ReadingArticle }}
            toc={toc}
            breadcrumb={{ enabled: false }}
            footer={{ enabled: false }}
            tableOfContent={{ single: true, component: <ReadingToc items={toc} /> }}
            tableOfContentPopover={{ component: <ReadingToc items={toc} compact /> }}
          >
            <DocsBody>{children}</DocsBody>
            <CodeTools />
            <DiagramTools />
          </DocsPage>
        </DocsLayout>
        <DocsSearch key={version} version={version} dialogRef={searchDialog} requested={searchRequested} />
      </ActiveTopic.Provider>
    </RootProvider>
  );
}
