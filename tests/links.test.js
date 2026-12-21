const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { checkLinks, probe } = require('../scripts/check-links');

test('Pages 子路径、查询串、中文锚点、图片、样式和跨页链接', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'myweb-links-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const write = (file, text) => fs.writeFileSync(path.join(tmp, file), text);
  fs.mkdirSync(path.join(tmp, 'notes'));
  write('index.html', `<main id="正文"><a href="#正文">正文</a>
    <a href="notes/first.html?tag=a#intro">详情</a>
    <img src="照片%201.png" srcset="照片%201.png 1x, 照片%201.png 2x">
    <a href="mailto:test@example.com">联系</a>
    <!-- <a href="old.html">旧链接</a> -->
    <code>&lt;a href="example.html"&gt;</code></main>`);
  write('照片 1.png', 'test');
  write('notes/first.html', `<h1 id="intro">测试</h1><a href="../#%E6%AD%A3%E6%96%87">返回</a>
    <a href="https://wyl-510-www.github.io/MyWeb/index.html">首页</a>
    <a href="https://example.org/#a">外链 A</a><a href="https://example.org/#b">外链 B</a>`);
  write('404.html', '<a href="/MyWeb/index.html">首页</a><link href="/MyWeb/style.css?v=1">');
  write('common.css', '/* url(no.png) */');
  write('style.css', '@import url("common.css"); @import "common.css"; body { background: url("照片%201.png") }');
  const result = checkLinks(tmp);
  assert.deepEqual(result.errors, []);
  assert.deepEqual([...result.external.keys()], ['https://example.org/']);
  write('notes/broken.html', `<a href="../index.html#missing">失效锚点</a>
    <a href="/index.html">越界</a><img src="missing.webp"><a href="../Index.html">大小写</a>
    <script src="bad%ZZ.js"></script><img srcset="a.webp 1x, b.webp 2x">
    <link rel="canonical" href="https://wyl-510-www.github.io/MyWeb/gone.html">`);
  write('style.css', 'body { background: url(missing.png) }');
  write('404.html', '<a href="index.html">嵌套地址会失效</a>');
  const { errors } = checkLinks(tmp);
  for (const bad of ['#missing', '超出 /MyWeb/', 'missing.webp', 'Index.html', 'bad%ZZ.js',
    'a.webp', 'b.webp', 'gone.html', 'missing.png', '404.html → index.html']) {
    assert.ok(errors.some(line => line.includes(bad)), bad + ' 应报错');
  }
});

test('外部地址检查区分正常响应和错误状态', async () => {
  const request = status => () => new Response(null, { status });
  assert.equal(await probe('https://example.org', request(200)), undefined);
  assert.equal(await probe('https://example.org', request(404)), 'HTTP 404');
});
