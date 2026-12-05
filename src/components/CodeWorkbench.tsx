import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { LabFile } from '../types/ocw';

interface CodeWorkbenchProps {
  python: LabFile[];
  julia: LabFile[];
}

export function CodeWorkbench({ python, julia }: CodeWorkbenchProps) {
  const hasPy = python.length > 0;
  const hasJl = julia.length > 0;
  const [lang, setLang] = useState<'python' | 'julia'>(hasPy ? 'python' : 'julia');
  const [pyIdx, setPyIdx] = useState(0);
  const [jlIdx, setJlIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const uid = useId();
  const pyPanelRef = useRef<HTMLDivElement | null>(null);
  const jlPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLang(python.length > 0 ? 'python' : 'julia');
    setPyIdx(0);
    setJlIdx(0);
  }, [python, julia]);

  // Listen to beforematch on hidden="until-found" panels per Modern Web Guidance
  useEffect(() => {
    const pyEl = pyPanelRef.current;
    const jlEl = jlPanelRef.current;
    const onPyMatch = () => setLang('python');
    const onJlMatch = () => setLang('julia');
    pyEl?.addEventListener('beforematch', onPyMatch);
    jlEl?.addEventListener('beforematch', onJlMatch);
    return () => {
      pyEl?.removeEventListener('beforematch', onPyMatch);
      jlEl?.removeEventListener('beforematch', onJlMatch);
    };
  }, []);

  if (!hasPy && !hasJl) return null;

  const activeFile = lang === 'python' ? python[pyIdx] || python[0] : julia[jlIdx] || julia[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard fallback ignored
    }
  };

  return (
    <section className="mt-10 rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ocw-border)] bg-[var(--ocw-surface)]/70 px-4 py-2">
        <div role="tablist" aria-label="配套实现语言切换" className="flex items-center gap-1">
          {hasPy && (
            <button
              type="button"
              role="tab"
              id={`${uid}-tab-py`}
              aria-selected={lang === 'python'}
              onClick={() => setLang('python')}
              className="ocw-tab px-3 py-1.5 text-sm font-medium text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]"
            >
              Python ({python.length})
            </button>
          )}
          {hasJl && (
            <button
              type="button"
              role="tab"
              id={`${uid}-tab-jl`}
              aria-selected={lang === 'julia'}
              onClick={() => setLang('julia')}
              className="ocw-tab px-3 py-1.5 text-sm font-medium text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]"
            >
              Julia ({julia.length})
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {activeFile && (
            <span className="hidden font-mono-tab text-xs text-[var(--ocw-muted)] sm:inline">
              {activeFile.path}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--ocw-border)] bg-[var(--ocw-paper)] px-2.5 py-1 text-xs font-medium text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-surface)]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[var(--ocw-teal)]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? '已复制' : '复制代码'}</span>
          </button>
        </div>
      </div>

      {/* File tabs inside selected language */}
      {((lang === 'python' && python.length > 1) || (lang === 'julia' && julia.length > 1)) && (
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--ocw-border)] bg-[var(--ocw-paper)] px-4 py-2">
          {(lang === 'python' ? python : julia).map((file, i) => {
            const active = (lang === 'python' ? pyIdx : jlIdx) === i;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => (lang === 'python' ? setPyIdx(i) : setJlIdx(i))}
                className={`rounded px-2.5 py-1 font-mono-tab text-xs transition-colors ${
                  active
                    ? 'bg-[var(--ocw-slate)] text-white'
                    : 'bg-[var(--ocw-surface)] text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-border)]'
                }`}
              >
                {file.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Panels using hidden="until-found" without wrapper padding/border directly on panel */}
      {hasPy && (
        <div
          ref={pyPanelRef}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-py`}
          tabIndex={lang === 'python' ? 0 : undefined}
          {...(lang !== 'python' ? { hidden: 'until-found' as unknown as boolean } : {})}
        >
          <div className="max-h-[540px] overflow-auto bg-[var(--ocw-code-bg)]">
            <pre className="m-0 p-4 font-mono-tab text-[0.82rem] leading-[1.6] text-[#1f2428]">
              <code>{(python[pyIdx] || python[0])?.code}</code>
            </pre>
          </div>
        </div>
      )}

      {hasJl && (
        <div
          ref={jlPanelRef}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-jl`}
          tabIndex={lang === 'julia' ? 0 : undefined}
          {...(lang !== 'julia' ? { hidden: 'until-found' as unknown as boolean } : {})}
        >
          <div className="max-h-[540px] overflow-auto bg-[var(--ocw-code-bg)]">
            <pre className="m-0 p-4 font-mono-tab text-[0.82rem] leading-[1.6] text-[#1f2428]">
              <code>{(julia[jlIdx] || julia[0])?.code}</code>
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
