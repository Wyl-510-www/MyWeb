// 仅在部署之后请求正式站。重试 CDN 传播期间的旧版本与暂时错误。
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { site, escapeHTML } = require('./layout');

async function smoke(expected, request = fetch) {
  async function read(file, status = 200) {
    const url = new URL(file, site);
    url.searchParams.set('release', expected || Date.now());
    const response = await request(url, { signal: AbortSignal.timeout(10000), redirect: 'error' });
    assert.equal(response.status, status, file + ' HTTP 状态码');
    return response.text();
  }
  const version = (await read('version.txt')).trim();
  assert.match(version, /^[0-9a-f]{40}$/);
  if (expected) assert.equal(version, expected, 'Pages 仍在提供其他提交');
  assert.match(await read('index.html'), /class="nav-card-front-link"/);
  for (const section of ['notes', 'life']) {
    const entries = JSON.parse(await read(section + '-data.json'));
    assert.ok(Array.isArray(entries), section + ' 索引格式');
    if (entries.length) {
      const { slug, title } = entries[0];
      const html = await read(section + '/' + encodeURIComponent(slug) + '.html');
      assert.ok(html.includes('>' + escapeHTML(title) + '</h1>'), slug + ' 详情标题');
    }
  }
  const missing = await read('notes/missing/' + version + '/404.html', 404);
  assert.match(missing, /href="\/MyWeb\/index.html">返回首页/);
  return version;
}

async function main() {
  for (let i = 1; i <= 10; i++) {
    try {
      const version = await smoke(process.env.GITHUB_SHA);
      console.log('✓ 正式站版本、首页、两份索引、最新详情和多级 404 · ' + version);
      return;
    } catch (error) {
      if (i === 10 || !process.env.GITHUB_SHA) throw error;
      console.warn(error.message);
      await delay(12000);
    }
  }
}

if (require.main === module) main();
module.exports = { smoke };
