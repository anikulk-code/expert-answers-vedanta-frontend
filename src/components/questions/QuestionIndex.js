import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuestions } from '../../hooks/useQuestions';
import './Questions.css';

function QuestionIndex() {
  const { questions, error } = useQuestions();
  const [filter, setFilter] = useState('');

  if (!questions) {
    return (
      <div className="question-page">
        <h2>All questions</h2>
        <p>{error ? `Error: ${error}` : 'Loading questions…'}</p>
      </div>
    );
  }

  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = questions.filter((q) => {
    const text = `${q.title} ${q.topics.join(' ')}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  return (
    <div className="question-page">
      <h2>All questions</h2>
      <p className="question-byline">
        {questions.length} questions answered by Swami Sarvapriyananda, newest first.
      </p>
      <input
        type="search"
        className="question-filter"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter by word or topic"
        aria-label="Filter questions"
      />
      {shown.length > 0 ? (
        <ul className="question-links">
          {shown.map((q) => (
            <li key={q.slug}>
              <Link to={`/q/${q.slug}`}>{q.title}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          No question contains those words. <Link to="/">Ask it instead</Link>.
        </p>
      )}
    </div>
  );
}

export default QuestionIndex;
