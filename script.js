(() => {
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* Mobile menu */
  const menu = $('.menu-btn'), links = $('.nav-links');
  const setMenu = open => { menu.setAttribute('aria-expanded', open); links.classList.toggle('open', open); };
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  links.addEventListener('click', () => setMenu(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* Coherency demo */
  const demo = $('.demo'), svg = $('.soc'), note = $('.demo-note'), packets = $('.packets');
  const POS = { c0: [120, 142], c1: [400, 142], l2: [260, 318] }, BUS_Y = 228;
  let state = RESET, run = 0;

  const paint = () => {
    state.l1.forEach((l, i) => {
      const g = $('#c' + i);
      g.dataset.st = l.st;
      $('.st', g).textContent = l.st;
      $('.val', g).textContent = l.st === 'I' ? 'x = –' : 'x = ' + l.val;
    });
    const stale = state.l2 !== state.latest;
    $('#l2').classList.toggle('stale', stale);
    $('#l2 .val').textContent = 'x = ' + state.l2 + (stale ? ' (stale)' : '');
  };

  const travel = ([from, to, kind], id) => new Promise(res => {
    const [ax, ay] = POS[from], [bx, by] = POS[to];
    const make = (cls, tag) => {
      const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
      n.setAttribute('class', cls + ' ' + kind);
      packets.append(n);
      return n;
    };
    const path = make('trail', 'path');
    path.setAttribute('d', `M${ax} ${ay}V${BUS_Y}H${bx}V${by}`);
    const dot = make('packet', 'circle');
    dot.setAttribute('r', 8);
    const len = path.getTotalLength(), t0 = performance.now(), ms = 620;
    path.style.strokeDasharray = len;
    const step = now => {
      if (id !== run) return res();
      const t = Math.min(1, Math.max(0, (now - t0) / ms)), e = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      const p = path.getPointAtLength(len * e);
      dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y);
      path.style.strokeDashoffset = len * (1 - e);
      if (t < 1) return requestAnimationFrame(step);
      dot.remove(); path.remove(); res();
    };
    requestAnimationFrame(step);
  });

  const issue = async (core, op) => {
    const id = ++run;           // a new click cancels the previous animation
    packets.replaceChildren();
    paint();                    // settle whatever was still in flight
    const r = access(state, core, op);
    state = r.next;
    note.replaceChildren(Object.assign(document.createElement('strong'), { textContent: r.name }), ' ' + r.note);
    if (!calm.matches) for (const hop of r.hops) {
      await travel(hop, id);
      if (id !== run) return;
    }
    paint();
    const g = $('#c' + core);
    g.classList.remove('ping'); void g.getBoundingClientRect(); g.classList.add('ping');
  };

  let touched = false;
  $$('[data-op]', demo).forEach(b => b.addEventListener('click', () => {
    touched = true;
    note.setAttribute('aria-live', 'polite');
    issue(+b.dataset.core, b.dataset.op);
  }));
  paint();
  // Short intro when it scrolls into view, then it waits for the visitor.
  const intro = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    intro.disconnect();
    if (!calm.matches) [[0, 'read'], [1, 'read'], [0, 'write']].forEach(([c, op], i) =>
      setTimeout(() => { if (!touched) issue(c, op); }, 700 + i * 2600));
  }, { threshold: .5 });
  intro.observe(demo);

  /* Filters (projects and publications share this) */
  const filter = (buttons, items, key, changed = () => {}) => buttons.forEach(b => b.addEventListener('click', () => {
    const again = b.getAttribute('aria-pressed') === 'true';
    const want = again ? 'all' : b.dataset.filter;
    buttons.forEach(x => x.setAttribute('aria-pressed', x.dataset.filter === want));
    items.forEach(i => { i.classList.toggle('off', want !== 'all' && !i.dataset[key].split(' ').includes(want)); });
    changed();
  }));
  const pubs = $$('.pub-list li'), stages = $$('.pipeline button');
  stages.forEach(b => { $('b', b).textContent = pubs.filter(p => p.dataset.stage === b.dataset.filter).length; });
  filter(stages, pubs, 'stage');

  /* Floating project ring */
  const stage = $('.project-grid'), cards = $$('.project-card'), ringUI = $('.ring-ui'), label = $('.ring-ui output');
  const mod = (v, n) => ((v % n) + n) % n;
  let live = cards, pos = 0, target = 0, drift = true, visible = false, ticking = false, prev = 0, held = false;
  const pose = new Map(cards.map(c => [c, { x: 0, y: 0, z: -900, r: 0, o: 0 }]));
  const front = () => live[mod(Math.round(target), live.length)];
  const name = () => { label.textContent = $('h3', front()).textContent; };
  const go = to => { drift = false; target = to; name(); wake(); };
  const bring = card => {                       // shortest way round
    const n = live.length, d = mod(live.indexOf(card) - target + n / 2, n) - n / 2;
    go(Math.round(target + d));
  };
  const place = now => {
    const dt = Math.min(50, now - prev); prev = now;
    if (drift && !held) { target += dt * .00016; if (label.textContent !== $('h3', front()).textContent) name(); }
    pos += (target - pos) * (1 - Math.exp(-dt / 130));
    const n = live.length, step = Math.PI * 2 / Math.max(n, 6), w = stage.clientWidth;
    const rx = Math.min(w * .47, 620), rz = 520, ease = 1 - Math.exp(-dt / 110);
    cards.forEach((c, i) => {
      const p = pose.get(c), k = live.indexOf(c), on = k >= 0;
      const th = on ? (mod(k - pos + n / 2, n) - n / 2) * step : 0, near = Math.cos(th);
      const want = on
        ? { x: Math.sin(th) * rx, y: -(1 - near) * 46 + Math.sin(now / 1100 + i * 1.7) * 9, z: (near - 1) * rz, r: Math.max(-52, Math.min(52, -th * 34)), o: near > .3 ? 1 : .22 + (near + 1) * .6 }
        : { x: (i % 2 ? 1 : -1) * w * .7, y: -120, z: -1100, r: 0, o: 0 };
      for (const q in p) p[q] += (want[q] - p[q]) * ease;
      c.style.transform = `translate(-50%, -50%) translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, ${p.z.toFixed(1)}px) rotateY(${p.r.toFixed(2)}deg)`;
      c.style.opacity = Math.min(1, p.o).toFixed(3);
      c.style.visibility = p.o < .02 ? 'hidden' : 'visible';
      c.classList.toggle('front', on && c === front());
    });
    if (visible && !document.hidden) requestAnimationFrame(place); else ticking = false;
  };
  const wake = () => { if (!ticking && visible) { ticking = true; prev = performance.now(); requestAnimationFrame(place); } };

  /* Project detail: the card opens into a full panel */
  const panel = $('.detail'), body = $('.detail-body');
  const swap = (card, change) => {
    if (!document.startViewTransition || calm.matches) return change();
    const opening = !panel.open;
    (opening ? card : panel).style.viewTransitionName = 'holo';
    const vt = document.startViewTransition(() => {
      change();
      card.style.viewTransitionName = opening ? '' : 'holo';
      panel.style.viewTransitionName = opening ? 'holo' : '';
    });
    vt.finished.finally(() => { card.style.viewTransitionName = panel.style.viewTransitionName = ''; });
  };
  let opened = null;
  const open = card => {
    opened = card; held = true; drift = false;
    swap(card, () => {
      body.replaceChildren(...[...card.children].filter(n => !n.matches('.open-btn')).map(n => n.cloneNode(true)));
      const h = $('h3', body); h.id = 'detail-title';
      panel.showModal();
    });
  };
  const close = () => { if (!opened) return; const c = opened; opened = null; held = false; swap(c, () => panel.close()); };
  panel.addEventListener('cancel', e => { e.preventDefault(); close(); });
  panel.addEventListener('click', e => { if (e.target === panel || e.target.closest('.detail-close')) close(); });

  cards.forEach(c => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'open-btn', textContent: 'Open project' });
    b.setAttribute('aria-label', 'Open project: ' + $('h3', c).textContent);
    c.append(b);
  });

  if (calm.matches) ringUI.hidden = true;       // reduced motion keeps the plain grid
  else {
    stage.classList.add('ring');
    let down = null, moved = 0;
    stage.addEventListener('pointerdown', e => { if (e.button) return; down = { x: e.clientX, at: target }; moved = 0; });
    addEventListener('pointermove', e => {
      if (!down) return;
      moved = Math.max(moved, Math.abs(e.clientX - down.x));
      if (moved > 6) { drift = false; stage.classList.add('dragging'); target = down.at - (e.clientX - down.x) / 260; }
    });
    const up = () => { if (!down) return; down = null; stage.classList.remove('dragging'); if (moved > 6) go(Math.round(target)); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    stage.addEventListener('dragstart', e => e.preventDefault());
    stage.addEventListener('click', e => {
      const c = e.target.closest('.project-card');
      if (moved > 6 || (c && c !== front())) { e.preventDefault(); e.stopPropagation(); if (moved <= 6) bring(c); moved = 0; }
      else if (c && !e.target.closest('a, button')) open(c);
    }, true);
    stage.addEventListener('focusin', e => { const c = e.target.closest('.project-card'); if (c && c !== front() && e.target.matches(':focus-visible')) bring(c); });
    stage.addEventListener('pointerenter', () => { held = true; });
    stage.addEventListener('pointerleave', () => { held = !!opened; });
    $('.prev', ringUI).addEventListener('click', () => go(Math.round(target) - 1));
    $('.next', ringUI).addEventListener('click', () => go(Math.round(target) + 1));
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(stage);
    document.addEventListener('visibilitychange', wake);
    name();
  }
  stage.addEventListener('click', e => { if (e.target.closest('.open-btn')) open(e.target.closest('.project-card')); });
  filter($$('.filters button'), cards, 'cat', () => {
    live = cards.filter(c => !c.classList.contains('off'));
    pos = 0; go(0);
  });

  /* Panels lean toward the pointer */
  if (!calm.matches) $$('.tilt').forEach(c => {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', (x - .5) * 16 + 'deg'); c.style.setProperty('--rx', (.5 - y) * 16 + 'deg');
      c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
    });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
  });

  /* Headings decode as they arrive */
  const GLYPHS = '01<>/[]{}#=+*';
  const decode = el => {
    const text = el.textContent, t0 = performance.now(), ms = 350 + text.length * 28;
    el.setAttribute('aria-label', text);
    const tick = now => {
      const n = Math.max(0, (now - t0) / ms) * text.length;
      el.textContent = [...text].map((ch, i) => i < n || ch === ' ' ? ch : GLYPHS[Math.random() * GLYPHS.length | 0]).join('');
      if (n < text.length) requestAnimationFrame(tick); else { el.textContent = text; el.removeAttribute('aria-label'); }
    };
    requestAnimationFrame(tick);
  };

  /* Entrances, active nav link, timeline fill */
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); seen.unobserve(e.target);
    if (e.target.matches('.section-title') && !calm.matches) decode(e.target);
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('.rise, .section-title').forEach(el => seen.observe(el));

  const navFor = new Map($$('.nav-links a').map(a => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver(es => es.forEach(e => {
    const a = navFor.get(e.target.id);
    if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }), { rootMargin: '-45% 0px -54% 0px' });
  $$('main section[id]').forEach(s => spy.observe(s));

  const line = $('.timeline'), jobs = $$('.timeline-item');
  let queued = false;
  const fill = () => {
    queued = false;
    const r = line.getBoundingClientRect(), mark = innerHeight * .6;
    line.style.setProperty('--fill', Math.min(1, Math.max(0, (mark - r.top) / r.height)));
    jobs.forEach(j => j.classList.toggle('reached', j.getBoundingClientRect().top + 36 < mark));
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(fill); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  fill();

  /* Copy email */
  const copy = $('.copy-btn');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.email); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Copy failed'; }
    setTimeout(() => { copy.textContent = 'Copy email'; }, 1800);
  });
})();
