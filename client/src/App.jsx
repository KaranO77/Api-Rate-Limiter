import { useCallback, useEffect, useState } from "react";

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export default function App() {
  const [config, setConfig] = useState(null);
  const [serverOnline, setServerOnline] = useState(null);
  const [sending, setSending] = useState(false);
  const [remaining, setRemaining] = useState(null);
  const [resetAt, setResetAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");

  const updateLimitStatus = useCallback((response) => {
    const limitHeader = response.headers.get("RateLimit-Limit");
    const policyHeader = response.headers.get("RateLimit-Policy");
    const windowMatch = policyHeader?.match(/w=(\d+)/);
    if (limitHeader !== null && Number.isFinite(Number(limitHeader))) {
      const maxRequests = Number(limitHeader);
      const windowSeconds = windowMatch ? Number(windowMatch[1]) : 60;
      setConfig((current) =>
        current?.maxRequests === maxRequests &&
        current.windowSeconds === windowSeconds
          ? current
          : {
              maxRequests,
              windowMs: windowSeconds * 1000,
              windowSeconds
            }
      );
    }

    const remainingHeader = response.headers.get("RateLimit-Remaining");
    if (remainingHeader !== null) setRemaining(Number(remainingHeader));

    const resetHeader = response.headers.get("RateLimit-Reset");
    if (resetHeader !== null && Number.isFinite(Number(resetHeader))) {
      const nextResetAt = Date.now() + Number(resetHeader) * 1000;
      setResetAt((current) =>
        current !== null && current > Date.now()
          ? Math.min(current, nextResetAt)
          : nextResetAt
      );
    }
  }, []);

  useEffect(() => {
    if (resetAt === null) return undefined;

    const updateCountdown = () => {
      const nextSecondsLeft = Math.max(
        0,
        Math.ceil((resetAt - Date.now()) / 1000)
      );
      setSecondsLeft(nextSecondsLeft);

      if (nextSecondsLeft === 0) {
        setRemaining(config?.maxRequests ?? null);
        setSecondsLeft(null);
        setResetAt(null);
        setError("");
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [config, resetAt]);

  async function sendRequest() {
    setError("");
    try {
      const response = await fetch("/api/demo", { method: "POST" });
      const body = await response.json();
      const allowed = response.ok;
      updateLimitStatus(response);
      setServerOnline(true);

      const event = {
        id: `${Date.now()}-${Math.random()}`,
        allowed,
        status: response.status,
        message: allowed ? body.message : body.message || body.error,
        time: new Date().toLocaleTimeString()
      };
      setEvents((current) => [event, ...current].slice(0, 8));
      if (response.status === 429) {
        setError(
          `You’ve reached your request limit. It refreshes in ${formatCountdown(body.retryAfterSeconds)}.`
        );
      } else if (!allowed) {
        setError(body.message || "The request failed.");
      }
    } catch {
      setError("Could not reach the API. Check that the server is running.");
      setServerOnline(false);
    }
  }

  async function sendBurst() {
    setSending(true);
    try {
      const requestCount = (config?.maxRequests ?? 10) + 1;
      for (let index = 0; index < requestCount; index += 1) {
        await sendRequest();
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="API Rate Limiter home">
          API Rate Limiter
        </a>
        <div className={`connection ${serverOnline === null ? "loading" : serverOnline ? "online" : "offline"}`}>
          <span className="connection-dot" />
          {serverOnline === null
            ? "Ready to try"
            : serverOnline
              ? "Ready"
              : "Can’t connect"}
        </div>
      </header>

      <section className="intro">
        <h1>Test your API rate limit</h1>
        <p>
          Send requests to the demo endpoint. Your request count resets every minute.
        </p>
      </section>

      <section className="stats" aria-label="Your request allowance">
        <article className="stat-card remaining-card">
          <div className="stat-label">Requests remaining</div>
          <div className="stat-value">
            {remaining === null ? "—" : remaining}
            {remaining !== null && config && <span> / {config.maxRequests}</span>}
          </div>
        </article>
        <article className="stat-card reset-card">
          <div className="stat-label">Resets in</div>
          <div className="stat-value countdown-value">
            {secondsLeft === null
              ? remaining === null
                ? "—"
                : "Ready"
              : formatCountdown(secondsLeft)}
          </div>
          <div className="stat-foot">
            {secondsLeft === null
              ? "Starts after your first request."
              : "The counter resets automatically."}
          </div>
        </article>
      </section>

      <section className="workspace">
        <article className="panel playground">
          <div className="panel-heading">
            <h2>Demo request</h2>
          </div>
          <div className="endpoint">POST <span>/api/demo</span></div>
          <p className="panel-copy">
            Each click sends one request. After the limit is reached, the API
            returns 429 until the counter resets.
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
              {sending ? "Sending…" : `Send ${config ? config.maxRequests + 1 : 11} requests`}
            </button>
          </div>
          {error && <div className="error-message">{error}</div>}
          <div className="response-list">
            <div className="list-heading">
              <span>Recent requests</span>
            </div>
            {events.length === 0 ? (
              <div className="empty-state">No requests yet. Send one above.</div>
            ) : (
              events.map((event) => (
                <div className="response-row" key={event.id}>
                  <span className={`result-indicator ${event.allowed ? "pass" : "blocked"}`}>
                    {event.allowed ? "✓" : "!"}
                  </span>
                  <div className="response-message">
                    <strong>{event.allowed ? "Allowed" : "Rate limit reached"}</strong>
                    <span>{event.message}</span>
                  </div>
                  <span className={`status-code ${event.allowed ? "pass-text" : "blocked-text"}`}>
                    {event.status}
                  </span>
                  <time>{event.time}</time>
                </div>
              ))
            )}
          </div>
        </article>

      </section>
    </main>
  );
}
