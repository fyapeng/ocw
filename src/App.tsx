import { useCallback, useEffect, useState } from 'react';
import { OcwHeader } from './components/OcwHeader';
import { SearchDialog } from './components/SearchDialog';
import { CatalogPage } from './pages/CatalogPage';
import { CourseOverviewPage } from './pages/CourseOverviewPage';
import { CourseReaderPage } from './pages/CourseReaderPage';

const KNOWN_COURSES: Record<string, string> = {
  'structural-estimation': '结构估计导论',
  'optimal-transport': '最优运输理论',
};

interface RouteState {
  pathname: string;
  hash: string;
}

function readLocation(): RouteState {
  return {
    pathname: window.location.pathname.replace(/\/+$/, '') || '/',
    hash: window.location.hash,
  };
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => readLocation());
  const [searchOpen, setSearchOpen] = useState(false);
  const [lectureMode, setLectureMode] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [chapterMeta, setChapterMeta] = useState<{ title: string; pdfUrl: string }>({
    title: '',
    pdfUrl: '',
  });

  useEffect(() => {
    const onPop = () => setRoute(readLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState(null, '', url.pathname + url.hash);
    setRoute({
      pathname: url.pathname.replace(/\/+$/, '') || '/',
      hash: url.hash,
    });
  }, []);

  const readerMatch = route.pathname.match(
    /^\/courses\/([a-z0-9-]+)\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/i
  );
  const overviewMatch = route.pathname.match(/^\/courses\/([a-z0-9-]+)$/i);
  const isCatalog = route.pathname === '/';

  const activeCourseId = readerMatch?.[1] || overviewMatch?.[1] || '';
  const activeCourseTitle = KNOWN_COURSES[activeCourseId] || '';
  const validReader = Boolean(readerMatch && activeCourseTitle);
  const validOverview = Boolean(overviewMatch && activeCourseTitle);

  useEffect(() => {
    if (validReader && chapterMeta.title) {
      document.title = `${chapterMeta.title} · ${activeCourseTitle} · 申椿学堂`;
    } else if (validOverview || validReader) {
      document.title = `${activeCourseTitle} · 申椿学堂`;
    } else {
      document.title = '申椿学堂 · Sencium Open Courseware';
    }
  }, [validReader, validOverview, activeCourseTitle, chapterMeta.title]);

  const handleMetaChange = useCallback((meta: { title: string; pdfUrl: string }) => {
    setChapterMeta(meta);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ocw-paper)] text-[var(--ocw-ink)]">
      <OcwHeader
        currentPath={route.pathname}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        courseId={validReader || validOverview ? activeCourseId : undefined}
        courseTitle={validReader || validOverview ? activeCourseTitle : undefined}
        pdfUrl={validReader ? chapterMeta.pdfUrl : undefined}
        lectureMode={lectureMode}
        onToggleLectureMode={validReader ? () => setLectureMode((v) => !v) : undefined}
        onOpenMobileTree={validReader ? () => setMobileDrawerOpen(true) : undefined}
      />

      <div className="flex-1">
        {isCatalog && <CatalogPage onNavigate={navigate} />}
        {validOverview && (
          <CourseOverviewPage courseId={activeCourseId} onNavigate={navigate} />
        )}
        {validReader && readerMatch && (
          <CourseReaderPage
            courseId={activeCourseId}
            chapterId={readerMatch[2]}
            unitId={readerMatch[3]}
            hash={route.hash}
            lectureMode={lectureMode}
            onToggleLectureMode={() => setLectureMode((v) => !v)}
            mobileDrawerOpen={mobileDrawerOpen}
            onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
            onNavigate={navigate}
            onChapterMetaChange={handleMetaChange}
          />
        )}
        {!isCatalog && !validOverview && !validReader && (
          <main className="mx-auto max-w-2xl px-6 py-24 text-center">
            <h1 className="font-editorial text-2xl font-semibold text-[var(--ocw-ink)]">
              未找到对应课程页面
            </h1>
            <p className="mt-3 text-sm text-[var(--ocw-muted)]">
              可返回申椿学堂首页，或选择课程目录继续阅读。
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="rounded-md bg-[var(--ocw-slate)] px-4 py-2 text-sm font-medium text-white no-underline"
              >
                返回申椿学堂
              </a>
              <a
                href="/courses/structural-estimation"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/courses/structural-estimation');
                }}
                className="rounded-md border border-[var(--ocw-border-strong)] px-4 py-2 text-sm text-[var(--ocw-ink)] no-underline"
              >
                结构估计导论
              </a>
              <a
                href="/courses/optimal-transport"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/courses/optimal-transport');
                }}
                className="rounded-md border border-[var(--ocw-border-strong)] px-4 py-2 text-sm text-[var(--ocw-ink)] no-underline"
              >
                最优运输理论
              </a>
            </div>
          </main>
        )}
      </div>

      <footer className="border-t border-[var(--ocw-border)] bg-[var(--ocw-surface)]/45 py-8 text-xs text-[var(--ocw-muted)]">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-editorial text-sm font-semibold text-[var(--ocw-ink)]">
              申椿学堂
            </span>
            <span className="font-display-en text-sm italic text-[var(--ocw-muted)]">
              Sencium Open Courseware
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="https://sencium.org/" className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]">
              申椿主站
            </a>
            <a
              href="/courses/structural-estimation"
              onClick={(e) => {
                e.preventDefault();
                navigate('/courses/structural-estimation');
              }}
              className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]"
            >
              结构估计导论
            </a>
            <a
              href="/courses/optimal-transport"
              onClick={(e) => {
                e.preventDefault();
                navigate('/courses/optimal-transport');
              }}
              className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]"
            >
              最优运输理论
            </a>
            <a
              href="https://med.sencium.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]"
            >
              诊疗手册
            </a>
            <a
              href="https://healthecon.sencium.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]"
            >
              健康经济学观察
            </a>
          </div>
        </div>
      </footer>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={navigate} />
    </div>
  );
}

export default App;
