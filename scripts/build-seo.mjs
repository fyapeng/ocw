import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const ORIGIN = 'https://ocw.sencium.org';
const template = await readFile('dist/index.html', 'utf8');
const seManifest = JSON.parse(await readFile('public/courses/structural-estimation/manifest.json', 'utf8'));
const otManifest = JSON.parse(await readFile('public/courses/optimal-transport/manifest.json', 'utf8'));

const esc = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

function injectRoute(html, { title, description, canonical, heading, navLinks, jsonLd }) {
  let out = html
    .replace(/<title>.*?<\/title>/s, () => `<title>${esc(title)}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*/i, (_, a) => a + esc(description))
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*/i, (_, a) => a + esc(title))
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*/i, (_, a) => a + esc(description))
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*/i, (_, a) => a + esc(canonical))
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*/i, (_, a) => a + esc(canonical));

  if (jsonLd) {
    out = out.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
      () => `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    );
  }

  const fallback = `<main class="sr-only" aria-hidden="true"><h1>${esc(heading)}</h1><p>${esc(description)}</p><nav>${navLinks
    .map(([href, label]) => `<a href="${esc(href)}">${esc(label)}</a>`)
    .join('')}</nav></main>`;
  return out.replace('<div id="root"></div>', () => `<div id="root">${fallback}</div>`);
}

await writeFile(
  'dist/index.html',
  injectRoute(template, {
    title: '申椿学堂 · Sencium Open Courseware',
    description: '整理并公开部分经济学课程讲义、读书笔记与配套代码，供日常自学与交流参考。',
    canonical: `${ORIGIN}/`,
    heading: '申椿学堂 · Sencium Open Courseware',
    navLinks: [
      ['/courses/structural-estimation', '结构估计导论 Introduction to Structural Estimation'],
      ['/courses/optimal-transport', '最优运输理论 Optimal Transport Theory'],
      ['https://healthecon.sencium.org/', '健康经济学观察 Sencium Health Economics'],
      ['https://ume.sencium.org/', '理解现代经济学 Understanding Modern Economics'],
    ],
  })
);

const courses = [
  {
    id: 'structural-estimation',
    manifest: seManifest,
    description: '讨论如何将经济理论转化为可估计、可做反事实分析的实证模型，附 Python 与 Julia 示例代码。',
  },
  {
    id: 'optimal-transport',
    manifest: otManifest,
    description: '从有限线性规划、Kantorovich 对偶、Brenier 映射与 Wasserstein 几何出发，连接微观经济理论与经济学应用，附练习与 Python 算例。',
  },
];

const urls = [`${ORIGIN}/`];

for (const c of courses) {
  const canonical = `${ORIGIN}/courses/${c.id}`;
  urls.push(canonical);
  const outPath = join('dist', 'courses', c.id, 'index.html');
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(
    outPath,
    injectRoute(template, {
      title: `${c.manifest.title} · 申椿学堂 · Sencium Open Courseware`,
      description: c.description,
      canonical,
      heading: `${c.manifest.title} (${c.manifest.subtitle})`,
      navLinks: c.manifest.chapters.map((ch) => [
        `/courses/${c.id}/${ch.id}`,
        `${ch.numberLabel} ${ch.title}`,
      ]),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: c.manifest.title,
        alternateName: c.manifest.subtitle,
        description: c.description,
        url: canonical,
        inLanguage: 'zh-CN',
        isAccessibleForFree: true,
        provider: { '@id': 'https://sencium.org/#organization' },
      },
    })
  );

  for (const ch of c.manifest.chapters) {
    urls.push(`${ORIGIN}/courses/${c.id}/${ch.id}`);
  }
}

await writeFile(
  'dist/sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n') +
    '\n</urlset>\n'
);

await writeFile(
  'dist/robots.txt',
  `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`
);

console.log(`Built ocw SEO pages & sitemap (${urls.length} URLs).`);
