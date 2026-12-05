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
      <section className="max-w-3xl border-b border-[var(--ocw-border)] pb-12">
        <h1 className="font-editorial text-4xl font-semibold tracking-tight text-[var(--ocw-ink)] sm:text-5xl">
          申椿学堂
        </h1>
        <p className="mt-2 font-display-en text-xl italic text-[var(--ocw-muted)] sm:text-2xl">
          Sencium Open Courseware
        </p>
        <p className="mt-5 text-[1.05rem] leading-[1.85] text-[var(--ocw-ink-soft)]">
          整理并公开部分经济学课程讲义、读书笔记与配套代码，供日常自学与交流参考。
        </p>
      </section>

      {/* Course 1: Structural Estimation */}
      <section className="border-b border-[var(--ocw-border)] py-14" aria-labelledby="se-course-title">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.9fr] lg:items-start">
          <div>
            <h2
              id="se-course-title"
              className="font-editorial text-3xl font-semibold text-[var(--ocw-ink)] sm:text-[2.2rem]"
            >
              结构估计导论
            </h2>
            <p className="mt-1 font-display-en text-lg italic text-[var(--ocw-muted)]">
              Introduction to Structural Estimation
            </p>

            <p className="mt-5 leading-[1.85] text-[var(--ocw-ink-soft)]">
              讨论如何将经济理论转化为可估计、可做反事实分析的实证模型。前半部分介绍识别、估计、数值计算、统计推断与离散动态选择；后半部分结合产业组织、劳动、公共经济以及宏观与贸易文献展开具体应用。
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="/courses/structural-estimation/ch01"
                onClick={(e) => handleLink(e, '/courses/structural-estimation/ch01')}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--ocw-slate)] px-5 py-2.5 text-sm font-medium text-white no-underline hover:opacity-90"
              >
                <BookOpen className="h-4 w-4" />
                <span>开始阅读</span>
              </a>
              <a
                href="/courses/structural-estimation"
                onClick={(e) => handleLink(e, '/courses/structural-estimation')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ocw-border-strong)] bg-[var(--ocw-surface-raised)] px-4 py-2.5 text-sm font-medium text-[var(--ocw-ink)] no-underline hover:bg-[var(--ocw-surface)]"
              >
                <span>课程目录</span>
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
                  <span>PDF 讲义</span>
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
                  <span>配套代码</span>
                </a>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/55 p-6">
            <h3 className="m-0 text-sm font-semibold text-[var(--ocw-slate)]">目录概览</h3>
            <ul className="m-0 mt-4 list-none space-y-3 p-0 text-sm">
              {[
                { label: '概念框架', note: '识别、估计、计算与推断', to: '/courses/structural-estimation/ch01' },
                { label: '选择理论', note: '离散选择、自选择与动态规划', to: '/courses/structural-estimation/ch07' },
                { label: '产业组织', note: '需求、定价、拍卖与动态博弈', to: '/courses/structural-estimation/ch12' },
                { label: '劳动与公共经济', note: '人力资本、搜寻、税收与医疗', to: '/courses/structural-estimation/ch17' },
                { label: '宏观与贸易', note: '动态一般均衡、异质主体与贸易', to: '/courses/structural-estimation/ch25' },
                { label: '附录', note: '数学预备、编程与阅读路线', to: '/courses/structural-estimation/app-a' },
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
                    <span className="shrink-0 text-xs text-[var(--ocw-muted)]">
                      {row.note}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Course 2: Optimal Transport Theory */}
      <section className="border-b border-[var(--ocw-border)] py-14" aria-labelledby="ot-course-title">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.9fr] lg:items-start">
          <div>
            <h2
              id="ot-course-title"
              className="font-editorial text-3xl font-semibold text-[var(--ocw-ink)] sm:text-[2.2rem]"
            >
              最优运输理论
            </h2>
            <p className="mt-1 font-display-en text-lg italic text-[var(--ocw-muted)]">
              Optimal Transport Theory
            </p>

            <p className="mt-5 leading-[1.85] text-[var(--ocw-ink-soft)]">
              从有限线性规划、Kantorovich 对偶、Brenier 映射与 Wasserstein 几何出发，连接双边匹配、享乐均衡、多维筛选等微观理论，以及向量分位数、逆最优运输、分布宏观与空间均衡等应用主题，附课后练习与 Python 算例。
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="/courses/optimal-transport/ch01"
                onClick={(e) => handleLink(e, '/courses/optimal-transport/ch01')}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--ocw-teal)] px-5 py-2.5 text-sm font-medium text-white no-underline hover:opacity-90"
              >
                <BookOpen className="h-4 w-4" />
                <span>开始阅读</span>
              </a>
              <a
                href="/courses/optimal-transport"
                onClick={(e) => handleLink(e, '/courses/optimal-transport')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ocw-border-strong)] bg-[var(--ocw-surface-raised)] px-4 py-2.5 text-sm font-medium text-[var(--ocw-ink)] no-underline hover:bg-[var(--ocw-surface)]"
              >
                <span>课程目录</span>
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
                  <span>PDF 讲义</span>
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
                  <span>配套代码</span>
                </a>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/55 p-6">
            <h3 className="m-0 text-sm font-semibold text-[var(--ocw-teal)]">目录概览</h3>
            <ul className="m-0 mt-4 list-none space-y-3 p-0 text-sm">
              {[
                { label: '序言', note: '问题脉络与记号约定', to: '/courses/optimal-transport/preface' },
                { label: '数理基础', note: '对偶、Brenier 映射、梯度流与算法', to: '/courses/optimal-transport/ch01' },
                { label: '微观经济基础', note: '配置、匹配、享乐均衡与机制设计', to: '/courses/optimal-transport/ch10' },
                { label: '经济学应用', note: '统计运输、逆问题、宏观、空间与金融', to: '/courses/optimal-transport/ch18' },
                { label: '附录', note: '凸分析、紧性、核与随机分析', to: '/courses/optimal-transport/app-a' },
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
                    <span className="shrink-0 text-xs text-[var(--ocw-muted)]">
                      {row.note}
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
          相关阅读笔记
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
              围绕健康需求、医疗保险契约选择、医院竞争与医疗供给激励整理的专题阅读笔记。
            </p>
            <div className="mt-5">
              <a
                href="https://healthecon.sencium.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ocw-teal)] no-underline hover:underline"
              >
                <span>查看笔记</span>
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
              结合现代经济学经典文献原典，梳理一般均衡、契约制度、增长与实证方法的发展脉络。
            </p>
            <div className="mt-5">
              <a
                href="https://ume.sencium.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ocw-teal)] no-underline hover:underline"
              >
                <span>查看笔记</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
