// Hand-in program for Skyflip Isles (Node 22, standard library only). It copies the game's static
// files from game/ and the four screenshots from screenshots/ into the output directory, then writes
// dossier.json with make.fun's vendored library. It only ever creates and copies: nothing is removed,
// so running it twice writes the same bytes twice.
//
// Serve and play it locally with `node serve.ts` (http://localhost:8080), then hand it in with
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

const shots = join(here, 'screenshots');
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shots)) cpSync(shots, join(out, 'screenshots'), { recursive: true });

// The caps the scorer applies to what it reads: the source text cap shapes the dossier's bytes, and
// the rest are the limits an entry must stay inside (4 screenshots of at most 256 KiB, 993 entries and
// 48 MiB under game/, paths of at most 1000 bytes).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`handed in ${out}`);
