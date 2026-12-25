import React from 'react';
import { Link } from 'react-router-dom';
import './AnswerList.css';
import CopyLinkButton from './CopyLinkButton';
import QueueSection from './QueueSection';
import { useQuestions } from '../hooks/useQuestions';
import { displayTime, timeToSeconds } from '../utils/time';
import { trackVideoClick } from '../utils/usage';

// The source playlist titles carry artifacts like a leading "- " or a trailing
// "?." — tidy them for display without touching the underlying data.
function cleanTitle(title) {
  if (!title) return title;
  return title
    .replace(/^[\s\-–—]+/, '')
    .replace(/\?\.+\s*$/, '?')
    .replace(/\s+/g, ' ')
    .trim();
}

function AnswerCard({ answer, showRelatedLabel = false }) {
  const hasTimestamp = answer.time && answer.time !== '00:00:00';
  const videoHref =
    answer.videoLink + (hasTimestamp ? `&t=${timeToSeconds(answer.time)}s` : '');
  const title = cleanTitle(answer.questionTitle);
  const timeLabel = hasTimestamp ? displayTime(answer.time) : null;
  const { findByVideo } = useQuestions();
  const page = findByVideo(answer.videoLink, timeToSeconds(answer.time));
  const handleVideoClick = () => trackVideoClick(answer.questionTitle);

  return (
    <div className="answer-card">
      <div className="answer-content">
        {answer.thumbnail && (
          <div className="thumbnail-container">
            <a
              href={videoHref}
              target="_blank"
              rel="noopener noreferrer"
              className="thumbnail-link"
              onClick={handleVideoClick}
            >
              <img
                src={answer.thumbnail}
                alt={title || 'Video thumbnail'}
                className="thumbnail"
              />
              <div className="play-icon-overlay">
                <svg
                  width="64"
                  height="64"
                  viewBox="0 0 24 24"
                  fill="white"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              {timeLabel && (
                <span className="timestamp-badge">Answer at {timeLabel}</span>
              )}
            </a>
          </div>
        )}
        <div className="answer-details">
          {showRelatedLabel && <span className="related-answer-label">Related</span>}
          {title && (
            <h3 className="question-title">
              <a
                href={videoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="question-title-link"
                onClick={handleVideoClick}
              >
                {title}
              </a>
            </h3>
          )}
          <div className="answer-header">
            {answer.videoLink && (
              <a
                href={answer.videoLink}
                target="_blank"
                rel="noopener noreferrer"
                className="full-video-link"
              >
                {hasTimestamp ? 'Watch from the beginning' : 'View full video'}
              </a>
            )}
            {page && (
              <Link to={`/q/${page.slug}`} className="full-video-link">
                Answer page
              </Link>
            )}
            {answer.date && answer.date !== '2024-01-01' && (
              <span className="date">{answer.date}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AnswerList({
  answers,
  relatedQuestion,
  relatedQuestions,
  relatedAnswers,
  youtubeSearchResults,
  searchStatus,
  queueInfo,
  userMessage,
  currentQuestion,
  onRelatedQuestionClick,
  apiUrl,
  requestsEnabled = false,
}) {
  // Related-only: show answer cards when payloads are present (no second search).
  if (searchStatus === 'related_only') {
    const relatedAnswers = answers && answers.length > 0 ? answers : [];
    const relatedCount =
      relatedAnswers.length ||
      (relatedQuestions && relatedQuestions.length) ||
      0;

    if (relatedCount === 0) {
      return (
        <div className="answer-list">
          <div className="no-answers-message no-answers-message-strong">
            <h2 className="no-answers-title">No related Q&amp;A found</h2>
          </div>
          {requestsEnabled && (
            <QueueSection
              queueInfo={queueInfo}
              userQuestion={currentQuestion}
              apiUrl={apiUrl}
              prominence="very-prominent"
            />
          )}
        </div>
      );
    }

    return (
      <div className="answer-list">
        <div className="no-answers-message">
          <div className="answered-related-heading">
            <h2 className="no-answers-title">No direct answer found</h2>
            <span className="answered-related-badge">
              ✓ {relatedCount} related question{relatedCount === 1 ? '' : 's'} answered
            </span>
          </div>
          <p className="no-answers-hint">
            Here {relatedCount === 1 ? 'is a closely related answer' : 'are closely related answers'} from AskSwami.
          </p>
        </div>
        {relatedAnswers.length > 0 ? (
          relatedAnswers.map((answer, index) => (
            <AnswerCard key={index} answer={answer} showRelatedLabel />
          ))
        ) : (
          <div className="related-questions-pills">
            {relatedQuestions.map((q, index) => (
              <button
                key={index}
                className="related-question-pill"
                onClick={() => onRelatedQuestionClick(q)}
              >
                {q}
              </button>
            ))}
          </div>
        )}
        {requestsEnabled && (
          <QueueSection
            queueInfo={queueInfo}
            userQuestion={currentQuestion}
            apiUrl={apiUrl}
            prominence="prominent"
          />
        )}
      </div>
    );
  }

  // Handle YouTube search results (legacy status; not used by current API)
  if (searchStatus === 'youtube_search' && youtubeSearchResults && youtubeSearchResults.length > 0) {
    return (
      <div className="answer-list">
        {userMessage && (
          <div className="search-context">
            <p>{userMessage}</p>
          </div>
        )}
        <h2>Related Videos ({youtubeSearchResults.length})</h2>
        {youtubeSearchResults.map((answer, index) => (
          <AnswerCard key={index} answer={answer} />
        ))}
        {requestsEnabled && (
          <QueueSection
            queueInfo={queueInfo}
            userQuestion={currentQuestion}
            apiUrl={apiUrl}
            prominence="prominent"
          />
        )}
      </div>
    );
  }

  // Explicit no-match (and legacy tags_fallback)
  if (searchStatus === 'unanswered' || searchStatus === 'no_results' || searchStatus === 'tags_fallback') {
    return (
      <div className="answer-list">
        <div className="no-answers-message no-answers-message-strong">
          <h2 className="no-answers-title">No related Q&amp;A found</h2>
        </div>
        {requestsEnabled && (
          <QueueSection
            queueInfo={queueInfo}
            userQuestion={currentQuestion}
            apiUrl={apiUrl}
            prominence="very-prominent"
          />
        )}
      </div>
    );
  }

  // Normal Q&A results
  if (!answers || answers.length === 0) {
    return null;
  }

  const playlistId = answers[0].playlistId || null;

  return (
    <div className="answer-list">
      <div className="answer-list-header">
        <h2>Answers ({answers.length})</h2>
        <div className="answer-list-actions">
          {currentQuestion && (
            <CopyLinkButton path={`/?q=${encodeURIComponent(currentQuestion)}`} />
          )}
          {playlistId && (
            <a
              href={`https://www.youtube.com/playlist?list=${playlistId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="playlist-link-header"
            >
              View Full Playlist
            </a>
          )}
        </div>
      </div>
      {answers.map((answer, index) => (
        <AnswerCard key={index} answer={answer} />
      ))}

      {relatedQuestion && !relatedAnswers?.length && (
        <div className="related-question-section">
          <h3>Explore Next</h3>
          <button
            className="related-question-button"
            onClick={() => onRelatedQuestionClick(relatedQuestion)}
          >
            {relatedQuestion}
          </button>
        </div>
      )}

      {relatedAnswers && relatedAnswers.length > 0 ? (
        <div className="related-question-section">
          <h3>Related answers</h3>
          {relatedAnswers.map((answer, index) => (
            <AnswerCard key={index} answer={answer} showRelatedLabel />
          ))}
        </div>
      ) : (
        relatedQuestions &&
        relatedQuestions.length > 0 && (
          <div className="related-question-section">
            <h3>Related questions</h3>
            <div className="related-questions-pills">
              {relatedQuestions.map((question, index) => (
                <button
                  key={index}
                  className="related-question-pill"
                  onClick={() => onRelatedQuestionClick(question)}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )
      )}

      {requestsEnabled && (
        <QueueSection
          queueInfo={queueInfo}
          userQuestion={currentQuestion}
          apiUrl={apiUrl}
          prominence="subtle"
        />
      )}
    </div>
  );
}

export default AnswerList;
