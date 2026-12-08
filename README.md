# API Rate Limiter

A small MERN starter with an Express API, MongoDB-backed fixed-window counters, and a React playground with a live remaining-request count and reset countdown. All `/api` endpoints share a configurable request limit per client IP and fixed window, including the health endpoint. Requests over the limit receive `429 Too Many Requests`.

## Requirements

- Node.js 18+
- MongoDB running locally, or a MongoDB connection string

## Run locally

1. Copy `.env.example` to `.env` and adjust the settings if needed.
2. Install dependencies from the project root:

   ```sh
   npm install
   ```

3. Start MongoDB, then run the frontend and API:

   ```sh
   npm run dev
   ```

4. Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

The API listens on port `5000` by default. The Vite development server proxies `/api` requests to it.

## Frontend-only demo

The `frontend-demo/` folder is a standalone browser-only version. It simulates allowed and rate-limited requests locally; it does not connect to MongoDB or the Express API.

Run it from the project root:

```sh
npm install
npm run demo
```

Build the demo with `npm run demo:build`.

## Deploy online with Render

The included `render.yaml` deploys the React app and Express API as one web service. MongoDB runs separately on MongoDB Atlas.

1. Create an Atlas cluster and database user. Add the Render service's outbound IP addresses to the Atlas network access list.
2. In Render, choose **New → Blueprint** and connect this GitHub repository.
3. When prompted, set `MONGODB_URI` to the Atlas connection string. Keep this value in Render's environment settings; do not commit it.
4. Choose a service plan and deploy. Render builds the React app and serves it from Express at the same public URL.

The `/` path is used for Render's service health check so background checks do not consume the API rate limit. Production mode trusts the single Render proxy to identify client IPs correctly.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | API server port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/api_rate_limiter` | MongoDB connection string |
| `RATE_LIMIT_MAX_REQUESTS` | `10` | Allowed requests per client in a window |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Fixed-window duration in milliseconds |

## API

- `GET /api/health` — reports API status and the active rate-limit configuration; this endpoint is rate-limited too.
- `POST /api/demo` — rate-limited demo endpoint. Successful requests return JSON; requests over the limit receive `429` and a `Retry-After` header.

All `/api` routes share one `(client IP, window start)` counter, incremented atomically in MongoDB. Old buckets are removed using a TTL index. The middleware also returns `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, and `RateLimit-Policy` headers.
