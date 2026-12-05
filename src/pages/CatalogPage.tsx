import { ArrowRight, BookOpen, Code2, FileDown } from 'lucide-react';
import { useManifest } from '../hooks/useCourseData';

interface CatalogPageProps {
  onNavigate: (to: string) => void;
}

export function CatalogPage({ onNavigate }: CatalogPageProps) {
  const { manifest } = useManifest();

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  return (
    <main className="mx-auto max-w-[1160px] px-5 py-14 sm:px-8 sm:py-20">
      {/* Editorial Hero */}
      <section className="max-w-3xl pb-14 border-b border-[var(--ocw-border)]">
        <h1 className="font-editorial text-4xl font-semibold tracking-tight text-[var(--ocw-ink)] sm:text-5xl">
          申椿学堂
        </h1>
        <p className="mt-5 text-[1.08rem] leading-[1.85] text-[var(--ocw-ink-soft)]">
          面向青年研究者与高年级研究生的经济学开放课程平台。每门课程以完整教材文本为主干，提供严密的数学推导、跨章节命题索引与可复现的 Python 和 Julia 计算程序。
        </p>
      </section>

      {/* Flagship Course: Introduction to Structural Estimation */}
      <section className="py-14 border-b border-[var(--ocw-border)]" aria-labelledby="flagship-course-title">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.9fr] lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ocw-muted)]">
              <span className="rounded bg-[var(--ocw-slate)] px-2 py-0.5 font-medium text-white">
                完整开放课程
              </span>
              <span>第三版 {manifest?.version || 'v3.0.2'}</span>
              <span>两册五部分 · 27 章 · 4 篇附录</span>
            </div>

            <h2
              id="flagship-course-title"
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
              {manifest?.textbookPdfUrl && (
                <a
                  href={manifest.textbookPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[var(--ocw-teal)] no-underline hover:underline"
                >
                  <FileDown className="h-4 w-4" />
                  <span>全书 PDF</span>
                </a>
              )}
              {manifest?.codeZipUrl && (
                <a
                  href={manifest.codeZipUrl}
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

          {/* Structured 5-part curriculum index */}
          <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/55 p-6">
            <h3 className="m-0 text-sm font-semibold text-[var(--ocw-slate)]">全书编排与直达入口</h3>
            <ul className="mt-4 m-0 list-none space-y-3 p-0 text-sm">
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

      {/* Other Curriculum Courses */}
      <section className="pt-14" aria-labelledby="other-courses-title">
        <h2 id="other-courses-title" className="text-lg font-semibold text-[var(--ocw-ink)]">
          同系列专题讲义
        </h2>

        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <article className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] p-6">
            <h3 className="m-0 font-editorial text-xl font-semibold text-[var(--ocw-ink)]">
              最优运输理论
            </h3>
            <p className="mt-1 font-display-en text-base italic text-[var(--ocw-muted)]">
              Optimal Transport Theory for Economists
            </p>
            <p className="mt-3 text-sm leading-[1.8] text-[var(--ocw-ink-soft)]">
              围绕 Monge–Kantorovich 对偶、Wasserstein 几何、Sinkhorn 熵正则化算法及其在劳动力匹配、多维筛选与非参数识别中的经济应用展开。
            </p>
            <div className="mt-5">
              <a
                href="https://senecon-ote.sencium.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ocw-teal)] no-underline hover:underline"
              >
                <span>查阅三卷讲义与计算实现</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>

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
        </div>
      </section>
    </main>
  );
}
