'use strict';
const board = document.querySelector('.work-p-board');
const desktop = window.matchMedia('(min-width: 1000px)');
if (board) {
  function fit() {
    board.style.removeProperty('--poster-fit');
    if (!desktop.matches) return;
    const root = document.documentElement;
    const available = root.clientHeight;
    // Never hide or crop text; narrow viewports or increased zoom keep normal page flow.
    const min = parseFloat(getComputedStyle(root).fontSize) * .83;
    const max = Math.min(42, Math.max(min, root.clientWidth / 56));
    const fits = size => {
      board.style.setProperty('--poster-fit', size + 'px');
      return board.getBoundingClientRect().height <= available - 1;
    };
    if (!fits(min)) {
      board.style.removeProperty('--poster-fit');
      return;
    }
    let low = min, high = max;
    for (let i = 0; i < 10; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    fits(low);
  }
  let frame = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fit);
  });
  document.fonts.ready.then(fit);
  fit();
}
