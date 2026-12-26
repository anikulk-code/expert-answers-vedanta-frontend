import React, { useEffect, useState } from 'react';
import { displayTime } from '../../utils/time';
import './Lectures.css';

const SERIES_ORDER = [
  'Public talk',
  'Bhagavad Gita and Isha Upanishad',
  'Gospel of Sri Ramakrishna',
  'Brihadaranyaka Upanishad',
];

function formatDate(isoDate) {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function hasStart(seconds) {
  return typeof seconds === 'number' && Number.isFinite(seconds);
}

function watchUrl(videoId, seconds) {
  return hasStart(seconds)
    ? `https://www.youtube.com/watch?v=${videoId}&t=${seconds}s`
    : `https://www.youtube.com/watch?v=${videoId}`;
}

function groupSessions(sessions) {
  const bySeries = new Map();
  for (const session of sessions) {
    const series = session.series || 'Lectures';
    if (!bySeries.has(series)) bySeries.set(series, []);
    bySeries.get(series).push(session);
  }
  const ordered = [];
  for (const series of SERIES_ORDER) {
    if (bySeries.has(series)) {
      ordered.push({ series, sessions: bySeries.get(series) });
      bySeries.delete(series);
    }
  }
  for (const [series, grouped] of bySeries) {
    ordered.push({ series, sessions: grouped });
  }
  return ordered;
}

function SessionQuestions({ session }) {
  const questions = Array.isArray(session.questions) ? session.questions : [];

  if (questions.length === 0) {
    return (
      <div className="lectures-questions lectures-questions-empty">
        <h4>Questions</h4>
        <p>Questions from this session will be listed here.</p>
      </div>
    );
  }

  return (
    <div className="lectures-questions">
      <h4>Questions</h4>
      <ul>
        {questions.map((question, index) => {
          const title = (question.title || question.question || '').trim();
          if (!title) return null;
          const startsAt = hasStart(question.seconds) ? displayTime(question.seconds) : null;
          return (
            <li key={question.slug || `${session.videoId}-${index}`}>
              <a
                href={watchUrl(session.videoId, question.seconds)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {title}
              </a>
              {startsAt ? (
                <span className="lectures-question-time"> from {startsAt}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function LecturesPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/data/swami-lectures.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Failed to load lectures (${response.status})`);
        return response.json();
      })
      .then((loaded) => {
        if (!cancelled) setData(loaded);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="lectures-page">
        <h2>Lectures</h2>
        <p className="lectures-status lectures-status-error">Error: {error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="lectures-page">
        <h2>Lectures</h2>
        <p className="lectures-status">Loading lectures…</p>
      </div>
    );
  }

  const sessions = data.sessions || [];
  const groups = groupSessions(sessions);
  const listedQuestions = sessions.reduce(
    (count, session) => count + (session.questions || []).length,
    0
  );
  const missingStarts = sessions.some((session) =>
    (session.questions || []).some((question) => !hasStart(question.seconds))
  );

  return (
    <div className="lectures-page">
      <header className="lectures-header">
        <h2>Lectures</h2>
        <p className="lectures-byline">
          {sessions.length} lectures and classes by Swami Sarvapriyananda that
          are not in the Ask Swami playlist. Guest speakers are not included.
        </p>
        <p className="lectures-note">
          {listedQuestions > 0
            ? `${listedQuestions} closing questions are listed under these sessions.`
            : 'Each session has room for its closing questions. Those questions are not listed yet.'}
          {missingStarts
            ? ' When an answer start is missing, the question opens the full video.'
            : ''}
        </p>
      </header>

      {groups.map(({ series, sessions: groupSessionsList }) => (
        <section key={series} className="lectures-series">
          <h3>{series}</h3>
          <ul className="lectures-list">
            {groupSessionsList.map((session) => (
              <li key={session.videoId} className="lectures-session">
                <p className="lectures-session-meta">{formatDate(session.publishedAt)}</p>
                <h4 className="lectures-session-title">{session.title}</h4>
                <p className="lectures-session-actions">
                  <a
                    href={watchUrl(session.videoId)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Watch the full video
                  </a>
                </p>
                <SessionQuestions session={session} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default LecturesPage;
