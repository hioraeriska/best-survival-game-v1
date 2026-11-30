// Emberfall Vale — the hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier, exactly
// as the scorer rebuilds it. The output directory itself is never removed:
// the grader mounts it read-only at its root, so only its contents are
// written, never the directory.
import { buildDossier } from './vendor/makefun-game.ts';
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Copy a tree file by file (directories created, files overwritten) so a
// second run over the same output writes the same bytes, with no removal
// of anything the program did not create.
function copyTree(srcDir, dstDir) {
  mkdirSync(dstDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const src = join(srcDir, entry.name);
    const dst = join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dst);
    } else if (entry.isFile()) {
      copyFileSync(src, dst);
    }
  }
}

function handIn() {
  mkdirSync(outDir, { recursive: true });
  copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
  copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  // Sanity: the hand-in is only complete when the game and its shots land.
  if (!existsSync(join(outDir, 'game', 'index.html'))) {
    throw new Error('hand-in incomplete: game/index.html missing from output');
  }
  const shots = readdirSync(join(outDir, 'screenshots')).filter((f) => !f.startsWith('.'));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`hand-in incomplete: expected 3-4 screenshots, found ${shots.length}`);
  }
  return { dossierBytes: dossier.length, shots: shots.length };
}

const result = handIn();
console.log(`Emberfall Vale handed in: dossier.json is ${result.dossierBytes} bytes, ${result.shots} screenshots.`);
