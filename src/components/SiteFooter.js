import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './SiteFooter.css';

function SiteFooter({ apiUrl }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | failed

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setStatus('sending');
    try {
      const response = await fetch(`${apiUrl}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, contact, path: pathname.slice(0, 300) }),
      });
      if (!response.ok) throw new Error(`Feedback returned ${response.status}`);
      setMessage('');
      setContact('');
      setStatus('sent');
    } catch (err) {
      setStatus('failed');
    }
  };

  return (
    <footer className="site-footer">
      <div className="site-footer-links">
        <Link to="/q">All questions</Link>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
            setStatus('idle');
          }}
        >
          Send feedback
        </button>
      </div>

      {open && status === 'sent' && (
        <p role="status">Thank you. Your feedback was sent.</p>
      )}

      {open && status !== 'sent' && (
        <form className="feedback-form" onSubmit={handleSubmit}>
          <label htmlFor="feedback-message">
            What works, what doesn&apos;t, and what would you like to see here?
          </label>
          <textarea
            id="feedback-message"
            rows="4"
            maxLength="4000"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
          <label htmlFor="feedback-contact">Email, if you&apos;d like a reply (optional)</label>
          <input
            id="feedback-contact"
            type="email"
            maxLength="200"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
          {status === 'failed' && (
            <p role="alert">That didn&apos;t send. Please try again in a minute.</p>
          )}
          <button type="submit" disabled={status === 'sending' || !message.trim()}>
            {status === 'sending' ? 'Sending…' : 'Send'}
          </button>
        </form>
      )}

      <p className="site-footer-note">
        Questions and page visits are saved anonymously to improve this site.
      </p>
    </footer>
  );
}

export default SiteFooter;
