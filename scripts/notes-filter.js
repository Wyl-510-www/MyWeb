/**
 * 笔记列表页标签筛选功能
 */

// 全局变量
let allNotes = [];
let allTags = new Set();

/**
 * 初始化页面
 */
async function init() {
  try {
    // 加载笔记数据
    const response = await fetch('notes-data.json');
    allNotes = await response.json();

    // 提取所有唯一标签
    allNotes.forEach(note => {
      note.tags.forEach(tag => allTags.add(tag));
    });

    // 渲染标签筛选器
    renderTagFilter();

    // 渲染笔记卡片
    renderNoteCards(allNotes);

    function restoreTag() {
      const tag = new URLSearchParams(window.location.search).get('tag');
      const selected = allTags.has(tag) ? tag : null;
      filterByTag(selected);
      highlightActiveTag(selected);
    }
    restoreTag();
    window.addEventListener('popstate', restoreTag);
  } catch (error) {
    console.error('加载笔记数据失败:', error);
    document.getElementById('notes-grid').innerHTML = '<p style="text-align:center;color:var(--ink-light);">加载失败，请刷新页面重试</p>';
  }
}

/**
 * 渲染标签筛选器
 */
function renderTagFilter() {
  const tagFilter = document.querySelector('.tag-filter');

  // 为每个标签创建按钮
  allTags.forEach(tag => {
    const button = document.createElement('button');
    button.className = 'tag-btn';
    button.textContent = tag;
    button.dataset.tag = tag;
    button.onclick = () => {
      filterByTag(tag);
      highlightActiveTag(tag);
      updateURL(tag);
    };
    tagFilter.appendChild(button);
  });

  // "全部" 按钮点击事件
  const allButton = tagFilter.querySelector('[data-tag="all"]');
  allButton.onclick = () => {
    filterByTag(null);
    highlightActiveTag(null);
    updateURL(null);
  };
}

/**
 * 渲染笔记卡片
 */
function renderNoteCards(notes) {
  const grid = document.getElementById('notes-grid');
  grid.innerHTML = '';

  notes.forEach(note => {
    const card = createNoteCard(note);
    grid.appendChild(card);
  });
}

/**
 * 创建单个笔记卡片
 */
function createNoteCard(note) {
  const card = document.createElement('div');
  card.className = 'note-card';
  card.dataset.tags = JSON.stringify(note.tags);

  card.innerHTML = `
    <h3 class="note-card-title"></h3>
    <div class="note-card-meta">
      <span class="note-card-date"></span>
      <span class="note-card-reading-time"></span>
    </div>
    <div class="note-card-tags"></div>
    <p class="note-card-description"></p>
    <a class="note-card-link">阅读全文</a>
  `;
  card.querySelector('.note-card-title').textContent = note.title;
  card.querySelector('.note-card-date').textContent = '📅 ' + note.date.slice(0, 10);
  card.querySelector('.note-card-reading-time').textContent = '⏱️ ' + note.readingTime;
  card.querySelector('.note-card-description').textContent = note.description;
  card.querySelector('.note-card-link').href = 'notes/' + encodeURIComponent(note.slug) + '.html';

  const tags = card.querySelector('.note-card-tags');
  note.tags.forEach(tag => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'note-card-tag';
    button.textContent = tag;
    button.setAttribute('aria-label', '筛选标签：' + tag);
    button.addEventListener('click', () => {
      filterByTag(tag);
      highlightActiveTag(tag);
      updateURL(tag);
    });
    tags.appendChild(button);
  });
  card.querySelector('.note-card-link').setAttribute('aria-label', '阅读全文：' + note.title);
  return card;
}

/**
 * 按标签筛选笔记
 */
function filterByTag(tag) {
  const cards = document.querySelectorAll('.note-card');

  cards.forEach(card => {
    const cardTags = JSON.parse(card.dataset.tags);
    if (tag === null || cardTags.includes(tag)) {
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
    }
  });
}

/**
 * 高亮选中的标签按钮
 */
function highlightActiveTag(activeTag) {
  const buttons = document.querySelectorAll('.tag-btn');
  buttons.forEach(btn => {
    const active = activeTag === null ? btn === buttons[0] : btn !== buttons[0] && btn.dataset.tag === activeTag;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

/**
 * 更新 URL 参数
 */
function updateURL(tag) {
  const url = new URL(window.location);
  if (tag) {
    url.searchParams.set('tag', tag);
  } else {
    url.searchParams.delete('tag');
  }
  window.history.pushState({}, '', url);
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);

/**
 * 星光文字效果 - 动态生成星光元素
 */
function initSparkles() {
  const sparklesWrap = document.querySelector('.sparkles-wrap');
  if (!sparklesWrap) return;

  const colors = sparklesWrap.dataset.sparkleColors.split(',');
  const sparkleCount = 8;

  for (let i = 0; i < sparkleCount; i++) {
    const sparkle = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sparkle.classList.add('sparkle');
    sparkle.setAttribute('width', '20');
    sparkle.setAttribute('height', '20');
    sparkle.setAttribute('viewBox', '0 0 20 20');

    const star = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    star.setAttribute('d', 'M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z');
    star.setAttribute('fill', colors[Math.floor(Math.random() * colors.length)]);
    sparkle.appendChild(star);

    // 随机位置
    const randomX = Math.random() * 100;
    const randomY = Math.random() * 100;
    sparkle.style.left = `${randomX}%`;
    sparkle.style.top = `${randomY}%`;

    // 随机延迟
    sparkle.style.animationDelay = `${Math.random() * 0.8}s`;

    sparklesWrap.appendChild(sparkle);
  }
}

// 初始化星光效果
document.addEventListener('DOMContentLoaded', initSparkles);
