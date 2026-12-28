import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { join, dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderTemplate, escapeHtml } from './lib/template.mjs';
import { collectPages, outputPathFor, urlFor } from './lib/pages.mjs';
import { sitemapXml } from './lib/seo.mjs';
import { LEGAL_LINE_MARK, MINI_GAMES } from './scripts/sync-mini-game.mjs';

const DOMAIN = 'paquettstudio.com';
const OG_LOCALES = { en: 'en_GB', ro: 'ro_RO' };

const ROUTES = {
  home: '/',
  game: '/games/abyss-angler/',
  slabfall: '/games/slabfall/',
  willowonder: '/games/willowonder/',
  terms: '/legal/terms/',
  privacy: '/legal/privacy/',
  copyright: '/legal/copyright/',
  report: '/report/',
  play: '/play/',
};

const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

function alternatesHtml(page, pages, site) {
  if (page.meta.single || site.languages.length < 2) return '';
  const links = site.languages
    .filter(lang => pages.some(p => p.meta.id === page.meta.id && p.lang.code === lang.code))
    .map(lang => `<link rel="alternate" hreflang="${lang.code}" href="${site.baseUrl}${urlFor(lang.prefix, page.meta.path)}">`);
  links.push(`<link rel="alternate" hreflang="x-default" href="${site.baseUrl}${urlFor(site.languages[0].prefix, page.meta.path)}">`);
  return links.join('\n');
}

function langSwitchHtml(page, pages, site, t) {
  if (site.languages.length < 2) return '';
  const items = site.languages.map(lang => {
    const target = pages.find(p => p.meta.id === page.meta.id && p.lang.code === lang.code);
    const href = urlFor(lang.prefix, target && !page.meta.single ? target.meta.path : '/');
    const current = lang.code === page.lang.code;
    return `<a href="${href}" hreflang="${lang.code}" lang="${lang.code}" data-lang-link="${lang.code}" aria-current="${current}">${escapeHtml(lang.label)}</a>`;
  });
  return `<nav class="lang-switch" aria-label="${escapeHtml(t.nav.language)}">${items.join('')}</nav>`;
}

function headExtraHtml(page, site, partials) {
  const isDefaultHome = site.languages.length > 1 && page.meta.id === 'home' && page.lang.code === site.languages[0].code;
  return isDefaultHome ? `<script data-lang-redirect>${partials.langRedirect.trim()}</script>` : '';
}

// JSON inside <script> must not be able to close the tag.
const jsonLd = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

export function organizationLd(site) {
  const c = site.company;
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Paquett Studio',
    legalName: c.legalName,
    url: site.baseUrl,
    logo: `${site.baseUrl}/assets/img/icon-512.png`,
    email: c.emailContact,
    address: { '@type': 'PostalAddress', streetAddress: c.office },
    // Ties the studio's own social accounts to the company, so copies are easier to tell apart.
    ...(site.social?.length ? { sameAs: site.social.map(s => s.url) } : {}),
  };
}

export function videoGameLd(site, gameKey, url) {
  const g = site.games[gameKey];
  const org = organizationLd(site);
  // Only the stores where the game can already be downloaded.
  const platforms = [g.appStore && 'iOS', g.googlePlay && 'Android'].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: g.name,
    url: `${site.baseUrl}${url}`,
    gamePlatform: platforms,
    operatingSystem: platforms.join(', '),
    applicationCategory: 'GameApplication',
    author: { '@type': 'Organization', name: org.name, legalName: org.legalName, url: org.url },
    publisher: { '@type': 'Organization', name: org.name, legalName: org.legalName, url: org.url },
    sameAs: [g.appStore, g.googlePlay].filter(Boolean),
  };
}

const SOCIAL_ICONS = {
  tiktok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.7 2.3 4.6 5 4.9"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor"/>',
};

function socialHtml(site) {
  if (!site.social?.length) return '';
  const items = site.social.map(s => {
    const icon = SOCIAL_ICONS[s.icon]
      ? `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SOCIAL_ICONS[s.icon]}</svg>`
      : '';
    return `<li><a href="${escapeHtml(s.url)}" rel="me noopener">${icon}<span>${escapeHtml(s.name)}</span></a></li>`;
  });
  return `<ul class="social">${items.join('')}</ul>`;
}

function noticeHtml(page, site, t) {
  const isTranslation = page.lang.code !== site.languages[0].code;
  return page.meta.layout === 'legal' && isTranslation
    ? `<p class="translation-notice section" role="note">${escapeHtml(t.legal.translationNotice)}</p>`
    : '';
}

function updatedHtml(page, t) {
  if (!page.meta.updated) return '';
  const date = new Date(`${page.meta.updated}T12:00:00Z`);
  const label = new Intl.DateTimeFormat(page.lang.code === 'en' ? 'en-GB' : page.lang.code, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
  return `<p class="updated">${escapeHtml(t.legal.updated)} <time datetime="${page.meta.updated}">${label}</time></p>`;
}

function contextFor(page, pages, site, strings, partials) {
  const { lang, meta } = page;
  const links = Object.fromEntries(Object.entries(ROUTES).map(([k, path]) => [k, urlFor(lang.prefix, path)]));
  return {
    lang,
    t: strings[lang.code],
    site,
    page: meta,
    layoutName: meta.layout ?? 'default',
    year: new Date().getFullYear(),
    url: urlFor(lang.prefix, meta.path),
    ogLocale: OG_LOCALES[lang.code] ?? lang.code,
    ogImage: meta.ogImage ?? '/assets/img/og-image.png',
    robotsHtml: meta.noindex ? '<meta name="robots" content="noindex">' : '',
    links,
    alternatesHtml: alternatesHtml(page, pages, site),
    langSwitchHtml: langSwitchHtml(page, pages, site, strings[lang.code]),
    jsonLdHtml: [organizationLd(site), meta.game && videoGameLd(site, meta.game, urlFor(lang.prefix, meta.path))]
      .filter(Boolean).map(jsonLd).join('\n'),
    socialHtml: socialHtml(site),
    headExtraHtml: headExtraHtml(page, site, partials),
    noticeHtml: noticeHtml(page, site, strings[lang.code]),
    updatedHtml: updatedHtml(page, strings[lang.code]),
  };
}

function assertSafeOutDir(root, outDir) {
  const rel = relative(resolve(outDir), resolve(root));
  if (rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))) {
    throw new Error(`Refusing to build into ${outDir}: it contains the project root`);
  }
}

// The mini game's own page shows the company details of the site footer, taken from the layout so they never differ.
async function fillLegalLine(file, layout, site) {
  const line = layout.match(/<p class="legal-line">[\s\S]*?<\/p>/)?.[0];
  const html = await readFile(file, 'utf8');
  if (!line || !html.includes(LEGAL_LINE_MARK)) throw new Error(`No company details for ${file}: run scripts/sync-mini-game.mjs`);
  await writeFile(file, html.replace(LEGAL_LINE_MARK, renderTemplate(line, { year: new Date().getFullYear(), site })));
}

// `languages` (codes) overrides site.json's enabledLanguages, e.g. to build a dormant translation.
export async function build({ root = process.cwd(), outDir, languages } = {}) {
  outDir = outDir ?? join(root, 'site');
  assertSafeOutDir(root, outDir);
  const config = await readJson(join(root, 'src/data/site.json'));
  const enabled = languages ?? config.enabledLanguages ?? config.languages.map(l => l.code);
  const site = { ...config, languages: config.languages.filter(l => enabled.includes(l.code)) };
  const layout = await readFile(join(root, 'src/layout.html'), 'utf8');
  const strings = {};
  for (const lang of site.languages) strings[lang.code] = await readJson(join(root, `src/strings/${lang.code}.json`));
  const pages = await collectPages(join(root, 'src/pages'), site.languages);
  const partials = { langRedirect: await readFile(join(root, 'src/partials/lang-redirect.js'), 'utf8') };

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await cp(join(root, 'assets'), join(outDir, 'assets'), { recursive: true });
  // Self-contained apps (the browser mini games) are published at the same path as under static/.
  await cp(join(root, 'static'), outDir, { recursive: true });
  for (const game of Object.keys(MINI_GAMES)) await fillLegalLine(join(outDir, 'games', game, 'play/index.html'), layout, site);

  const files = [];
  for (const page of pages) {
    const ctx = contextFor(page, pages, site, strings, partials);
    const content = renderTemplate(page.body, ctx);
    const html = renderTemplate(layout, { ...ctx, content });
    const rel = outputPathFor(page.lang.prefix, page.meta.path);
    await mkdir(dirname(join(outDir, rel)), { recursive: true });
    await writeFile(join(outDir, rel), html);
    files.push(rel);
  }

  await writeFile(join(outDir, 'sitemap.xml'), sitemapXml(pages, site));
  await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
  await writeFile(join(outDir, 'CNAME'), `${DOMAIN}\n`);
  return { files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = dirname(fileURLToPath(import.meta.url));
  const { files } = await build({ root });
  console.log(`Built ${files.length} pages into site/`);
}
