// node tests/layout.browser.js [站点产物目录]  默认测试 dist/。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const root = fs.realpathSync(process.argv[2] || path.join(__dirname, '../dist'));
const origin = 'https://wyl-510-www.github.io';
const base = origin + '/MyWeb/';
const sections = ['index', 'portfolio', 'notes', 'life', 'about'].map(key => key + '.html');
const articles = {};
const pages = [...sections, '404.html'];
const detail = (key, entry) => key + '/' + encodeURIComponent(entry.slug) + '.html';

// 只从构建目录响应请求，保留 Pages 子路径。用本地字体，避免外网波动影响回归。
function siteFile(name) {
  const file = path.resolve(root, name || 'index.html');
  if (file.startsWith(root + path.sep) && fs.existsSync(file) &&
      fs.realpathSync(file).startsWith(root + path.sep) && fs.statSync(file).isFile()) {
    return file;
  }
}

for (const key of ['notes', 'life']) {
  const index = siteFile(key + '-data.json');
  assert.ok(index, '构建目录缺少索引 ' + key + '-data.json');
  const entries = JSON.parse(fs.readFileSync(index, 'utf8'));
  articles[key] = entries;
  pages.push(...entries.map(entry => detail(key, entry)));
}

async function serve(route) {
  const url = route.request().url();
  if (!url.startsWith(base)) return route.abort();
  const name = new URL(url).pathname.slice('/MyWeb/'.length);
  let file;
  try { file = siteFile(decodeURIComponent(name)); }
  catch { return route.fulfill({ status: 400 }); }
  if (file) return route.fulfill({ path: file });
  return route.fulfill({ status: 404, path: siteFile('404.html') });
}

async function checkLayout(page, file, width) {
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, async img => {
      if (img.id === 'lightbox-image' && !img.getAttribute('src')) return;
      if (new URL(img.src, location.href).origin !== location.origin) return;
      img.loading = 'eager';
      try { await img.decode(); }
      catch { throw new Error('图片无法解码 ' + img.src); }
    }));
    function visible(el) {
      const r = el.getBoundingClientRect();
      return el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth;
    }
    const nav = document.querySelector('nav');
    const links = Array.from(nav.querySelectorAll('a'), a => {
      const r = a.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return visible(a) && r.top >= 0 && r.bottom <= innerHeight && a.contains(hit)
        ? a.href : '不可见或被遮挡 ' + a.href;
    });
    const title = document.querySelector('main h1');
    return {
      links, title: visible(title) && title.getBoundingClientRect().top < innerHeight, width: innerWidth,
      scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      gap: title.getBoundingClientRect().top - nav.getBoundingClientRect().bottom,
    };
  });
  assert.equal(result.width, width, '视口宽度异常，请检查横向溢出和 viewport 配置');
  assert.ok(result.scrollWidth <= width, '横向溢出至 ' + result.scrollWidth + 'px');
  assert.deepEqual(result.links, sections.map(name => base + name), '五个导航入口应可见且可点击');
  assert.ok(result.title, '一级标题不可见或超出视口宽度');
  const minGap = file === 'life.html' || file.startsWith('life/') ? 16 : 0;
  assert.ok(result.gap >= minGap, `标题距导航 ${result.gap}px，应至少为 ${minGap}px`);
}

async function checkList(page, key, tag = null) {
  const entries = articles[key].filter(entry => !tag || entry.tags.includes(tag));
  const active = page.locator('.tag-btn[aria-pressed=true], .tag-filter-btn[aria-pressed=true]');
  await active.waitFor();
  assert.equal(new URL(page.url()).searchParams.get('tag'), tag, '筛选地址');
  assert.equal(await active.getAttribute('data-tag'), tag ?? (key === 'notes' ? 'all' : null), '选中标签');
  const links = page.locator('.note-card-link:visible, a.life-card:visible');
  assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.href)),
    entries.map(entry => base + detail(key, entry)), '可见文章链接和顺序应与索引一致');
  const titles = page.locator('.note-card-title:visible, .life-card-title:visible');
  assert.deepEqual(await titles.allTextContents(), entries.map(entry => entry.title), '卡片标题应与索引一致');
  return links;
}

async function checkFilter(page, key, links) {
  const entries = articles[key];
  const tags = entries.flatMap(entry => entry.tags);
  const tag = tags.find(t => entries.some(entry => !entry.tags.includes(t))) ?? tags[0];
  if (tag) {
    const selector = key === 'notes' ? '.note-card-tags' : '.tags-filter';
    await page.locator(selector).getByText(tag, { exact: true }).first().press('Enter');
    await checkList(page, key, tag);
    const button = page.locator('button[aria-pressed=true]');
    const readable = await button.evaluate(async el => {
      await Promise.all(el.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
      const style = getComputedStyle(el);
      return style.color !== style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
    });
    assert.ok(readable, '选中标签文字与背景不可区分');
    await page.goBack();
    await checkList(page, key);
  }
  if (entries.length) {
    await links.first().press('Enter');
    await page.waitForURL(base + detail(key, entries[0]));
    assert.equal(await page.locator('main h1').textContent(), entries[0].title);
  }
}

async function checkKeyboard(page) {
  const steps = [
    ['Tab', '.skip-link'], ['Enter', 'main'], ['Tab', '.nav-card-front-link'],
    ['Tab', '.nav-card-flip-hint'], ['Enter', '.nav-card-back-link'],
    ['Escape', '.nav-card-flip-hint'], ['Tab', '.nav-card-wrapper:nth-child(2) .nav-card-front-link'],
  ];
  for (const [key, selector] of steps) {
    await page.keyboard.press(key);
    assert.ok(await page.locator(selector + ':focus').isVisible(), key + ' 后焦点应在 ' + selector);
  }
}

async function checkWidth(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: 844 }, hasTouch: width <= 600, isMobile: width <= 600,
    reducedMotion: 'reduce', serviceWorkers: 'block', offline: true,
  });
  page.setDefaultTimeout(5000);
  await page.route('**/*', serve);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => {
    if (new URL(request.url()).origin === origin) errors.push(request.failure().errorText + ' ' + request.url());
  });
  page.on('response', response => {
    if (!response.ok() && !response.request().isNavigationRequest()) {
      errors.push(response.status() + ' ' + response.url());
    }
  });
  let file;
  try {
    for (file of pages) {
      // 在不存在的深层地址加载 404，验证根路径资源和回站入口。
      const missing = file === '404.html';
      const target = missing ? (width <= 600 ? 'notes' : 'life') + '/missing/page.html' : file;
      const response = await page.goto(base + target);
      assert.equal(response.status(), missing ? 404 : 200);
      const key = file === 'notes.html' || file === 'life.html' ? file.split('.')[0] : null;
      const links = key && await checkList(page, key);
      await checkLayout(page, file, width);
      if (width === 1280 && key) await checkFilter(page, key, links);
      if (width === 1280 && file === 'index.html') await checkKeyboard(page);
      if (width === 1280 && file.startsWith('life/') && await page.locator('.gallery-image').count()) {
        const photo = page.locator('.gallery-image').first();
        await photo.click();
        assert.equal(await page.locator('#lightbox.active img').getAttribute('src'), await photo.evaluate(img => img.src));
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#lightbox.active').count(), 0, 'Esc 应关闭大图');
      }
      if (width === 320 && file === 'index.html') {
        await page.locator('.nav-card-front').first().tap({ position: { x: 20, y: 20 } });
        await page.waitForURL(base + 'portfolio.html');
      }
      if (missing) {
        await page.getByRole('link', { name: '返回首页' }).click();
        await page.waitForURL(base + 'index.html');
      }
      assert.deepEqual(errors, [], '站内资源或脚本异常');
    }
    console.log(`✓ ${width}px · ${pages.length} 页（含多级地址 404）`);
  } catch (error) {
    const screenshot = 'test-results/' + width + '-' + file.replaceAll('/', '-').slice(0, 180) + '.png';
    console.error(`${width}px · ${file} · ${page.url()} · ${screenshot}`, errors);
    await page.screenshot({ path: screenshot, fullPage: true }).catch(console.error);
    throw error;
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const width of [320, 375, 600, 601, 1280]) await checkWidth(browser, width);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
