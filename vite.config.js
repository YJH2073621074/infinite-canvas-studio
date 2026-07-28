import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function jsonResponse(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) reject(new Error('请求体过大'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON 格式无效'));
      }
    });
    req.on('error', reject);
  });
}

function normalizeUrl(baseUrl, path) {
  const base = String(baseUrl || '').trim().replace(/\/+$/, '');
  const suffix = String(path || '').trim();
  if (!base) throw new Error('请先填写中转 API 地址');
  if (!/^https?:\/\//i.test(base)) throw new Error('API 地址必须以 http:// 或 https:// 开头');
  if (!suffix) return base;
  return `${base}/${suffix.replace(/^\/+/, '')}`;
}

function normalizeApiKey(value) {
  return String(value || '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .trim();
}

function relayPlugin(env) {
  return {
    name: 'starflow-relay',
    configureServer(server) {
      server.middlewares.use('/api/relay', async (req, res) => {
        if (req.method !== 'POST') {
          jsonResponse(res, 405, { error: 'Method not allowed' });
          return;
        }
        try {
          const body = await readBody(req);
          const apiKey = normalizeApiKey(body.apiKey || env.RELAY_API_KEY || '');
          const targetUrl = normalizeUrl(body.baseUrl || env.RELAY_BASE_URL, body.path);
          const headers = {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(body.headers || {})
          };
          if (apiKey) {
            const headerName = body.authHeader || 'Authorization';
            headers[headerName] = headerName.toLowerCase() === 'authorization'
              ? `${body.authScheme || 'Bearer'} ${apiKey}`.trim()
              : apiKey;
          }

          const upstream = await fetch(targetUrl, {
            method: body.method || 'POST',
            headers,
            body: (body.method || 'POST') === 'GET' ? undefined : JSON.stringify(body.payload || {})
          });
          const contentType = upstream.headers.get('content-type') || '';
          const data = contentType.includes('application/json')
            ? await upstream.json()
            : { text: await upstream.text() };

          jsonResponse(res, upstream.status, upstream.ok ? data : {
            error: data?.error?.message || data?.message || data?.text || `上游请求失败（${upstream.status}）`,
            upstream: data
          });
        } catch (error) {
          jsonResponse(res, 500, { error: error.message || '本地代理请求失败' });
        }
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), relayPlugin(env)],
    server: {
      host: '127.0.0.1',
      port: 4173
    }
  };
});
