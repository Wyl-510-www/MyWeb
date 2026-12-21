const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'dist', file), 'utf8');
const source = file => fs.readFileSync(path.join(root, file), 'utf8');
const pages = ['index', 'portfolio', 'notes', 'life', 'about'].map(name => name + '.html');
const entries = new Map();
for (const section of ['notes', 'life']) {
  for (const item of JSON.parse(read(section + '-data.json'))) {
    const file = section + '/' + item.slug + '.html';
    pages.push(file);
    entries.set(file, item);
  }
}

test('正式页面的标题、描述、规范网址及分享信息唯一且对应文章', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const file of pages) {
    const html = read(file);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const desc = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.ok(title && desc && !titles.has(title) && !descriptions.has(desc), file);
    titles.add(title);
    descriptions.add(desc);
    const url = 'https://wyl-510-www.github.io/MyWeb/' + file.split('/').map(encodeURIComponent).join('/');
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), file);
    assert.ok(html.includes('<meta property="og:description" content="' + desc + '">'), file);
    assert.equal(html.match(/<meta name="description"/g)?.length, 1, file);
    assert.doesNotMatch(html, /<!-- site:[^>]+-->\s*<!-- \/site:/);
    if (entries.has(file) && entries.get(file).description) {
      assert.equal(desc, require('../scripts/layout').escapeHTML(entries.get(file).description));
    }
  }
});

test('导航目标、跳转到正文、页脚和绝对路径 404', () => {
  for (const file of [...pages, '404.html']) {
    const html = read(file);
    const nav = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    const base = new URL(file === '404.html' ? 'missing/deep/path' : file, 'https://wyl-510-www.github.io/MyWeb/');
    const links = Array.from(nav.matchAll(/href="([^"]+)"/g), m => new URL(m[1], base).pathname);
    assert.deepEqual(links, pages.slice(0, 5).map(p => '/MyWeb/' + p), file);
    assert.match(html, /href="#main-content"/);
    assert.match(html, /<main id="main-content" tabindex="-1"/);
    assert.equal(html.match(/<footer\b/g)?.length, 1);
    if (file === '404.html') {
      assert.match(html, /name="robots" content="noindex/);
      assert.match(html, /href="\/MyWeb\/index.html">返回首页/);
    }
  }
});

test('翻转卡片有正面链接、翻转按钮和默认不可聚焦的背面', () => {
  const html = read('index.html');
  assert.equal(html.match(/class="nav-card-front-link"/g)?.length, 4);
  assert.equal(html.match(/<button type="button" class="nav-card-flip-hint"/g)?.length, 4);
  assert.equal(html.match(/class="nav-card-back" inert/g)?.length, 4);
});

test('生活卡片是原生链接，笔记标签不依赖内联点击事件', () => {
  assert.match(read('scripts/life-filter.js'), /const card = document.createElement\('a'\)/);
  assert.doesNotMatch(read('scripts/notes-filter.js'), /onclick="/);
});

test('重建保持公共区块、模板和现有页面一致，每页只有一个一级标题', () => {
  const { renderLayout } = require('../scripts/layout');
  for (const file of [...pages, '404.html']) {
    const html = read(file);
    const entry = entries.get(file);
    assert.equal(html.match(/<h1\b/g)?.length, 1, file);
    assert.equal(renderLayout(html, file, entry), html, file);
    if (!entry) continue;
    const template = file.startsWith('notes/') ? 'note-detail' : 'life-detail';
    const built = renderLayout(source('scripts/templates/' + template + '.html'), file, entry);
    const shell = text => text.replace(/<article\b[\s\S]*?<\/article>/, '');
    assert.equal(shell(built), shell(html), file);
  }
});
