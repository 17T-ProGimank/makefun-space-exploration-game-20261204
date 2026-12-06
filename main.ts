// LUMENWAKE — Chart the Starless Reach: hand-in program (Node 22, standard
// library only). The game is this directory's game/ folder — plain static files
// a desktop browser loads offline (game/index.html and its ES modules, no
// library, no network request) — and this program hands it in: it copies game/
// and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes; game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(listRefusals(out, err));
  process.exitCode = 1;
}

// Every refusal buildDossier would make of the copied tree, one line each, so a
// local run names the problem instead of stopping at the first one.
function listRefusals(dir: string, err: Error): string {
  const problems: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  try {
    let count = 0;
    let bytes = 0;
    const stack = [''];
    let sawIndex = false;
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const base = rel === '' ? gameDir : join(gameDir, rel);
      for (const entry of readdirSync(base, { withFileTypes: true })) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        count++;
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') {
            sawIndex = true;
            if (st.size > 1048576) problems.push(`dossier cap: game/index.html is ${fmt(st.size)} bytes (max 1,048,576)`);
          }
        } else {
          problems.push(`dossier: game/${path} is a symbolic link or special file`);
        }
        if (Buffer.byteLength(path) > 1000) problems.push(`dossier cap: game/${path} is a path over 1,000 bytes`);
      }
    }
    if (!sawIndex) problems.push('dossier: game/index.html is missing');
    if (count > 993) problems.push(`dossier cap: game/ has ${fmt(count)} files and directories (max 993)`);
    if (bytes > 50331648) problems.push(`dossier cap: game/ files come to ${fmt(bytes)} bytes (max 50,331,648)`);
  } catch {
    problems.push('dossier: game/ cannot be read');
  }
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max 262,144)`);
    }
  } catch {
    problems.push('dossier: screenshots/ cannot be read');
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length} ${problems.length === 1 ? 'reason' : 'reasons'}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
