/**
 * Build public/data/questions.json (AskSwami questions plus untimed lecture
 * questions) from the backend repo's corpus files and lecture-questions.json.
 * Run after new videos are added:
 *
 *   node scripts/build-questions-data.js [--refresh-topics] [path-to-backend-repo]
 *
 * --refresh-topics re-reads the Explore topics from the live API into
 * scripts/data/explore-topics.json; otherwise the saved copy is used.
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const refreshTopics = args.includes('--refresh-topics');
const BACKEND_DIR =
  args.find((arg) => !arg.startsWith('--')) ||
  path.join(__dirname, '..', '..', 'expert-answers-backend');
const TOPICS_PATH = path.join(__dirname, 'data', 'explore-topics.json');
const OUTPUT_PATH = path.join(__dirname, '..', 'public', 'data', 'questions.json');
const LECTURE_PATH = path.join(__dirname, 'data', 'lecture-questions.json');
const API_URL = 'https://expertanswersapi-ege8htfcg5a0bgbk.westus2-01.azurewebsites.net';
const RELATED_COUNT = 5;

const STOP_WORDS = new Set(
  'a an and are as at be been but by can could do does for from had has have how i if in into is it its me my of on one or our should so that the their them then there these they this to us was we were what when where which who why will with would you your truly really become get way'.split(' ')
);

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const readBackend = (name) => readJson(path.join(BACKEND_DIR, name));

function toSeconds(timestamp) {
  return timestamp.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

// Older video descriptions wrap long questions over several lines, and the
// corpus kept only the first line. Recover the full text from the description.
function parseDescription(description) {
  const bySeconds = {};
  let current = null;
  for (const line of (description || '').split('\n')) {
    const start = line.match(/^\s*(\d{1,2}(?::\d{2}){1,2})\s*-+\s*(.*)$/);
    if (start) {
      current = toSeconds(start[1]);
      bySeconds[current] = start[2];
    } else if (!line.trim() || /https?:\/\/|^►/.test(line)) {
      current = null;
    } else if (current !== null) {
      bySeconds[current] += ` ${line.trim()}`;
    }
  }
  return bySeconds;
}

function cleanTitle(text) {
  return text
    .replace(/Â/g, '')
    .replace(/""/g, '"')
    .replace(/Conciousness/g, 'Consciousness')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—]+/, '')
    .replace(/^\[Part \d+\]\s*/i, '')
    // "a) …" is a leftover list marker unless the text goes on to "b) …".
    .replace(/^\(?a\)\s*(?!.*\bb\))/i, '')
    .replace(/^\(?[b-d]\)\s*/i, '')
    .replace(/\?\.+\s*$/, '?')
    .trim();
}

function slugify(title) {
  const words = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  let slug = '';
  for (const word of words) {
    if (slug && slug.length + word.length + 1 > 70) break;
    slug = slug ? `${slug}-${word}` : word;
  }
  // A cut-off slug should not end on a dangling "for-the-sake-of".
  const kept = slug.split('-');
  if (kept.length < words.length) {
    while (kept.length > 4 && STOP_WORDS.has(kept[kept.length - 1])) kept.pop();
  }
  return kept.join('-');
}

async function loadTopics() {
  if (refreshTopics) {
    const get = async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      return response.json();
    };
    const topics = {};
    for (const { tag } of await get(`${API_URL}/api/tags`)) {
      if (tag === 'Other') continue;
      const byVideo = {};
      for (const q of await get(`${API_URL}/api/tags/${encodeURIComponent(tag)}/questions`)) {
        const videoId = q.videoLink.split('v=')[1];
        (byVideo[videoId] = byVideo[videoId] || []).push(toSeconds(q.time));
      }
      topics[tag] = Object.entries(byVideo)
        .map(([videoId, times]) => `${videoId}:${times.join(',')}`)
        .join(' ');
    }
    fs.writeFileSync(TOPICS_PATH, `${JSON.stringify(topics, null, 1)}\n`);
  }

  const byKey = {};
  for (const [topic, packed] of Object.entries(readJson(TOPICS_PATH))) {
    for (const group of packed.split(' ')) {
      const [videoId, times] = group.split(':');
      for (const time of times.split(',')) {
        const key = `${videoId}:${time}`;
        (byKey[key] = byKey[key] || []).push(topic);
      }
    }
  }
  return byKey;
}

function wordSet(text) {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
  );
}

function wordSimilarity(a, b, weight) {
  let shared = 0;
  let all = 0;
  for (const word of new Set([...a, ...b])) {
    all += weight(word);
    if (a.has(word) && b.has(word)) shared += weight(word);
  }
  return all ? shared / all : 0;
}

function dot(a, b) {
  let total = 0;
  for (let i = 0; i < a.length; i += 1) total += a[i] * b[i];
  return total;
}

async function main() {
  const corpus = readBackend('askswami_questions.json');
  const tagged = readBackend('askswami_chapters_tagged.json');
  const topicsByKey = await loadTopics();

  const videos = {};
  for (const chapter of tagged) {
    videos[chapter.video_id] = videos[chapter.video_id] || {
      title: chapter.video_title,
      publishedAt: chapter.publishedAt,
      fullText: parseDescription(chapter.description),
    };
  }

  // Embeddings are optional local files, indexed like the distilled questions.
  const embeddingByKey = {};
  try {
    const distilled = readBackend('askswami_questions_distilled.json').questions;
    const urlByIndex = Object.fromEntries(distilled.map((q) => [q.index, q.url]));
    for (const { index, embedding } of readBackend('askswami_questions_embeddings.json').embeddings) {
      const match = (urlByIndex[index] || '').match(/v=([\w-]+)&t=(\d+)s/);
      if (match) embeddingByKey[`${match[1]}:${match[2]}`] = embedding;
    }
  } catch (err) {
    console.warn(`No embeddings (${err.message}); related questions use shared words only.`);
  }

  const questionKey = (q) =>
    typeof q.seconds === 'number' && Number.isFinite(q.seconds)
      ? `${q.videoId}:${q.seconds}`
      : `${q.videoId}:untimed:${q.title}`;

  // Published URLs must not change when wording is tidied later.
  const previousSlugs = fs.existsSync(OUTPUT_PATH)
    ? Object.fromEntries(readJson(OUTPUT_PATH).questions.map((q) => [questionKey(q), q.slug]))
    : {};
  const usedSlugs = new Set(Object.values(previousSlugs));

  const questions = corpus.map((item) => {
    const videoId = item.url.match(/v=([\w-]+)/)[1];
    const seconds = Number((item.url.match(/&t=(\d+)s/) || [0, 0])[1]);
    const key = `${videoId}:${seconds}`;
    const video = videos[videoId];
    const full = video?.fullText[seconds];
    const title = cleanTitle(
      full && full.length > item.question.length ? full : item.question
    );

    let slug = previousSlugs[key];
    if (!slug) {
      const base = slugify(title);
      slug = base;
      for (let n = 2; usedSlugs.has(slug); n += 1) slug = `${base}-${n}`;
      usedSlugs.add(slug);
    }

    return {
      slug,
      title,
      videoId,
      seconds,
      videoTitle: video?.title || null,
      publishedAt: video?.publishedAt || null,
      topics: topicsByKey[key] || [],
    };
  });

  const words = questions.map((q) => wordSet(q.title));
  const frequency = {};
  words.forEach((set) => set.forEach((w) => { frequency[w] = (frequency[w] || 0) + 1; }));
  const weight = (word) => Math.log(questions.length / frequency[word]);

  questions.forEach((question, i) => {
    const mine = embeddingByKey[`${question.videoId}:${question.seconds}`];
    const scored = questions
      .map((other, j) => {
        if (i === j) return null;
        const theirs = embeddingByKey[`${other.videoId}:${other.seconds}`];
        // Word overlap covers questions added since the embeddings were built.
        const score = mine && theirs ? dot(mine, theirs) : wordSimilarity(words[i], words[j], weight);
        return { slug: other.slug, score, comparable: mine ? Boolean(theirs) : score > 0.08 };
      })
      .filter((entry) => entry && entry.comparable)
      .sort((a, b) => b.score - a.score);
    question.related = scored.slice(0, RELATED_COUNT).map((entry) => entry.slug);
  });

  // Lecture rows have no answer-start time. Keep them ahead of the Ask Swami
  // list and do not invent seconds, start=, or &t=.
  if (fs.existsSync(LECTURE_PATH)) {
    const lectures = readJson(LECTURE_PATH).map((item) => {
      const title = item.question;
      const key = questionKey({ videoId: item.videoId, title, seconds: null });
      let slug = previousSlugs[key];
      if (!slug) {
        const base = slugify(title);
        slug = base;
        for (let n = 2; usedSlugs.has(slug); n += 1) slug = `${base}-${n}`;
        usedSlugs.add(slug);
      }
      return {
        slug,
        title,
        videoId: item.videoId,
        seconds: null,
        videoTitle: item.videoTitle || null,
        publishedAt: item.publishedAt || null,
        speaker: item.speaker || null,
        topics: ['2026 Lectures'],
        related: [],
      };
    });
    const lectureSlugs = new Set(lectures.map((q) => q.slug));
    lectures.forEach((question) => {
      question.related = lectures
        .filter((other) => other.videoId === question.videoId && other.slug !== question.slug)
        .map((other) => other.slug)
        .slice(0, RELATED_COUNT);
    });
    questions.unshift(...lectures);
    // Existing Ask Swami related lists stay as they were; only drop a slug that
    // somehow collided with a lecture page.
    questions.forEach((question) => {
      if (!lectureSlugs.has(question.slug)) {
        question.related = (question.related || []).filter((slug) => !lectureSlugs.has(slug));
      }
    });
  }

  const json = { updatedAt: new Date().toISOString().slice(0, 10), questions };
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(json)}\n`);

  const known = new Set(
    questions
      .filter((q) => typeof q.seconds === 'number' && Number.isFinite(q.seconds))
      .map((q) => `${q.videoId}:${q.seconds}`)
  );
  const unmatched = Object.keys(topicsByKey).filter((key) => !known.has(key));
  console.log(
    `Wrote ${questions.length} questions; ${Object.keys(embeddingByKey).length} embeddings, ` +
      `${questions.filter((q) => q.topics.length).length} with topics, ` +
      `${unmatched.length} topic entries unmatched ${unmatched.join(' ')}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
