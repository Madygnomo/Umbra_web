/**
 * Servidor Local — UMBRA Diorama 3D
 * Cero dependencias externas (Node.js nativo).
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3030;
const PROJECT_DIR = __dirname;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.mp4': 'video/mp4',
    '.svg': 'image/svg+xml'
};

function resolveFilePath(reqPath) {
    const clean = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '').replace(/^[/\\]+/, '');
    const candidates = [
        path.join(PROJECT_DIR, 'dist', clean),
        path.join(PROJECT_DIR, 'public', clean),
        path.join(PROJECT_DIR, clean)
    ];
    for (const full of candidates) {
        try {
            if (fs.existsSync(full) && fs.statSync(full).isFile()) {
                return full;
            }
        } catch (_) {}
    }
    return null;
}

const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/api/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            status: 'online',
            uptime: process.uptime()
        }));
        return;
    }

    let reqUrl = (req.url || '/').split('?')[0];
    if (reqUrl === '/') reqUrl = '/index.html';

    const filePath = resolveFilePath(reqUrl);
    if (!filePath) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 No Encontrado');
        return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
});

function getLocalIPs() {
    const ifaces = os.networkInterfaces();
    const out = [];
    for (const name of Object.keys(ifaces)) {
        for (const i of ifaces[name]) {
            if (i.family === 'IPv4' && !i.internal) out.push(i.address);
        }
    }
    return out;
}

server.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalIPs();
    console.log('================================================================');
    console.log('UMBRA — SERVIDOR WEBSITE DIORAMA 3D');
    console.log(`Puerto: ${PORT} (0 dependencias externas)`);
    console.log('----------------------------------------------------------------');
    if (ips.length === 0) {
        console.log(`  Website Diorama: http://localhost:${PORT}/`);
    } else {
        ips.forEach((ip) => {
            console.log(`  Website Diorama: http://${ip}:${PORT}/`);
        });
    }
    console.log('================================================================');
});
