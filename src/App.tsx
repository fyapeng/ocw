import { useCallback, useEffect, useState } from 'react';
import { OcwHeader } from './components/OcwHeader';
import { SearchDialog } from './components/SearchDialog';
import { CatalogPage } from './pages/CatalogPage';
import { CourseOverviewPage } from './pages/CourseOverviewPage';
import { CourseReaderPage } from './pages/CourseReaderPage';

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
    title: '结构估计导论',
    pdfUrl: '',
  });

  useEffect(() => {
    const onPop = () => setRoute(readLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for search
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

  // Match route
  const readerMatch = route.pathname.match(
    /^\/courses\/structural-estimation\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/i
  );
  const isOverview = route.pathname === '/courses/structural-estimation';
  const isCatalog = route.pathname === '/';

  // Update document title dynamically
  useEffect(() => {
    if (readerMatch) {
      document.title = `${chapterMeta.title} · 申椿学堂`;
    } else if (isOverview) {
      document.title = '结构估计导论 · 申椿学堂';
    } else {
      document.title = '申椿学堂 · 经济学开放课程平台';
    }
  }, [readerMatch, isOverview, chapterMeta.title]);

  const handleMetaChange = useCallback((meta: { title: string; pdfUrl: string }) => {
    setChapterMeta(meta);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ocw-paper)] text-[var(--ocw-ink)]">
      <OcwHeader
        currentPath={route.pathname}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        inCourse={Boolean(readerMatch || isOverview)}
        courseTitle="结构估计导论"
        pdfUrl={readerMatch ? chapterMeta.pdfUrl : undefined}
        lectureMode={lectureMode}
        onToggleLectureMode={readerMatch ? () => setLectureMode((v) => !v) : undefined}
        onOpenMobileTree={readerMatch ? () => setMobileDrawerOpen(true) : undefined}
      />

      <div className="flex-1">
        {isCatalog && <CatalogPage onNavigate={navigate} />}
        {isOverview && <CourseOverviewPage onNavigate={navigate} />}
        {readerMatch && (
          <CourseReaderPage
            chapterId={readerMatch[1]}
            unitId={readerMatch[2]}
            hash={route.hash}
            lectureMode={lectureMode}
            onToggleLectureMode={() => setLectureMode((v) => !v)}
            mobileDrawerOpen={mobileDrawerOpen}
            onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
            onNavigate={navigate}
            onChapterMetaChange={handleMetaChange}
          />
        )}
        {!isCatalog && !isOverview && !readerMatch && (
          <main className="mx-auto max-w-2xl px-6 py-24 text-center">
            <h1 className="font-editorial text-2xl font-semibold text-[var(--ocw-ink)]">
              未找到对应课程页面
            </h1>
            <p className="mt-3 text-sm text-[var(--ocw-muted)]">
              可返回申椿学堂首页，或打开课程目录选择章节继续阅读。
            </p>
            <div className="mt-6 flex justify-center gap-3">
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
                浏览《结构估计导论》
              </a>
            </div>
          </main>
        )}
      </div>

      <footer className="border-t border-[var(--ocw-border)] bg-[var(--ocw-surface)]/45 py-8 text-xs text-[var(--ocw-muted)]">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="font-editorial text-sm font-semibold text-[var(--ocw-ink)]">
              申椿学堂
            </span>
            <span>·</span>
            <span>面向青年学者的经济学开放课程</span>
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
