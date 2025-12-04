Fetch-proxy
===========

Small Node/Express proxy that fetches `https://4fund.com/nhefvk`, extracts a donator count using simple heuristics, caches the result for a short time, and exposes `/api/donators` returning JSON:

{ ts, url, donators, raw }

This avoids CORS problems when called from the Angular app during development or production.

Quick start (Windows PowerShell)

1) Install dependencies

```powershell
cd tools\fetch-proxy
npm install
```

2) Run proxy

```powershell
npm start
```

By default the proxy listens on port 4000. Change port using the PORT env var.

Environment variables

- PORT: server port (default 4000)
- TARGET_URL: URL to fetch (default https://4fund.com/nhefvk)
- CACHE_TTL_MS: cache TTL in milliseconds (default 20000)
- USER_AGENT: UA header sent to target site

Usage from Angular

Call the JSON endpoint `http://localhost:4000/api/donators` from your Angular service. The response shape is:

```json
{
  "ts": "2025-12-03T12:00:00.000Z",
  "url": "https://4fund.com/nhefvk",
  "donators": 123,
  "raw": "...the raw snippet used to parse..."
}
```

Notes

- The proxy sets `Access-Control-Allow-Origin: *` for convenience in dev. For production, configure CORS carefully or host the Angular app and proxy under the same origin.
- For JS-rendered pages consider adding Puppeteer rendering; this proxy currently fetches raw HTML.

Deployment

Deploy the proxy as a small Node app (Heroku, Vercel serverless, DigitalOcean App Platform, VPS). In production you should run it behind a reverse-proxy (nginx) or configure proper CORS rules rather than returning `*`.

