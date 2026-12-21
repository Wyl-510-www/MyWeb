// 本地预览和离线浏览器回归共用相同的 /MyWeb/ 路径和文件边界。
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { site } = require('./layout');
const prefix = new URL(site).pathname;

function siteFile(root, name) {
  const file = path.resolve(root, name || 'index.html');
  if (file.startsWith(root + path.sep) && fs.existsSync(file) &&
      fs.realpathSync(file).startsWith(root + path.sep) && fs.statSync(file).isFile()) {
    return file;
  }
}

const types = {
  html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json',
  md: 'text/plain', txt: 'text/plain', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon',
  woff: 'font/woff', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm'
};

function preview(root) {
  return http.createServer((req, res) => {
    let name;
    try { name = decodeURIComponent(new URL(req.url, site).pathname); }
    catch { return res.writeHead(400).end(); }
    if (name === '/' || name === prefix.slice(0, -1)) return res.writeHead(302, { Location: prefix }).end();
    if (name.includes('\0')) return res.writeHead(400).end();
    const found = name.startsWith(prefix) && siteFile(root, name.slice(prefix.length));
    const file = found || siteFile(root, '404.html');
    if (!file) return res.writeHead(404).end();
    const mime = types[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream';
    const type = mime.startsWith('text/') ? mime + '; charset=utf-8' : mime;
    res.writeHead(found ? 200 : 404, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}

if (require.main === module) {
  require('./build').build();
  const root = fs.realpathSync(path.join(__dirname, '../dist'));
  preview(root).listen(8000, '127.0.0.1', () => console.log('http://127.0.0.1:8000' + prefix));
}

module.exports = { siteFile, preview };
