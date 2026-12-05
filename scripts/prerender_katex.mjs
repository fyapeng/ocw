import fs from 'node:fs/promises';
import path from 'node:path';
import katex from 'katex';

const COURSE_DIR = path.resolve('e:/DATA/PROJECTS/sencium/sites/ocw/public/courses/structural-estimation');
const CHAPTERS_DIR = path.join(COURSE_DIR, 'chapters');

const KATEX_MACROS = {
  '\\E': '\\mathbb{E}',
  '\\Prb': '\\mathbb{P}',
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\1': '\\mathbf{1}',
  '\\ind': '\\mathbf{1}',
  '\\indep': '\\perp\\!\\!\\!\\perp',
  '\\argmax': '\\operatorname*{arg\\,max}',
  '\\argmin': '\\operatorname*{arg\\,min}',
  '\\supp': '\\operatorname{supp}',
  '\\diam': '\\operatorname{diam}',
  '\\Var': '\\operatorname{Var}',
  '\\Cov': '\\operatorname{Cov}',
  '\\rank': '\\operatorname{rank}',
  '\\dist': '\\operatorname{dist}',
  '\\diag': '\\operatorname{diag}',
  '\\plim': '\\operatorname{plim}',
  '\\IdSet': '\\mathcal{I}',
  '\\Obs': '\\mathsf{O}',
  '\\CF': '\\mathsf{C}',
  '\\StructSpace': '\\mathfrak{S}',
  '\\ExogSpace': '\\mathsf{U}',
  '\\ActionSpace': '\\mathsf{A}',
  '\\ObsSpace': '\\mathsf{W}',
  '\\Law': '\\operatorname{Law}',
  '\\cE': '\\mathcal{E}',
  '\\cP': '\\mathcal{P}',
  '\\cS': '\\mathcal{S}',
  '\\cU': '\\mathcal{U}',
  '\\cA': '\\mathcal{A}',
  '\\cW': '\\mathcal{W}',
  '\\dd': '\\,\\mathrm{d}',
  '\\op': 'o_{\\mathbb{P}}',
  '\\Op': 'O_{\\mathbb{P}}',
  '\\KL': '\\operatorname{KL}',
  '\\interior': '\\operatorname{int}',
  '\\structparam': '\\theta',
  '\\environment': '\\mathcal{E}',
  '\\observedlaw': 'P_{s,e}',
  '\\ATE': '\\operatorname{ATE}',
  '\\ATT': '\\operatorname{ATT}',
  '\\ATU': '\\operatorname{ATU}',
  '\\LATE': '\\operatorname{LATE}',
  '\\MTE': '\\operatorname{MTE}',
  '\\PRTE': '\\operatorname{PRTE}',
  '\\cR': '\\mathcal{R}',
  '\\cJ': '\\mathcal{J}',
  '\\cF': '\\mathcal{F}',
  '\\cX': '\\mathcal{X}',
  '\\cH': '\\mathcal{H}',
  '\\Rplus': '\\mathbb{R}_{+}',
  '\\Rpp': '\\mathbb{R}_{++}',
  '\\simplexint': '\\operatorname{int}\\Delta',
  '\\firmset': '\\mathcal{F}',
  '\\Hadamard': '\\odot',
  '\\cSg': '\\mathcal{S}',
  '\\cAg': '\\mathcal{A}',
  '\\BR': '\\operatorname{BR}',
  '\\resMPE': '\\operatorname{res}_{\\mathrm{MPE}}',
  '\\cIpf': '\\mathcal{I}',
  '\\cSpf': '\\mathcal{S}',
  '\\cXpf': '\\mathcal{X}',
  '\\cEpf': '\\mathcal{E}',
  '\\TFPQ': '\\operatorname{TFPQ}',
  '\\TFPR': '\\operatorname{TFPR}',
  '\\cXlc': '\\mathcal{X}',
  '\\cAlc': '\\mathcal{A}',
  '\\cGlc': '\\mathcal{G}',
  '\\Emax': '\\operatorname{Emax}',
  '\\cRqe': '\\mathcal{R}',
  '\\cOqe': '\\mathcal{O}',
  '\\cMqe': '\\mathcal{M}',
  '\\cQqe': '\\mathcal{Q}',
  '\\cZqe': '\\mathcal{Z}',
  '\\cTqe': '\\mathcal{T}',
  '\\cKqe': '\\mathcal{K}',
  '\\se': '\\operatorname{se}',
};

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function renderMathInHtml(html, errors, contextLabel) {
  if (!html) return html;
  return html.replace(
    /<span\s+class="math\s+(inline|display)">([\s\S]*?)<\/span>/g,
    (_match, mode, inner) => {
      const displayMode = mode === 'display';
      let tex = decodeHtmlEntities(inner).trim();
      if (displayMode) {
        if (tex.startsWith('\\[') && tex.endsWith('\\]')) {
          tex = tex.slice(2, -2).trim();
        }
      } else {
        if (tex.startsWith('\\(') && tex.endsWith('\\)')) {
          tex = tex.slice(2, -2).trim();
        }
      }
      // Clean LaTeX spacing macros unsupported or unnecessary inside KaTeX
      tex = tex.replace(/\\hspace\*?\{[^}]*\}/g, '\\;');
      tex = tex.replace(/\\(widehat|widetilde|tilde|hat|bar)\s*\\(operatorname|mathbb|mathcal|mathfrak|mathsf)\{([^}]+)\}/g, '\\$1{\\$2{$3}}');
      try {
        const rendered = katex.renderToString(tex, {
          displayMode,
          throwOnError: true,
          strict: false,
          trust: true,
          macros: KATEX_MACROS,
        });
        return displayMode ? `<div class="ocw-math-display">${rendered}</div>` : rendered;
      } catch (err) {
        errors.push({ contextLabel, mode, tex: tex.slice(0, 140), error: err.message });
        return katex.renderToString(tex, {
          displayMode,
          throwOnError: false,
          strict: false,
          trust: true,
          macros: KATEX_MACROS,
        });
      }
    }
  );
}

async function main() {
  const errors = [];
  const unresolvedMarkers = [];

  const checkMarkers = (txt, label) => {
    const m = txt.match(/@@OCW_[A-Z0-9_:]+@@/g);
    if (m) {
      unresolvedMarkers.push({ label, markers: [...new Set(m)] });
    }
  };

  // 1. Pre-render chapter JSONs
  const files = (await fs.readdir(CHAPTERS_DIR)).filter((f) => f.endsWith('.json')).sort();
  for (const f of files) {
    const fp = path.join(CHAPTERS_DIR, f);
    const data = JSON.parse(await fs.readFile(fp, 'utf-8'));
    if (data.prerequisitesHtml) {
      data.prerequisitesHtml = renderMathInHtml(data.prerequisitesHtml, errors, `${f}:prereq`);
    }
    if (data.readingGuideHtml) {
      data.readingGuideHtml = renderMathInHtml(data.readingGuideHtml, errors, `${f}:guide`);
    }
    if (Array.isArray(data.objectives)) {
      data.objectives = data.objectives.map((o, idx) => renderMathInHtml(o, errors, `${f}:obj${idx}`));
    }
    for (const unit of data.units || []) {
      checkMarkers(unit.html || '', `${f}:${unit.id}`);
      unit.html = renderMathInHtml(unit.html || '', errors, `${f}:${unit.id}`);
    }
    await fs.writeFile(fp, JSON.stringify(data, null, 2), 'utf-8');
  }

  // 2. Pre-render refs.json previews
  const refsPath = path.join(COURSE_DIR, 'refs.json');
  const refs = JSON.parse(await fs.readFile(refsPath, 'utf-8'));
  for (const [lbl, entry] of Object.entries(refs)) {
    if (entry.previewHtml) {
      // Also strip @@OCW_REF:...@@ if nested inside theorem preview snippet
      entry.previewHtml = entry.previewHtml.replace(/@@OCW_REF:(?:ref|eqref):([^@]+)@@/g, (_m, l2) => {
        return refs[l2]?.number || l2;
      });
      entry.previewHtml = renderMathInHtml(entry.previewHtml, errors, `ref:${lbl}`);
    }
  }
  await fs.writeFile(refsPath, JSON.stringify(refs, null, 2), 'utf-8');

  console.log(`Processed ${files.length} chapter JSONs and ${Object.keys(refs).length} refs.`);
  console.log(`KaTeX errors: ${errors.length}`);
  if (errors.length) {
    console.log(JSON.stringify(errors.slice(0, 20), null, 2));
  }

  let remainingRawMath = 0;
  for (const f of files) {
    const raw = await fs.readFile(path.join(CHAPTERS_DIR, f), 'utf-8');
    const m = raw.match(/class=\\"math/g);
    if (m) remainingRawMath += m.length;
  }
  const refsRaw = await fs.readFile(refsPath, 'utf-8');
  const rm = refsRaw.match(/class=\\"math/g);
  if (rm) remainingRawMath += rm.length;
  console.log(`Remaining raw math spans: ${remainingRawMath}`);
  console.log(`Unresolved @@OCW markers: ${unresolvedMarkers.length}`);
  if (unresolvedMarkers.length) {
    console.log(JSON.stringify(unresolvedMarkers.slice(0, 15), null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
