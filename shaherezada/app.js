/* Шахерезада 2.0 — анимации лендинга: появление блоков, прогресс чтения, параллакс,
   счётчики, сцена с пером и раскрытие вопросов. Всё срабатывает один раз и уважает
   prefers-reduced-motion. */
(function () {
  'use strict';
class Landing {
  componentDidMount() {
    const r = this.rootEl || document.querySelector('.lp-root');
    if (!r) return;
    const doc = r.ownerDocument, win = doc.defaultView;
    const reduce = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
    doc.documentElement.setAttribute('data-anim', '');
    const show = (el) => {
      el.setAttribute('data-in', '');
      el.querySelectorAll('[data-count]').forEach((c) => this.countUp(c, reduce, win));
    };
    const items = Array.prototype.slice.call(r.querySelectorAll('[data-r]'));
    if (reduce || !('IntersectionObserver' in win)) {
      items.forEach(show);
    } else {
      this.io = new win.IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { show(e.target); this.io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      items.forEach((el) => this.io.observe(el));
    }
    const bar = r.querySelector('.pbar');
    const kb = r.querySelector('.kb img');
    const shots = Array.prototype.slice.call(r.querySelectorAll('[data-par]'));
    let ticking = false;
    const update = () => {
      ticking = false;
      const se = doc.scrollingElement || doc.documentElement;
      const vh = win.innerHeight;
      const max = se.scrollHeight - vh;
      if (bar) bar.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, se.scrollTop / max)).toFixed(4) : '0');
      if (reduce) return;
      if (kb) {
        const b = kb.parentNode.getBoundingClientRect();
        const t = Math.min(1, Math.max(0, (vh - b.top) / (vh + b.height)));
        kb.style.setProperty('--k', (1 + 0.07 * t).toFixed(4));
      }
      shots.forEach((el) => {
        const b = el.getBoundingClientRect();
        const t = Math.max(-1, Math.min(1, (b.top + b.height / 2 - vh / 2) / (vh / 2 + b.height / 2)));
        el.style.setProperty('--py', (t * 12 * Number(el.getAttribute('data-par'))).toFixed(1) + 'px');
      });
    };
    this.onScroll = () => { if (!ticking) { ticking = true; win.requestAnimationFrame(update); } };
    win.addEventListener('scroll', this.onScroll, { passive: true });
    win.addEventListener('resize', this.onScroll);
    this.win = win;
    update();
    this.setupQuill(r, win, doc, reduce);
    this.setupSign(r, win, doc, reduce);
    this.setupShine(r, win, reduce);
    this.syncArrows(r, win);
  }
  componentWillUnmount() {
    this.qDead = true;
    if (this.qio) this.qio.disconnect();
    if (this.qResize) this.win.removeEventListener('resize', this.qResize);
    if (this.io) this.io.disconnect();
    if (this.sio) this.sio.disconnect();
    if (this.arResize) this.win.removeEventListener('resize', this.arResize);
    if (this.win) { this.win.removeEventListener('scroll', this.onScroll); this.win.removeEventListener('resize', this.onScroll); }
  }
  setupShine(r, win, reduce) {
    // Золотой блик и «зовущая» стрелка идут, пока кнопка на экране: при появлении и потом раз в 6 секунд.
    const btns = Array.prototype.slice.call(r.querySelectorAll('.btn.shine'));
    if (reduce || !btns.length || !('IntersectionObserver' in win)) return;
    this.sio = new win.IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.target.hasAttribute('data-wait')) return;
        e.target.classList.toggle('go', e.isIntersecting);
      });
    }, { threshold: 0.6 });
    btns.forEach((b) => this.sio.observe(b));
  }
  syncArrows(r, win) {
    // Если стрелка не помещается хотя бы в одну кнопку тарифов, убираем её в обеих, чтобы карточки выглядели одинаково.
    const sec = r.querySelector('#tariffs');
    const tb = sec ? Array.prototype.slice.call(sec.querySelectorAll('.tbtn .ar')) : [];
    if (!tb.length) return;
    let raf = 0;
    const run = () => {
      raf = 0;
      sec.classList.remove('tnoar');
      sec.classList.toggle('tnoar', tb.some((a) => win.getComputedStyle(a).display === 'none'));
    };
    this.arResize = () => { if (!raf) raf = win.requestAnimationFrame(run); };
    win.addEventListener('resize', this.arResize);
    run();
  }
  setupQuill(r, win, doc, reduce) {
    const hero = r.querySelector('.hero');
    const q = hero && hero.querySelector('.quill');
    const rest = hero && hero.querySelector('.qrest');
    if (!q || !rest) return;
    const sec = q.offsetParent || hero;
    const $ = (sel) => hero.querySelector(sel);
    const v2 = $('.v2-num'), v2ring = $('.v2-ring .ring');
    const lines = Array.prototype.slice.call(hero.querySelectorAll('.verdict .vl'));
    const m1 = $('.m1'), m2 = $('.m2'), m3ring = $('.m3-ring .ring');
    const verdict = $('.verdict'), promise = $('.hero-promise'), btn = $('.hero-cta .btn');
    const TX = 0.1434, TY = 0.9637;
    let cur = null;
    const place = (p) => {
      const w = q.offsetWidth, h = q.offsetHeight;
      q.style.transformOrigin = (TX * w).toFixed(1) + 'px ' + (TY * h).toFixed(1) + 'px';
      q.style.transform = 'translate3d(' + (p.x - TX * w).toFixed(1) + 'px,' + (p.y - TY * h).toFixed(1) + 'px,0) rotate(' + p.rot.toFixed(2) + 'deg) scale(' + (p.sc || 1).toFixed(3) + ')';
      q.style.opacity = String(p.op == null ? 1 : p.op);
      cur = p;
    };
    const box = (el) => {
      const s = sec.getBoundingClientRect(), c = el.getBoundingClientRect();
      return { l: c.left - s.left, r: c.right - s.left, t: c.top - s.top, b: c.bottom - s.top, w: c.width, h: c.height };
    };
    const pathPt = (path, k) => {
      const L = path.getTotalLength(), pt = path.getPointAtLength(L * k), m = path.getScreenCTM(), s = sec.getBoundingClientRect();
      return { x: m.a * pt.x + m.c * pt.y + m.e - s.left, y: m.b * pt.x + m.d * pt.y + m.f - s.top };
    };
    const fitRing = (path) => {
      const svg = path && path.ownerSVGElement;
      if (!svg) return;
      const w = svg.clientWidth, h = svg.clientHeight;
      if (!w || !h) return;
      if (!path.dataset.base) path.dataset.base = path.getAttribute('d');
      const sx = w / 200, sy = h / 100;
      let n = 0;
      path.setAttribute('d', path.dataset.base.replace(/-?\d*\.?\d+/g, (v) => (parseFloat(v) * (n++ % 2 ? sy : sx)).toFixed(2)));
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    };
    const restAt = () => {
      const b = box(rest), W = q.offsetWidth, reach = 1.397 * W, x = b.r + 14;
      return { x: x, y: b.b - 6, rot: 65, sc: Math.max(0.6, Math.min(1, (sec.clientWidth - x - 10) / reach)), op: 1 };
    };
    const showAll = () => {
      lines.concat([v2]).forEach((el) => el && el.style.setProperty('--w', '1'));
      [m1, m2, lines[1]].forEach((el) => el && el.style.setProperty('--u', '1'));
      [v2ring, m3ring].forEach((p) => { if (p) p.style.strokeDashoffset = '0'; });
    };
    this.qResize = () => { if (this.qDone) place(restAt()); };
    win.addEventListener('resize', this.qResize);
    const fontsReady = (doc.fonts && doc.fonts.ready) ? doc.fonts.ready : Promise.resolve();
    if (reduce) { fontsReady.then(() => { showAll(); this.qDone = true; place(restAt()); }); return; }

    const sine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
    const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const out = (t) => 1 - Math.pow(1 - t, 3);
    const lerp = (a, b, k) => a + (b - a) * k;
    // move the pen (lifted) to a point
    const move = (target, dur, arc, e) => {
      const st = { dur: dur, e: e || inOut };
      st.init = () => { st.from = Object.assign({ sc: 1, op: 1 }, cur); st.to = Object.assign({ rot: -4, sc: 1, op: 1 }, target()); };
      st.at = (k, p) => ({ x: lerp(st.from.x, st.to.x, k), y: lerp(st.from.y, st.to.y, k) - Math.sin(Math.PI * k) * (arc || 0),
        rot: lerp(st.from.rot, st.to.rot, k), sc: lerp(st.from.sc, st.to.sc, k), op: st.from.op < 1 ? Math.min(1, p * 2.5) : 1 });
      return st;
    };
    // the pen writes a single line of text left to right (clip reveal) — or draws an underline
    const write = (el, speed, under) => {
      const st = { e: sine, dur: 600 };
      st.init = () => { st.b = box(el); st.dur = Math.max(320, Math.min(1300, st.b.w / speed)); st.y = under ? st.b.b - 3 : st.b.t + st.b.h * 0.8; };
      st.at = (k, p) => ({ x: lerp(st.b.l, st.b.r, k), y: st.y, rot: -4 + Math.sin(p * Math.PI * 4) * 1.8 });
      st.fx = (k) => { el.style.setProperty(under ? '--u' : '--w', k.toFixed(4)); if (!under && el.classList.contains('ink')) el.style.setProperty('--u', k.toFixed(4)); };
      return st;
    };
    // the pen draws a hand-made ring along an svg path
    const ring = (path, dur) => ({
      dur: dur, e: sine, init: () => fitRing(path),
      at: (k, p) => { const pt = pathPt(path, k); return { x: pt.x, y: pt.y, rot: -4 + Math.sin(p * Math.PI * 2) * 2 }; },
      fx: (k) => { path.style.strokeDashoffset = (1 - k).toFixed(4); }
    });
    const start = (el, under) => () => { const b = box(el); return { x: b.l, y: under ? b.b - 3 : b.t + b.h * 0.8 }; };
    const run = (steps, done) => {
      let i = -1, t0 = 0, st = null;
      const next = (now) => {
        i += 1;
        if (i >= steps.length) { st = null; if (done) done(); return false; }
        st = steps[i]; if (st.init) st.init(); t0 = now; return true;
      };
      const frame = (now) => {
        if (this.qDead) return;
        if (!st && !next(now)) return;
        const p = Math.min(1, (now - t0) / st.dur), k = st.e(p);
        place(st.at(k, p));
        if (st.fx) st.fx(k);
        if (p >= 1 && !next(now)) return;
        win.requestAnimationFrame(frame);
      };
      win.requestAnimationFrame(frame);
    };

    const act1 = [
      move(start(v2), 680, 0, out),
      write(v2, 0.16),
      move(() => { fitRing(v2ring); return pathPt(v2ring, 0); }, 220, 6),
      ring(v2ring, 760),
      move(start(lines[0]), 520, 34),
      write(lines[0], 0.4),
      move(start(lines[1]), 320, 12),
      write(lines[1], 0.26)
    ];
    const act2 = [
      move(start(m1, true), 520, 26),
      write(m1, 0.5, true),
      move(start(m2, true), 280, 14),
      write(m2, 0.4, true),
      move(() => { fitRing(m3ring); return pathPt(m3ring, 0); }, 300, 16),
      ring(m3ring, 680),
      move(restAt, 920, 46)
    ];
    const finish = () => { this.qDone = true; place(restAt()); if (btn) { btn.removeAttribute('data-wait'); btn.classList.add('go'); } };
    let promiseSeen = false, waiting = false;
    const startAct2 = () => { waiting = false; run(act2, finish); };
    const begin = () => {
      const s = sec.getBoundingClientRect(), b = box(v2);
      place({ x: s.width + 90, y: b.t + b.h * 0.8 + 40, rot: -24, sc: 1, op: 0 });
      run(act1, () => { if (promiseSeen) startAct2(); else waiting = true; });
    };
    const t0 = win.performance.now();
    let begun = false;
    const go = () => {
      if (begun) return; begun = true;
      win.setTimeout(() => fontsReady.then(begin), Math.max(0, 1300 - (win.performance.now() - t0)));
    };
    if ('IntersectionObserver' in win) {
      this.qio = new win.IntersectionObserver((es) => {
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          if (e.target === verdict) go();
          if (e.target === promise) { promiseSeen = true; if (waiting) startAct2(); }
        });
      }, { threshold: 0.5 });
      this.qio.observe(verdict); this.qio.observe(promise);
    } else { promiseSeen = true; go(); }
  }
  setupSign(r, win, doc, reduce) {
    const card = r.querySelector('.au-card');
    const sig = card && card.querySelector('.sig');
    const q = card && card.querySelector('.quill2');
    const figs = Array.prototype.slice.call(r.querySelectorAll('.pf'));
    let signDone = false;
    const queue = [];
    const drawFig = (f) => {
      Array.prototype.slice.call(f.querySelectorAll('.pring')).forEach((p, i) => {
        win.setTimeout(() => { p.style.strokeDashoffset = '0'; }, 250 + i * 450);
      });
    };
    const figReady = (f) => {
      if (f.dataset.ringed) return; f.dataset.ringed = '1';
      if (signDone || !sig) drawFig(f); else { queue.push(f); win.setTimeout(() => { if (!signDone) drawFig(f); }, 3200); }
    };
    const finishSign = () => { signDone = true; queue.splice(0).forEach(drawFig); };
    if (reduce || !('IntersectionObserver' in win)) {
      if (sig) sig.style.setProperty('--w', '1');
      Array.prototype.slice.call(r.querySelectorAll('.pring')).forEach((p) => { p.style.strokeDashoffset = '0'; });
      return;
    }
    const fio = new win.IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { fio.unobserve(e.target); figReady(e.target); }
    }), { threshold: 0.6 });
    figs.forEach((f) => fio.observe(f));
    if (!sig || !q) { signDone = true; return; }
    const fontsReady = (doc.fonts && doc.fonts.ready) ? doc.fonts.ready : Promise.resolve();
    const TX = 0.1434, TY = 0.9637;
    const place = (x, y, rot, op) => {
      const w = q.offsetWidth, h = q.offsetHeight;
      q.style.transformOrigin = (TX * w).toFixed(1) + 'px ' + (TY * h).toFixed(1) + 'px';
      q.style.transform = 'translate3d(' + (x - TX * w).toFixed(1) + 'px,' + (y - TY * h).toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg)';
      q.style.opacity = String(op);
    };
    const lerp = (a, b, k) => a + (b - a) * k;
    const out = (t) => 1 - Math.pow(1 - t, 3);
    const sine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
    const write = () => {
      const c = card.getBoundingClientRect(), s = sig.getBoundingClientRect();
      const x0 = s.left - c.left, x1 = s.right - c.left, y = s.top - c.top + s.height * 0.74;
      const steps = [
        { dur: 560, e: out, f: (k) => [lerp(c.width + 30, x0, k), lerp(y + 70, y, k), lerp(-18, -4, k), Math.min(1, k * 2)] },
        { dur: Math.max(900, (x1 - x0) / 0.28), e: sine, f: (k, p) => { sig.style.setProperty('--w', k.toFixed(4)); return [lerp(x0, x1, k), y + Math.sin(p * Math.PI * 7) * 2.5, -4 + Math.sin(p * Math.PI * 4) * 2, 1]; } },
        { dur: 520, e: out, f: (k) => [x1 + 46 * k, y - 80 * k, -4 + 14 * k, 1 - k] }
      ];
      let i = 0, t0 = win.performance.now();
      const frame = (now) => {
        if (this.qDead) return;
        const st = steps[i], p = Math.min(1, (now - t0) / st.dur), v = st.f(st.e(p), p);
        place(v[0], v[1], v[2], v[3]);
        if (p >= 1) { i += 1; t0 = now; }
        if (i < steps.length) win.requestAnimationFrame(frame);
        else { q.style.opacity = '0'; sig.style.setProperty('--w', '1'); finishSign(); }
      };
      win.requestAnimationFrame(frame);
    };
    const sio = new win.IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { sio.disconnect(); win.setTimeout(() => fontsReady.then(write), 750); }
    }, { threshold: 0.5 });
    sio.observe(card);
  }
  countUp(c, reduce, win) {
    const end = Number(c.getAttribute('data-count'));
    const node = c.firstChild;
    if (!node || reduce || !end) return;
    const t0 = win.performance.now(), dur = 1200;
    node.nodeValue = '0';
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      node.nodeValue = String(Math.round(end * (1 - Math.pow(1 - p, 3))));
      if (p < 1) win.requestAnimationFrame(step);
    };
    win.requestAnimationFrame(step);
  }
}
  function init() {
    window.__lpReady = true;
    const app = new Landing();
    app.rootEl = document.querySelector('.lp-root');
    app.componentDidMount();
    document.querySelectorAll('.faq').forEach((f) => {
      const b = f.querySelector('.qb');
      if (!b) return;
      b.addEventListener('click', () => {
        const open = f.getAttribute('data-open') !== 'true';
        f.setAttribute('data-open', String(open));
        b.setAttribute('aria-expanded', String(open));
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
