import { ArrowLeft, ArrowUpRight, BookOpen, Code2, FileText } from 'lucide-react';
import { SenciumMark } from './components/SenciumMark';

const TEXTBOOKS = [
  {
    id: 'structural',
    badge: '上下两册 · 27 章 · 第三版修订中',
    title: '结构估计导论',
    en: 'Introduction to Structural Estimation',
    cover: '/assets/structural-cover.webp',
    summary:
      '系统讲授离散选择、动态规划、博弈均衡、市场设计与反事实模拟，配套完整的 Python 与 Julia 可复现程序。',
    stack: ['Python', 'Julia', '27 Chapters', 'Slides & Code'],
    url: 'https://senecon-see.sencium.org/',
    action: '打开教材主页',
  },
  {
    id: 'optimal-transport',
    badge: '三卷本 · 25 章 · 讲义建设中',
    title: '最优运输理论',
    en: 'Optimal Transport in Economics',
    cover: '/assets/transport-set.webp',
    summary:
      '从 Monge-Kantorovich 对偶、循环单调性与 Wasserstein 几何出发，衔接稳定匹配、享乐价格与计量识别。',
    stack: ['数理基础', '微观经济基础', '经济学应用', '25 Chapters'],
    url: 'https://senecon-ote.sencium.org/',
    action: '查看三卷本',
  },
];

const COMPANION_NOTES = [
  {
    tag: '结构估计配套',
    date: '2026-06-04',
    title: '利用 AI 为结构估计提速',
    summary:
      '结合神经网络摊销推断与近似计算，压缩高维动态结构模型在参数估计与反事实模拟中的求解成本。',
    course: '《结构估计导论》延伸阅读',
  },
  {
    tag: '最优运输配套',
    date: '2026-07-17',
    title: '经济学中的最优运输理论导读',
    summary:
      '不依赖繁复测度论细节，直击“给定双侧边际分布如何构造影子价格与最优匹配”的直觉与识别边界。',
    course: '《最优运输理论》导论读本',
  },
  {
    tag: '新教材筹备',
    date: '2026-11-29',
    title: '健康经济学教材与《如此健康三十年》教学大纲',
    summary:
      '以不确定性、医生代理、保险市场与医疗 AI 为主线，打通临床医学事实与经验健康经济学实证案例。',
    course: '《健康经济学教材》（筹备中）',
  },
];

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-[#141413]">
      {/* Unified SenEcon Header */}
      <header className="sticky top-0 z-30 bg-[#FAF9F5]/90 backdrop-blur-md border-b border-[#141413]/10">
        <div className="max-w-[1280px] mx-auto px-6 sm:px-10 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SenciumMark className="h-7 w-7 text-[#141413]" />
            <div className="flex items-baseline gap-2">
              <span className="font-editorial text-[20px] font-bold tracking-tight">申椿学堂</span>
              <span className="font-display-en text-[14px] tracking-[0.22em] uppercase text-[#7A7872] hidden sm:inline">
                SENECON
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#575652]">
            <a href="#textbooks" className="hover:text-[#141413] transition-colors">
              开放教材
            </a>
            <a href="#guides" className="hover:text-[#141413] transition-colors">
              讲义与导读
            </a>
            <a href="#curriculum" className="hover:text-[#141413] transition-colors">
              课程规划
            </a>
          </nav>

          <a
            href="https://sencium.org/"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F0EFEA] hover:bg-[#141413] hover:text-[#FAF9F5] text-[13px] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> 返回申椿主站
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-[1280px] mx-auto px-6 sm:px-10 pt-16 pb-16 border-b border-[#141413]/10">
          <div className="max-w-3xl space-y-5">
            <div className="font-mono-tab text-[12px] tracking-[0.18em] uppercase text-[#C96442]">
              SENECON · Sencium Academy
            </div>
            <h1 className="font-editorial text-[38px] sm:text-[54px] font-bold leading-[1.18] tracking-[-0.02em]">
              申椿学堂
            </h1>
            <p className="text-[16px] sm:text-[17px] leading-[1.82] text-[#575652]">
              统一承接申椿（Sencium）体系下的开放教材、课堂讲义（Slides）与可复现计算讲稿——把结构估计、最优运输与健康经济学的教学材料放进同一座安静的书房。
            </p>
          </div>
        </section>

        {/* Textbooks */}
        <section id="textbooks" className="bg-[#0B0F14] text-[#EDECE7] py-20">
          <div className="max-w-[1280px] mx-auto px-6 sm:px-10 space-y-12">
            <div className="space-y-2">
              <div className="font-mono-tab text-[12px] tracking-[0.18em] uppercase text-[#C96442]">
                OPEN TEXTBOOKS
              </div>
              <h2 className="font-editorial text-[32px] font-bold">旗舰开放教材</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {TEXTBOOKS.map((book) => (
                <article
                  key={book.id}
                  className="rounded-2xl bg-[#121821] border border-white/10 p-7 sm:p-8 flex flex-col justify-between gap-8"
                >
                  <div className="flex flex-col sm:flex-row gap-6 items-start">
                    <div className="w-40 shrink-0 rounded-xl overflow-hidden border border-white/10 shadow-2xl bg-[#08131E]">
                      <img src={book.cover} alt={book.title} className="w-full h-auto block" />
                    </div>
                    <div className="space-y-3">
                      <div className="font-mono-tab text-[11px] uppercase tracking-[0.14em] text-[#C96442]">
                        {book.badge}
                      </div>
                      <h3 className="font-editorial text-[26px] font-bold">{book.title}</h3>
                      <div className="font-display-en text-[13px] tracking-[0.14em] uppercase text-[#9E9B93]">
                        {book.en}
                      </div>
                      <p className="text-[14px] leading-[1.78] text-[#B8B4AA]">{book.summary}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
                    <div className="flex flex-wrap gap-2">
                      {book.stack.map((tag) => (
                        <span
                          key={tag}
                          className="font-mono-tab text-[11px] px-2.5 py-1 rounded-full border border-white/12 text-[#B8B4AA]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <a
                      href={book.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#EDECE7] text-[#0B0F14] text-[13px] font-medium hover:bg-white transition-colors"
                    >
                      {book.action} <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Companion Guides & Lecture Roadmap */}
        <section id="guides" className="max-w-[1280px] mx-auto px-6 sm:px-10 py-20 border-b border-[#141413]/10">
          <div className="max-w-2xl mb-10 space-y-2">
            <div className="font-mono-tab text-[12px] tracking-[0.18em] uppercase text-[#C96442]">
              LECTURE NOTES &amp; GUIDES
            </div>
            <h2 className="font-editorial text-[32px] font-bold">配套导读与讲义序列</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {COMPANION_NOTES.map((note) => (
              <div
                key={note.title}
                className="rounded-2xl bg-[#F0EFEA] border border-[#141413]/10 p-7 space-y-3"
              >
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-mono-tab text-[#C96442]">{note.tag}</span>
                  <span className="font-mono-tab text-[#7A7872]">{note.date}</span>
                </div>
                <h3 className="font-editorial text-[20px] font-bold leading-snug">{note.title}</h3>
                <p className="text-[14px] leading-[1.78] text-[#575652]">{note.summary}</p>
                <div className="pt-2 text-[12px] text-[#7A7872] font-medium">{note.course}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Curriculum Modules */}
        <section id="curriculum" className="max-w-[1280px] mx-auto px-6 sm:px-10 py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: BookOpen,
                title: '教材正文与 PDF',
                desc: '保持排版一致的 LaTeX 电子书与分卷章节下载，便于精读与打印批注。',
              },
              {
                icon: FileText,
                title: '课堂 Slides 讲义',
                desc: '面向高年级本科与研究生课堂的 Beamer / 网页讲义，逐章梳理直觉与定理。',
              },
              {
                icon: Code2,
                title: 'Python & Julia 代码',
                desc: '随书算法、数值求解与实证估计脚本，确保理论推导与数值实验直接对应。',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#141413]/10 bg-white/60 p-7 space-y-3"
                >
                  <Icon className="w-5 h-5 text-[#C96442]" />
                  <h3 className="font-editorial text-[20px] font-bold">{item.title}</h3>
                  <p className="text-[14px] leading-[1.75] text-[#575652]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="bg-[#0B0F14] text-[#EDECE7] border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-6 sm:px-10 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[13px] text-[#9E9B93]">
          <div className="flex items-center gap-2.5">
            <SenciumMark className="h-5 w-5 text-[#EDECE7]" />
            <span>申椿学堂 SenEcon · Sencium Academy</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="https://sencium.org/" className="hover:text-[#EDECE7] transition-colors">
              申椿主站 (sencium.org)
            </a>
            <a href="https://healthecon.sencium.org/" className="hover:text-[#EDECE7] transition-colors">
              健康经济学
            </a>
            <a href="https://ume.sencium.org/" className="hover:text-[#EDECE7] transition-colors">
              理解现代经济学
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
