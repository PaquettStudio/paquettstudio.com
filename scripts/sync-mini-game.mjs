// Copies a new version of a browser mini game into static/: node scripts/sync-mini-game.mjs <path to its play/ folder> [abyss-angler|willowonder|slabfall]
// Willowonder comes from Tools/teaser.ps1 of its own project: the folder Builds/Web.
// Slabfall comes from tools/joc_site.py of its own project.
// The copy of its index.html gets the few lines that show the company details when the game is opened on its own.
// The company details themselves are not written here: build.mjs takes them from the footer in src/layout.html.
import { access, cp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LEGAL_LINE_MARK = '<!--legal-line-->';

/** Folder under static/games -> files without which a copy cannot be complete. */
export const MINI_GAMES = {
  'abyss-angler': ['index.html', 'game.js', 'style.css'],
  willowonder: ['index.html', 'start.js', 'style.css', 'licences.txt', 'Build'],
  slabfall: ['index.html', 'game.js', 'style.css', 'fira.woff', 'OFL.txt', 'icon.jpg'],
};

const HEAD = `<link rel="stylesheet" href="/assets/css/mini-game-frame.css">
<script src="/assets/js/mini-game-frame.js"></script>
`;
const line = game => `<footer class="site-line">
  <p><a href="/games/${game}/">Back to paquettstudio.com</a></p>
  ${LEGAL_LINE_MARK}
</footer>
`;

function insertBefore(html, tag, block) {
  const parts = html.split(tag);
  if (parts.length !== 2) throw new Error(`Expected exactly one ${tag} in the game's index.html`);
  return parts[0] + block + tag + parts[1];
}

export async function syncMiniGame(source, target, game = 'abyss-angler') {
  const from = resolve(source);
  if (from === resolve(target)) throw new Error('The source is the site copy itself');
  for (const file of MINI_GAMES[game]) await access(join(from, file));
  const original = await readFile(join(from, 'index.html'), 'utf8');
  if (original.includes('mini-game-frame')) throw new Error('The source already carries the site line');
  const page = insertBefore(insertBefore(original.replace(/\r\n/g, '\n'), '</head>', HEAD), '</body>', line(game));
  await rm(target, { recursive: true, force: true });
  await cp(from, target, { recursive: true });
  await writeFile(join(target, 'index.html'), page);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [source, game = 'abyss-angler'] = process.argv.slice(2);
  if (!source || !MINI_GAMES[game]) {
    console.error(`Usage: node scripts/sync-mini-game.mjs <path to the play/ folder> [${Object.keys(MINI_GAMES).join('|')}]`);
    process.exit(1);
  }
  const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'static', 'games', game, 'play');
  await syncMiniGame(source, target, game);
  console.log(`Mini game copied to ${target}`);
}
