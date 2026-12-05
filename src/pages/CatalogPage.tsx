import { ArrowRight, BookOpen, Code2, FileDown } from 'lucide-react';
import { useManifest } from '../hooks/useCourseData';

interface CatalogPageProps {
  onNavigate: (to: string) => void;
}

export function CatalogPage({ onNavigate }: CatalogPageProps) {
  const { manifest: seManifest } = useManifest('structural-estimation');
  const { manifest: otManifest } = useManifest('optimal-transport');

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  return (
    <main className="mx-auto max-w-[1160px] px-5 py-14 sm:px-8 sm:py-20">
      {/* Editorial Hero */}
      <section className="max-w-3xl border-b border-[var(--ocw-border)] pb-14">
        <h1 className="font-editorial text-4xl font-semibold tracking-tight text-[var(--ocw-ink)] sm:text-5xl">
          申椿学堂
        </h1>
        <p className="mt-5 text-[1.08rem] leading-[1.85] text-[var(--ocw-ink-soft)]">
          面向青年研究者与高年级研究生的经济学开放课程平台。每门课程以完整教材文本为主干，提供严密的数学推导、跨章节命题索引与可复现计算程序。
        </p>
      </section>

      {/* Flagship 1: Structural Estimation */}
      <section className="border-b border-[var(--ocw-border)] py-14" aria-labelledby="se-course-title">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.9fr] lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ocw-muted)]">
              <span className="rounded bg-[var(--ocw-slate)] px-2 py-0.5 font-medium text-white">
                完整开放课程
              </span>
              <span>第三版 {seManifest?.version || 'v3.0.2'}</span>
              <span>两册五部分 · 27 章 · 4 篇附录</span>
            </div>

            <h2
              id="se-course-title"
              className="mt-4 font-editorial text-3xl font-semibold text-[var(--ocw-ink)] sm:text-[2.2rem]"
            >
              结构估计导论
            </h2>
            <p className="mt-1 font-display-en text-lg italic text-[var(--ocw-muted)]">
              Introduction to Structural Estimation
            </p>

            <p className="mt-5 leading-[1.85] text-[var(--ocw-ink-soft)]">
              系统阐述如何把经济理论写成可估计、可反事实求解的结构模型：上册讲授识别、估计、数值计算、推断与离散动态选择；下册进入产业组织、劳动与公共经济、宏观与贸易的前沿研究文献与模型设计。
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="/courses/structural-estimation/ch01"
                onClick={(e) => handleLink(e, '/courses/structural-estimation/ch01')}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--ocw-slate)] px-5 py-2.5 text-sm font-medium text-white no-underline hover:opacity-90"
              >
                <BookOpen className="h-4 w-4" />
                <span>开始阅读第 1 章</span>
              </a>
              <a
                href="/courses/structural-estimation"
                onClick={(e) => handleLink(e, '/courses/structural-estimation')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ocw-border-strong)] bg-[var(--ocw-surface-raised)] px-4 py-2.5 text-sm font-medium text-[var(--ocw-ink)] no-underline hover:bg-[var(--ocw-surface)]"
              >
                <span>课程大纲与选读路线</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              {seManifest?.textbookPdfUrl && (
                <a
                  href={seManifest.textbookPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[var(--ocw-teal)] no-underline hover:underline"
                >
                  <FileDown className="h-4 w-4" />
                  <span>全书 PDF</span>
                </a>
              )}
              {seManifest?.codeZipUrl && (
                <a
                  href={seManifest.codeZipUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)] hover:underline"
                >
                  <Code2 className="h-4 w-4" />
                  <span>配套程序包</span>
                </a>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/55 p-6">
            <h3 className="m-0 text-sm font-semibold text-[var(--ocw-slate)]">全书编排与直达入口</h3>
            <ul className="m-0 mt-4 list-none space-y-3 p-0 text-sm">
              {[
                { label: '第一部分 · 概念框架', range: '第 1–6 章', to: '/courses/structural-estimation/ch01' },
                { label: '第二部分 · 选择理论', range: '第 7–11 章', to: '/courses/structural-estimation/ch07' },
                { label: '第三部分 · 产业组织', range: '第 12–16 章', to: '/courses/structural-estimation/ch12' },
                { label: '第四部分 · 劳动与公共经济', range: '第 17–24 章', to: '/courses/structural-estimation/ch17' },
                { label: '第五部分 · 宏观与贸易', range: '第 25–27 章', to: '/courses/structural-estimation/ch25' },
                { label: '数学、编程、复现与领域路线', range: '附录 A–D', to: '/courses/structural-estimation/app-a' },
              ].map((row) => (
                <li key={row.label} className="border-b border-[var(--ocw-border)] pb-2.5 last:border-b-0 last:pb-0">
                  <a
                    href={row.to}
                    onClick={(e) => handleLink(e, row.to)}
                    className="group flex items-baseline justify-between gap-4 no-underline"
                  >
                    <span className="font-medium text-[var(--ocw-ink)] group-hover:text-[var(--ocw-teal)]">
                      {row.label}
                    </span>
                    <span className="shrink-0 font-mono-tab text-xs text-[var(--ocw-muted)]">
                      {row.range}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Flagship 2: Optimal Transport Theory */}
      <section className="border-b border-[var(--ocw-border)] py-14" aria-labelledby="ot-course-title">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.9fr] lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ocw-muted)]">
              <span className="rounded bg-[var(--ocw-teal)] px-2 py-0.5 font-medium text-white">
                完整开放课程
              </span>
              <span>{otManifest?.version || 'v2.1'}</span>
              <span>三卷 25 章 · 5 篇附录 · 683 道精解习题</span>
            </div>

            <h2
              id="ot-course-title"
              className="mt-4 font-editorial text-3xl font-semibold text-[var(--ocw-ink)] sm:text-[2.2rem]"
            >
              最优运输理论
            </h2>
            <p className="mt-1 font-display-en text-lg italic text-[var(--ocw-muted)]">
              Optimal Transport Theory
            </p>

            <p className="mt-5 leading-[1.85] text-[var(--ocw-ink-soft)]">
              从有限运输表、Kantorovich 对偶、Brenier 理论与 Wasserstein 几何出发，经由微观资源配置、双边匹配、享乐市场与多维筛选，延伸至统计多维秩、逆最优运输估计、分布宏观、空间均衡与模型无关金融，配套完整习题解答与 Python 数值证书。
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="/courses/optimal-transport/ch01"
                onClick={(e) => handleLink(e, '/courses/optimal-transport/ch01')}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--ocw-teal)] px-5 py-2.5 text-sm font-medium text-white no-underline hover:opacity-90"
              >
                <BookOpen className="h-4 w-4" />
                <span>开始阅读第 1 章</span>
              </a>
              <a
                href="/courses/optimal-transport"
                onClick={(e) => handleLink(e, '/courses/optimal-transport')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ocw-border-strong)] bg-[var(--ocw-surface-raised)] px-4 py-2.5 text-sm font-medium text-[var(--ocw-ink)] no-underline hover:bg-[var(--ocw-surface)]"
              >
                <span>三卷大纲与选读路线</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              {otManifest?.textbookPdfUrl && (
                <a
                  href={otManifest.textbookPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[var(--ocw-teal)] no-underline hover:underline"
                >
                  <FileDown className="h-4 w-4" />
                  <span>电子合订 PDF</span>
                </a>
              )}
              {otManifest?.codeZipUrl && (
                <a
                  href={otManifest.codeZipUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)] hover:underline"
                >
                  <Code2 className="h-4 w-4" />
                  <span>数值证书代码包</span>
                </a>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/55 p-6">
            <h3 className="m-0 text-sm font-semibold text-[var(--ocw-teal)]">三卷与附录结构</h3>
            <ul className="m-0 mt-4 list-none space-y-3 p-0 text-sm">
              {[
                { label: '全书序言 · 记号约定与路线', range: '序言', to: '/courses/optimal-transport/preface' },
                { label: '第一卷 · 数理基础', range: '第 1–9 章', to: '/courses/optimal-transport/ch01' },
                { label: '第二卷 · 微观经济基础', range: '第 10–17 章', to: '/courses/optimal-transport/ch10' },
                { label: '第三卷 · 经济学应用', range: '第 18–25 章', to: '/courses/optimal-transport/ch18' },
                { label: '凸几何、紧性、核与随机分析', range: '附录 A–E', to: '/courses/optimal-transport/app-a' },
              ].map((row) => (
                <li key={row.label} className="border-b border-[var(--ocw-border)] pb-2.5 last:border-b-0 last:pb-0">
                  <a
                    href={row.to}
                    onClick={(e) => handleLink(e, row.to)}
                    className="group flex items-baseline justify-between gap-4 no-underline"
                  >
                    <span className="font-medium text-[var(--ocw-ink)] group-hover:text-[var(--ocw-teal)]">
                      {row.label}
                    </span>
                    <span className="shrink-0 font-mono-tab text-xs text-[var(--ocw-muted)]">
                      {row.range}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Companion Topic */}
      <section className="pt-14" aria-labelledby="other-courses-title">
        <h2 id="other-courses-title" className="text-lg font-semibold text-[var(--ocw-ink)]">
          专题讲义与研究观察
        </h2>

        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <article className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] p-6">
            <h3 className="m-0 font-editorial text-xl font-semibold text-[var(--ocw-ink)]">
              健康经济学讲义
            </h3>
            <p className="mt-1 font-display-en text-base italic text-[var(--ocw-muted)]">
              Topics in Health Economics
            </p>
            <p className="mt-3 text-sm leading-[1.8] text-[var(--ocw-ink-soft)]">
              以健康人力资本、医疗保险道德风险与逆向选择、医院市场结构与供给激励为主线，衔接微观实证设计与长期健康福利评价。
            </p>
            <div className="mt-5">
              <a
                href="https://healthecon.sencium.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ocw-teal)] no-underline hover:underline"
              >
                <span>前往健康经济学专题观察</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>

          <article className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] p-6">
            <h3 className="m-0 font-editorial text-xl font-semibold text-[var(--ocw-ink)]">
              理解现代经济学
            </h3>
            <p className="mt-1 font-display-en text-base italic text-[var(--ocw-muted)]">
              Understanding Modern Economics
            </p>
            <p className="mt-3 text-sm leading-[1.8] text-[var(--ocw-ink-soft)]">
              围绕现代经济学经典文献原典与理论思想演进，梳理一般均衡、契约制度、增长与微观方法论的共同基础。
            </p>
            <div className="mt-5">
              <a
                href="https://ume.sencium.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ocw-teal)] no-underline hover:underline"
              >
                <span>前往理解现代经济学</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
