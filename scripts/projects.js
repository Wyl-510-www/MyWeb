const yaml = require('js-yaml');
const { escapeHTML } = require('./layout');

function projectCard(project, index) {
  const { title, tags = [], description, url, status, linkText = '查看项目', highlight } = project || {};
  const valid = value => typeof value === 'string' && value.trim();
  const error = reason => { throw new Error(`content/projects.yml 第 ${index + 1} 项 · ${reason}`); };
  if (!valid(title) || !valid(description)) error('缺少 title 或 description');
  if (!Array.isArray(tags) || !tags.every(valid)) error('tags 必须是文本数组');
  if (status !== undefined && !valid(status)) error('status 必须是文本');
  if (url !== undefined && (!valid(url) || !URL.canParse(url) ||
      !['http:', 'https:'].includes(new URL(url).protocol) || !valid(linkText))) {
    error('请检查项目网址和链接文字');
  }
  const color = ['blue', 'yellow', 'red'][index % 3];
  const labels = tags.map(tag =>
    `<span class="tag tag-${tag === highlight ? 'yellow' : color}">${escapeHTML(tag)}</span>`);
  return `<div class="portfolio-card reveal reveal-d${index % 3 + 1}">
          <h2 class="card-title">${escapeHTML(title)}</h2>
          <div class="card-tags">
            ${labels.join('\n            ')}
          </div>
          <p class="card-desc">${escapeHTML(description)}</p>` +
    (status ? `\n          <p class="card-status">${escapeHTML(status)}</p>` : '') +
    (url ? `\n          <a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer" class="card-link">${escapeHTML(linkText)} →</a>` : '') +
    '\n        </div>';
}

function renderProjects(template, source) {
  const projects = yaml.safeLoad(source, { schema: yaml.JSON_SCHEMA, filename: 'content/projects.yml' });
  if (!Array.isArray(projects) || !projects.length) throw new Error('content/projects.yml 缺少项目列表');
  if (!template.includes('<!-- projects -->')) throw new Error('portfolio.html 缺少项目占位符');
  return template.replace('<!-- projects -->', () => projects.map(projectCard).join('\n\n        '));
}

module.exports = { renderProjects };
