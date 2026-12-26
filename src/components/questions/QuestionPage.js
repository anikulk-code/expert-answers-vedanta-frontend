import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CopyLinkButton from '../CopyLinkButton';
import { useQuestions } from '../../hooks/useQuestions';
import { displayTime } from '../../utils/time';
import { trackVideoClick } from '../../utils/usage';
import './Questions.css';

// scripts/prerender.js embeds this page's question in the HTML, so a visitor
// arriving from search sees it without waiting for the full question list.
function readEmbeddedQuestion(slug) {
  try {
    const embedded = JSON.parse(document.getElementById('question-data').textContent);
    return embedded.slug === slug ? embedded : null;
  } catch (err) {
    return null;
  }
}

function QuestionPage() {
  const { slug } = useParams();
  const { questions, error, findBySlug } = useQuestions();
  const [embedded] = useState(() => readEmbeddedQuestion(slug));
  const question = findBySlug(slug) || (embedded?.slug === slug ? embedded : null);
  const notFound = !question && Boolean(questions);

  useEffect(() => {
    if (question) document.title = `${question.title} · Vedanta Answers`;
    else if (notFound) document.title = 'Question not found · Vedanta Answers';
  }, [question, notFound]);

  // Unknown addresses still return 200 from the host; keep them out of search.
  useEffect(() => {
    if (!notFound) return undefined;
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, [notFound]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!question) {
    return (
      <div className="question-page">
        {notFound ? (
          <>
            <h2>We couldn&apos;t find that question</h2>
            <p>
              <Link to="/q">See all questions</Link> or <Link to="/">ask your own</Link>.
            </p>
          </>
        ) : (
          <p>{error ? `Error: ${error}` : 'Loading question…'}</p>
        )}
      </div>
    );
  }

  const { title, videoId, seconds, videoTitle, topics, speaker } = question;
  const related = questions
    ? (question.related || []).map(findBySlug).filter(Boolean)
    : question.relatedQuestions || [];
  // A recorded start time is a finite number, including 0. A missing time
  // opens the full video and must not invent start= or &t=.
  const hasStart = typeof seconds === 'number' && Number.isFinite(seconds);
  const startsAt = hasStart ? displayTime(seconds) : null;
  const embedSrc = hasStart
    ? `https://www.youtube-nocookie.com/embed/${videoId}?start=${seconds}`
    : `https://www.youtube-nocookie.com/embed/${videoId}`;
  const youtubeHref = hasStart
    ? `https://www.youtube.com/watch?v=${videoId}&t=${seconds}s`
    : `https://www.youtube.com/watch?v=${videoId}`;
  const answeredBy = speaker || 'Swami Sarvapriyananda';

  return (
    <article className="question-page">
      <nav className="question-breadcrumb">
        <Link to="/q">All questions</Link>
      </nav>
      <h2>{title}</h2>
      <p className="question-byline">
        Answered by {answeredBy}
        {videoTitle ? ` in “${videoTitle}”` : speaker ? '' : ' in an AskSwami Q&A'}
      </p>

      <div className="question-video">
        <iframe
          key={slug}
          src={embedSrc}
          title={title}
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>

      <div className="question-actions">
        <a
          href={youtubeHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackVideoClick(title)}
        >
          Watch on YouTube{startsAt ? ` from ${startsAt}` : ''}
        </a>
        <CopyLinkButton key={slug} path={`/q/${slug}`} />
      </div>

      {topics?.length > 0 && <p className="question-topics">Topics: {topics.join(', ')}</p>}

      {related.length > 0 && (
        <section>
          <h3>Related questions</h3>
          <ul className="question-links">
            {related.map((q) => (
              <li key={q.slug}>
                <Link to={`/q/${q.slug}`}>{q.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="question-ask">
        <Link to="/">Ask your own question</Link>
      </p>
    </article>
  );
}

export default QuestionPage;
