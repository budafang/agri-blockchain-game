// Local preview: static files + /api/game with in-memory stand-ins for Vercel Blob / Runtime Cache.
// Usage: node devserver.mjs <repoDir> [port]
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = process.argv[2];
const port = Number(process.argv[3] || 8790);

const stub = `
const __blob = new Map(); const __cache = new Map();
async function put(p, body) { __blob.set(p, body); }
async function get(p) { if (!__blob.has(p)) return null; return { statusCode: 200, stream: new Response(__blob.get(p)).body }; }
async function list({ prefix }) { return { blobs: [...__blob.keys()].filter(k => k.startsWith(prefix)).map(pathname => ({ pathname })) }; }
function getCache() { return { get: async k => (__cache.has(k) ? structuredClone(__cache.get(k)) : undefined), set: async (k, v) => { __cache.set(k, structuredClone(v)); } }; }
function metric() {}
`;
const src = readFileSync(join(repo, 'api/game.js'), 'utf8').replace(/^import .*$/gm, '');
const shim = join(here, 'api-shim.mjs');
writeFileSync(shim, stub + src);
const api = await import(pathToFileURL(shim).href);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };

http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (url.pathname === '/api/game') {
        const chunks = []; for await (const c of req) chunks.push(c);
        const request = new Request(url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined });
        const r = await (req.method === 'POST' ? api.POST(request) : api.GET(request));
        res.writeHead(r.status, { 'Content-Type': 'application/json' });
        res.end(await r.text());
        return;
    }
    let p = join(repo, decodeURIComponent(url.pathname));
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(p).toLowerCase()] || 'application/octet-stream' });
    res.end(readFileSync(p));
}).listen(port, () => console.log(`preview on http://localhost:${port}`));
