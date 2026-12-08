/**
 * Build and bundle script for "灯光球场五人制：红坊 vs 蓝巷" (Urban-Village Night-Cage 5-a-Side Soccer).
 *
 * Stages the offline browser game (`game/`) and showcase renders (`screenshots/`) into the
 * output directory (`MAKEFUN_OUTPUT_DIR` or `/output`), then compiles the canonical
 * `dossier.json` archive using make.fun's vendored bundler contract.
 *
 * Runs directly under Node 22 with zero external dependencies and deterministic byte output.
 */

import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  GAME_PATH_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

/** Gate caps enforced by the make.fun best-soccer-game scorer. */
const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

const ENTRY_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Stable code-unit comparison so directory walks never depend on OS locale or inode order. */
function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Recursively copies plain files and subdirectories from `srcDir` into `dstDir`.
 * Rejects symlinks or special files early so `buildDossier` always receives a clean tree.
 */
function mirrorPlainTree(srcDir: string, dstDir: string): number {
  rmSync(dstDir, { recursive: true, force: true });
  mkdirSync(dstDir, { recursive: true });

  let copiedFiles = 0;
  const entries = readdirSync(srcDir).sort(compareCodeUnits);

  for (const name of entries) {
    const srcPath = join(srcDir, name);
    const dstPath = join(dstDir, name);
    const stat = lstatSync(srcPath);

    if (stat.isDirectory()) {
      copiedFiles += mirrorPlainTree(srcPath, dstPath);
    } else if (stat.isFile()) {
      copyFileSync(srcPath, dstPath);
      copiedFiles += 1;
    } else {
      throw new Error(`Unsupported non-regular file in staging tree: ${srcPath}`);
    }
  }

  return copiedFiles;
}

function bundleEntry(): void {
  const srcGameDir = join(ENTRY_ROOT, 'game');
  const srcShotsDir = join(ENTRY_ROOT, 'screenshots');
  const dstGameDir = join(OUTPUT_DIR, 'game');
  const dstShotsDir = join(OUTPUT_DIR, 'screenshots');

  mkdirSync(OUTPUT_DIR, { recursive: true });

  const gameFileCount = mirrorPlainTree(srcGameDir, dstGameDir);
  const screenshotCount = mirrorPlainTree(srcShotsDir, dstShotsDir);

  const dossierBytes = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);

  process.stdout.write(
    `Bundled 灯光球场五人制：红坊 vs 蓝巷 -> ${OUTPUT_DIR} ` +
      `(game files: ${gameFileCount}, screenshots: ${screenshotCount}, dossier bytes: ${dossierBytes.byteLength})\n`,
  );
}

bundleEntry();
