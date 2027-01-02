import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { KanjiEntry } from '../src/domain/entities/kanji.ts';
import type { KanjiStrokeData } from '../src/domain/entities/stroke.ts';
import { readJson, toUnicodeHex, writeJson } from './lib/io.ts';
import { parseKanjiVgSvgNode } from './lib/kanjivg-parser.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DATA_DIR = path.resolve(__dirname, '..', 'public', 'data');
const LOCAL_DEFAULT_ZIP = path.join(__dirname, 'data', 'kanjivg-main.zip');
const OUTPUT_FILE = 'kanji-strokes.json';

interface GitHubRelease {
  tag_name?: string;
  assets?: { name: string; browser_download_url: string }[];
}

async function resolveKanjiVgZipPath(tempDir: string): Promise<string> {
  const cliArg = process.argv[2];
  if (cliArg) {
    const resolved = path.resolve(cliArg);
    if (!fs.existsSync(resolved)) {
      throw new Error(`KanjiVG zip not found at ${resolved}`);
    }
    return resolved;
  }

  if (fs.existsSync(LOCAL_DEFAULT_ZIP)) {
    return LOCAL_DEFAULT_ZIP;
  }

  process.stdout.write('Fetching latest KanjiVG release metadata...\n');
  const releaseRes = await fetch(
    'https://api.github.com/repos/KanjiVG/kanjivg/releases/latest',
    { headers: { 'User-Agent': 'kanji-go-stroke-generator' } }
  );
  if (!releaseRes.ok) {
    throw new Error(`Failed to fetch KanjiVG release info (${releaseRes.status})`);
  }

  const release = (await releaseRes.json()) as GitHubRelease;
  const mainAsset = release.assets?.find((a) => a.name.endsWith('-main.zip'));
  if (!mainAsset) {
    throw new Error('Could not find *-main.zip asset in latest KanjiVG release');
  }

  process.stdout.write(`Downloading ${mainAsset.name}...\n`);
  const zipRes = await fetch(mainAsset.browser_download_url);
  if (!zipRes.ok) {
    throw new Error(`Failed to download ${mainAsset.name} (${zipRes.status})`);
  }

  const zipPath = path.join(tempDir, mainAsset.name);
  const buffer = Buffer.from(await zipRes.arrayBuffer());
  fs.writeFileSync(zipPath, buffer);
  return zipPath;
}

async function generate(): Promise<void> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kanjivg-'));
  try {
    const zipPath = await resolveKanjiVgZipPath(tempDir);
    const extractDir = path.join(tempDir, 'extracted');
    fs.mkdirSync(extractDir, { recursive: true });

    process.stdout.write('Extracting KanjiVG SVGs...\n');
    execFileSync('unzip', ['-oq', zipPath, 'kanji/*.svg', '-d', extractDir]);

    const kanjiDir = path.join(extractDir, 'kanji');
    const kanjiEntries = readJson<KanjiEntry[]>(PUBLIC_DATA_DIR, 'kanji.json');
    const strokesByCharacter: Record<string, KanjiStrokeData> = {};
    const missing: string[] = [];
    let withNumsCount = 0;

    for (const entry of kanjiEntries) {
      const code = toUnicodeHex(entry.character);
      const svgPath = path.join(kanjiDir, `${code}.svg`);
      if (!fs.existsSync(svgPath)) {
        missing.push(`${entry.character} (${code})`);
        continue;
      }

      const svgText = fs.readFileSync(svgPath, 'utf8');
      const parsed = parseKanjiVgSvgNode(svgText, code);
      if (!parsed) {
        missing.push(`${entry.character} (${code}, parse error)`);
        continue;
      }

      if (parsed.nums.length > 0) {
        withNumsCount += 1;
      }
      strokesByCharacter[entry.character] = parsed;
    }

    writeJson(PUBLIC_DATA_DIR, OUTPUT_FILE, strokesByCharacter);

    const outputPath = path.join(PUBLIC_DATA_DIR, OUTPUT_FILE);
    const sizeKb = Math.round(fs.statSync(outputPath).size / 1024);
    const writtenCount = Object.keys(strokesByCharacter).length;

    process.stdout.write(
      `Generated public/data/${OUTPUT_FILE}\n` +
        `  kanji written:   ${writtenCount} / ${kanjiEntries.length}\n` +
        `  with stroke nums:${withNumsCount}\n` +
        `  file size:       ${sizeKb} KB (${(sizeKb / 1024).toFixed(2)} MB)\n` +
        (missing.length > 0
          ? `  missing (${missing.length}):    ${missing.join(', ')}\n`
          : '')
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

generate().catch((err: unknown) => {
  process.stderr.write(
    `Error generating kanji strokes: ${err instanceof Error ? err.message : String(err)}\n`
  );
  process.exit(1);
});
