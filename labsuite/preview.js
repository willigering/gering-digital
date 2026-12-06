(() => {
  'use strict';
  const trigger = document.querySelector('.hero-art-wrap');
  const dialog = document.querySelector('#ls-preview');
  if (!trigger || !dialog || typeof dialog.showModal !== 'function') return;
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    dialog.showModal();
    document.documentElement.classList.add('ls-preview-open');
  });
  dialog.querySelector('.ls-preview-close').addEventListener('click', () => dialog.close());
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
    document.documentElement.classList.remove('ls-preview-open');
    trigger.focus({ preventScroll: true });
  });
  document.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const value = button.getAttribute('data-copy') || '';
      const original = button.textContent;
      try {
        await navigator.clipboard.writeText(value);
        button.textContent = 'Kopiert';
      } catch {
        button.textContent = 'Nicht kopiert';
      }
      window.setTimeout(() => { button.textContent = original; }, 1600);
    });
  });
})();
