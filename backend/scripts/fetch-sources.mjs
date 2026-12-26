#!/usr/bin/env node
// Downloads the Quran and the six books of hadith from pinned sources and
// writes the compact files the backend loads into the database on start
// (backend/data/sources). Run it again only to move to newer source data:
//
//   node scripts/fetch-sources.mjs
//
// Sources:
// - Quran: Tanzil "Simple" text, copied verbatim as its licence requires.
// - Hadith: fawazahmed0/hadith-api (public domain), Arabic with harakat,
//   pinned to a commit. Sahih Muslim takes Abd al-Baqi's numbering (the one
//   students cite) from the English edition's "arabicnumber" field.
import { mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const OUT_DIR = path.join(import.meta.dirname, '..', 'data', 'sources');
const HADITH_COMMIT = 'df57907be35291c91ad6a6691180e22ca9920784';
const HADITH_BASE = `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@${HADITH_COMMIT}/editions`;
const TANZIL_URL =
  'https://tanzil.net/pub/download/index.php?marks=true&sajdah=true&rub=false&tatweel=true&quranType=simple&outType=txt-2&agree=true';
const HADITH_COLLECTIONS = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah'];
/** Bump when the files' layout changes, so servers reload them. */
const FORMAT = 1;

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

async function fetchQuran() {
  const text = await download(TANZIL_URL);
  const version = /Tanzil Quran Text \(Simple, Version ([\d.]+)\)/.exec(text)?.[1];
  const ayat = text.split('\n').filter((line) => /^\d+\|\d+\|/.test(line)).length;
  if (!version || ayat !== 6236) throw new Error(`Unexpected Tanzil file: version ${version}, ${ayat} ayat`);
  await writeFile(path.join(OUT_DIR, 'quran-simple.txt.gz'), gzipSync(text, { level: 9 }));
  return { file: 'quran-simple.txt.gz', version: `tanzil-simple-${version}.f${FORMAT}`, count: ayat };
}

/** "402.2" → number 402, variant 2; "8.01" → 8, variant 1; "7" → 7, variant 0. */
function splitNumber(label) {
  const [whole, fraction] = label.split('.');
  return { number: Number(whole), variant: fraction ? Number(fraction) : 0 };
}

async function fetchHadith(collection) {
  const arabic = JSON.parse(await download(`${HADITH_BASE}/ara-${collection}.min.json`));
  // Muslim's Arabic edition is numbered straight through; the English one maps each hadith to Abd al-Baqi's number.
  const labels =
    collection === 'muslim'
      ? new Map(
          JSON.parse(await download(`${HADITH_BASE}/eng-muslim.min.json`)).hadiths.map((h) => [h.hadithnumber, h.arabicnumber]),
        )
      : null;
  const lines = [];
  for (const hadith of arabic.hadiths) {
    const text = hadith.text?.trim();
    const label = labels ? labels.get(hadith.hadithnumber) : String(hadith.hadithnumber);
    if (!text || label === undefined || label === null || label === '') continue;
    const { number, variant } = splitNumber(String(label));
    lines.push(JSON.stringify({ n: number, v: variant, l: String(label), t: text }));
  }
  const file = `hadith-${collection}.jsonl.gz`;
  await writeFile(path.join(OUT_DIR, file), gzipSync(lines.join('\n') + '\n', { level: 9 }));
  return { file, version: `hadith-api-${HADITH_COMMIT.slice(0, 12)}.f${FORMAT}`, count: lines.length };
}

await mkdir(OUT_DIR, { recursive: true });
const datasets = { quran: await fetchQuran() };
for (const collection of HADITH_COLLECTIONS) datasets[collection] = await fetchHadith(collection);
await writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify({ datasets }, null, 2) + '\n');
for (const [name, dataset] of Object.entries(datasets)) console.log(`${name}: ${dataset.count} entries → ${dataset.file}`);
