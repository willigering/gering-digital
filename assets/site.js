(() => {
  const menu=document.querySelector('.mobile-menu'),menuBtn=document.querySelector('.mobile-menu-btn');
  const closeMenu=()=>{menu.classList.remove('open');menu.setAttribute('aria-hidden','true');menuBtn.setAttribute('aria-expanded','false');menuBtn.setAttribute('aria-label','Menü öffnen');menu.inert=true};
  closeMenu();menuBtn.addEventListener('click',()=>{const open=menuBtn.getAttribute('aria-expanded')!=='true';menu.classList.toggle('open',open);menu.inert=!open;menu.setAttribute('aria-hidden',String(!open));menuBtn.setAttribute('aria-expanded',String(open));menuBtn.setAttribute('aria-label',open?'Menü schließen':'Menü öffnen')});
  menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
  addEventListener('keydown',e=>{if(e.key==='Escape'&&menuBtn.getAttribute('aria-expanded')==='true'){closeMenu();menuBtn.focus()}});
  document.addEventListener('click',e=>{if(!e.target.closest('.nav'))closeMenu()});
  matchMedia('(max-width:800px)').addEventListener('change',closeMenu);

  const overview = document.querySelector('.catalog-filters');
  const navigation = document.querySelector('.catalog-navigation');
  const heading = document.querySelector('.catalog-title');
  const allLink = document.querySelector('.catalog-all');
  const grid = document.querySelector('.gdv3-project-grid');
  const empty = document.getElementById('catalog-empty');
  const cards = [...grid.querySelectorAll('.app-card')];
  const switches = [...navigation.querySelectorAll('[data-category]')];

  function renderCategory(moveFocus) {
    const slug = location.hash.startsWith('#kategorie-') ? location.hash.slice(11) : '';
    const selected = switches.find(link => link.dataset.category === slug);
    const previousFocus = document.activeElement;
    overview.hidden = allLink.hidden = Boolean(selected);
    navigation.hidden = heading.hidden = grid.hidden = !selected;
    heading.textContent = selected?.textContent ?? '';
    let visible = 0;
    for (const card of cards) {
      card.hidden = !selected || (slug !== 'alle' && card.dataset.category !== slug);
      if (!card.hidden) visible++;
    }
    empty.hidden = !selected || visible > 0;
    for (const link of switches) {
      if (link === selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (moveFocus && selected) heading.focus();
    if (moveFocus && !selected && previousFocus.closest?.('.catalog-navigation, .gdv3-project-grid, .catalog-title')) {
      overview.querySelector('a').focus();
    }
  }

  renderCategory(false);
  addEventListener('hashchange', () => renderCategory(true));
})();
