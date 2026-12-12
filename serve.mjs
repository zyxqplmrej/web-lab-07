// Мінімальний статичний сервер для локального перегляду dist/ без сторонніх залежностей
// (замість npx serve, якому потрібен доступ до мережі).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve('dist');
const port = Number(process.env.PORT ?? 3000);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

try {
  await stat(root);
} catch {
  console.error('Каталог dist/ не знайдено. Спочатку виконайте: npm run build');
  process.exit(1);
}

const server = createServer(async (req, res) => {
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { 'Cache-Control': 'no-cache', ...headers });
    res.end(req.method === 'HEAD' ? undefined : body);
  };

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
  }

  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    let file = resolve(root, `.${decodeURIComponent(pathname)}`);

    // Захист від виходу за межі dist/ (наприклад, /../package.json).
    if (file !== root && !file.startsWith(root + sep)) {
      return send(403, 'Forbidden');
    }
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');

    const body = await readFile(file);
    console.log(`${req.method} ${pathname} -> 200`);
    send(200, body, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  } catch (error) {
    const status = error instanceof URIError ? 400 : 404;
    console.log(`${req.method} ${req.url} -> ${status}`);
    send(status, status === 400 ? 'Bad Request' : 'Not Found');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Сервер запущено: http://localhost:${port}`);
  console.log('Для зупинки натисніть Ctrl+C');
});

process.on('SIGINT', () => {
  console.log('\nСервер зупинено');
  server.close(() => process.exit(0));
  server.closeAllConnections();
});
