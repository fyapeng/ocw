import { useEffect, useState } from 'react';
import type { RefEntry } from '../types/ocw';
import { fetchRefs } from '../hooks/useCourseData';

interface RefHoverCardProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

interface ActivePreview {
  entry: RefEntry;
  x: number;
  y: number;
  placeAbove: boolean;
}

export function RefHoverCard({ containerRef }: RefHoverCardProps) {
  const [refs, setRefs] = useState<Record<string, RefEntry> | null>(null);
  const [active, setActive] = useState<ActivePreview | null>(null);

  useEffect(() => {
    let alive = true;
    fetchRefs()
      .then((r) => {
        if (alive) setRefs(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !refs) return;

    let openTimer: number | null = null;
    let closeTimer: number | null = null;

    const clearTimers = () => {
      if (openTimer) {
        window.clearTimeout(openTimer);
        openTimer = null;
      }
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }
    };

    const showForAnchor = (anchor: HTMLAnchorElement) => {
      const key = anchor.dataset.ref;
      if (!key) return;
      const entry = refs[key];
      if (!entry) return;

      const rect = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cardW = Math.min(440, vw - 24);
      const x = Math.max(12, Math.min(rect.left, vw - cardW - 12));
      const spaceBelow = vh - rect.bottom;
      const placeAbove = spaceBelow < 210 && rect.top > 220;
      const y = placeAbove ? rect.top - 8 : rect.bottom + 8;

      setActive({ entry, x, y, placeAbove });
    };

    const scheduleClose = () => {
      if (openTimer) {
        window.clearTimeout(openTimer);
        openTimer = null;
      }
      closeTimer = window.setTimeout(() => {
        setActive(null);
      }, 140);
    };

    const handleOver = (e: Event) => {
      const target = (e.target as HTMLElement | null)?.closest('a.ocw-ref') as HTMLAnchorElement | null;
      if (!target) return;
      clearTimers();
      openTimer = window.setTimeout(() => showForAnchor(target), 160);
    };

    const handleOut = (e: Event) => {
      const target = (e.target as HTMLElement | null)?.closest('a.ocw-ref');
      if (!target) return;
      scheduleClose();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearTimers();
        setActive(null);
      }
    };

    el.addEventListener('mouseover', handleOver);
    el.addEventListener('mouseout', handleOut);
    el.addEventListener('focusin', handleOver);
    el.addEventListener('focusout', handleOut);
    window.addEventListener('keydown', handleKey);

    return () => {
      clearTimers();
      el.removeEventListener('mouseover', handleOver);
      el.removeEventListener('mouseout', handleOut);
      el.removeEventListener('focusin', handleOver);
      el.removeEventListener('focusout', handleOut);
      window.removeEventListener('keydown', handleKey);
    };
  }, [containerRef, refs]);

  if (!active) return null;

  const { entry, x, y, placeAbove } = active;

  return (
    <div
      role="tooltip"
      className="fixed z-50 w-[min(440px,calc(100vw-24px))] rounded-lg border border-[var(--ocw-border-strong)] bg-[var(--ocw-paper)] p-3.5 text-sm shadow-lg"
      style={{
        left: `${x}px`,
        top: placeAbove ? undefined : `${y}px`,
        bottom: placeAbove ? `${window.innerHeight - y}px` : undefined,
        pointerEvents: 'none',
      }}
    >
      <div className="mb-1.5 flex items-baseline justify-between gap-2 border-b border-[var(--ocw-border)] pb-1.5">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-semibold text-[var(--ocw-slate)]">{entry.badge}</span>
          {entry.title && <span className="font-medium text-[var(--ocw-ink)]">{entry.title}</span>}
        </div>
        <span className="shrink-0 text-[11px] text-[var(--ocw-muted)]">{entry.chapterTitle.split('  ')[0]}</span>
      </div>
      {entry.previewHtml ? (
        <div
          className="ocw-prose max-h-52 overflow-hidden text-[0.86rem] leading-relaxed text-[var(--ocw-ink-soft)]"
          dangerouslySetInnerHTML={{ __html: entry.previewHtml }}
        />
      ) : (
        <p className="m-0 text-xs text-[var(--ocw-muted)]">点击跳转至 {entry.chapterTitle}</p>
      )}
    </div>
  );
}
