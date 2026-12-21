// 生成静态公共区块。浏览器无需再请求导航、页脚或元数据。
const site = 'https://wyl-510-www.github.io/MyWeb/';
const sections = {
  index: ['武依琳', '武依琳的个人空间。浏览 AI Agent 和应用开发作品，阅读技术笔记，也看看我用照片和文字记录的日常。'],
  portfolio: ['作品集', '从 PaperMind、Agent 长期记忆评测到拼豆图纸生成器和桌面宠物，了解我的项目、技术选择与实践成果。'],
  notes: ['学习笔记', '按标签查找我的开发笔记，涵盖规范驱动开发、JavaScript 性能、React Hooks 与响应式布局。'],
  life: ['生活记录', '沿时间线翻看我的生活照片与随笔，记录读书感悟、现场看球、生日和天津美食。'],
  about: ['关于我', '认识武依琳，了解我的研究生学习经历、AI 评测与应用开发技能、兴趣和联系方式。'],
};
const escapeHTML = text => String(text).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

function metadata(file, section, entry) {
  if (file === '404.html') {
    return `<title>页面未找到 · 510 的个人空间</title>
  <meta name="robots" content="noindex">`;
  }
  const [label, intro] = sections[section];
  const title = escapeHTML((entry ? entry.title : label) + ' · 510 的个人空间');
  const description = escapeHTML(entry ? entry.description || entry.title + '。' + intro : intro);
  const url = site + file.split('/').map(encodeURIComponent).join('/');
  return `<title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${entry ? 'article' : 'website'}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${site}assets/avatar.webp">`;
}

function navigation(file, section) {
  const prefix = file === '404.html' ? '/MyWeb/' : file.includes('/') ? '../' : '';
  const links = Object.keys(sections).filter(key => key !== 'index').map(key => {
    const state = key === section
      ? ` class="active" aria-current="${file.includes('/') ? 'location' : 'page'}"` : '';
    return `<a href="${prefix}${key}.html"${state}>${sections[key][0]}</a>`;
  });
  return `<a class="skip-link" href="#main-content">跳到正文</a>
  <nav aria-label="主导航">
    <a href="${prefix}index.html" class="nav-logo" aria-label="MyWeb 首页"${section === 'index' ? ' aria-current="page"' : ''}>MyWeb</a>
    <div class="nav-links">
      ${links.join('\n      ')}
    </div>
  </nav>`;
}

function footer(section) {
  const reveal = section === 'index' ? ' reveal' : '';
  const contacts = ['about', 'portfolio', '404'].includes(section) ? '' : `
      <h2 class="footer-title${reveal}">联系我</h2>
      <p class="footer-subtitle${reveal}">欢迎交流讨论，期待与你连接</p>
      <div class="numgrid${reveal ? ' reveal reveal-d1' : ''}">
        <div class="numgrid-card" data-num="01">
          <div class="numgrid-icon" aria-hidden="true">📧</div>
          <h3>邮箱</h3>
          <a class="numgrid-link" href="mailto:wyl510www@gmail.com">wyl510www@gmail.com</a>
        </div>
        <div class="numgrid-card" data-num="02">
          <div class="numgrid-icon" aria-hidden="true">🔗</div>
          <h3>GitHub</h3>
          <a href="https://github.com/Wyl-510-www" target="_blank" rel="noopener" class="numgrid-link">@Wyl-510-www</a>
        </div>
      </div>`;
  return `<footer class="footer">
    <div class="container">${contacts}
      <p class="footer-credits">MyWeb © 2026 · Powered by Esther Design System</p>
    </div>
  </footer>`;
}

function renderLayout(html, file, entry) {
  const section = file.split(/[./]/)[0];
  const blocks = { head: metadata(file, section, entry), nav: navigation(file, section), footer: footer(section) };
  for (const [key, content] of Object.entries(blocks)) {
    const start = `<!-- site:${key} -->`;
    const end = `<!-- /site:${key} -->`;
    const i = html.indexOf(start);
    const j = html.indexOf(end);
    if (i < 0 || j < i) throw new Error(`${file} 缺少公共区块 ${key}`);
    html = html.slice(0, i + start.length) + '\n  ' + content + '\n  ' + html.slice(j);
  }
  return html;
}

module.exports = { renderLayout, escapeHTML };

if (require.main === module) {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  function sync(file, entry) {
    const original = read(file);
    const updated = renderLayout(original, file, entry);
    if (updated !== original) fs.writeFileSync(path.join(root, file), updated);
  }
  for (const key of [...Object.keys(sections), '404']) sync(key + '.html');
  for (const section of ['notes', 'life']) {
    for (const entry of JSON.parse(read(section + '-data.json'))) {
      sync(`${section}/${entry.slug}.html`, entry);
    }
  }
}
