/**
 * Write a static HTML file per route after `react-scripts build`.
 *
 * Link previews (WhatsApp, Reddit, Slack) and some crawlers don't run
 * JavaScript, so without this every page looks like the home page to them.
 * Answer pages get their full text; Gita and Gospel pages get their own title,
 * description and canonical. React takes over as usual once it loads.
 */

const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://www.vedantaqa.com';
const BUILD_DIR = process.env.BUILD_PATH || path.join(__dirname, '..', 'build');

const template = fs.readFileSync(path.join(BUILD_DIR, 'index.html'), 'utf8');
const readData = (name) =>
  JSON.parse(fs.readFileSync(path.join(BUILD_DIR, 'data', name), 'utf8'));

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// "<" is escaped so data can never close the surrounding script tag.
const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

function shorten(text, max = 155) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

function clock(seconds) {
  const pad = (n) => String(n).padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(seconds % 60)}` : `${m}:${pad(seconds % 60)}`;
}

function replaceOnce(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`Template has no match for ${pattern}`);
  // A function, so "$" in a question is never read as a replacement pattern.
  return html.replace(pattern, () => replacement);
}

let written = 0;

function writePage(route, { title, description, image, head = '', body = '' }) {
  const url = `${SITE_URL}${route}`;
  const fullTitle = route === '/' ? title : `${title} · Vedanta Answers`;
  const tags = [
    // The home file is also served for unknown addresses, so it names no canonical;
    // App.js adds the right one.
    route === '/' ? '' : `<link rel="canonical" href="${escapeHtml(url)}"/>`,
    `<meta property="og:type" content="website"/>`,
    `<meta property="og:site_name" content="Vedanta Answers"/>`,
    `<meta property="og:title" content="${escapeHtml(title)}"/>`,
    `<meta property="og:description" content="${escapeHtml(description)}"/>`,
    `<meta property="og:url" content="${escapeHtml(url)}"/>`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}"/>` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"/>`,
    head,
  ].join('');

  let html = template;
  html = replaceOnce(html, /<title>.*?<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`);
  html = replaceOnce(
    html,
    /<meta name="description"[^>]*>/,
    `<meta name="description" content="${escapeHtml(description)}"/>`
  );
  html = replaceOnce(html, /<\/head>/, `${tags}</head>`);
  html = replaceOnce(html, /<div id="root"><\/div>/, `<div id="root">${body}</div>`);

  const file = path.join(BUILD_DIR, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  written += 1;
}

const questionLinks = (questions) =>
  `<ul class="question-links">${questions
    .map((q) => `<li><a href="/q/${q.slug}">${escapeHtml(q.title)}</a></li>`)
    .join('')}</ul>`;

function writeQuestionPages() {
  const { questions } = readData('questions.json');
  const bySlug = new Map(questions.map((q) => [q.slug, q]));

  writePage('/q', {
    title: 'All Questions',
    description: `${questions.length} questions on Vedanta, consciousness, karma, meditation and more, answered on video.`,
    body: `<main class="App-main"><div class="question-page"><h2>All questions</h2>${questionLinks(questions)}</div></main>`,
  });

  for (const q of questions) {
    const related = (q.related || []).map((slug) => bySlug.get(slug)).filter(Boolean);
    const hasStart = typeof q.seconds === 'number' && Number.isFinite(q.seconds);
    const answeredBy = q.speaker || 'Swami Sarvapriyananda';
    const from = hasStart && q.seconds
      ? ` Watch ${q.speaker ? 'the' : 'his'} answer from ${clock(q.seconds)}.`
      : ` Watch ${q.speaker ? 'the' : 'his'} answer.`;
    const description = `${answeredBy} answers: “${shorten(q.title, 100)}”${from}`;
    const image = `https://i.ytimg.com/vi/${q.videoId}/hqdefault.jpg`;
    const embedUrl = hasStart
      ? `https://www.youtube-nocookie.com/embed/${q.videoId}?start=${q.seconds}`
      : `https://www.youtube-nocookie.com/embed/${q.videoId}`;
    const watchUrl = hasStart
      ? `https://www.youtube.com/watch?v=${q.videoId}&amp;t=${q.seconds}s`
      : `https://www.youtube.com/watch?v=${q.videoId}`;
    const embedded = {
      ...q,
      relatedQuestions: related.map(({ slug, title }) => ({ slug, title })),
    };

    let head = '';
    if (q.publishedAt) {
      head = `<script type="application/ld+json">${scriptJson({
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name: q.title,
        description,
        thumbnailUrl: [image],
        uploadDate: q.publishedAt,
        embedUrl,
      })}</script>`;
    }
    head += `<script type="application/json" id="question-data">${scriptJson(embedded)}</script>`;

    writePage(`/q/${q.slug}`, {
      title: q.title,
      description,
      image,
      head,
      body:
        `<main class="App-main"><article class="question-page">` +
        `<nav class="question-breadcrumb"><a href="/q">All questions</a></nav>` +
        `<h2>${escapeHtml(q.title)}</h2>` +
        `<p class="question-byline">Answered by ${escapeHtml(answeredBy)}${
          q.videoTitle
            ? ` in “${escapeHtml(q.videoTitle)}”`
            : q.speaker
              ? ''
              : ' in an AskSwami Q&amp;A'
        }</p>` +
        `<p><a href="${watchUrl}">Watch on YouTube</a></p>` +
        `<h3>Related questions</h3>${questionLinks(related)}</article></main>`,
    });
  }
}

function writeGitaPages() {
  const gita = readData('gita-map.json');
  writePage('/gita', {
    title: 'Bhagavad Gita',
    description:
      'The Bhagavad Gita verse by verse, with Sanskrit, transliteration, English and the matching lecture by Swami Sarvapriyananda.',
  });
  for (const [chapter, verseCount] of Object.entries(gita.chapterVerseCounts)) {
    const name = gita.chapterNames[chapter];
    writePage(`/gita/${chapter}`, {
      title: `Gita Chapter ${chapter}`,
      description: `Bhagavad Gita chapter ${chapter}, ${name}: all ${verseCount} verses with lectures by Swami Sarvapriyananda.`,
    });
    for (let verse = 1; verse <= verseCount; verse += 1) {
      const text = gita.verseMap[`${chapter}.${verse}`]?.translation?.text;
      writePage(`/gita/${chapter}/${verse}`, {
        title: `Gita ${chapter}.${verse}`,
        description: shorten(
          `Bhagavad Gita ${chapter}.${verse}${text ? `: ${text}` : `, from the chapter on ${name}.`}`
        ),
      });
    }
  }
}

function writeGospelPages() {
  const gospel = readData('gospel-map.json');
  writePage('/gospel', {
    title: 'Gospel of Sri Ramakrishna',
    description:
      'The Gospel of Sri Ramakrishna chapter by chapter, with talks by Swami Sarvapriyananda and other swamis.',
  });
  for (const { chapterNumber, title, dateText } of gospel.chapters) {
    writePage(`/gospel/${chapterNumber}`, {
      title: `Gospel Chapter ${chapterNumber}`,
      description: shorten(
        `The Gospel of Sri Ramakrishna, chapter ${chapterNumber}: ${title}${dateText ? ` (${dateText})` : ''}, with talks on this chapter.`
      ),
    });
  }
}

function writeLecturesPage() {
  const { sessions } = readData('swami-lectures.json');
  const questionCount = sessions.reduce(
    (count, session) => count + ((session.questions || []).length),
    0
  );
  const items = sessions
    .map((session) => {
      const questions = Array.isArray(session.questions) ? session.questions : [];
      const questionHtml =
        questions.length > 0
          ? `<h5>Questions</h5><ul>${questions
              .map((question) => {
                const title = question.title || question.question || '';
                const timed =
                  typeof question.seconds === 'number' && Number.isFinite(question.seconds);
                const href = timed
                  ? `https://www.youtube.com/watch?v=${session.videoId}&amp;t=${question.seconds}s`
                  : `https://www.youtube.com/watch?v=${session.videoId}`;
                return `<li><a href="${href}">${escapeHtml(title)}</a></li>`;
              })
              .join('')}</ul>`
          : '<h5>Questions</h5><p>Questions from this session will be listed here.</p>';
      return (
        `<li>` +
        `<p>${escapeHtml(session.publishedAt || '')}</p>` +
        `<h4>${escapeHtml(session.title)}</h4>` +
        `<p><a href="https://www.youtube.com/watch?v=${session.videoId}">Watch the full video</a></p>` +
        questionHtml +
        `</li>`
      );
    })
    .join('');

  writePage('/lectures', {
    title: 'Lectures',
    description:
      'Lectures and classes by Swami Sarvapriyananda that are not in the Ask Swami playlist, with closing questions when they are listed.',
    body:
      `<main class="App-main"><div class="lectures-page">` +
      `<h2>Lectures</h2>` +
      `<p>${sessions.length} lectures and classes by Swami Sarvapriyananda that are not in the Ask Swami playlist.</p>` +
      `<p>${questionCount} closing questions are listed under these sessions. When an answer start is missing, the question opens the full video.</p>` +

      `<ul>${items}</ul></div></main>`,
  });
}

writeQuestionPages();
writeGitaPages();
writeGospelPages();
writeLecturesPage();
writePage('/explore', {
  title: 'Explore by Topic',
  description: 'Browse Swami Sarvapriyananda’s answers by topic: consciousness, karma, meditation, maya, death and more.',
});
writePage('/', {
  title: 'Vedanta Answers',
  description:
    'Ask a question about Vedanta and watch Swami Sarvapriyananda answer it. Search his AskSwami Q&A, Bhagavad Gita and Gospel of Sri Ramakrishna talks.',
});

console.log(`Prerendered ${written} pages`);
