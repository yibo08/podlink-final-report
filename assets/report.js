(() => {
  'use strict';
  const find = (selector, parent = document) => parent.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const bar = find('#bar');
  const hero = find('.hero');
  const menu = find('#contents');
  const viewer = find('#viewer');
  const nav = all('#bar nav a').map(a => [a, find(a.hash)]);
  const clamp = n => Math.min(1, Math.max(0, n));

  function followScroll() {
    const y = scrollY;
    const height = hero.offsetHeight;
    const extent = document.documentElement.scrollHeight - innerHeight;
    const current = nav.filter(([, node]) => node.getBoundingClientRect().top < innerHeight * .42).pop();
    bar.classList.toggle('scrolled', y > 26);
    bar.style.setProperty('--read', clamp(y / Math.max(1, extent)));
    hero.style.setProperty('--hero', reduce.matches ? 0 : clamp(y / height));
    for (const [link] of nav) {
      if (link === current?.[0]) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { followScroll(); scheduled = false; });
  }
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', schedule);
  addEventListener('load', schedule);
  reduce.addEventListener('change', schedule);
  followScroll();

  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.remove('pending');
        io.unobserve(e.target);
      }
    }, {rootMargin: '0px 0px 2% 0px'});
    all('.reveal').forEach(el => {
      if (el.getBoundingClientRect().top > innerHeight) el.classList.add('pending');
      io.observe(el);
    });
  }
  for (const dialog of [menu, viewer]) {
    find('.close', dialog).onclick = () => dialog.close();
    dialog.addEventListener('click', e => {
      if (e.target === dialog || (dialog === menu && e.target.closest('a'))) dialog.close();
    });
  }
  find('.menu').onclick = () => menu.showModal();
  function openImage(src, alt) {
    const img = find('img', viewer);
    img.src = src;
    img.alt = alt;
    find('.full', viewer).href = src;
    viewer.showModal();
  }
  for (const link of all('.alert-link, .studio-link')) {
    link.onclick = e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      openImage(link.href, find('img', link)?.alt || 'PodLink reconnect alert on iPhone');
    };
  }
  const swatches = all('.swatch');
  swatches.forEach((button, i) => {
    button.onclick = () => {
      document.body.classList.toggle('marble-mode', i === 1);
      find('#finish').textContent = ['Midnight', 'Marble'][i];
      swatches.forEach((el, j) => el.setAttribute('aria-pressed', i === j));
      all('.scene img').forEach((el, j) => el.setAttribute('aria-hidden', i !== j));
    };
  });

  function carousel(selector, items, onChange) {
    const root = find(selector);
    const slides = all(items);
    let current = 0;
    const go = n => {
      current = (n + slides.length) % slides.length;
      slides.forEach((el, i) => {
        el.classList.toggle('selected', i === current);
        el.setAttribute('aria-hidden', current !== i);
      });
      onChange(current);
    };
    const prev = find('.prev', root);
    const next = find('.next', root);
    if (prev) prev.onclick = () => go(current - 1);
    if (next) next.onclick = () => go(current + 1);
    find('.zoom', root).onclick = () => {
      const el = slides[current];
      const img = el.matches('img') ? el : find('img', el);
      openImage(img.src, img.alt);
    };
    let start;
    root.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
    root.addEventListener('touchend', e => {
      if (!start) return;
      const dx = start.clientX - e.changedTouches[0].clientX;
      const dy = start.clientY - e.changedTouches[0].clientY;
      if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.6)) go(current + Math.sign(dx));
      start = null;
    }, {passive:true});
    root.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') go(current - 1);
      if (e.key === 'ArrowRight') go(current + 1);
    });
    return go;
  }
  const captions = ['Four working prototypes', 'Four different watch faces', 'Battery and electronics', 'Fuel gauge and wiring'];
  carousel('.gallery', '.gallery .view', i => {
    find('.caption strong').textContent = captions[i];
    find('.caption .index').textContent = '0' + (i + 1) + ' / 04';
  });
  const states = all('.steps-app button');
  const selectScreen = carousel('.app', '.handset img', i => {
    states.forEach((button, j) => button.setAttribute('aria-pressed', i === j));
  });
  states.forEach((button, i) => { button.onclick = () => selectScreen(i); });

  // Remaining counts from the physical six-draw test, including the rejected draw.
  const sequence = [5, 4, 3, 2, 1, 0, 0];
  const messages = ['Daily limit set', 'Accepted', 'Accepted', 'Accepted', 'Reminder', 'Limit reached', 'Rejected'];
  const steps = all('.steps button');
  const replay = find('#replay');
  let step = 0;
  let timer;
  function paint(n) {
    step = n;
    const left = sequence[n];
    find('#left').textContent = left;
    find('#outcome').textContent = messages[n];
    find('.dial').classList.toggle('warn', n === 4);
    find('.dial').classList.toggle('empty', n >= 5);
    find('#gauge').style.strokeDashoffset = 100 - 20 * left;
    find('#gauge').style.opacity = left ? 1 : 0;
    steps.forEach((el, j) => el.setAttribute('aria-pressed', j === n));
    find('#step-note').textContent = n ? 'Draw ' + n + ' of 6 · ' + messages[n] + ' · ' + left + ' left' : 'Recorded test · 6 physical draws';
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    replay.classList.remove('playing');
    find('span', replay).textContent = step && step < 6 ? 'Resume test' : 'Replay the test';
  }
  replay.onclick = () => {
    if (timer) return stop();
    if (step === 6) paint(0);
    replay.classList.add('playing');
    find('span', replay).textContent = 'Pause test';
    timer = setInterval(() => {
      paint(step + 1);
      if (step === 6) stop();
    }, 1200);
  };
  steps.forEach((el, n) => { el.onclick = () => { paint(n); stop(); }; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  const results = all('#results details');
  const expand = find('#expand');
  function syncDetails() {
    const expanded = results.every(el => el.open);
    expand.firstChild.textContent = expanded ? 'Collapse all ' : 'Expand all ';
    expand.classList.toggle('open', expanded);
    schedule();
  }
  results.forEach(el => el.addEventListener('toggle', syncDetails));
  expand.onclick = () => {
    const open = !results.every(el => el.open);
    results.forEach(el => { el.open = open; });
    syncDetails();
  };
  let saved;
  addEventListener('beforeprint', () => {
    saved = results.map(el => el.open);
    results.forEach(el => { el.open = true; });
  });
  addEventListener('afterprint', () => {
    if (saved) results.forEach((el, i) => { el.open = saved[i]; });
  });
})();
