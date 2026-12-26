import { useEffect, useState } from 'react';

// Question pages with their slugs (public/data/questions.json).
// Loaded once, on first use, and shared by every component that needs it.
let cached = null;
let request = null;

const videoKey = (videoId, seconds, slug) =>
  typeof seconds === 'number' && Number.isFinite(seconds)
    ? `${videoId}:${seconds}`
    : `${videoId}:untimed:${slug || ''}`;

function loadQuestions() {
  if (!request) {
    request = fetch('/data/questions.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Failed to load questions (${response.status})`);
        return response.json();
      })
      .then(({ questions }) => {
        cached = {
          questions,
          bySlug: new Map(questions.map((q) => [q.slug, q])),
          byVideo: new Map(questions.map((q) => [videoKey(q.videoId, q.seconds, q.slug), q])),
        };
        return cached;
      })
      .catch((err) => {
        request = null;
        throw err;
      });
  }
  return request;
}

export function useQuestions() {
  const [data, setData] = useState(cached);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (data) return undefined;
    let cancelled = false;
    loadQuestions()
      .then((loaded) => !cancelled && setData(loaded))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [data]);

  return {
    questions: data?.questions || null,
    error,
    findBySlug: (slug) => data?.bySlug.get(slug) || null,
    findByVideo: (videoLink, seconds) => {
      const videoId = (videoLink || '').match(/[?&]v=([\w-]+)/)?.[1];
      return (videoId && data?.byVideo.get(videoKey(videoId, seconds))) || null;
    },
  };
}
