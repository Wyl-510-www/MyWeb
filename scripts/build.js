// 从源文件重建独立的 Pages 目录。根目录的 HTML 只作为模板读取。
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { marked } = require('marked');
const { sections, renderLayout, escapeHTML } = require('./layout');
const { renderProjects } = require('./projects');

function photoPaths(root, slug) {
  const directory = path.join(root, 'assets/images/life', slug);
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true })
    .filter(file => file.isFile() && !file.name.startsWith('.') && /\.(avif|webp|jpe?g|png|gif)$/i.test(file.name))
    .map(file => file.name).sort()
    .map(name => '../assets/images/life/' + encodeURIComponent(slug) + '/' + encodeURIComponent(name));
}

function renderMarkdown(markdown) {
  const renderer = new marked.Renderer();
  const used = new Set(['main-content', 'reading-progress', 'lightbox', 'lightbox-image']);
  renderer.heading = function (token) {
    const heading = marked.Renderer.prototype.heading.call(this, token);
    if (token.depth === 1) return heading;
    const text = this.parser.parseInline(token.tokens, this.parser.textRenderer);
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}_\s-]/gu, '').trim().replace(/\s+/g, '-') || 'section';
    let id = base;
    for (let i = 1; used.has(id); i++) id = base + '-' + i;
    used.add(id);
    return heading.replace('>', ' id="' + id + '">');
  };
  return marked.parse(markdown, { breaks: true, gfm: true, renderer });
}

function parseArticle(source, section, slug, root = path.resolve(__dirname, '..')) {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const front = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(normalized);
  if (!front) throw new Error('请用两行 --- 包住文章头部的 YAML');
  // 保留日期原文，防止无效日期被 YAML 自动进位，也避免时区改变日历日期。
  const data = yaml.safeLoad(front[1], { schema: yaml.JSON_SCHEMA }) || {};
  function field(key, fallback) {
    const value = data[key];
    if (value === undefined && fallback !== undefined) return fallback;
    if (typeof value !== 'string' || !value.trim()) throw new Error(key + ' 必须是非空文本');
    return value.trim();
  }
  function list(key) {
    const value = data[key] === undefined ? [] : data[key];
    if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) {
      throw new Error(key + ' 必须是非空文本组成的数组');
    }
    return [...new Set(value.map(item => item.trim()))];
  }

  const title = field('title');
  const date = field('date');
  const monthOnly = section === 'life' && /^\d{4}-\d{2}$/.test(date);
  const day = monthOnly ? date + '-01' : date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day) {
    throw new Error('date 需要有效的 YYYY-MM-DD' + (section === 'life' ? ' 或 YYYY-MM' : ''));
  }
  const tags = list('tags');
  let images = [];
  if (section === 'life') images = data.images === undefined ? photoPaths(root, slug) : list('images');
  const markdown = normalized.slice(front[0].length).trim();
  const words = markdown.match(/\p{Script=Han}|[\p{Script=Latin}\d]+/gu) || [];
  const entry = {
    slug, title, date, tags, description: field('description', ''),
    ...(section === 'life' && { images }),
    readingTime: field('readingTime', Math.max(1, Math.ceil(words.length / 300)) + ' 分钟')
  };
  // 模板已有文章标题。兼容早期正文开头重复的同名一级标题。
  const heading = '<h1>' + escapeHTML(title) + '</h1>';
  let content = renderMarkdown(markdown);
  if (content.startsWith(heading)) content = content.slice(heading.length).trimStart();
  if (!content && !images.length) throw new Error('缺少正文或照片');
  if (/<h1\b/i.test(content)) throw new Error('正文请从二级标题 ## 开始');
  return { entry, content };
}

function renderArticle(template, section, entry, content) {
  const { slug, title, date, tags, images = [], readingTime } = entry;
  const values = {
    title: escapeHTML(title),
    date: date.length === 7 ? `${date.slice(0, 4)}年${Number(date.slice(5))}月` : date,
    readingTime: escapeHTML(readingTime),
    sourceFile: `content/${section}/${encodeURIComponent(slug)}.md`,
    tags: tags.map(tag => section === 'life'
      ? `<a href="../life.html?tag=${encodeURIComponent(tag)}" class="tag">${escapeHTML(tag)}</a>`
      : `<span class="tag">${escapeHTML(tag)}</span>`).join(''),
    images: images.length ? '<div class="image-gallery">' + images.map(src =>
      `<img src="${escapeHTML(src)}" alt="${escapeHTML(title)}" loading="lazy" class="gallery-image">`
    ).join('') + '</div>' : '',
    content
  };
  // 一次替换，正文中的 $&、代码样例和 {{title}} 都按原文保留。
  const html = template.replace(/{{(\w+)}}/g, (marker, key) => {
    if (!Object.hasOwn(values, key)) throw new Error('未知模板字段 ' + marker);
    return values[key];
  });
  return renderLayout(html, `${section}/${slug}.html`, entry);
}

function build(root = path.resolve(__dirname, '..')) {
  const out = path.join(root, 'dist');
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const write = (file, text) => {
    const target = path.join(out, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  // 只复制前端需要的目录和文件，不跟随符号链接，不打包脚本源码与工作区。
  function copy(file, allowed) {
    fs.cpSync(path.join(root, file), path.join(out, file), {
      recursive: true,
      filter(source) {
        if (path.basename(source).startsWith('.')) return false;
        const stat = fs.lstatSync(source);
        if (stat.isSymbolicLink()) throw new Error('发布目录不接受符号链接 ' + source);
        return stat.isDirectory() || (stat.isFile() && allowed.test(source));
      }
    });
  }

  fs.rmSync(out, { recursive: true, force: true });
  for (const key of [...Object.keys(sections), '404']) {
    const file = key + '.html';
    const html = renderLayout(read(file), file);
    write(file, key === 'portfolio' ? renderProjects(html, read('content/projects.yml')) : html);
  }
  copy('assets', /\.(?:avif|webp|jpe?g|png|gif|svg|ico|woff2?|mp4|webm)$/i);
  copy('components', /\.(?:css|js)$/);
  copy('css', /\.css$/);
  for (const script of ['main', 'copy-email', 'image-gallery', 'life-filter', 'notes-filter', 'reading-progress']) {
    copy('scripts/' + script + '.js', /\.js$/);
  }

  for (const section of ['notes', 'life']) {
    const dir = 'content/' + section;
    const template = read('scripts/templates/' + (section === 'notes' ? 'note' : 'life') + '-detail.html');
    const entries = [];
    const folder = path.join(root, dir);
    // Git 不保留空目录。删除最后一篇后仍生成空索引。
    const files = fs.existsSync(folder) ? fs.readdirSync(folder).sort() : [];
    for (const file of files.filter(name => /\.md$/.test(name))) {
      const sourceFile = dir + '/' + file;
      try {
        const slug = file.slice(0, -3);
        if (!slug.trim() || slug.startsWith('.') || slug.includes('\\')) throw new Error('请检查文章文件名');
        if (!fs.lstatSync(path.join(root, sourceFile)).isFile()) throw new Error('需要普通文件');
        const source = read(sourceFile);
        const { entry, content } = parseArticle(source, section, slug, root);
        write(`${section}/${slug}.html`, renderArticle(template, section, entry, content));
        if (section === 'notes') write(sourceFile, source); // 保留“查看源文件”入口。
        entries.push(entry);
      } catch (error) {
        throw new Error(sourceFile + ' · ' + error.message, { cause: error });
      }
    }
    entries.sort((a, b) => b.date.localeCompare(a.date));
    write(section + '-data.json', JSON.stringify(entries, null, 2) + '\n');
    if (require.main === module) console.log(`✓ ${dir} → dist/${section} · ${entries.length} 篇`);
  }
  if (process.env.GITHUB_SHA) write('version.txt', process.env.GITHUB_SHA + '\n');
}

if (require.main === module) build();
module.exports = { build, parseArticle };
