import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CornerDownLeft, Search, X } from 'lucide-react';
import { fetchAllSearchIndexes } from '../hooks/useCourseData';
import type { SearchEntry } from '../types/ocw';

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (to: string) => void;
}

export function SearchDialog({ open, onClose, onNavigate }: SearchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [items, setItems] = useState<SearchEntry[]>([]);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!open || items.length) return;
    fetchAllSearchIndexes()
      .then(setItems)
      .catch(() => {});
  }, [open, items.length]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
      window.requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dlg.close();
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    const terms = q.split(/\s+/);
    const matches = items.filter((item) => {
      const hay = `${item.courseTitle || ''} ${item.badge} ${item.title} ${item.chapterTitle || ''}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    return matches.slice(0, 28);
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const choose = (entry: SearchEntry | undefined) => {
    if (!entry) return;
    dialogRef.current?.close();
    onClose();
    onNavigate(entry.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      choose(filtered[activeIdx]);
    }
  };

  const kindLabel = (k: SearchEntry['kind']) =>
    k === 'chapter' ? '章' : k === 'section' ? '节' : '定理/定义';

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="ocw-search-title"
      onClose={onClose}
      className="m-auto mt-[10vh] w-[min(660px,calc(100vw-24px))] rounded-xl border border-[var(--ocw-border-strong)] bg-[var(--ocw-paper)] p-0 text-[var(--ocw-ink)] shadow-2xl"
    >
      <div className="flex flex-col" onKeyDown={handleKeyDown}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (filtered[activeIdx]) choose(filtered[activeIdx]);
          }}
          className="flex items-center gap-3 border-b border-[var(--ocw-border)] px-4 py-3"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--ocw-muted)]" />
          <h2 id="ocw-search-title" className="sr-only">
            搜索课程章节、小节与定理
          </h2>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入章节、BLP、Sinkhorn、Brenier、识别集合..."
            aria-label="搜索课程内容"
            className="w-full bg-transparent text-sm text-[var(--ocw-ink)] placeholder:text-[var(--ocw-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ocw-muted)] hover:bg-[var(--ocw-surface)] hover:text-[var(--ocw-ink)]"
            aria-label="关闭搜索"
          >
            <X className="h-4 w-4" />
          </button>
        </form>

        <div className="max-h-[58vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[var(--ocw-muted)]">
              未找到匹配条目，请尝试更换关键词（例如「BLP」「Brenier」「Sinkhorn」「识别」）。
            </div>
          ) : (
            <ul role="listbox" aria-label="搜索结果" className="m-0 list-none space-y-0.5 p-0">
              {filtered.map((item, idx) => {
                const isAct = idx === activeIdx;
                return (
                  <li key={`${item.href}-${idx}`} role="option" aria-selected={isAct}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => choose(item)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                        isAct
                          ? 'bg-[var(--ocw-surface)] text-[var(--ocw-slate)]'
                          : 'text-[var(--ocw-ink)] hover:bg-[var(--ocw-surface)]/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="shrink-0 font-mono-tab text-xs font-semibold text-[var(--ocw-teal)]">
                            {item.badge}
                          </span>
                          <span className="truncate font-medium">{item.title}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[var(--ocw-muted)]">
                          <BookOpen className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {item.courseTitle ? `${item.courseTitle} · ` : ''}
                            {item.chapterTitle || item.title}
                          </span>
                        </div>
                      </div>
                      <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-[var(--ocw-muted)]">
                        <span>{kindLabel(item.kind)}</span>
                        {isAct && <CornerDownLeft className="h-3 w-3" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
