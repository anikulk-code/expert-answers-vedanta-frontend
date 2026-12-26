/**
 * Generate public/sitemap.xml from the shipped question, Gita and Gospel data.
 *
 * Usage:
 *   node scripts/build-sitemap.js
 *
 * Runs automatically before `react-scripts build` (see package.json).
 */

const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://www.vedantaqa.com';
const DATA_DIR = path.join(__dirname, '..', 'public', 'data');
const OUTPUT_PATH = path.join(__dirname, '..', 'public', 'sitemap.xml');

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Google only uses lastmod; changefreq/priority are ignored, so keep entries minimal.
function urlEntry(loc, lastmod) {
  return [
    '  <url>',
    `    <loc>${xmlEscape(loc)}</loc>`,
    lastmod ? `    <lastmod>${xmlEscape(lastmod)}</lastmod>` : null,
    '  </url>',
  ]
    .filter(Boolean)
    .join('\n');
}

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));
}

function main() {
  const gita = readJson('gita-map.json');
  const gospel = readJson('gospel-map.json');
  const { questions, updatedAt } = readJson('questions.json');
  const lectures = readJson('swami-lectures.json');

  const gitaDate = toDate(gita.updatedAt || gita.generatedAt);
  const gospelDate = toDate(gospel.updatedAt || gospel.generatedAt);
  const questionsDate = toDate(updatedAt);
  const lecturesDate = toDate(lectures.updatedAt);
  const siteDate = [gitaDate, gospelDate, questionsDate, lecturesDate].filter(Boolean).sort().pop() || null;

  const entries = [
    urlEntry(`${SITE_URL}/`, siteDate),
    urlEntry(`${SITE_URL}/explore`, siteDate),
    urlEntry(`${SITE_URL}/lectures`, lecturesDate),
    urlEntry(`${SITE_URL}/q`, questionsDate),
    urlEntry(`${SITE_URL}/gita`, gitaDate),
    urlEntry(`${SITE_URL}/gospel`, gospelDate),
  ];

  for (const { slug } of questions) {
    entries.push(urlEntry(`${SITE_URL}/q/${slug}`, questionsDate));
  }

  const chapterVerseCounts = gita.chapterVerseCounts || {};
  for (let chapter = 1; chapter <= 18; chapter += 1) {
    const verseCount = chapterVerseCounts[String(chapter)];
    if (!verseCount) continue;
    entries.push(urlEntry(`${SITE_URL}/gita/${chapter}`, gitaDate));
    for (let verse = 1; verse <= verseCount; verse += 1) {
      entries.push(urlEntry(`${SITE_URL}/gita/${chapter}/${verse}`, gitaDate));
    }
  }

  const gospelChapterCount =
    gospel.chapterCount || (Array.isArray(gospel.chapters) ? gospel.chapters.length : 0);
  for (let chapter = 1; chapter <= gospelChapterCount; chapter += 1) {
    entries.push(urlEntry(`${SITE_URL}/gospel/${chapter}`, gospelDate));
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries.join('\n'),
    '</urlset>',
    '',
  ].join('\n');

  fs.writeFileSync(OUTPUT_PATH, xml);
  console.log(`Wrote ${OUTPUT_PATH} (${entries.length} URLs)`);
}

main();
