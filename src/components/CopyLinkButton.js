import React, { useEffect, useState } from 'react';
import './CopyLinkButton.css';

// Clipboard API first; fall back to execCommand for http/older browsers.
async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      // Permission denied — try the legacy path below.
    }
  }
  const scratch = document.createElement('textarea');
  scratch.value = text;
  scratch.setAttribute('readonly', '');
  scratch.style.position = 'fixed';
  scratch.style.opacity = '0';
  document.body.appendChild(scratch);
  scratch.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch (err) {
    copied = false;
  }
  document.body.removeChild(scratch);
  return copied;
}

// Copies a shareable URL. If the browser refuses both copy paths, the URL is
// shown in a field so it can be copied by hand.
function CopyLinkButton({ path }) {
  const [status, setStatus] = useState('idle'); // idle | copied | manual

  useEffect(() => {
    if (status !== 'copied') return undefined;
    const timer = setTimeout(() => setStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const shareUrl = `${window.location.origin}${path}`;

  const handleCopy = async () => {
    const copied = await copyToClipboard(shareUrl);
    setStatus(copied ? 'copied' : 'manual');
  };

  if (status === 'manual') {
    return (
      <input
        type="text"
        className="copy-link-field"
        value={shareUrl}
        readOnly
        aria-label="Shareable link"
        onFocus={(e) => e.target.select()}
        autoFocus
      />
    );
  }

  return (
    <button
      type="button"
      className="copy-link-button"
      onClick={handleCopy}
      aria-live="polite"
    >
      {status === 'copied' ? 'Link copied' : 'Copy link'}
    </button>
  );
}

export default CopyLinkButton;
