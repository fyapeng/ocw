import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, ChevronDown, Code2, FileText } from 'lucide-react';
import { SenciumMark } from './components/SenciumMark';

const ECOSYSTEM_BAR = [
  { label: '主站', url: 'https://sencium.org/' },
  { label: '生', url: 'https://sheng.sencium.org/' },
  { label: '老', url: 'https://lao.sencium.org/' },
  { label: '病', url: 'https://bing.sencium.org/' },
  { label: '死', url: 'https://si.sencium.org/' },
  { label: '学堂', url: 'https://senecon.sencium.org/', active: true },
  { label: '方法', url: 'https://methods.sencium.org/' },
];

const TEXTBOOKS = [
  {
    id: 'structural',
    badge: '上下两册 · Python & Julia',
    title: '结构估计导论',
    en: 'Introduction to Structural Estimation',
    cover: '/assets/structural-cover.webp',
    summary:
      '系统讲授离散选择、动态规划、博弈均衡、市场设计与反事实模拟，配套完整的 Python 与 Julia 可复现程序。',
    modules: [
      '上册 · 静态离散选择、需求估计（BLP）与生产率识别',
      '下册 · 动态离散选择（Rust / CCP）、动态博弈与市场设计',
      '计算专题 · 数值优化、GMM / MLE、蒙特卡洛与 AI 摊销推断',
    ],
    url: 'https://senecon-see.sencium.org/',
    action: '打开教材主页',
  },
  {
    id: 'optimal-transport',
    badge: '三卷本 · 开放教材',
    title: '最优运输理论',
    en: 'Optimal Transport in Economics',
    cover: '/assets/transport-set.webp',
    summary:
      '从 Monge-Kantorovich 对偶、循环单调性与 Wasserstein 几何出发，衔接稳定匹配、享乐价格与计量识别。',
    modules: [
      '卷一 · 测度运输、Kantorovich 对偶与 Sinkhorn 正则化算法',
      '卷二 · 多维分位数、稳定匹配与多对一/一对一市场均衡',
      '卷三 · 享乐定价模型、特征识别与实证劳动力/婚姻市场应用',
    ],
    url: 'https://senecon-ote.sencium.org/',
    action: '查看三卷本',
  },
];

const COMPANION_NOTES = [
  {
    tag: '结构估计',
    date: '2026-06-04',
    title: '利用 AI 为结构估计提速',
    summary:
      '结合神经网络摊销推断与近似计算，压缩高维动态结构模型在参数估计与反事实模拟中的求解成本。',
    course: '《结构估计导论》延伸讲义',
    url: 'https://methods.sencium.org/',
  },
  {
    tag: '计量方法',
    date: '2026-08-24',
    title: '计量经济学：测度、识别、估计、推断',
    summary:
      '从观测过程、目标量设定到结构与约简式的分工，厘清实证研究真正依赖的假设链条。',
    course: '《实证研究方法》核心讲稿',
    url: 'https://methods.sencium.org/article/2026-08-24-measurement-identification-inference',
  },
  {
    tag: '健康经济学',
    date: '2026-11-29',
    title: '如此健康三十年：健康经济学的发展',
    summary:
      '以不确定性、医生代理、保险市场与医疗 AI 为主线，串联临床医学事实与健康经济学实证文献。',
    course: '《健康经济学教材》教学总纲',
    url: 'https://bing.sencium.org/article/2026-11-29-health-economics-thirty-years',
  },
];

export default function App() {
  const [openBookId, setOpenBookId] = useState<string | null>('structural');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-[#141413]">
      {/* Unified Header */}
      <header className="sticky top-0 z-30 bg-[#FAF9F5]/92 backdrop-blur-md border-b border-[#141413]/10">
        <div className="max-w-[1200px] mx-auto px-6 h-[64px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <SenciumMark className="h-6 w-6 text-[#141413]" />
            <span className="font-editorial text-[18px] font-bold tracking-tight">申椿 · 学堂</span>
          </div>

          <nav className="hidden md:flex items-center gap-1.5 text-[12px]" aria-label="申椿网页群切换">
            {ECOSYSTEM_BAR.map((item) => (
              <a
                key={item.label}
                href={item.url}
                className={`px-2.5 py-1 rounded-full transition-colors ${
                  item.active
                    ? 'bg-[#141413] text-[#FAF9F5] font-semibold'
                    : 'text-[#575652] hover:text-[#141413] hover:bg-black/5'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <a
            href="https://sencium.org/"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/5 hover:bg-[#141413] hover:text-[#FAF9F5] text-[12px] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> 返回主站
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[#141413]/10">
          <div
            className="pointer-events-none absolute -top-24 -right-24 w-[380px] h-[380px] rounded-full blur-3xl opacity-15"
            style={{ background: 'radial-gradient(circle, #C96442 0%, transparent 70%)' }}
          />
          <div className="max-w-[1200px] mx-auto px-6 pt-14 pb-14 relative">
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 font-mono-tab text-[11px] tracking-[0.18em] uppercase text-[#C96442]">
                <span className="w-5 h-[1.5px] bg-[#C96442] inline-block" />
                SENECON · Sencium Academy
              </div>
              <h1 className="font-editorial text-[28px] sm:text-[36px] font-bold leading-[1.3] tracking-[-0.02em] [text-wrap:balance]">
                结构估计、最优运输与现代经济学的开放课堂。
              </h1>
              <p className="text-[15.5px] leading-[1.82] text-[#575652]">
                这里存放开放教材、课堂讲义（Slides）与配套 Python / Julia 可复现代码，按课程与研究问题组织，面向研究生与实证研究者开放阅读。
              </p>
            </div>
          </div>
        </section>

        {/* Textbooks */}
        <section id="textbooks" className="bg-[#0B0F14] text-[#EDECE7] py-18">
          <div className="max-w-[1200px] mx-auto px-6 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <div className="font-mono-tab text-[11px] tracking-[0.18em] uppercase text-[#C96442]">
                  OPEN TEXTBOOKS
                </div>
                <h2 className="font-editorial text-[26px] sm:text-[30px] font-bold">开放教材与课程体系</h2>
              </div>
              <span className="text-[13px] text-[#9E9B93]">点击展开教材目录大纲，或直接进入教材主页</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
              {TEXTBOOKS.map((book) => {
                const isOpen = openBookId === book.id;
                return (
                  <article
                    key={book.id}
                    className="rounded-2xl bg-[#121821] border border-white/10 p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors hover:border-white/20"
                  >
                    <div className="flex flex-col sm:flex-row gap-6 items-start">
                      <div className="w-36 shrink-0 rounded-xl overflow-hidden border border-white/10 shadow-2xl bg-[#08131E]">
                        <img src={book.cover} alt={book.title} className="w-full h-auto block" />
                      </div>
                      <div className="space-y-2.5">
                        <div className="font-mono-tab text-[11px] tracking-[0.12em] text-[#C96442]">
                          {book.badge}
                        </div>
                        <h3 className="font-editorial text-[24px] font-bold">{book.title}</h3>
                        <div className="font-display-en text-[12px] tracking-[0.14em] uppercase text-[#9E9B93]">
                          {book.en}
                        </div>
                        <p className="text-[13.5px] leading-[1.78] text-[#B8B4AA]">{book.summary}</p>
                      </div>
                    </div>

                    {isOpen && (
                      <ul className="space-y-2 pt-3 border-t border-white/10 text-[13px] text-[#C9C5BA]">
                        {book.modules.map((mod) => (
                          <li key={mod} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#C96442] mt-2 shrink-0" />
                            <span>{mod}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setOpenBookId(isOpen ? null : book.id)}
                        className="inline-flex items-center gap-1.5 text-[12.5px] text-[#9E9B93] hover:text-[#EDECE7] transition-colors cursor-pointer"
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                        {isOpen ? '收起章节结构' : '展开章节结构'}
                      </button>
                      <a
                        href={book.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EDECE7] text-[#0B0F14] text-[12.5px] font-medium hover:bg-white transition-colors"
                      >
                        {book.action} <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Companion Guides & Lecture Roadmap */}
        <section id="guides" className="max-w-[1200px] mx-auto px-6 py-16 border-b border-[#141413]/10">
          <div className="max-w-2xl mb-8 space-y-1.5">
            <div className="font-mono-tab text-[11px] tracking-[0.18em] uppercase text-[#C96442]">
              LECTURE NOTES &amp; GUIDES
            </div>
            <h2 className="font-editorial text-[26px] font-bold">配套导读与讲义序列</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {COMPANION_NOTES.map((note) => (
              <a
                key={note.title}
                href={note.url}
                className="group block rounded-2xl bg-[#F0EFEA] border border-[#141413]/10 hover:border-[#141413]/25 p-6 space-y-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-mono-tab text-[#C96442]">{note.tag}</span>
                  <span className="font-mono-tab text-[#7A7872]">{note.date}</span>
                </div>
                <h3 className="font-editorial text-[19px] font-bold leading-snug group-hover:opacity-85">
                  {note.title}
                </h3>
                <p className="text-[13.5px] leading-[1.75] text-[#575652]">{note.summary}</p>
                <div className="pt-2 flex items-center justify-between text-[12px] text-[#7A7872] font-medium">
                  <span>{note.course}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#C96442] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Curriculum Modules */}
        <section id="curriculum" className="max-w-[1200px] mx-auto px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                  className="rounded-2xl border border-[#141413]/10 bg-white/60 p-6 space-y-2.5"
                >
                  <Icon className="w-5 h-5 text-[#C96442]" />
                  <h3 className="font-editorial text-[18px] font-bold">{item.title}</h3>
                  <p className="text-[13.5px] leading-[1.75] text-[#575652]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="bg-[#0B0F14] text-[#EDECE7] border-t border-white/10">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[13px] text-[#9E9B93]">
          <div className="flex items-center gap-2.5">
            <SenciumMark className="h-5 w-5 text-[#EDECE7]" />
            <span>申椿学堂 · senecon.sencium.org</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="https://sencium.org/" className="hover:text-[#EDECE7] transition-colors">
              申椿主站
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
