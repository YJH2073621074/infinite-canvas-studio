import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./dist', import.meta.url));
const port = Number(process.env.PORT || 4173);

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10 * 1024 * 1024) throw new Error('请求体过大');
  }
  return raw ? JSON.parse(raw) : {};
}

function targetUrl(baseUrl, path) {
  const base = String(baseUrl || process.env.RELAY_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) throw new Error('API 地址必须以 http:// 或 https:// 开头');
  return path ? `${base}/${String(path).replace(/^\/+/, '')}` : base;
}

function normalizeApiKey(value) {
  return String(value || '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .trim();
}

createServer(async (req, res) => {
  if (req.url === '/api/relay' && req.method === 'POST') {
    try {
      const body = await readJson(req);
      const apiKey = normalizeApiKey(body.apiKey || process.env.RELAY_API_KEY || '');
      const headers = { 'Content-Type': 'application/json', Accept: 'application/json', ...(body.headers || {}) };
      if (apiKey) {
        const name = body.authHeader || 'Authorization';
        headers[name] = name.toLowerCase() === 'authorization' ? `${body.authScheme || 'Bearer'} ${apiKey}`.trim() : apiKey;
      }
      const upstream = await fetch(targetUrl(body.baseUrl, body.path), {
        method: body.method || 'POST',
        headers,
        body: (body.method || 'POST') === 'GET' ? undefined : JSON.stringify(body.payload || {})
      });
      const type = upstream.headers.get('content-type') || '';
      const data = type.includes('json') ? await upstream.json() : { text: await upstream.text() };
      sendJson(res, upstream.status, upstream.ok ? data : {
        error: data?.error?.message || data?.message || data?.text || `上游请求失败（${upstream.status}）`,
        upstream: data
      });
    } catch (error) {
      sendJson(res, 500, { error: error.message || '本地代理请求失败' });
    }
    return;
  }

  try {
    const pathname = new URL(req.url, `http://${req.headers.host}`).pathname;
    const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let filePath = join(root, safePath === '/' ? 'index.html' : safePath);
    try {
      const info = await stat(filePath);
      if (info.isDirectory()) filePath = join(filePath, 'index.html');
    } catch {
      filePath = join(root, 'index.html');
    }
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': mime[extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`星流画布已启动：http://127.0.0.1:${port}`);
});
