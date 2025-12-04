/*
  Minimal fetch proxy: fetches the TARGET_URL and returns the whole HTML
  in JSON under /api/donators as { infoSectionHtml }
  Config via env: PORT, TARGET_URL, USER_AGENT, FETCH_TIMEOUT_MS, USE_PUPPETEER
*/

const express = require('express');
const fetch = require('node-fetch');
const cheerio = require('cheerio');

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;
const TARGET_URL = process.env.TARGET_URL || 'https://4fund.com/g8mjkx';
const USER_AGENT = process.env.USER_AGENT || 'Mozilla/5.0 (compatible; fetch-proxy/1.0)';
const FETCH_TIMEOUT_MS = process.env.FETCH_TIMEOUT_MS ? parseInt(process.env.FETCH_TIMEOUT_MS, 10) : 12_000;
// Enable Puppeteer fallback by default; set USE_PUPPETEER=false to disable
const USE_PUPPETEER = (typeof process.env.USE_PUPPETEER === 'undefined') ? true : (String(process.env.USE_PUPPETEER).toLowerCase() === 'true');

function fetchWithTimeout(url, opts = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  // If AbortController is available this will abort long requests, otherwise fall back to plain fetch
  if (typeof AbortController === 'undefined') {
    return fetch(url, opts);
  }
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...opts, signal: controller.signal })
    .finally(() => clearTimeout(id));
}

async function fetchHtmlRaw() {
  const res = await fetchWithTimeout(TARGET_URL, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' }
  }, FETCH_TIMEOUT_MS);

  const html = await res.text();
  return html;
}

// Puppeteer fallback: dynamically require so server can start even if puppeteer is not installed
async function fetchWithPuppeteer(url, selector = '[data-portal="InfoSection"]') {
  let browser = null;
  try {
    const puppeteer = require('puppeteer');
    browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.setUserAgent(USER_AGENT);
    // navigate and wait for network to be mostly idle
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 20000 });
    // wait for the selector to appear
    await page.waitForSelector(selector, { timeout: 7000 });
    const html = await page.$eval(selector, el => el.innerHTML);
    return html;
  } catch (err) {
    console.error('fetchWithPuppeteer error:', err && (err.stack || err.message || err));
    return null;
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* ignore */ }
  }
}

async function fetchHtmlParsed() {
  try {
    const html = await fetchHtmlRaw();
    const $ = cheerio.load(html || '');
    // look specifically for the element
    const section = $('[data-portal="InfoSection"]').first();
    // if you want to debug the whole fetched HTML uncomment the next line (be careful with large output)
    // console.log('fetched html snippet:', $.html().substring(0,1000));
    const infoSectionHtmlStatic = section && section.length ? section.html() : null;

    let infoSectionHtml = infoSectionHtmlStatic;

    // If static parse didn't find content and Puppeteer is enabled, try rendering the page with headless Chrome
    if ((!infoSectionHtml || String(infoSectionHtml).trim() === '') && USE_PUPPETEER) {
      console.log('InfoSection empty in static HTML - trying Puppeteer fallback...');
      try {
        const ppHtml = await fetchWithPuppeteer(TARGET_URL);
        if (ppHtml && String(ppHtml).trim() !== '') {
          infoSectionHtml = ppHtml;
        } else {
          console.log('Puppeteer returned empty result for InfoSection');
        }
      } catch (err) {
        console.error('Puppeteer fallback failed:', err && (err.stack || err.message || err));
      }
    }

    // extract H3s from whatever html we have (static or puppeteer)
    let infoSectionH3 = [];
    try {
      if (infoSectionHtml) {
        const $sec = cheerio.load('<root>' + infoSectionHtml + '</root>');
        infoSectionH3 = $sec('root').find('h3').map((i, el) => $sec(el).text().trim()).get();
        console.log(infoSectionH3)
      }
    } catch (err) {
      // parsing extracted HTML failed - leave empty
      console.error('parsing infoSectionHtml failed:', err && (err.stack || err.message || err));
      infoSectionH3 = [];
    }

    return { success: true, html, infoSectionHtml, infoSectionH3 };
  } catch (err) {
    return { success: false, error: String(err), html: null, infoSectionHtml: null, infoSectionH3: [] };
  }
}

const app = express();

// Global CORS + preflight handling to avoid client-side CORS errors
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use((req, res, next) => {
  console.log(new Date().toISOString(), req.method, req.url);
  next();
});

app.get('/api/donators', async (req, res) => {
  try {
    const parsed = await fetchHtmlParsed();
    // Return only the InfoSection HTML as requested
    res.set('Content-Type', 'application/json; charset=utf-8');
    if (!parsed.success) {
      res.status(502).json({ infoSectionHtml: null, error: parsed.error });
    } else {
      res.json({ infoSectionHtml: parsed.infoSectionHtml });
    }
  } catch (err) {
    console.error('unexpected proxy error', err && err.stack ? err.stack : err);
    res.status(500).json({ infoSectionHtml: null, error: String(err) });
  }
});

// Lightweight endpoint that returns only parsed h3 array (useful for front-end polling)
app.get('/api/donators/h3', async (req, res) => {
  try {
    const parsed = await fetchHtmlParsed();
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Content-Type', 'application/json; charset=utf-8');
    if (!parsed.success) return res.status(502).json({ ok: false, error: parsed.error, h3: [] });
    res.json({ ok: true, h3: parsed.infoSectionH3 });
  } catch (err) {
    console.error('h3 endpoint error', err && err.stack ? err.stack : err);
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Content-Type', 'application/json; charset=utf-8');
    res.status(500).json({ ok: false, error: String(err), h3: [] });
  }
});

// NEW: Proxy for 4fund whipRound endpoint to avoid client-side CORS and allow server-side API key / Authorization
app.get('/api/whipRounds/:id', async (req, res) => {
  const id = req.params.id;
  const apiKey = req.query.apiKey || process.env.API_KEY || '';
  const authHeader = req.get('Authorization') || '';
  if (!id) return res.status(400).json({ ok: false, error: 'id required' });
  const target = `https://4fund.com/api/v1/public/whipRounds/${encodeURIComponent(id)}`;
  try {
    const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };
    // If the incoming request provided an Authorization header, forward it.
    if (authHeader && String(authHeader).length) {
      headers['Authorization'] = authHeader;
    } else if (apiKey && String(apiKey).length) {
      // No Authorization header — use the apiKey as a Bearer token and also include x-api-key for compatibility
      const ak = String(apiKey).trim();
      headers['Authorization'] = ak.match(/^\s*Bearer\s+/i) ? ak : `Bearer ${ak}`;
      headers['x-api-key'] = ak;
    }
    const r = await fetchWithTimeout(target, { headers }, FETCH_TIMEOUT_MS);
    const body = await r.text();
    try {
      const json = JSON.parse(body);
      res.set('Content-Type', 'application/json; charset=utf-8');
      res.set('Access-Control-Allow-Origin', '*');
      return res.status(r.status || 200).json(json);
    } catch (e) {
      // If not JSON, return raw
      res.set('Content-Type', 'text/plain; charset=utf-8');
      res.set('Access-Control-Allow-Origin', '*');
      return res.status(r.status || 200).send(body);
    }
  } catch (err) {
    console.error('whipRounds proxy error', err && (err.stack || err.message || err));
    res.set('Access-Control-Allow-Origin', '*');
    res.status(502).json({ ok: false, error: String(err) });
  }
});

app.get('/health', (req, res) => res.json({ ok: true, ts: new Date().toISOString() }));

app.listen(PORT, () => console.log(`Fetch proxy listening on http://localhost:${PORT} -> ${TARGET_URL}`));
