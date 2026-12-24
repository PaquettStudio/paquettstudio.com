// Copies a new version of the browser mini game into static/: node scripts/sync-mini-game.mjs <path to its play/ folder>
import { access, cp, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) {
  console.error('Usage: node scripts/sync-mini-game.mjs <path to the play/ folder>');
  process.exit(1);
}
const from = resolve(source);
for (const file of ['index.html', 'game.js', 'style.css']) await access(join(from, file));

const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'static', 'games', 'abyss-angler', 'play');
if (from === target) throw new Error('The source is the site copy itself');
await rm(target, { recursive: true, force: true });
await cp(from, target, { recursive: true });
console.log(`Mini game copied to ${target}`);
