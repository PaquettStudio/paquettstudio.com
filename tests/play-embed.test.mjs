import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, mkdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../build.mjs';
import { checkSite } from './check-site.mjs';
import { syncMiniGame } from '../scripts/sync-mini-game.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = 'games/abyss-angler/play';
let out;
let page;

before(async () => {
  out = await mkdtemp(join(tmpdir(), 'site-embed-'));
  await build({ root, outDir: out });
  page = await readFile(join(out, 'games/abyss-angler/index.html'), 'utf8');
});

test('the game page offers the mini game next to the store badges and right under the screenshots', () => {
  assert.ok(page.includes('href="#play-now"'));
  const at = text => page.indexOf(text);
  assert.ok(at('id="shots-title"') < at('id="play-now"') && at('id="play-now"') < at('id="official-title"'));
  assert.ok(page.includes(`href="/${GAME}/"`));
});

test('nothing of the mini game loads before Play is pressed', () => {
  assert.ok(!page.includes('<iframe'));
  assert.ok(page.includes(`data-play-src="/${GAME}/"`));
});

test('the mini game is published as copied, with only the company details filled in', async () => {
  for (const file of ['game.js', 'style.css', 'fira.woff']) {
    assert.deepEqual(await readFile(join(out, GAME, file)), await readFile(join(root, 'static', GAME, file)), file);
  }
  const rest = html => html.replace(/<p class="legal-line">.*<\/p>|<!--legal-line-->/, '');
  assert.equal(rest(await readFile(join(out, GAME, 'index.html'), 'utf8')), rest(await readFile(join(root, 'static', GAME, 'index.html'), 'utf8')));
});

test('the game opened on its own shows the same company line as the site footer, and the way back', async () => {
  const line = html => html.match(/<p class="legal-line">.*<\/p>/)?.[0];
  const game = await readFile(join(out, GAME, 'index.html'), 'utf8');
  assert.ok(line(page).includes('Company No.'));
  assert.equal(line(game), line(page));
  assert.ok(game.includes('<a href="/games/abyss-angler/">Back to paquettstudio.com</a>'));
  assert.ok(game.includes("script-src 'self';"));
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(game), 'no inline script: the game page forbids it');
});

test('copying a new version of the game is repeatable and adds the company line once', async () => {
  const source = await mkdtemp(join(tmpdir(), 'mini-src-'));
  const target = join(await mkdtemp(join(tmpdir(), 'mini-dst-')), 'play');
  await writeFile(join(source, 'index.html'), '<!DOCTYPE html>\r\n<html><head>\r\n<title>New</title>\r\n</head>\r\n<body><main id="stage"></main></body></html>\r\n');
  await writeFile(join(source, 'game.js'), '// another version');
  await writeFile(join(source, 'style.css'), 'body{}');
  await syncMiniGame(source, target);
  const first = await readFile(join(target, 'index.html'), 'utf8');
  await syncMiniGame(source, target);
  assert.equal(await readFile(join(target, 'index.html'), 'utf8'), first);
  assert.equal(await readFile(join(target, 'game.js'), 'utf8'), '// another version');
  for (const once of ['mini-game-frame.css', 'mini-game-frame.js', '<footer class="site-line">', '<!--legal-line-->']) {
    assert.equal(first.split(once).length, 2, once);
  }
  await assert.rejects(syncMiniGame(target, join(target, '..', 'again')), /already carries/);
});

test('the release gate asks the game page for the company footer, and rejects external resources there', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'embed-gate-'));
  await mkdir(join(dir, GAME), { recursive: true });
  await writeFile(join(dir, GAME, 'index.html'), '<title>T</title><meta name="description" content="D"><script src="https://cdn.example.com/x.js"></script>');
  const about = (await checkSite(dir, { strict: true })).filter(e => e.includes(GAME));
  assert.deepEqual(about.sort(), [`External resource in ${GAME}/index.html: https://cdn.example.com/x.js`, `Footer incomplete in ${GAME}/index.html`]);
});

test('the Willowonder page offers its teaser, and nothing of it loads before Play is pressed', async () => {
  const teaser = await readFile(join(out, 'games/willowonder/index.html'), 'utf8');
  assert.ok(teaser.includes('href="#play-now"') && teaser.includes('id="play-now"'));
  assert.ok(teaser.includes('data-play-src="/games/willowonder/play/"') && !teaser.includes('<iframe'));
  assert.ok(!/apps\.apple\.com|play\.google\.com/.test(teaser), 'the game is not in a store yet');
  const home = await readFile(join(out, 'index.html'), 'utf8');
  assert.ok(home.includes('href="/games/willowonder/#play-now"') && !home.includes('???'));
});

test('the Willowonder teaser is complete, small enough and allowed to talk to this site only', async () => {
  const dir = join(out, 'games/willowonder/play');
  const html = await readFile(join(dir, 'index.html'), 'utf8');
  const files = [...html.matchAll(/data-(?:loader|data|framework|code)="([^"]+)"/g)].map(m => m[1]);
  assert.equal(files.length, 4);
  let bytes = 0;
  for (const f of files) bytes += (await stat(join(dir, f))).size;
  assert.ok(bytes > 1e6 && bytes < 20 * 1024 * 1024, `${bytes} bytes`);
  // Nothing of an older build is left behind.
  assert.deepEqual((await readdir(join(dir, 'Build'))).sort(), files.map(f => f.replace('Build/', '')).sort());
  assert.ok(html.includes("default-src 'none'") && html.includes("connect-src 'self' blob: data:;"));
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), 'no inline script: the page forbids it');
  assert.ok(html.includes('<a href="/games/willowonder/">Back to paquettstudio.com</a>') && html.includes('Company No.'));
});

test('the Slabfall page links its store page, offers a level, and loads nothing of it before Play is pressed', async () => {
  const slabfall = await readFile(join(out, 'games/slabfall/index.html'), 'utf8');
  const store = 'https://play.google.com/store/apps/details?id=com.paquettstudio.slabfall';
  assert.ok(slabfall.includes(`href="${store}"`));
  assert.ok(slabfall.includes('href="#play-now"') && slabfall.includes('id="play-now"'));
  assert.ok(slabfall.includes('data-play-src="/games/slabfall/play/"') && !slabfall.includes('<iframe'));
  const home = await readFile(join(out, 'index.html'), 'utf8');
  assert.ok(home.includes('href="/games/slabfall/"') && home.includes(`href="${store}"`));
});

test('search engines are told only about the stores where a game can be downloaded', async () => {
  const site = JSON.parse(await readFile(join(root, 'src/data/site.json'), 'utf8'));
  const about = async game => [...(await readFile(join(out, 'games', game, 'index.html'), 'utf8')).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
    .map(m => JSON.parse(m[1])).find(d => d['@type'] === 'VideoGame');
  for (const [folder, key] of [['abyss-angler', 'abyssAngler'], ['slabfall', 'slabfall']]) {
    const { appStore, googlePlay } = site.games[key];
    const ld = await about(folder);
    assert.deepEqual(ld.sameAs, [appStore, googlePlay].filter(Boolean), folder);
    assert.deepEqual(ld.gamePlatform, [appStore && 'iOS', googlePlay && 'Android'].filter(Boolean), folder);
  }
});

test('the Slabfall level is complete, small, and allowed to talk to this site only', async () => {
  const dir = join(out, 'games/slabfall/play');
  assert.deepEqual((await readdir(dir)).sort(), ['OFL.txt', 'fira.woff', 'game.js', 'icon.jpg', 'index.html', 'style.css']);
  let bytes = 0;
  for (const f of await readdir(dir)) bytes += (await stat(join(dir, f))).size;
  assert.ok(bytes < 200 * 1024, `${bytes} bytes`);
  const html = await readFile(join(dir, 'index.html'), 'utf8');
  assert.ok(html.includes("default-src 'none'; img-src 'self'; font-src 'self'; script-src 'self'; style-src 'self'"));
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), 'no inline script: the page forbids it');
  assert.ok(html.includes('<a href="/games/slabfall/">Back to paquettstudio.com</a>') && html.includes('Company No.'));
  const js = await readFile(join(dir, 'game.js'), 'utf8');
  assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon/.test(js), 'stores and sends nothing');
});

test('the Slabfall shop list has every product once, with its price, and sells nothing on the site', async () => {
  const ids = ['pack.starter', 'pack.rush', 'pack.boss', 'pack.builder', 'pack.master', 'pack.titan', 'pack.legend',
    'gems.80', 'gems.220', 'gems.480', 'gems.1050', 'gems.2800', 'gems.6000', 'noads', 'plus.monthly'].map(id => `slabfall.${id}`);
  for (const lang of ['en', 'ro']) {
    const page = await readFile(join(root, 'src/pages', lang, 'slabfall.html'), 'utf8');
    const shop = page.match(/<!-- shop:start -->([\s\S]*)<!-- shop:end -->/)[1];
    assert.deepEqual([...shop.matchAll(/data-product="([^"]+)"/g)].map(m => m[1]).sort(), [...ids].sort(), lang);
    const prices = [...shop.matchAll(/<b>(?:US\$)?(\d+[.,]99)[^<]*<\/b>/g)].map(m => m[1].replace(',', '.'));
    assert.deepEqual(prices, ['1.99', '4.99', '4.99', '9.99', '19.99', '49.99', '99.99', '2.99', '4.99', '1.99', '4.99', '9.99', '19.99', '49.99', '99.99'], lang);
    assert.ok(!/<(button|form|input)\b/.test(shop), 'packs are bought in the game only');
    for (const [, src] of shop.matchAll(/src="\/(assets\/[^"]+)"/g)) assert.ok((await stat(join(root, src))).size < 40 * 1024, src);
  }
});
