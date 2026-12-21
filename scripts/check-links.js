// 检查实际发布目录。仅 --external 会发起网络请求。
const fs = require('node:fs');
const path = require('node:path');
const sax = require('sax');
const { setTimeout: delay } = require('node:timers/promises');
const { site } = require('./layout');
const base = new URL(site);

function cssLinks(css) {
  const pattern = /(?:url\(\s*|@import\s+(?=["']))(?:"([^"]*)"|'([^']*)'|([^\s)]+))/gi;
  return Array.from(css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(pattern), m => m[1] ?? m[2] ?? m[3]);
}

function parsePage(html) {
  const links = [];
  const ids = new Set();
  const parser = sax.parser(false, { lowercase: true });
  parser.onopentag = ({ name, attributes: attrs }) => {
    if (attrs.id) ids.add(attrs.id);
    if (name === 'a' && attrs.name) ids.add(attrs.name);
    if (name === 'link' && ['preconnect', 'dns-prefetch'].includes(attrs.rel)) return;
    for (const key of ['href', 'src', 'poster', 'action']) {
      if (Object.hasOwn(attrs, key)) links.push(attrs[key]);
    }
    if (name === 'meta' && ['og:image', 'og:url'].includes(attrs.property)) links.push(attrs.content);
    if (attrs.style) links.push(...cssLinks(attrs.style));
    if (attrs.srcset) {
      for (const match of attrs.srcset.matchAll(/(?:^|,\s*)([^\s,]+(?:,[^\s,]+)*)(?:\s+[^,]*)?/g)) {
        links.push(match[1]);
      }
    }
  };
  parser.ontext = text => {
    if (parser.tag?.name === 'style') links.push(...cssLinks(text));
  };
  // SAX 在根标签闭合后停止处理同级标签，片段也需完整扫描。
  parser.write('<document>').write(html).write('</document>').close();
  return { ids, links };
}

function checkLinks(root) {
  // 使用目录清单比对大小写，在本机也能发现 Linux 才会暴露的路径错误。
  const files = new Set(fs.readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')));
  const pages = new Map();
  const external = new Map();
  const errors = [];
  let count = 0;
  for (const file of files) {
    if (!/\.(html|css)$/.test(file)) continue;
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    pages.set(file, file.endsWith('.html') ? parsePage(text) : { links: cssLinks(text) });
  }
  if (!files.has('index.html')) errors.push('发布目录缺少 index.html');
  for (const [file, page] of pages) {
    const source = new URL(file.split('/').map(encodeURIComponent).join('/'), base);
    for (const link of page.links) {
      const fail = reason => errors.push(file + ' → ' + link + ' · ' + reason);
      try {
        if (!link?.trim()) { fail('空地址'); continue; }
        const url = new URL(link, source);
        if (['mailto:', 'tel:', 'data:'].includes(url.protocol)) continue;
        if (!['https:', 'http:'].includes(url.protocol)) { fail('无效协议'); continue; }
        const absolute = /^(?:https?:)?\/\//i.test(link.trim());
        if (url.host !== base.host || (absolute && !url.pathname.startsWith(base.pathname))) {
          url.hash = '';
          if (!external.has(url.href)) external.set(url.href, new Set());
          external.get(url.href).add(file);
          continue;
        }
        count++;
        // 404 内容可能出现在任意深度，只有页内锚点可相对当前文档。
        if (file === '404.html' && !absolute && !/^[#/]/.test(link.trim())) {
          fail('多级 404 页需要 /MyWeb/ 绝对路径');
          continue;
        }
        if (!url.pathname.startsWith(base.pathname)) { fail('超出 ' + base.pathname); continue; }
        let target = decodeURIComponent(url.pathname.slice(base.pathname.length));
        if (!target || target.endsWith('/')) target += 'index.html';
        if (!files.has(target)) { fail('文件不存在或大小写不符'); continue; }
        if (url.hash && target.endsWith('.html')) {
          const id = decodeURIComponent(url.hash.slice(1));
          if (!pages.get(target).ids.has(id)) fail('找不到锚点');
        }
      } catch (error) {
        fail('无效地址 ' + error.message);
      }
    }
  }
  return { count, external, errors };
}

async function probe(url, request = fetch) {
  // 直接 GET 并丢弃正文，避免部分网站拒绝 HEAD 而误报。
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await request(url, {
        signal: AbortSignal.timeout(10000),
        headers: { 'user-agent': 'MyWeb-LinkCheck/1.3 (+https://github.com/Wyl-510-www/MyWeb)' }
      });
      await response.body?.cancel();
      if (response.ok) return;
      if (response.status < 500 && response.status !== 429) return 'HTTP ' + response.status;
      if (attempt === 2) return 'HTTP ' + response.status;
    } catch (error) {
      if (attempt === 2) return error.cause?.message || error.message;
    }
    await delay(1000 * (attempt + 1));
  }
}

async function main() {
  const { count, external, errors } = checkLinks(path.resolve(__dirname, '../dist'));
  console.log('站内引用 ' + count + ' 处，外部地址 ' + external.size + ' 个（已去重）');
  if (process.argv.includes('--external')) {
    for (const [url, files] of external) {
      const message = await probe(url);
      if (message) errors.push([...files].join(', ') + ' → ' + url + ' · ' + message);
      else console.log('✓ ' + url);
    }
  }
  for (const error of errors) console.error('✗ ' + error);
  if (errors.length) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { checkLinks, probe };
