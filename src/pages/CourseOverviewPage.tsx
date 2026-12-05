import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Code2, FileDown } from 'lucide-react';
import { useManifest, useProgress } from '../hooks/useCourseData';

interface CourseOverviewPageProps {
  courseId: string;
  onNavigate: (to: string) => void;
}

export function CourseOverviewPage({ courseId, onNavigate }: CourseOverviewPageProps) {
  const { manifest, error } = useManifest(courseId);
  const { isDone } = useProgress(courseId);
  const [pathwayId, setPathwayId] = useState('all');

  useEffect(() => {
    setPathwayId('all');
  }, [courseId]);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  const activePathway = useMemo(() => {
    if (!manifest) return null;
    return manifest.pathways.find((p) => p.id === pathwayId) || manifest.pathways[0];
  }, [manifest, pathwayId]);

  const chapterSet = useMemo(() => {
    if (!activePathway) return null;
    return new Set(activePathway.chapters);
  }, [activePathway]);

  const chapterMap = useMemo(() => {
    if (!manifest) return new Map();
    return new Map(manifest.chapters.map((c) => [c.id, c]));
  }, [manifest]);

  if (error) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-16 text-sm text-red-700">
        课程大纲加载失败：{error}
      </main>
    );
  }

  if (!manifest) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-16 text-sm text-[var(--ocw-muted)]">
        正在载入课程目录...
      </main>
    );
  }

  const isOT = courseId === 'optimal-transport';

  return (
    <main className="mx-auto max-w-[1160px] px-5 py-12 sm:px-8 sm:py-16">
      {/* Header block */}
      <section className="border-b border-[var(--ocw-border)] pb-10">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ocw-muted)]">
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]"
          >
            申椿学堂
          </a>
          <span>/</span>
          <span>{manifest.version}</span>
        </div>

        <h1 className="mt-3 font-editorial text-3xl font-semibold text-[var(--ocw-ink)] sm:text-4xl">
          {manifest.title}
        </h1>
        <p className="mt-1 font-display-en text-lg italic text-[var(--ocw-muted)]">
          {manifest.subtitle}
        </p>

        <p className="mt-4 max-w-3xl leading-[1.8] text-[var(--ocw-ink-soft)]">
          {isOT
            ? '全书分为第一卷数理基础（第 1–9 章）、第二卷微观经济基础（第 10–17 章）、第三卷经济学应用（第 18–25 章）及五篇技术附录。每章均包含完整正文、配套精解习题以及可独立核验的 Python 数值证书。'
            : '全书分为上册方法基础（第一、二部分，第 1–11 章）与下册领域专题（第三至五部分，第 12–27 章），并附四篇工具与阅读路线附录。正文所有方程、命题与图表均支持跨章悬停预览，章末程序提供 Python 与 Julia 双语言对照实现。'}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={`/courses/${courseId}/preface`}
            onClick={(e) => handleLink(e, `/courses/${courseId}/preface`)}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--ocw-slate)] px-4 py-2 text-sm font-medium text-white no-underline hover:opacity-90"
          >
            <BookOpen className="h-4 w-4" />
            <span>从{isOT ? '序言' : '前言'}开始</span>
          </a>
          <a
            href={`/courses/${courseId}/ch01`}
            onClick={(e) => handleLink(e, `/courses/${courseId}/ch01`)}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--ocw-border-strong)] bg-[var(--ocw-surface-raised)] px-4 py-2 text-sm font-medium text-[var(--ocw-ink)] no-underline hover:bg-[var(--ocw-surface)]"
          >
            <span>进入第 1 章</span>
          </a>
          <a
            href={manifest.textbookPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ocw-border)] px-3.5 py-2 text-sm text-[var(--ocw-ink-soft)] no-underline hover:bg-[var(--ocw-surface)]"
          >
            <FileDown className="h-4 w-4 text-[var(--ocw-teal)]" />
            <span>{isOT ? '下载电子合订 PDF' : '下载全书 PDF'}</span>
          </a>
          <a
            href={manifest.codeZipUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ocw-border)] px-3.5 py-2 text-sm text-[var(--ocw-ink-soft)] no-underline hover:bg-[var(--ocw-surface)]"
          >
            <Code2 className="h-4 w-4 text-[var(--ocw-ochre)]" />
            <span>配套代码归档 ({manifest.codeVersion})</span>
          </a>
        </div>
      </section>

      {/* Reading Pathways */}
      <section className="border-b border-[var(--ocw-border)] py-8">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="m-0 text-base font-semibold text-[var(--ocw-ink)]">按研究方向筛选章节</h2>
          {activePathway && (
            <p className="m-0 text-sm text-[var(--ocw-muted)]">{activePathway.summary}</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="选读路线">
          {manifest.pathways.map((p) => {
            const active = p.id === pathwayId;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPathwayId(p.id)}
                className={`rounded-md border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-[#143749] bg-[#143749] text-white shadow-xs'
                    : 'border-[var(--ocw-border)] bg-white text-[var(--ocw-ink-soft)] hover:border-[var(--ocw-slate)] hover:text-[var(--ocw-ink)]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Syllabus List by Parts */}
      <section className="space-y-12 py-10">
        {manifest.parts.map((part) => {
          const visibleIds = part.chapters.filter((cid) => !chapterSet || chapterSet.has(cid));
          if (visibleIds.length === 0) return null;

          return (
            <div key={part.id}>
              <div className="mb-4 flex items-baseline justify-between border-b border-[var(--ocw-border-strong)] pb-2">
                <h2 className="m-0 font-editorial text-xl font-semibold text-[var(--ocw-slate)]">
                  {part.title}
                </h2>
                <span className="text-xs text-[var(--ocw-muted)]">{part.volume}</span>
              </div>

              <div className="divide-y divide-[var(--ocw-border)]">
                {visibleIds.map((cid) => {
                  const ch = chapterMap.get(cid);
                  if (!ch) return null;
                  const numberedUnits = ch.units.filter((u: { id: string }) => u.id !== 'overview');
                  const completedUnits = ch.units.filter((u: { id: string }) => isDone(cid, u.id)).length;

                  return (
                    <article key={cid} className="py-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-4">
                        <a
                          href={`/courses/${courseId}/${cid}`}
                          onClick={(e) => handleLink(e, `/courses/${courseId}/${cid}`)}
                          className="group flex items-baseline gap-3 no-underline"
                        >
                          <span className="min-w-[4.5rem] font-mono-tab text-xs font-semibold text-[var(--ocw-teal)]">
                            {ch.numberLabel}
                          </span>
                          <h3 className="m-0 font-editorial text-lg font-semibold text-[var(--ocw-ink)] group-hover:text-[var(--ocw-teal)]">
                            {ch.title}
                          </h3>
                        </a>

                        <div className="flex items-center gap-4 text-xs text-[var(--ocw-muted)]">
                          {completedUnits > 0 && (
                            <span className="inline-flex items-center gap-1 text-[var(--ocw-teal)]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              已读 {completedUnits}/{ch.units.length} 节
                            </span>
                          )}
                          {ch.hasLabs && <span>{isOT ? 'Python / 证书' : 'Python / Julia'}</span>}
                          <a
                            href={ch.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)] hover:underline"
                          >
                            PDF
                          </a>
                        </div>
                      </div>

                      {numberedUnits.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5 pl-0 sm:pl-[5.25rem]">
                          {numberedUnits.map(
                            (u: { id: string; number: string; title: string; isAdvanced: boolean }) => (
                              <a
                                key={u.id}
                                href={`/courses/${courseId}/${cid}/${u.id}`}
                                onClick={(e) =>
                                  handleLink(e, `/courses/${courseId}/${cid}/${u.id}`)
                                }
                                className="inline-flex items-baseline gap-1 rounded border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/45 px-2.5 py-1 text-xs text-[var(--ocw-ink-soft)] no-underline transition-colors hover:border-[var(--ocw-slate)] hover:text-[var(--ocw-slate)]"
                              >
                                {u.number && (
                                  <span className="font-mono-tab text-[11px] text-[var(--ocw-muted)]">
                                    {u.number}
                                  </span>
                                )}
                                <span>{u.title}</span>
                                {u.isAdvanced && (
                                  <span className="text-[var(--ocw-ochre)]" title="进阶内容">
                                    ★
                                  </span>
                                )}
                              </a>
                            )
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
}
