const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build, parseArticle } = require('../scripts/build');
const { renderProjects } = require('../scripts/projects');
const { preview } = require('../scripts/preview');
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

test('同名相册按文件名排序，手写 images 优先，允许关闭自动收图', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'myweb-gallery-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const folder = path.join(tmp, 'assets/images/life/weekend');
  fs.mkdirSync(folder, { recursive: true });
  for (const photo of ['02 图.jpg', '01.webp', '.hidden.png', 'draft.md']) {
    fs.writeFileSync(path.join(folder, photo), 'photo');
  }
  const article = (extra, body = '') => parseArticle(
    '---\ntitle: 周末\ndate: 2026-12\n' + extra + '\n---\n' + body, 'life', 'weekend', tmp).entry;
  assert.deepEqual(article('').images, [
    '../assets/images/life/weekend/01.webp', '../assets/images/life/weekend/02%20%E5%9B%BE.jpg'
  ]);
  assert.deepEqual(article('images: [../assets/a.jpg]').images, ['../assets/a.jpg']);
  assert.deepEqual(article('images: []', '仅文字').images, []);
});

test('作品按项目文件顺序生成并转义文本，缺少公开链接时不造空链接', () => {
  const marker = '<!-- projects -->';
  const project = '- title: A & B\n  tags: [HTML]\n  description: "<示例>"\n';
  const html = renderProjects(marker, project + '  status: 进行中\n' + project + '  url: https://example.org/');
  assert.equal(html.match(/class="card-title"/g).length, 2);
  assert.ok(html.includes('A &amp; B') && html.includes('&lt;示例&gt;'));
  assert.equal(html.match(/class="card-link"/g).length, 1);
  assert.ok(html.indexOf('进行中') < html.indexOf('https://example.org/'));
  assert.throws(() => renderProjects(marker, project + '  url: javascript:test'), /网址/);
  assert.throws(() => renderProjects(marker, '- title: 漏了描述'), /description/);
  const portfolio = fs.readFileSync(path.join(dist, 'portfolio.html'), 'utf8');
  assert.ok(portfolio.includes('class="portfolio-card') && !portfolio.includes(marker));
});

test('模拟新增、重复构建、改名和删光栏目，不修改源文件或残留旧页面', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'myweb-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  // 样例文章没有真实站点的其他文章，避免把首页指向它们的链接误判成失效。
  const layout = ['head', 'nav', 'footer'].map(key => `<!-- site:${key} --><!-- /site:${key} -->`).join('');
  for (const page of ['index', '404', 'notes', 'life', 'about', 'portfolio']) {
    fs.writeFileSync(path.join(tmp, page + '.html'), layout + '<main id="main-content"><!-- projects --></main>');
  }
  for (const name of ['scripts', 'css', 'components', 'assets/avatar.webp', 'assets/favicon.svg', 'content/projects.yml']) {
    fs.cpSync(path.join(root, name), path.join(tmp, name), { recursive: true });
  }
  const input = path.join(tmp, 'content/notes');
  const out = path.join(tmp, 'dist');
  fs.mkdirSync(input, { recursive: true });
  const source = '---\ntitle: "学习 A & B {{message}}"\ndescription: "不要替换 {{content}}"\ndate: 2026-03-02\ntags: ["A<B"]\n---\n[跳到实践](#实践)\n\n## 实践\n保留 $& 和 {{title}}。';
  fs.writeFileSync(path.join(input, '第一 篇.md'), source);
  build(tmp);
  const page = path.join(out, 'notes/第一 篇.html');
  const html = fs.readFileSync(page, 'utf8');
  assert.ok(html.includes('学习 A &amp; B {{message}}') && html.includes('A&lt;B'));
  assert.ok(html.includes('content="不要替换 {{content}}"'));
  assert.ok(html.includes('id="实践"'));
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

test('本机预览以 /MyWeb/ 提供文章、索引和自定义 404，无法读取仓库文件', async t => {
  const server = preview(fs.realpathSync(dist));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const home = await fetch(origin);
  assert.equal(home.url, origin + '/MyWeb/');
  assert.equal(home.status, 200);
  await home.text();
  const list = await (await fetch(home.url + 'notes-data.json')).json();
  if (list.length) {
    const detail = await fetch(home.url + 'notes/' + encodeURIComponent(list[0].slug) + '.html');
    assert.equal(detail.status, 200);
    assert.match(await detail.text(), /<article/);
  }
  for (const name of ['life/missing/page.html', 'package.json', '..%2Fpackage.json']) {
    const missing = await fetch(home.url + name);
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /返回首页/);
  }
});
