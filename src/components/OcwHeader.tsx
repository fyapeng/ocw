import { BookOpen, FileDown, Maximize2, Minimize2, Menu, Search } from 'lucide-react';
import { SenciumMark } from './SenciumMark';

interface OcwHeaderProps {
  currentPath: string;
  onNavigate: (to: string) => void;
  onOpenSearch: () => void;
  courseId?: string;
  courseTitle?: string;
  pdfUrl?: string;
  lectureMode?: boolean;
  onToggleLectureMode?: () => void;
  onOpenMobileTree?: () => void;
}

export function OcwHeader({
  currentPath,
  onNavigate,
  onOpenSearch,
  courseId,
  courseTitle,
  pdfUrl,
  lectureMode = false,
  onToggleLectureMode,
  onOpenMobileTree,
}: OcwHeaderProps) {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  const inCourse = Boolean(courseId && courseTitle);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--ocw-border)] bg-[var(--ocw-paper)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          {inCourse && onOpenMobileTree && (
            <button
              type="button"
              onClick={onOpenMobileTree}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--ocw-border)] text-[var(--ocw-ink)] hover:bg-[var(--ocw-surface)] lg:hidden"
              aria-label="打开课程目录"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}

          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="flex shrink-0 items-center gap-2.5 text-[var(--ocw-ink)] no-underline hover:opacity-85"
          >
            <SenciumMark className="h-6 w-6 text-[var(--ocw-slate)]" />
            <span className="font-editorial text-[1.06rem] font-semibold tracking-tight">
              申椿学堂
            </span>
          </a>

          {inCourse && courseTitle ? (
            <>
              <span className="hidden text-[var(--ocw-border-strong)] sm:inline" aria-hidden="true">
                /
              </span>
              <a
                href={`/courses/${courseId}`}
                onClick={(e) => handleLink(e, `/courses/${courseId}`)}
                className="hidden truncate text-sm font-medium text-[var(--ocw-slate)] no-underline hover:underline sm:inline"
              >
                {courseTitle}
              </a>
            </>
          ) : (
            <nav className="hidden items-center gap-6 pl-4 text-sm sm:flex" aria-label="主导航">
              <a
                href="/"
                onClick={(e) => handleLink(e, '/')}
                className={`no-underline transition-colors ${
                  currentPath === '/'
                    ? 'font-medium text-[var(--ocw-slate)]'
                    : 'text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]'
                }`}
              >
                全部课程
              </a>
              <a
                href="/courses/structural-estimation"
                onClick={(e) => handleLink(e, '/courses/structural-estimation')}
                className={`no-underline transition-colors ${
                  currentPath.startsWith('/courses/structural-estimation')
                    ? 'font-medium text-[var(--ocw-slate)]'
                    : 'text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]'
                }`}
              >
                结构估计导论
              </a>
              <a
                href="/courses/optimal-transport"
                onClick={(e) => handleLink(e, '/courses/optimal-transport')}
                className={`no-underline transition-colors ${
                  currentPath.startsWith('/courses/optimal-transport')
                    ? 'font-medium text-[var(--ocw-slate)]'
                    : 'text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]'
                }`}
              >
                最优运输理论
              </a>
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex h-8 items-center gap-2 rounded-md border border-[var(--ocw-border)] bg-[var(--ocw-surface)]/70 px-2.5 text-xs text-[var(--ocw-muted)] transition-colors hover:border-[var(--ocw-border-strong)] hover:text-[var(--ocw-ink)]"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">搜索章节与定理</span>
            <kbd className="hidden rounded border border-[var(--ocw-border)] bg-[var(--ocw-paper)] px-1 font-mono-tab text-[10px] text-[var(--ocw-muted)] md:inline">
              Ctrl K
            </kbd>
          </button>

          {inCourse && onToggleLectureMode && (
            <button
              type="button"
              onClick={onToggleLectureMode}
              aria-pressed={lectureMode}
              className={`hidden h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors md:inline-flex ${
                lectureMode
                  ? 'border-[var(--ocw-slate)] bg-[var(--ocw-slate)] text-white'
                  : 'border-[var(--ocw-border)] text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-surface)]'
              }`}
              title="放大字号并收起侧栏，适合课堂投影阅读"
            >
              {lectureMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span>{lectureMode ? '退出讲授视图' : '讲授视图'}</span>
            </button>
          )}

          {inCourse && pdfUrl && (
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-8 items-center gap-1.5 rounded-md border border-[var(--ocw-border)] px-2.5 text-xs font-medium text-[var(--ocw-ink-soft)] no-underline transition-colors hover:bg-[var(--ocw-surface)] sm:inline-flex"
            >
              <FileDown className="h-3.5 w-3.5 text-[var(--ocw-teal)]" />
              <span>PDF</span>
            </a>
          )}

          {!inCourse && (
            <a
              href="/courses/structural-estimation/ch01"
              onClick={(e) => handleLink(e, '/courses/structural-estimation/ch01')}
              className="hidden h-8 items-center gap-1.5 rounded-md bg-[var(--ocw-slate)] px-3 text-xs font-medium text-white no-underline hover:opacity-90 sm:inline-flex"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>开始阅读</span>
            </a>
          )}

          <a
            href="https://sencium.org/"
            className="inline-flex h-8 items-center px-2 text-xs text-[var(--ocw-muted)] no-underline hover:text-[var(--ocw-ink)]"
          >
            申椿主站
          </a>
        </div>
      </div>
    </header>
  );
}
