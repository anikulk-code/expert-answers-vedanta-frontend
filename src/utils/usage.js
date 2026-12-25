// Anonymous, first-party usage events: no cookies and nothing that identifies
// the visitor. The visit id lives in sessionStorage and ends with the tab.

const API_URL =
  process.env.REACT_APP_API_URL ||
  'https://expertanswersapi-ege8htfcg5a0bgbk.westus2-01.azurewebsites.net';

const isRealVisit = () =>
  /(^|\.)vedantaqa\.com$/.test(window.location.hostname) &&
  !navigator.webdriver &&
  !/bot|crawl|spider|slurp|lighthouse|headless/i.test(navigator.userAgent);

let fallbackVisitId = null;

function getVisitId() {
  const create = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  try {
    let id = sessionStorage.getItem('visitId');
    if (!id) {
      id = create();
      sessionStorage.setItem('visitId', id);
    }
    return id;
  } catch (err) {
    fallbackVisitId = fallbackVisitId || create();
    return fallbackVisitId;
  }
}

function send(event) {
  if (!isRealVisit()) return;
  try {
    fetch(`${API_URL}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitId: getVisitId(),
        path: window.location.pathname.slice(0, 300),
        ...event,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch (err) {
    // Usage tracking must never get in the visitor's way.
  }
}

let lastTrackedPath = null;

export function trackPageView(path) {
  if (path === lastTrackedPath) return;
  const isFirstPage = lastTrackedPath === null;
  lastTrackedPath = path;

  const event = { type: 'page_view', path: path.slice(0, 300) };
  if (isFirstPage) {
    // Only where the visit came from: the host name, never the full address.
    try {
      const host = new URL(document.referrer).hostname;
      if (host && host !== window.location.hostname) event.referrer = host.slice(0, 200);
    } catch (err) {
      // No referrer: typed address, bookmark or an app.
    }
    const source = new URLSearchParams(window.location.search).get('utm_source');
    if (source) event.source = source.slice(0, 100);
  }
  send(event);
}

export function trackSearch(question, result, startedAt) {
  if (!question) return;
  send({
    type: 'search',
    question: question.slice(0, 1000),
    searchStatus: result.searchStatus || 'unanswered',
    resultCount: Math.min((result.answers || []).length, 100),
    durationMs: Math.min(Math.round(performance.now() - startedAt), 600000),
  });
}

export function trackVideoClick(question) {
  send({ type: 'video_click', question: (question || '').slice(0, 1000) });
}
