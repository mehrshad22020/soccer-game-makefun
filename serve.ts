// Striker Cup — a tiny local static server for play-testing.
// Serves the game/ folder on 127.0.0.1 (port 8080 unless an
// argument says otherwise). Node standard library only; the server
// is a work tool, not part of the graded game.
import { createServer } from 'node:http';
import { readFile } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = join(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number.parseInt(process.argv[2] ?? '8080', 10);

function mimeFor(file) {
  switch (extname(file)) {
    case '.html': return 'text/html';
    case '.js':
    case '.mjs': return 'text/javascript';
    case '.css': return 'text/css';
    case '.json': return 'application/json';
    case '.png': return 'image/png';
    case '.jpg': return 'image/jpeg';
    default: return 'application/octet-stream';
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const file = join(gameDir, rel);
  if (!file.startsWith(gameDir)) {
    res.writeHead(403);
    res.end();
    return;
  }
  readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mimeFor(file) });
    res.end(data);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Striker Cup running at http://127.0.0.1:${port}/`);
});
