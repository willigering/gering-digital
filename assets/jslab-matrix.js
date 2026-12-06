(() => {
  // JSLab: zwei Farbfamilien je Strom – JavaScript-Gelb (#F7DF1E) und warmes Weiss. Zeichen bleiben an ihrer Stelle und verblassen.
  const COLOR = [[247, 223, 30], [232, 226, 208]];
  const HEAD = [[255, 248, 214], [255, 252, 242]];
  const GLOW = ['rgba(247,223,30,0.85)', 'rgba(244,241,228,0.72)'];
  const GLYPHS = 'constletfunction{}()[];.=>+-*/%!?$#_`"\'';
  const rand = (a, b) => a + Math.random() * (b - a);
  const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

  // Detailseite: Zeichen are DRAWN at fixed document positions, one after
  // another. Older characters fade out; streams end and disappear completely.
  // The canvas itself stays viewport-sized for smooth scrolling and performance.
  function bootPageRain(canvas) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0, height = 0, pageHeight = 0, cell = 28;
    let streams = [], running = false, frameId = 0, last = 0, lastPaint = 0;

    const documentHeight = () => Math.max(
      window.innerHeight, document.documentElement.scrollHeight,
      document.body ? document.body.scrollHeight : 0
    );

    // Each stream is an independent line, not a moving block of text.
    function newStream(column, segment = -1, segmentCount = 1) {
      const totalRows = Math.max(1, Math.ceil(pageHeight / cell));
      const row = segment < 0
        // Each new stream starts ABOVE the page and writes down to its end.
        ? -Math.floor(rand(3, 14))
        // Seed initial streams at staggered document depths so all sections
        // already show code when the page first opens.
        : Math.floor(((segment + rand(-0.12, 0.62)) / segmentCount) * totalRows);
      const startRow = Math.max(-7, Math.min(row, totalRows - 1));
      return {
        column, startRow, nextRow: startRow, glyphs: [], family: Math.random() < 0.55 ? 0 : 1,
        target: Math.max(1, totalRows - startRow + 1),
        delay: rand(0.075, 0.155),
        elapsed: 0, count: 0,
        phase: 'drawing', cooldown: rand(0.1, 1.1)
      };
    }

    function writeGlyph(stream, age = 0) {
      stream.glyphs.push({
        row: stream.nextRow++, ch: glyph(), age,
        lifetime: rand(1.6, 3.25)
      });
      stream.count++;
      if (stream.count >= stream.target || stream.nextRow * cell > pageHeight) {
        stream.phase = 'fading';
      }
    }

    function seedStreams() {
      streams = [];
      const columns = Math.ceil(width / cell);
      const segments = Math.max(2, Math.min(5, Math.ceil(pageHeight / 920)));
      for (let col = 0; col < columns; col++) {
        if (Math.random() < 0.22) continue;
        for (let segment = 0; segment < segments; segment++) {
          // Staggered rows leave quiet spaces between the coded columns.
          if (Math.random() < 0.18) continue;
          const stream = newStream(col, segment, segments);
          const initial = Math.floor(rand(0, Math.min(stream.target, 14)));
          for (let i = 0; i < initial && stream.phase === 'drawing'; i++) {
            writeGlyph(stream, (initial - i) * stream.delay);
          }
          streams.push(stream);
        }
      }
    }

    function resize() {
      const nextWidth = Math.max(1, window.innerWidth || canvas.clientWidth);
      const nextHeight = Math.max(1, window.innerHeight || canvas.clientHeight);
      const changed = nextWidth !== width || nextHeight !== height;
      const widthChanged = nextWidth !== width;
      width = nextWidth;
      height = nextHeight;
      pageHeight = documentHeight();
      cell = width < 700 ? 23 : 29;
      if (changed) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (widthChanged || streams.length === 0) seedStreams();
      if (motion.matches) paint();
    }

    function advance(stream, dt) {
      if (stream.phase === 'cooldown') {
        stream.cooldown -= dt;
        if (stream.cooldown <= 0) Object.assign(stream, newStream(stream.column));
        return;
      }

      if (stream.phase === 'drawing') {
        stream.cooldown -= dt;
        if (stream.cooldown <= 0) {
          stream.elapsed += dt;
          while (stream.elapsed >= stream.delay && stream.phase === 'drawing') {
            stream.elapsed -= stream.delay;
            writeGlyph(stream);
          }
        }
      }

      // The tail darkens naturally, as each character ages in its own cell.
      for (const character of stream.glyphs) {
        character.age += dt;
        if (Math.random() < dt * 0.45) character.ch = glyph();
      }
      stream.glyphs = stream.glyphs.filter(c => c.age < c.lifetime);
      if (stream.phase === 'fading' && stream.glyphs.length === 0) {
        stream.phase = 'cooldown';
        stream.cooldown = rand(0.3, 1.8);
      }
    }

    function paint() {
      ctx.clearRect(0, 0, width, height);
      const scroll = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      ctx.font = '700 ' + Math.round(cell * 0.91) + 'px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowBlur = 0;

      for (const stream of streams) {
        const x = (stream.column + 0.5) * cell;
        for (let i = 0; i < stream.glyphs.length; i++) {
          const character = stream.glyphs[i];
          const y = (character.row + 0.5) * cell - scroll;
          if (y < -cell || y > height + cell) continue;
          const life = Math.max(0, 1 - character.age / character.lifetime);
          const head = stream.phase === 'drawing' &&
            i === stream.glyphs.length - 1 && character.age < 0.22;
          const alpha = Math.min(1, Math.pow(life, 1.55) * (head ? 1 : 0.74));
          if (alpha < 0.012) continue;
          const rgb = (head ? HEAD : COLOR)[stream.family];
          ctx.fillStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + alpha.toFixed(3) + ')';
          if (head) {
            ctx.shadowColor = GLOW[stream.family];
            ctx.shadowBlur = 12;
          }
          ctx.fillText(character.ch, x, y);
          if (head) ctx.shadowBlur = 0;
        }
      }
    }

    function frame(time) {
      if (!running) return;
      const dt = last ? Math.min(0.065, (time - last) / 1000) : 0.016;
      last = time;
      for (const stream of streams) advance(stream, dt);
      if (time - lastPaint >= 33) {
        paint();
        lastPaint = time;
      }
      frameId = requestAnimationFrame(frame);
    }

    function start() {
      if (running || motion.matches || document.hidden) {
        if (motion.matches) paint();
        return;
      }
      running = true;
      last = lastPaint = 0;
      frameId = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(frameId);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('load', resize, { once: true });
    window.addEventListener('scroll', () => {
      if (motion.matches) paint();
    }, { passive: true });
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      new ResizeObserver(() => {
        const next = documentHeight();
        if (next !== pageHeight) pageHeight = next;
      }).observe(document.body);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
    if (motion.addEventListener) motion.addEventListener('change', () => {
      stop();
      start();
    });
    start();
  }

  function init() {
    document.querySelectorAll('canvas.jslab-matrix').forEach(bootPageRain);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
