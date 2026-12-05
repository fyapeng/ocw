import fs from 'node:fs/promises';
import path from 'node:path';
import katex from 'katex';

const COURSES_ROOT = path.resolve('e:/DATA/PROJECTS/sencium/sites/ocw/public/courses');
const COURSE_IDS = ['structural-estimation', 'optimal-transport'];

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

function normalizeTex(inner, displayMode) {
  let tex = decodeHtmlEntities(inner).trim();
  if (displayMode) {
    if (tex.startsWith('\\[') && tex.endsWith('\\]')) tex = tex.slice(2, -2).trim();
  } else {
    if (tex.startsWith('\\(') && tex.endsWith('\\)')) tex = tex.slice(2, -2).trim();
  }
  tex = tex
    .replace(/<a\s+[^>]*class="ocw-ref"[^>]*>([^<]*)<\/a>/g, '$1')
    .replace(/(\\begin\{array\}\{)((?:[^{}]|\{[^{}]*\})+)(\})/g, (_m, p1, spec, p3) => p1 + spec.replace(/@\{[^}]*\}/g, '') + p3)
    .replace(/\\hspace\*?\{[^}]*\}/g, '\\;')
    .replace(/\\vspace\*?\{[^}]*\}/g, '')
    .replace(
      /\\(widehat|widetilde|tilde|hat|bar|overline)\s*\\(operatorname|mathbb|mathcal|mathfrak|mathsf)\{([^}]+)\}/g,
      '\\$1{\\$2{$3}}'
    );
  return tex;
}

function renderMathInHtml(html, errors, contextLabel, validateOnly = false) {
  if (!html) return html;
  return html.replace(
    /<span\s+class="math\s+(inline|display)">([\s\S]*?)<\/span>/g,
    (fullMatch, mode, inner) => {
      const displayMode = mode === 'display';
      const tex = normalizeTex(inner, displayMode);
      try {
        const rendered = katex.renderToString(tex, {
          output: 'html',
          displayMode,
          throwOnError: true,
          strict: false,
          trust: true,
          macros: KATEX_MACROS,
        });
        if (validateOnly) return fullMatch;
        return displayMode ? `<div class="ocw-math-display">${rendered}</div>` : rendered;
      } catch (err) {
        errors.push({ contextLabel, mode, tex: tex.slice(0, 140), error: err.message });
        if (validateOnly) return fullMatch;
        return katex.renderToString(tex, {
          output: 'html',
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

async function processCourse(courseId) {
  const courseDir = path.join(COURSES_ROOT, courseId);
  const chaptersDir = path.join(courseDir, 'chapters');
  const errors = [];
  const unresolvedMarkers = [];

  const checkMarkers = (txt, label) => {
    const m = txt.match(/@@OCW_[A-Z0-9_:]+@@/g);
    if (m) unresolvedMarkers.push({ label, markers: [...new Set(m)] });
  };

  let files = [];
  try {
    files = (await fs.readdir(chaptersDir)).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return null;
  }

  let maxBytes = 0;
  let maxFile = '';
  let remainingRawMath = 0;

  for (const f of files) {
    const fp = path.join(chaptersDir, f);
    const data = JSON.parse(await fs.readFile(fp, 'utf-8'));
    if (data.prerequisitesHtml) {
      data.prerequisitesHtml = renderMathInHtml(data.prerequisitesHtml, errors, `${courseId}/${f}:prereq`);
    }
    if (data.readingGuideHtml) {
      data.readingGuideHtml = renderMathInHtml(data.readingGuideHtml, errors, `${courseId}/${f}:guide`);
    }
    if (Array.isArray(data.objectives)) {
      data.objectives = data.objectives.map((o, idx) => renderMathInHtml(o, errors, `${courseId}/${f}:obj${idx}`));
    }
    for (const unit of data.units || []) {
      checkMarkers(unit.html || '', `${courseId}/${f}:${unit.id}`);
      unit.html = renderMathInHtml(unit.html || '', errors, `${courseId}/${f}:${unit.id}`);
      const rem = (unit.html || '').match(/class="math/g);
      if (rem) remainingRawMath += rem.length;
    }
    const serialized = JSON.stringify(data);
    await fs.writeFile(fp, serialized, 'utf-8');
    if (serialized.length > maxBytes) {
      maxBytes = serialized.length;
      maxFile = f;
    }
  }

  // Validate refs.json formulas without expanding them (keeps refs.json small for Cloudflare 25 MiB limit; RefHoverCard renders on hover)
  const refsPath = path.join(courseDir, 'refs.json');
  const refs = JSON.parse(await fs.readFile(refsPath, 'utf-8'));
  for (const [lbl, entry] of Object.entries(refs)) {
    if (entry.previewHtml) {
      entry.previewHtml = entry.previewHtml.replace(/@@OCW_REF:(?:ref|eqref):([^@]+)@@/g, (_m, l2) => {
        return refs[l2]?.number || l2;
      });
      renderMathInHtml(entry.previewHtml, errors, `${courseId}/ref:${lbl}`, true);
    }
  }
  const refsOut = JSON.stringify(refs);
  await fs.writeFile(refsPath, refsOut, 'utf-8');
  if (refsOut.length > maxBytes) {
    maxBytes = refsOut.length;
    maxFile = 'refs.json';
  }

  console.log(
    `[${courseId}] chapters=${files.length}, refs=${Object.keys(refs).length}, ` +
      `katexErrors=${errors.length}, rawMathInChapters=${remainingRawMath}, ` +
      `unresolvedMarkers=${unresolvedMarkers.length}, maxFile=${maxFile} (${(maxBytes / (1024 * 1024)).toFixed(2)} MB)`
  );
  if (errors.length) console.log(JSON.stringify(errors.slice(0, 15), null, 2));
  if (unresolvedMarkers.length) console.log(JSON.stringify(unresolvedMarkers.slice(0, 15), null, 2));
  return { errors: errors.length, rawMath: remainingRawMath, maxBytes };
}

async function main() {
  for (const cid of COURSE_IDS) {
    await processCourse(cid);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
