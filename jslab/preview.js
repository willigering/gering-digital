(() => {
  'use strict';
  const trigger = document.querySelector('.hero-art-wrap');
  const dialog = document.querySelector('#jl-preview');
  if (!trigger || !dialog || typeof dialog.showModal !== 'function') return;
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    dialog.showModal();
    document.documentElement.classList.add('jl-preview-open');
  });
  dialog.querySelector('.jl-preview-close').addEventListener('click', () => dialog.close());
  let backdropPress = false;
  dialog.addEventListener('pointerdown', (event) => { backdropPress = event.target === dialog; });
  dialog.addEventListener('click', (event) => {
    if (backdropPress && event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    }
    backdropPress = false;
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('jl-preview-open');
    trigger.focus({ preventScroll: true });
  });
})();
