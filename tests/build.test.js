const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build, parseArticle } = require('../scripts/build');
const { checkLinks } = require('../scripts/check-links');
const { smoke } = require('../scripts/smoke');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const slugs = (folder, ext) => fs.existsSync(folder)
  ? fs.readdirSync(folder).filter(f => f.endsWith(ext)).map(f => path.basename(f, ext)).sort() : [];

test('Markdown 文件、索引、详情页对应，按日期倒序，笔记源文件可见', () => {
  for (const key of ['notes', 'life']) {
    const input = path.join(root, 'content', key);
    const names = slugs(input, '.md');
    const index = JSON.parse(fs.readFileSync(path.join(dist, key + '-data.json')));
    assert.deepEqual(index.map(item => item.slug).sort(), names);
    assert.deepEqual(slugs(path.join(dist, key), '.html'), names);
    if (key === 'notes') assert.deepEqual(slugs(path.join(dist, 'content/notes'), '.md'), names);
    for (const [i, entry] of index.entries()) {
      if (i) assert.ok(index[i - 1].date >= entry.date);
      const file = entry.slug + '.md';
      const source = fs.readFileSync(path.join(input, file), 'utf8');
      assert.deepEqual(entry, parseArticle(source, key, entry.slug).entry);
      if (key === 'notes') assert.equal(fs.readFileSync(path.join(dist, 'content/notes', file), 'utf8'), source);
    }
  }
  for (const file of ['node_modules', 'tests', 'scripts/build.js', 'scripts/templates', 'specs', '.git', 'content/life']) {
    assert.equal(fs.existsSync(path.join(dist, file)), false, file);
  }
});

test('拒绝无效元数据、空正文和重复一级标题，支持月份及纯照片记录', () => {
  const article = (date, extra = '', body = '正文') => parseArticle(
    '---\ntitle: 测试\ndate: ' + date + '\n' + extra + '\n---\n' + body, 'life', 'example');
  assert.throws(() => article('2025-02-29'), /date/);
  assert.throws(() => article('2026-13'), /date/);
  assert.throws(() => article('2024-02-29', 'tags: 标签'), /tags/);
  assert.throws(() => article('2024-02-29', 'images: [null]'), /images/);
  assert.throws(() => article('2024-02-29', '', '# 测试'), /缺少正文/);
  assert.throws(() => article('2024-02-29', '', '# 其他标题'), /二级标题/);
  assert.throws(() => parseArticle('---\ndate: 2024-01-01\n---\n正文', 'notes', 'a'), /title/);
  assert.throws(() => parseArticle('---\ntitle: 一\ndate: 2024-02\n---\n正文', 'notes', 'a'), /date/);
  assert.equal(article('2024-02-29').entry.date, '2024-02-29');
  assert.equal(article('2026-01', 'images: [../assets/a.jpg]', '').entry.date, '2026-01');
});

test('模拟新增、重复构建、改名和删光栏目，不修改源文件或残留旧页面', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'myweb-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  for (const name of ['index.html', '404.html', 'notes.html', 'life.html', 'about.html', 'portfolio.html',
    'scripts', 'css', 'components', 'assets']) {
    fs.cpSync(path.join(root, name), path.join(tmp, name), { recursive: true });
  }
  const input = path.join(tmp, 'content/notes');
  const out = path.join(tmp, 'dist');
  fs.mkdirSync(input, { recursive: true });
  const source = '---\ntitle: "学习 A & B"\ndate: 2026-03-02\ntags: ["A<B"]\n---\n## 实践\n保留 $& 和 {{title}}。';
  fs.writeFileSync(path.join(input, '第一 篇.md'), source);
  build(tmp);
  const page = path.join(out, 'notes/第一 篇.html');
  const html = fs.readFileSync(page, 'utf8');
  assert.ok(html.includes('学习 A &amp; B') && html.includes('A&lt;B'));
  assert.ok(html.includes('保留 $&amp; 和 {{title}}。'));
  assert.deepEqual(checkLinks(out).errors, []);
  build(tmp);
  assert.equal(fs.readFileSync(page, 'utf8'), html);
  assert.equal(fs.readFileSync(path.join(input, '第一 篇.md'), 'utf8'), source);
  fs.renameSync(path.join(input, '第一 篇.md'), path.join(input, 'new.md'));
  build(tmp);
  assert.ok(!fs.existsSync(page) && fs.existsSync(path.join(out, 'notes/new.html')));
  fs.rmSync(input, { recursive: true });
  build(tmp);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'notes-data.json'))), []);
  assert.deepEqual(slugs(path.join(out, 'notes'), '.html'), []);
  assert.deepEqual(slugs(path.join(out, 'content/notes'), '.md'), []);
});

test('发布后检查覆盖实际产物，拒绝旧提交和伪 404', async () => {
  const version = 'a'.repeat(40);
  const request = async (url, status = 404) => {
    const file = decodeURIComponent(url.pathname.slice('/MyWeb/'.length));
    if (file === 'version.txt') return new Response(version);
    if (file.startsWith('notes/missing/')) return new Response(fs.readFileSync(path.join(dist, '404.html')), { status });
    return new Response(fs.readFileSync(path.join(dist, file)));
  };
  await smoke(version, url => request(url));
  await assert.rejects(smoke('b'.repeat(40), url => request(url)), /其他提交/);
  await assert.rejects(smoke(version, url => request(url, 200)), /状态码/);
});
