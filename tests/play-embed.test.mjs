import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../build.mjs';
import { checkSite } from './check-site.mjs';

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

test('the mini game is published byte for byte', async () => {
  for (const file of ['index.html', 'game.js', 'style.css', 'fira.woff']) {
    assert.deepEqual(await readFile(join(out, GAME, file)), await readFile(join(root, 'static', GAME, file)), file);
  }
});

test('the release gate asks no footer of the embedded game, but still rejects external resources there', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'embed-gate-'));
  await mkdir(join(dir, GAME), { recursive: true });
  await writeFile(join(dir, GAME, 'index.html'), '<title>T</title><meta name="description" content="D"><script src="https://cdn.example.com/x.js"></script>');
  const errors = await checkSite(dir, { strict: true });
  const about = errors.filter(e => e.includes(GAME));
  assert.deepEqual(about, [`External resource in ${GAME}/index.html: https://cdn.example.com/x.js`]);
});
