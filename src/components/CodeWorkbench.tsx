import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { LabFile } from '../types/ocw';

interface CodeWorkbenchProps {
  python: LabFile[];
  julia?: LabFile[];
  certificates?: LabFile[];
}

export function CodeWorkbench({ python, julia = [], certificates = [] }: CodeWorkbenchProps) {
  const hasPy = python.length > 0;
  const secondaryFiles = julia.length > 0 ? julia : certificates;
  const secondaryLabel = julia.length > 0 ? 'Julia' : '数值证书与输出';
  const hasSec = secondaryFiles.length > 0;

  const [tab, setTab] = useState<'primary' | 'secondary'>(hasPy ? 'primary' : 'secondary');
  const [pyIdx, setPyIdx] = useState(0);
  const [secIdx, setSecIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const uid = useId();
  const pyPanelRef = useRef<HTMLDivElement | null>(null);
  const secPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const pyEl = pyPanelRef.current;
    const secEl = secPanelRef.current;
    const onPyMatch = () => setTab('primary');
    const onSecMatch = () => setTab('secondary');
    pyEl?.addEventListener('beforematch', onPyMatch);
    secEl?.addEventListener('beforematch', onSecMatch);
    return () => {
      pyEl?.removeEventListener('beforematch', onPyMatch);
      secEl?.removeEventListener('beforematch', onSecMatch);
    };
  }, []);

  if (!hasPy && !hasSec) return null;

  const activeFile =
    tab === 'primary' ? python[pyIdx] || python[0] : secondaryFiles[secIdx] || secondaryFiles[0];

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
    <section className="mt-10 overflow-hidden rounded-lg border border-[var(--ocw-border)] bg-[var(--ocw-surface-raised)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ocw-border)] bg-[var(--ocw-surface)]/70 px-4 py-2">
        <div role="tablist" aria-label="配套实现与证书切换" className="flex items-center gap-1">
          {hasPy && (
            <button
              type="button"
              role="tab"
              id={`${uid}-tab-py`}
              aria-selected={tab === 'primary'}
              onClick={() => setTab('primary')}
              className="ocw-tab px-3 py-1.5 text-sm font-medium text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]"
            >
              Python ({python.length})
            </button>
          )}
          {hasSec && (
            <button
              type="button"
              role="tab"
              id={`${uid}-tab-sec`}
              aria-selected={tab === 'secondary'}
              onClick={() => setTab('secondary')}
              className="ocw-tab px-3 py-1.5 text-sm font-medium text-[var(--ocw-muted)] hover:text-[var(--ocw-ink)]"
            >
              {secondaryLabel} ({secondaryFiles.length})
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
            <span>{copied ? '已复制' : '复制内容'}</span>
          </button>
        </div>
      </div>

      {((tab === 'primary' && python.length > 1) || (tab === 'secondary' && secondaryFiles.length > 1)) && (
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--ocw-border)] bg-[var(--ocw-paper)] px-4 py-2">
          {(tab === 'primary' ? python : secondaryFiles).map((file, i) => {
            const active = (tab === 'primary' ? pyIdx : secIdx) === i;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => (tab === 'primary' ? setPyIdx(i) : setSecIdx(i))}
                className={`rounded px-2.5 py-1 font-mono-tab text-xs transition-colors ${
                  active
                    ? 'bg-[#143749] text-white'
                    : 'bg-[var(--ocw-surface)] text-[var(--ocw-ink-soft)] hover:bg-[var(--ocw-border)]'
                }`}
              >
                {file.name}
              </button>
            );
          })}
        </div>
      )}

      {hasPy && (
        <div
          ref={pyPanelRef}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-py`}
          tabIndex={tab === 'primary' ? 0 : undefined}
          {...(tab !== 'primary' ? { hidden: 'until-found' as unknown as boolean } : {})}
        >
          <div className="max-h-[540px] overflow-auto bg-[var(--ocw-code-bg)]">
            <pre className="m-0 p-4 font-mono-tab text-[0.82rem] leading-[1.6] text-[#1f2428]">
              <code>{(python[pyIdx] || python[0])?.code}</code>
            </pre>
          </div>
        </div>
      )}

      {hasSec && (
        <div
          ref={secPanelRef}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-sec`}
          tabIndex={tab === 'secondary' ? 0 : undefined}
          {...(tab !== 'secondary' ? { hidden: 'until-found' as unknown as boolean } : {})}
        >
          <div className="max-h-[540px] overflow-auto bg-[var(--ocw-code-bg)]">
            <pre className="m-0 p-4 font-mono-tab text-[0.82rem] leading-[1.6] text-[#1f2428]">
              <code>{(secondaryFiles[secIdx] || secondaryFiles[0])?.code}</code>
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
