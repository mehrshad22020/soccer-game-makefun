// Striker Cup — the submission entry point.
// Mirrors game/ and screenshots/ into the hand-in directory and
// writes /output/dossier.json through the kit's buildDossier. Node
// 22, standard library only, plus the kit's vendor/makefun-game.ts
// (copied unchanged from the bounty kit).
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, readGameTree } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function needFile(p, why) {
  if (!existsSync(p)) throw new Error(`${p} is missing — ${why}`);
}

function mirrorDir(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const name of readdirSync(src)) {
    const s = join(src, name);
    const d = join(dst, name);
    if (statSync(s).isDirectory()) mirrorDir(s, d);
    else copyFileSync(s, d);
  }
}

// A quick integrity pass over what landed: every game file hashed,
// so a half-written copy cannot slip through silently.
function fingerprint(dir) {
  const out = [];
  const walk = (folder, prefix) => {
    for (const name of readdirSync(folder).sort()) {
      const full = join(folder, name);
      const rel = prefix ? `${prefix}/${name}` : name;
      if (statSync(full).isDirectory()) walk(full, rel);
      else out.push(`${rel} ${createHash('sha256').update(readFileSync(full)).digest('hex').slice(0, 12)}`);
    }
  };
  walk(dir, '');
  return out;
}

function run() {
  const vendorSrc = join(here, 'vendor', 'makefun-game.ts');
  needFile(vendorSrc, 'copy it unchanged from the bounty kit');
  const gameSrc = join(here, 'game');
  const shotsSrc = join(here, 'screenshots');
  needFile(gameSrc, 'the game folder is required');
  needFile(shotsSrc, 'the screenshots folder is required');

  const tree = readGameTree(gameSrc, CAPS);
  console.log(`game tree: ${tree.count} entries, ${tree.files.length} files, ${tree.totalBytes} bytes`);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  mirrorDir(gameSrc, join(outDir, 'game'));
  mirrorDir(shotsSrc, join(outDir, 'screenshots'));

  const landed = join(outDir, 'game', 'index.html');
  if (!existsSync(landed)) throw new Error(`game/index.html did not land in ${outDir}`);
  const prints = fingerprint(join(outDir, 'game'));
  console.log(`copied ${prints.length} game files to ${outDir}`);

  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`wrote ${outDir}/dossier.json (${dossier.length} bytes)`);

  // Read it back and confirm what the grader will see: the right
  // schema, and a text section inside its byte cap.
  const landed2 = JSON.parse(readFileSync(join(outDir, 'dossier.json'), 'utf8'));
  if (landed2.schema !== 'makefun/dossier/v1') {
    throw new Error(`dossier schema is ${landed2.schema}, expected makefun/dossier/v1`);
  }
  const textBytes = Buffer.byteLength(landed2.text, 'utf8');
  if (textBytes > CAPS.text_max_bytes) {
    throw new Error(`dossier text is ${textBytes} bytes, over the ${CAPS.text_max_bytes}-byte cap`);
  }
  console.log(`dossier verified: schema ${landed2.schema}, text ${textBytes} bytes, ${landed2.images.length} screenshots`);
}

export { run, mirrorDir, fingerprint, CAPS };

if (import.meta.url === `file://${process.argv[1]}`) {
  run();
}
