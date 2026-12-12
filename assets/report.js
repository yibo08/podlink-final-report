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
  for (const link of all('.alert-link, .studio-link, .proof-link')) {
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
      if (ctx) draw(elapsed);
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
    const dial = find('.dial');
    dial.classList.remove('signal');
    requestAnimationFrame(() => requestAnimationFrame(() => dial.classList.add('signal')));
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

  // A light ribbon responds to the pointer. Pause the canvas when it leaves the viewport.
  const motionButton = find('#ambience');
  let paused = false;
  const motionOK = () => !paused && !reduce.matches;
  const flow = find('.flow');
  const ctx = flow.getContext('2d');
  let width, height, penX=.45, penY=.5, targetX=.45, targetY=.5, inView=true;
  let frame=0, last=0, elapsed=0;
  function resizeFlow() {
    const scale = Math.min(1.5, window.devicePixelRatio || 1);
    width = flow.clientWidth;
    height = flow.clientHeight;
    if (!width || !height) return;
    flow.width = Math.round(width * scale);
    flow.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(elapsed);
  }
  const TAU = 2 * Math.PI;
  function draw(t) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const light = document.body.classList.contains('marble-mode');
    const wide = width > 750 && width / height > 1.15;
    const bandY = height * (wide ? .83 : .56);
    const amp = Math.min(120, height * .12);
    const ink = ctx.createLinearGradient(0, 0, width, 0);
    const hues = light ? ['#458f99','#138773','#6b80ae','#b5d3cb'] : ['#69a5ff','#8cf6e2','#66e4ab','#86baff'];
    hues.forEach((c,i) => ink.addColorStop(i/3,c));
    const base = (x, a) => bandY
      + amp * (.37 * Math.sin(x * 7.9 - t + a * 1.6)
      + .25 * Math.cos(x * 14 + t * .55 - a * .82)
      + (.85 - x) * Math.sin(x * 3.4 + a * 1.7 + t * .66) * .45
      + .7 * (penY - .5) * Math.exp(-35 * (x - penX)**2));
    ctx.lineWidth = .85;
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    const lines = wide ? 24 : 14;
    for (let i=0; i<lines; i++) {
      const a = (i / (lines-1) - .5) * 1.7;
      ctx.beginPath();
      for (let j=0; j<=104; j++) {
        const x = j/104;
        const y = base(x, a);
        if (j) ctx.lineTo(x * width, y); else ctx.moveTo(0, y);
      }
      ctx.globalAlpha = (wide ? .16 : .105) * (1 - Math.abs(a)*.84);
      ctx.stroke();
    }
    for (let j=0; j<42; j++) {
      const x=(.618033*j + t * (.033 + .008 * (j%5))) % 1;
      const y=base(x, .75 * Math.sin(3*j)) + amp*.07*Math.sin(j*13+t);
      ctx.globalAlpha = (.27+.22*Math.cos(t*2+j*9))*Math.sin(x*Math.PI);
      ctx.beginPath();
      ctx.arc(x*width,y, j%5 ? .86 : 1.75, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  function tick(now) {
    frame = 0;
    if (!motionOK() || !inView || document.hidden) return;
    const delta = now - last;
    if (delta >= 32) {
      elapsed += .00063 * Math.min(60, delta);
      last = now;
      penX += (targetX - penX) * .11;
      penY += (targetY - penY) * .11;
      draw(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }
  function startFlow() {
    if (ctx && !frame && inView && !document.hidden && motionOK()) frame = requestAnimationFrame(tick);
  }
  if (ctx) {
    hero.addEventListener('pointermove', e => {
      const rect = hero.getBoundingClientRect();
      targetX = (e.clientX-rect.x)/rect.width;
      targetY = (e.clientY-rect.y)/rect.height;
    }, {passive:true});
    hero.addEventListener('pointerleave', () => { targetX = .45; targetY = .5; });
    new ResizeObserver(resizeFlow).observe(hero);
    new IntersectionObserver(([e]) => { inView=e.isIntersecting; startFlow(); }).observe(hero);
    document.addEventListener('visibilitychange', startFlow);
    reduce.addEventListener('change', startFlow);
    startFlow();
  }
  motionButton.onclick = () => {
    paused = !paused;
    document.body.classList.toggle('quiet', paused);
    const label = paused ? 'Resume background motion' : 'Pause background motion';
    motionButton.setAttribute('aria-label', label);
    motionButton.title = label;
    find('path', motionButton).setAttribute('d', paused ? 'M7 5 19 12 7 19Z' : 'M9 6v12M15 6v12');
    if (paused) {
      document.querySelectorAll('.pending').forEach(e => e.classList.remove('pending'));
      document.documentElement.style.scrollBehavior = 'auto';
    } else document.documentElement.style.scrollBehavior = '';
    startFlow();
  };

  // Move each item the shortest way around a circular strip.
  function strip(root, selector, initial, render) {
    const cards = Array.from(root.querySelectorAll(selector));
    const size = cards.length;
    let selected = initial;
    function show(index, focus = false) {
      selected = (index + size) % size;
      cards.forEach((card, i) => {
        const offset = (i - selected + size) % size;
        const pos = offset > size / 2 ? offset - size : offset;
        card.dataset.position = pos;
        card.tabIndex = pos === 0 ? 0 : -1;
        card.setAttribute('aria-hidden', pos !== 0);
        if (card.classList.contains('face')) card.setAttribute('aria-pressed', pos === 0);
      });
      render(selected, cards[selected]);
      if (focus) cards[selected].focus({preventScroll:true});
    }
    const prev = () => show(selected - 1);
    const next = () => show(selected + 1);
    find('.prev', root).onclick = prev;
    find('.next', root).onclick = next;
    const stage = cards[0].parentElement;
    let swipe;
    stage.addEventListener('touchstart', e => {swipe = e.touches.length===1 ? e.touches[0] : null;}, {passive:true});
    stage.addEventListener('touchend', e => {
      if (!swipe) return;
      const dx=swipe.clientX - e.changedTouches[0].clientX;
      const dy=swipe.clientY - e.changedTouches[0].clientY;
      if (Math.abs(dx)>Math.max(34,Math.abs(dy)*1.5)) dx>0 ? next() : prev();
      swipe=null;
    }, {passive:true});
    root.addEventListener('keydown', e => {
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      show(selected + (e.key==='ArrowRight' ? 1 : -1), true);
    });
    cards.forEach((card,i) => {
      card.onclick = () => {
        if (selected === i && card.classList.contains('screen-shot')) {
          const img = find('img', card);
          openImage(img.src,img.alt);
        } else if (selected === i) next();
        else show(i);
      };
    });
    show(initial);
    return show;
  }
  const pages = all('.tour-tabs button');
  const selectPage = strip(find('#tour'), '.screen-shot', 0, (index) => {
    all('.tour-desc>div').forEach((el,i) => { el.hidden = i!==index; });
    pages.forEach((btn,i) => btn.setAttribute('aria-pressed',i===index));
    all('.screen-shot').forEach((el,i) => el.setAttribute('aria-label', (i===index?'Enlarge ':'Select ')+pages[i].textContent));
    find('.tour-index b').textContent = String(index+1).padStart(2,'0');
    find('.tour-index').style.setProperty('--tour-progress',(index+1)/pages.length);
  });
  pages.forEach((btn,i) => { btn.onclick=() => selectPage(i); });
  find('.tour .zoom').onclick = () => find('.screen-shot[data-position="0"]').click();
  const faces = find('#faces');
  strip(faces, '.face', 2, (index,card) => {
    faces.style.setProperty('--accent',card.dataset.color);
    faces.style.setProperty('--hue',card.dataset.color);
    find('.face-footer h3').textContent = card.getAttribute('aria-label');
    find('.face-footer span').textContent = String(index+1).padStart(2,'0')+' / 09';
  });
  const orbit = find('.orbit');
  orbit.addEventListener('pointermove', e => {
    if (!motionOK() || e.pointerType!=='mouse') return;
    const r = orbit.getBoundingClientRect();
    orbit.style.setProperty('--rx', (0.5-(e.clientY-r.top)/r.height)*16+'deg');
    orbit.style.setProperty('--ry', ((e.clientX-r.left)/r.width-0.5)*24+'deg');
  }, {passive:true});
  orbit.addEventListener('pointerleave', () => {
    orbit.style.removeProperty('--rx');
    orbit.style.removeProperty('--ry');
  });

  // A file:// preview has no HTTP referrer for YouTube. Keep its direct link.
  const cover = find('.film-cover');
  if (cover && ['http:', 'https:'].includes(location.protocol)) {
    cover.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const player = document.createElement('iframe');
      player.title = 'PodLink product demo on YouTube';
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.src = 'https://www.youtube-nocookie.com/embed' + cover.pathname + '?autoplay=1&playsinline=1&rel=0';
      cover.replaceWith(player);
      player.scrollIntoView({block: 'nearest', behavior: 'instant'});
      player.focus({preventScroll: true});
    });
  }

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
