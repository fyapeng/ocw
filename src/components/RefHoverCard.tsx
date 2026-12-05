import { useEffect, useMemo, useState } from 'react';
import katex from 'katex';
import type { RefEntry } from '../types/ocw';
import { fetchRefs } from '../hooks/useCourseData';
import { KATEX_MACROS, sanitizeTexForKatex } from '../utils/katexMacros';

interface RefHoverCardProps {
  courseId: string;
  containerRef: React.RefObject<HTMLElement | null>;
}

interface ActivePreview {
  entry: RefEntry;
  x: number;
  y: number;
  placeAbove: boolean;
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function renderPreviewMath(htmlStr: string): string {
  if (!htmlStr || !htmlStr.includes('class="math')) return htmlStr;
  return htmlStr.replace(
    /<span\s+class="math\s+(inline|display)">([\s\S]*?)<\/span>/g,
    (_m, mode, inner) => {
      const displayMode = mode === 'display';
      let tex = decodeHtml(inner).trim();
      if (displayMode && tex.startsWith('\\[') && tex.endsWith('\\]')) {
        tex = tex.slice(2, -2).trim();
      } else if (!displayMode && tex.startsWith('\\(') && tex.endsWith('\\)')) {
        tex = tex.slice(2, -2).trim();
      }
      const rendered = katex.renderToString(sanitizeTexForKatex(tex), {
        output: 'html',
        displayMode,
        throwOnError: false,
        strict: false,
        trust: true,
        macros: KATEX_MACROS,
      });
      return displayMode ? `<div class="ocw-math-display">${rendered}</div>` : rendered;
    }
  );
}

export function RefHoverCard({ courseId, containerRef }: RefHoverCardProps) {
  const [refs, setRefs] = useState<Record<string, RefEntry> | null>(null);
  const [active, setActive] = useState<ActivePreview | null>(null);

  useEffect(() => {
    let alive = true;
    setRefs(null);
    setActive(null);
    fetchRefs(courseId)
      .then((r) => {
        if (alive) setRefs(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [courseId]);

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

  const renderedPreview = useMemo(() => {
    if (!active?.entry.previewHtml) return '';
    return renderPreviewMath(active.entry.previewHtml);
  }, [active]);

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
      {renderedPreview ? (
        <div
          className="ocw-prose max-h-52 overflow-hidden text-[0.86rem] leading-relaxed text-[var(--ocw-ink-soft)]"
          dangerouslySetInnerHTML={{ __html: renderedPreview }}
        />
      ) : (
        <p className="m-0 text-xs text-[var(--ocw-muted)]">点击跳转至 {entry.chapterTitle}</p>
      )}
    </div>
  );
}
