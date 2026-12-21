import { initNav } from '../components/nav/nav.js';
import { initCards } from '../components/cards/cards.js?v=1.2';

// 初始化滚动显示动画
function initScrollReveal() {
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('has-reveal');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

// DOM 加载完成后初始化所有组件
document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initCards();
  initScrollReveal();
});
