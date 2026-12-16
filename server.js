import express from 'express';
import https from 'https';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Храним текущий webhook URL
let currentWebhookUrl = '';

app.use(express.json({ limit: '10mb' }));

// Эндпоинт для установки webhook URL
app.post('/api/set-webhook', (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }
  currentWebhookUrl = url.endsWith('/') ? url.slice(0, -1) : url;
  console.log('✅ Webhook URL set:', currentWebhookUrl);
  res.json({ success: true, url: currentWebhookUrl });
});

// Прокси для всех запросов к Битрикс24
app.all('/api/bitrix/*', (req, res) => {
  if (!currentWebhookUrl) {
    return res.status(400).json({ error: 'Webhook URL not set. Call /api/set-webhook first.' });
  }

  // Извлекаем путь после /api/bitrix
  const apiPath = req.path.replace('/api/bitrix', '');
  const targetUrl = `${currentWebhookUrl}${apiPath}`;
  
  console.log(`🔄 Proxy: ${req.method} ${targetUrl}`);

  const urlObj = new URL(targetUrl);
  const isHttps = urlObj.protocol === 'https:';
  const transport = isHttps ? https : http;

  const options = {
    hostname: urlObj.hostname,
    port: urlObj.port || (isHttps ? 443 : 80),
    path: urlObj.pathname + urlObj.search,
    method: req.method,
    headers: {
      ...req.headers,
      host: urlObj.hostname,
    },
  };

  // Удаляем заголовки, которые могут вызвать проблемы
  delete options.headers['origin'];
  delete options.headers['referer'];
  delete options.headers['connection'];

  const proxyReq = transport.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode || 500, {
      'Content-Type': proxyRes.headers['content-type'] || 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error('❌ Proxy error:', err.message);
    res.status(500).json({ error: 'Proxy error', details: err.message });
  });

  // Передаём тело запроса
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    const bodyStr = JSON.stringify(req.body);
    proxyReq.setHeader('Content-Type', 'application/json');
    proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyStr));
    proxyReq.write(bodyStr);
  }

  proxyReq.end();
});

// Раздаём статику из dist
app.use(express.static(path.join(__dirname, 'dist')));

// Все остальные запросы -> index.html (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🎰 Task Gambler запущен!`);
  console.log(`📡 Откройте в браузере: http://localhost:${PORT}\n`);
  console.log(`Сервер работает на порту ${PORT}`);
  console.log(`Прокси для Битрикс24: http://localhost:${PORT}/api/bitrix/\n`);
});
