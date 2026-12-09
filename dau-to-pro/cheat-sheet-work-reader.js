(() => {
  const viewport = document.querySelector('.work-reader-window');
  if (!viewport) return;

  const body = document.body;
  const controls = document.querySelector('.work-reader-controls');
  const topics = controls.querySelector('select');
  const [previous, next] = controls.querySelectorAll('button');
  const counter = controls.querySelector('output');
  const chapterLinks = document.querySelectorAll('.work-jump a');
  const desktop = matchMedia('(min-width: 760px) and (min-height: 600px)');
  const print = matchMedia('print');
  const chapters = [...chapterLinks].map(link => document.getElementById(link.hash.slice(1)));
  for (const [index, chapter] of chapters.entries()) {
    topics.add(new Option(chapterLinks[index].textContent, chapter.id));
  }

  let page = 0;
  let pageCount = 1;
  let stride = 0;
  let frame;

  function chapterPage(chapter) {
    const left = chapter.querySelector('h2').getBoundingClientRect().left;
    return Math.max(0, Math.floor((left - viewport.getBoundingClientRect().left + viewport.scrollLeft) / stride));
  }

  function show(index) {
    page = Math.max(0, Math.min(index, pageCount - 1));
    viewport.scrollLeft = page * stride;
    counter.textContent = `${page + 1} / ${pageCount}`;
    previous.disabled = page === 0;
    next.disabled = page === pageCount - 1;
    const topic = chapters.findLast(chapter => chapterPage(chapter) <= page);
    topics.value = topic?.id ?? chapters[0].id;
  }

  function layout() {
    const canPaginate = desktop.matches && !print.matches;
    controls.hidden = !canPaginate;
    body.classList.toggle('work-reader-active', canPaginate);
    if (!canPaginate) return;

    const available = document.documentElement.clientHeight - viewport.getBoundingClientRect().top - 8;
    viewport.style.setProperty('--reader-height', `${available}px`);
    stride = viewport.clientWidth + parseFloat(getComputedStyle(viewport.firstElementChild).columnGap);
    // Let exceptionally tall examples use the normal reading layout.
    if (viewport.scrollHeight > viewport.clientHeight + 1) {
      body.classList.remove('work-reader-active');
      controls.hidden = true;
      return;
    }
    pageCount = Math.max(1, Math.ceil((viewport.scrollWidth + 24) / stride));
    show(page);
  }

  function openChapter() {
    if (!body.classList.contains('work-reader-active')) return;
    const chapter = chapters.find(item => '#' + item.id === location.hash);
    if (chapter) {
      show(chapterPage(chapter));
      window.scrollTo(0, 0);
    }
  }

  previous.addEventListener('click', () => show(page - 1));
  next.addEventListener('click', () => show(page + 1));
  topics.addEventListener('change', () => {
    const chapter = document.getElementById(topics.value);
    show(chapterPage(chapter));
    history.replaceState(null, '', '#' + chapter.id);
  });
  window.addEventListener('hashchange', openChapter);
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  });
  print.addEventListener('change', layout);
  layout();
  openChapter();
})();
