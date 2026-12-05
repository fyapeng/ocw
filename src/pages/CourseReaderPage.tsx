import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  ChevronsDownUp,
  FileDown,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import { CodeWorkbench } from '../components/CodeWorkbench';
import { RefHoverCard } from '../components/RefHoverCard';
import { fetchChapter, useManifest, useProgress } from '../hooks/useCourseData';
import type { ChapterData } from '../types/ocw';

interface CourseReaderPageProps {
  chapterId: string;
  unitId?: string;
  hash?: string;
  lectureMode: boolean;
  onToggleLectureMode: () => void;
  mobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  onNavigate: (to: string) => void;
  onChapterMetaChange?: (meta: { title: string; pdfUrl: string }) => void;
}

export function CourseReaderPage({
  chapterId,
  unitId,
  hash,
  lectureMode,
  onToggleLectureMode,
  mobileDrawerOpen,
  onCloseMobileDrawer,
  onNavigate,
  onChapterMetaChange,
}: CourseReaderPageProps) {
  const { manifest } = useManifest();
  const { isDone, toggleDone, markDone } = useProgress();

  const [chapter, setChapter] = useState<ChapterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [proofCount, setProofCount] = useState(0);
  const [proofsExpanded, setProofsExpanded] = useState(false);

  const articleRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLDialogElement | null>(null);
  const activeNavRef = useRef<HTMLAnchorElement | null>(null);

  // Load chapter JSON
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError(null);
    fetchChapter(chapterId)
      .then((data) => {
        if (!alive) return;
        setChapter(data);
        setLoading(false);
        onChapterMetaChange?.({ title: data.fullTitle, pdfUrl: data.pdfUrl });
      })
      .catch((err) => {
        if (!alive) return;
        setLoadError(String(err));
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [chapterId, onChapterMetaChange]);

  const activeUnit = useMemo(() => {
    if (!chapter) return null;
    if (unitId) {
      return chapter.units.find((u) => u.id === unitId) || chapter.units[0] || null;
    }
    return chapter.units[0] || null;
  }, [chapter, unitId]);

  // Flat sequential unit list across the entire textbook
  const flatSequence = useMemo(() => {
    if (!manifest) return [];
    const list: Array<{
      chapterId: string;
      chapterLabel: string;
      chapterTitle: string;
      unitId: string;
      unitNumber: string;
      unitTitle: string;
    }> = [];
    for (const ch of manifest.chapters) {
      for (const u of ch.units) {
        list.push({
          chapterId: ch.id,
          chapterLabel: ch.numberLabel,
          chapterTitle: ch.title,
          unitId: u.id,
          unitNumber: u.number,
          unitTitle: u.title,
        });
      }
    }
    return list;
  }, [manifest]);

  const { prevItem, nextItem } = useMemo(() => {
    if (!activeUnit || flatSequence.length === 0) return { prevItem: null, nextItem: null };
    const idx = flatSequence.findIndex(
      (x) => x.chapterId === chapterId && x.unitId === activeUnit.id
    );
    if (idx === -1) return { prevItem: null, nextItem: null };
    return {
      prevItem: idx > 0 ? flatSequence[idx - 1] : null,
      nextItem: idx + 1 < flatSequence.length ? flatSequence[idx + 1] : null,
    };
  }, [flatSequence, chapterId, activeUnit]);

  // Handle scroll on unit/hash change + count proofs inside rendered article
  useEffect(() => {
    if (!chapter || !activeUnit) return;
    setProofsExpanded(false);

    const frame = window.requestAnimationFrame(() => {
      const container = articleRef.current;
      if (container) {
        const proofs = container.querySelectorAll('details.ocw-proof');
        setProofCount(proofs.length);
      }
      if (hash) {
        const targetId = hash.replace(/^#/, '');
        const target = document.getElementById(targetId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [chapter, activeUnit, hash]);

  // Keep active unit visible inside horizontal switcher bar
  useEffect(() => {
    activeNavRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeUnit?.id]);

  // Mobile native <dialog> drawer sync
  useEffect(() => {
    const dlg = drawerRef.current;
    if (!dlg) return;
    if (mobileDrawerOpen && !dlg.open) {
      dlg.showModal();
    } else if (!mobileDrawerOpen && dlg.open) {
      dlg.close();
    }
  }, [mobileDrawerOpen]);

  // Light dismiss fallback for drawer dialog
  useEffect(() => {
    const dlg = drawerRef.current;
    if (!dlg) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let down = false;
    const onDown = (e: PointerEvent) => {
      down = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (down && outside(e)) dlg.close();
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Intercept internal cross-ref & anchor clicks inside rendered HTML
  const handleArticleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const anchor = (e.target as HTMLElement | null)?.closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href) return;
    if (href.startsWith('/')) {
      e.preventDefault();
      onNavigate(href);
    } else if (href.startsWith('#')) {
      e.preventDefault();
      const target = document.getElementById(href.slice(1));
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', href);
    }
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onCloseMobileDrawer();
    onNavigate(to);
  };

  const toggleAllProofs = () => {
    const container = articleRef.current;
    if (!container) return;
    const next = !proofsExpanded;
    container.querySelectorAll<HTMLDetailsElement>('details.ocw-proof').forEach((d) => {
      d.open = next;
    });
    setProofsExpanded(next);
  };

  const chapterMap = useMemo(() => {
    if (!manifest) return new Map();
    return new Map(manifest.chapters.map((c) => [c.id, c]));
  }, [manifest]);

  const sidebarContent = manifest ? (
    <nav aria-label="教材章节导航" className="space-y-6 text-sm">
      {manifest.parts.map((part) => (
        <div key={part.id}>
          <div className="mb-2 px-2 text-xs font-semibold text-[var(--ocw-muted)]">
            {part.title}
          </div>
          <ul className="m-0 list-none space-y-0.5 p-0">
            {part.chapters.map((cid) => {
              const chMeta = chapterMap.get(cid);
              if (!chMeta) return null;
              const isCurrentChapter = cid === chapterId;
              const allDone =
                chMeta.units.length > 0 &&
                chMeta.units.every((u: { id: string }) => isDone(cid, u.id));

              return (
                <li key={cid}>
                  <a
                    href={`/courses/structural-estimation/${cid}`}
                    onClick={(e) => handleNavClick(e, `/courses/structural-estimation/${cid}`)}
                    className={`flex items-baseline justify-between gap-2 rounded-md px-2.5 py-1.5 no-underline transition-colors ${
                      isCurrentChapter
                        ? 'bg-[var(--ocw-surface)] font-semibold text-[var(--ocw-slate)]'
                        : 'text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-surface)]/60 hover:text-[var(--ocw-ink)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="shrink-0 font-mono-tab text-[11px] text-[var(--ocw-muted)]">
                        {chMeta.shortLabel}
                      </span>
                      <span className="truncate">{chMeta.title}</span>
                    </span>
                    {allDone && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ocw-teal)]" />}
                  </a>

                  {isCurrentChapter && (
                    <ul className="mt-1 mb-2 ml-4 list-none space-y-0.5 border-l border-[var(--ocw-border)] pl-2.5">
                      {chMeta.units.map(
                        (u: {
                          id: string;
                          number: string;
                          title: string;
                          isAdvanced: boolean;
                        }) => {
                          const active = activeUnit?.id === u.id;
                          const done = isDone(cid, u.id);
                          return (
                            <li key={u.id}>
                              <a
                                href={`/courses/structural-estimation/${cid}/${u.id}`}
                                onClick={(e) =>
                                  handleNavClick(e, `/courses/structural-estimation/${cid}/${u.id}`)
                                }
                                className={`flex items-baseline justify-between gap-1.5 rounded px-2 py-1 text-[0.81rem] no-underline transition-colors ${
                                  active
                                    ? 'bg-[var(--ocw-slate)]/10 font-medium text-[var(--ocw-slate)]'
                                    : 'text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]'
                                }`}
                              >
                                <span className="truncate">
                                  {u.number ? `${u.number} ` : ''}
                                  {u.title}
                                  {u.isAdvanced ? ' ★' : ''}
                                </span>
                                {done && <Check className="h-3 w-3 shrink-0 text-[var(--ocw-teal)]" />}
                              </a>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  ) : null;

  const isCurrentDone = activeUnit ? isDone(chapterId, activeUnit.id) : false;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
      {/* Mobile Left Drawer Dialog */}
      <dialog
        ref={drawerRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="ocw-mobile-tree-title"
        onClose={onCloseMobileDrawer}
        className="m-0 h-full max-h-full w-[min(340px,88vw)] border-r border-[var(--ocw-border)] bg-[var(--ocw-paper)] p-0 text-[var(--ocw-ink)] shadow-xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-[var(--ocw-border)] px-4 py-3">
            <h2 id="ocw-mobile-tree-title" className="m-0 text-sm font-semibold text-[var(--ocw-slate)]">
              课程目录
            </h2>
            <button
              type="button"
              onClick={() => drawerRef.current?.close()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ocw-muted)] hover:bg-[var(--ocw-surface)]"
              aria-label="关闭目录"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3">{sidebarContent}</div>
        </div>
      </dialog>

      <div
        className={`grid gap-8 py-8 ${
          lectureMode
            ? 'grid-cols-1'
            : 'lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_220px]'
        }`}
      >
        {/* Left Fixed Curriculum Sidebar */}
        {!lectureMode && (
          <aside className="hidden lg:block">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2">
              {sidebarContent}
            </div>
          </aside>
        )}

        {/* Center Reading Column */}
        <main className={`min-w-0 ${lectureMode ? 'mx-auto w-full max-w-[820px]' : ''}`}>
          {loading && !chapter ? (
            <div className="py-16 text-sm text-[var(--ocw-muted)]">正在载入章节正文...</div>
          ) : loadError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800">
              章节载入失败：{loadError}
            </div>
          ) : chapter && activeUnit ? (
            <>
              {/* Breadcrumb */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ocw-muted)]">
                <a
                  href="/courses/structural-estimation"
                  onClick={(e) => handleNavClick(e, '/courses/structural-estimation')}
                  className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]"
                >
                  {chapter.partTitle}
                </a>
                <ChevronRight className="h-3.5 w-3.5" />
                <a
                  href={`/courses/structural-estimation/${chapter.id}`}
                  onClick={(e) => handleNavClick(e, `/courses/structural-estimation/${chapter.id}`)}
                  className="text-[var(--ocw-slate)] no-underline hover:underline"
                >
                  {chapter.fullTitle}
                </a>
              </div>

              {/* Chapter / Section Title */}
              <div className="mt-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {activeUnit.number && (
                    <span className="font-mono-tab text-sm font-semibold text-[var(--ocw-teal)]">
                      {activeUnit.number}
                    </span>
                  )}
                  <h1 className="m-0 font-editorial text-2xl font-semibold text-[var(--ocw-ink)] sm:text-[1.95rem]">
                    {activeUnit.id === 'overview' ? chapter.fullTitle : activeUnit.title}
                  </h1>
                  {activeUnit.isAdvanced && (
                    <span className="rounded border border-[var(--ocw-ochre)]/40 bg-[var(--ocw-ochre)]/10 px-2 py-0.5 text-xs font-medium text-[var(--ocw-ochre)]">
                      ★ 进阶选读
                    </span>
                  )}
                </div>
              </div>

              {/* Horizontal Section Pills inside current chapter */}
              <div className="mt-5 border-b border-[var(--ocw-border)] pb-3">
                <div
                  className="ocw-unit-scroller flex items-center gap-1.5 overflow-x-auto"
                  role="navigation"
                  aria-label="本章小节切换"
                >
                  {chapter.units.map((u) => {
                    const isAct = u.id === activeUnit.id;
                    return (
                      <a
                        key={u.id}
                        ref={isAct ? activeNavRef : undefined}
                        href={`/courses/structural-estimation/${chapter.id}/${u.id}`}
                        onClick={(e) =>
                          handleNavClick(e, `/courses/structural-estimation/${chapter.id}/${u.id}`)
                        }
                        className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium no-underline transition-colors ${
                          isAct
                            ? 'bg-[var(--ocw-slate)] text-white'
                            : 'bg-[var(--ocw-surface)]/65 text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-surface)] hover:text-[var(--ocw-ink)]'
                        }`}
                      >
                        {u.number ? `${u.number} ` : ''}
                        {u.title}
                        {u.isAdvanced ? ' ★' : ''}
                      </a>
                    );
                  })}
                </div>
              </div>

              {/* Compact Utility Actions Bar when proofs exist or on mobile */}
              {(proofCount > 0 || lectureMode) && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    {proofCount > 0 && (
                      <button
                        type="button"
                        onClick={toggleAllProofs}
                        className="inline-flex items-center gap-1.5 rounded border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] px-2.5 py-1 text-[var(--ocw-slate)] hover:bg-[var(--ocw-surface)]"
                      >
                        <ChevronsDownUp className="h-3.5 w-3.5" />
                        <span>
                          {proofsExpanded ? `收起全部证明 (${proofCount})` : `展开全部证明 (${proofCount})`}
                        </span>
                      </button>
                    )}
                  </div>
                  {lectureMode && (
                    <button
                      type="button"
                      onClick={onToggleLectureMode}
                      className="inline-flex items-center gap-1.5 rounded border border-[var(--ocw-border)] px-2.5 py-1 text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>退出讲授视图</span>
                    </button>
                  )}
                </div>
              )}

              {/* Overview Callouts: Learning Objectives, Prerequisites, Reading Guide */}
              {activeUnit.id === 'overview' &&
                (chapter.objectives.length > 0 ||
                  chapter.prerequisitesHtml ||
                  chapter.readingGuideHtml) && (
                  <section className="mt-6 space-y-4">
                    {chapter.objectives.length > 0 && (
                      <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/55 p-5">
                        <h2 className="m-0 text-sm font-semibold text-[var(--ocw-slate)]">
                          学习目标
                        </h2>
                        <ul className="mt-3 mb-0 list-disc space-y-1.5 pl-5 text-[0.95rem] leading-[1.75] text-[var(--ocw-ink-soft)]">
                          {chapter.objectives.map((obj, idx) => (
                            <li key={idx} dangerouslySetInnerHTML={{ __html: obj }} />
                          ))}
                        </ul>
                      </div>
                    )}

                    {(chapter.prerequisitesHtml || chapter.readingGuideHtml) && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        {chapter.prerequisitesHtml && (
                          <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] p-4">
                            <h2 className="m-0 text-xs font-semibold text-[var(--ocw-teal)]">
                              前置知识
                            </h2>
                            <p
                              className="mt-2 mb-0 text-sm leading-[1.75] text-[var(--ocw-ink-soft)]"
                              dangerouslySetInnerHTML={{ __html: chapter.prerequisitesHtml }}
                            />
                          </div>
                        )}
                        {chapter.readingGuideHtml && (
                          <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] p-4">
                            <h2 className="m-0 text-xs font-semibold text-[var(--ocw-ochre)]">
                              阅读路线
                            </h2>
                            <p
                              className="mt-2 mb-0 text-sm leading-[1.75] text-[var(--ocw-ink-soft)]"
                              dangerouslySetInnerHTML={{ __html: chapter.readingGuideHtml }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}

              {/* Main Rendered Textbook HTML */}
              <article
                ref={articleRef}
                onClick={handleArticleClick}
                className={`ocw-prose mt-7 ${lectureMode ? 'ocw-prose--lecture' : ''}`}
                dangerouslySetInnerHTML={{ __html: activeUnit.html }}
              />

              {/* Hover preview card tethered to .ocw-ref anchors inside articleRef */}
              <RefHoverCard containerRef={articleRef} />

              {/* Interactive Python / Julia Code Workbench inside the Code unit */}
              {activeUnit.kind === 'code' && (
                <CodeWorkbench python={chapter.labs.python} julia={chapter.labs.julia} />
              )}

              {/* Bottom Completion & Prev / Next Unit Navigation */}
              <footer className="mt-14 border-t border-[var(--ocw-border)] pt-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleDone(chapter.id, activeUnit.id)}
                    aria-pressed={isCurrentDone}
                    className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      isCurrentDone
                        ? 'border-[var(--ocw-teal)] bg-[var(--ocw-teal)]/10 text-[var(--ocw-teal)]'
                        : 'border-[var(--ocw-border-strong)] bg-[var(--ocw-surface-raised)] text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-surface)]'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    <span>{isCurrentDone ? '已标记阅读完成' : '标记本节已读'}</span>
                  </button>

                  <a
                    href={chapter.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)] hover:underline"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span>下载本章排版 PDF（{chapter.numberLabel}）</span>
                  </a>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {prevItem ? (
                    <a
                      href={`/courses/structural-estimation/${prevItem.chapterId}/${prevItem.unitId}`}
                      onClick={(e) =>
                        handleNavClick(
                          e,
                          `/courses/structural-estimation/${prevItem.chapterId}/${prevItem.unitId}`
                        )
                      }
                      className="group flex flex-col rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] p-4 no-underline transition-colors hover:border-[var(--ocw-slate)]"
                    >
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--ocw-muted)]">
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>上一节</span>
                      </span>
                      <span className="mt-1.5 font-medium text-[var(--ocw-ink)] group-hover:text-[var(--ocw-slate)]">
                        {prevItem.unitNumber ? `${prevItem.unitNumber} ` : ''}
                        {prevItem.unitTitle}
                      </span>
                      {prevItem.chapterId !== chapterId && (
                        <span className="mt-0.5 text-xs text-[var(--ocw-muted)]">
                          {prevItem.chapterLabel} · {prevItem.chapterTitle}
                        </span>
                      )}
                    </a>
                  ) : (
                    <div />
                  )}

                  {nextItem ? (
                    <a
                      href={`/courses/structural-estimation/${nextItem.chapterId}/${nextItem.unitId}`}
                      onClick={(e) => {
                        markDone(chapter.id, activeUnit.id);
                        handleNavClick(
                          e,
                          `/courses/structural-estimation/${nextItem.chapterId}/${nextItem.unitId}`
                        );
                      }}
                      className="group flex flex-col items-end rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] p-4 text-right no-underline transition-colors hover:border-[var(--ocw-slate)]"
                    >
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--ocw-muted)]">
                        <span>下一节</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                      <span className="mt-1.5 font-medium text-[var(--ocw-ink)] group-hover:text-[var(--ocw-slate)]">
                        {nextItem.unitNumber ? `${nextItem.unitNumber} ` : ''}
                        {nextItem.unitTitle}
                      </span>
                      {nextItem.chapterId !== chapterId && (
                        <span className="mt-0.5 text-xs text-[var(--ocw-muted)]">
                          {nextItem.chapterLabel} · {nextItem.chapterTitle}
                        </span>
                      )}
                    </a>
                  ) : (
                    <div />
                  )}
                </div>
              </footer>
            </>
          ) : null}
        </main>

        {/* Right Contextual Rail */}
        {!lectureMode && (
          <aside className="hidden xl:block">
            <div className="sticky top-20 space-y-6 text-xs">
              {activeUnit && activeUnit.subsections.length > 0 && (
                <div>
                  <div className="mb-2.5 font-semibold text-[var(--ocw-muted)]">本节内容</div>
                  <ul className="m-0 list-none space-y-1.5 border-l border-[var(--ocw-border)] pl-3">
                    {activeUnit.subsections.map((sub) => (
                      <li key={sub.id}>
                        <a
                          href={`#${sub.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            document
                              .getElementById(sub.id)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="block leading-snug text-[var(--ocw-ink-soft)] no-underline hover:text-[var(--ocw-teal)]"
                        >
                          {sub.number ? `${sub.number} ` : ''}
                          {sub.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2 border-t border-[var(--ocw-border)] pt-4">
                <button
                  type="button"
                  onClick={onToggleLectureMode}
                  className="flex w-full items-center gap-2 rounded-md border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] px-3 py-2 text-left text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-surface)]"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[var(--ocw-slate)]" />
                  <span>讲授视图（大字宽栏）</span>
                </button>
                {chapter?.pdfUrl && (
                  <a
                    href={chapter.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center gap-2 rounded-md border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] px-3 py-2 text-[var(--ocw-ink-soft)] no-underline hover:bg-[var(--ocw-surface)]"
                  >
                    <FileDown className="h-3.5 w-3.5 text-[var(--ocw-teal)]" />
                    <span>下载本章 PDF</span>
                  </a>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
