import { useEffect, useRef, useState } from "react";

const MAX_REQUESTS = 10;
const WINDOW_MS = 60_000;

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export default function App() {
  const bucket = useRef({ count: 0, resetAt: null });
  const [remaining, setRemaining] = useState(MAX_REQUESTS);
  const [resetAt, setResetAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (resetAt === null) return undefined;

    const updateCountdown = () => {
      const nextSecondsLeft = Math.max(
        0,
        Math.ceil((resetAt - Date.now()) / 1000)
      );
      setSecondsLeft(nextSecondsLeft);

      if (nextSecondsLeft === 0) {
        bucket.current = { count: 0, resetAt: null };
        setRemaining(MAX_REQUESTS);
        setSecondsLeft(null);
        setResetAt(null);
        setError("");
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [resetAt]);

  function sendRequest() {
    setError("");

    const now = Date.now();
    if (bucket.current.resetAt === null || bucket.current.resetAt <= now) {
      bucket.current = { count: 0, resetAt: now + WINDOW_MS };
    }

    bucket.current.count += 1;
    setResetAt(bucket.current.resetAt);

    const allowed = bucket.current.count <= MAX_REQUESTS;
    const nextRemaining = Math.max(0, MAX_REQUESTS - bucket.current.count);
    const retryAfterSeconds = Math.max(
      0,
      Math.ceil((bucket.current.resetAt - now) / 1000)
    );
    setRemaining(nextRemaining);

    const event = {
      id: `${now}-${Math.random()}`,
      allowed,
      status: allowed ? 200 : 429,
      message: allowed
        ? "Simulated request succeeded."
        : "Demo limit reached. Try again after the reset.",
      time: new Date().toLocaleTimeString()
    };
    setEvents((current) => [event, ...current].slice(0, 8));

    if (!allowed) {
      setError(
        `Demo limit reached. Try again in ${formatCountdown(retryAfterSeconds)}.`
      );
    }
  }

  async function sendBurst() {
    setSending(true);
    try {
      for (let index = 0; index < MAX_REQUESTS + 1; index += 1) {
        sendRequest();
        await new Promise((resolve) => window.setTimeout(resolve, 75));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="API Rate Limiter demo home">
          API Rate Limiter
        </a>
        <div className="connection demo">
          <span className="connection-dot" />
          Browser demo
        </div>
      </header>

      <section className="intro">
        <h1>Test your API rate limit</h1>
        <p>
          Send requests to the demo endpoint. The counter starts with your first
          request and resets after one minute.
        </p>
      </section>

      <section className="stats" aria-label="Demo request allowance">
        <article className="stat-card">
          <div className="stat-label">Requests remaining</div>
          <div className="stat-value">
            {remaining} <span>/ {MAX_REQUESTS}</span>
          </div>
        </article>
        <article className="stat-card">
          <div className="stat-label">Resets in</div>
          <div className="stat-value countdown-value">
            {secondsLeft === null
              ? resetAt === null
                ? "Ready"
                : "00:00"
              : formatCountdown(secondsLeft)}
          </div>
          <div className="stat-foot">
            {resetAt === null
              ? "Starts after your first request."
              : "The counter resets automatically."}
          </div>
        </article>
      </section>

      <section className="workspace">
        <article className="panel">
          <div className="panel-heading">
            <h2>Demo request</h2>
          </div>
          <div className="endpoint">POST <span>/api/demo</span></div>
          <p className="panel-copy">
            Responses are simulated in this browser. No API server or database
            is used.
          </p>
          <div className="button-row">
            <button
              className="primary-button"
              onClick={sendRequest}
              disabled={sending}
            >
              Send request
            </button>
            <button
              className="secondary-button"
              onClick={sendBurst}
              disabled={sending}
            >
              {sending ? "Sending…" : `Send ${MAX_REQUESTS + 1} requests`}
            </button>
          </div>
          {error && <div className="error-message">{error}</div>}
          <div className="response-list">
            <div className="list-heading">Recent requests</div>
            {events.length === 0 ? (
              <div className="empty-state">No requests yet. Send one above.</div>
            ) : (
              events.map((event) => (
                <div className="response-row" key={event.id}>
                  <span
                    className={`result-indicator ${event.allowed ? "pass" : "blocked"}`}
                  >
                    {event.allowed ? "✓" : "!"}
                  </span>
                  <div className="response-message">
                    <strong>{event.allowed ? "Allowed" : "Rate limit reached"}</strong>
                    <span>{event.message}</span>
                  </div>
                  <span
                    className={`status-code ${event.allowed ? "pass-text" : "blocked-text"}`}
                  >
                    {event.status}
                  </span>
                  <time>{event.time}</time>
                </div>
              ))
            )}
          </div>
        </article>
      </section>

      <footer className="demo-notice">
        This is a frontend-only demo. The original MERN project is on{" "}
        <a
          href="https://github.com/KaranO77/Api-Rate-Limiter"
          target="_blank"
          rel="noreferrer"
        >
          GitHub — check it here
        </a>
        .
      </footer>
    </main>
  );
}
