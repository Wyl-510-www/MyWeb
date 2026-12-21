export function initCards() {
  // 与 CSS 的单面模式一致，触屏上的整张卡片由原生链接接管。
  const simple = matchMedia('(max-width: 600px), (hover: none)');
  document.querySelectorAll('.nav-card').forEach(card => {
    const front = card.querySelector('.nav-card-front');
    const back = card.querySelector('.nav-card-back');
    const flip = front.querySelector('button');
    const link = front.querySelector('a');

    function showBack(open, focus = true) {
      card.classList.toggle('flipped', open);
      front.inert = open;
      back.inert = !open;
      if (focus) {
        const target = open ? back.querySelector('a') : simple.matches ? link : flip;
        target.focus({ preventScroll: true });
      }
    }

    function syncMode() {
      const focused = card.contains(document.activeElement);
      flip.hidden = simple.matches;
      if (simple.matches) showBack(false, focused);
    }

    syncMode();
    simple.addEventListener('change', syncMode);
    card.addEventListener('click', event => {
      if (simple.matches || event.target.closest('a')) return;
      showBack(!front.inert);
    });
    card.addEventListener('keydown', event => {
      if (event.key === 'Escape' && front.inert) showBack(false);
    });
  });
}
