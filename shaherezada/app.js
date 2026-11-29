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
  }
  componentWillUnmount() {
    this.qDead = true;
    if (this.qio) this.qio.disconnect();
    if (this.qResize) this.win.removeEventListener('resize', this.qResize);
    if (this.io) this.io.disconnect();
    if (this.win) { this.win.removeEventListener('scroll', this.onScroll); this.win.removeEventListener('resize', this.onScroll); }
  }
  setupQuill(r, win, doc, reduce) {
    const q = r.querySelector('.quill');
    const inks = Array.prototype.slice.call(r.querySelectorAll('.ink:not(.ink-static)'));
    const rest = r.querySelector('.qrest');
    if (!q || !inks.length || !rest) return;
    const sec = q.offsetParent || q.parentNode;
    const TX = 0.1434, TY = 0.9637;
    const place = (x, y, rot, op, sc) => {
      const w = q.offsetWidth, h = q.offsetHeight;
      q.style.transformOrigin = (TX * w).toFixed(1) + 'px ' + (TY * h).toFixed(1) + 'px';
      q.style.transform = 'translate3d(' + (x - TX * w).toFixed(1) + 'px,' + (y - TY * h).toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg) scale(' + (sc || 1).toFixed(3) + ')';
      if (op != null) q.style.opacity = String(op);
    };
    const rel = (rc) => { const b = sec.getBoundingClientRect(); return { l: rc.left - b.left, r: rc.right - b.left, b: rc.bottom - b.top }; };
    const restAt = () => {
      const b = rel(rest.getBoundingClientRect());
      const W = q.offsetWidth, reach = 1.397 * W, sw = sec.clientWidth;
      if (sw - b.r - 24 >= reach) return { x: b.r + 12, y: b.b - 6, rot: 65, sc: 1 };
      const sc = Math.min(0.9, (sw - 40) / reach);
      const line = rest.parentNode.nextElementSibling;
      const lb = line ? rel(line.getBoundingClientRect()).b : b.b + 14;
      return { x: (b.l + b.r) / 2 - (reach * sc) / 2, y: lb + 0.47 * W * sc + 4, rot: 65, sc: sc };
    };
    const toRest = () => { const p = restAt(); place(p.x, p.y, p.rot, 1, p.sc); };
    this.qResize = () => { if (this.qDone) toRest(); };
    win.addEventListener('resize', this.qResize);
    const fontsReady = (doc.fonts && doc.fonts.ready) ? doc.fonts.ready : Promise.resolve();
    if (reduce) { fontsReady.then(() => { this.qDone = true; toRest(); }); return; }
    inks.forEach((el) => el.style.setProperty('--u', '0'));
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    const sine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
    const run = () => {
      const steps = [];
      let cur = null;
      inks.forEach((el, k) => {
        const frags = Array.prototype.slice.call(el.getClientRects()).filter((f) => f.width > 2).map(rel);
        const total = frags.reduce((a, f) => a + (f.r - f.l), 0) || 1;
        let cum = 0;
        frags.forEach((f, j) => {
          const y = f.b - 3;
          if (!cur) {
            steps.push({ dur: 760, from: { x: -150, y: y + 26, rot: -14 }, to: { x: f.l, y: y, rot: -2 }, e: easeOut, fade: true });
          } else {
            steps.push({ dur: j === 0 ? 440 : 300, from: cur, to: { x: f.l, y: y, rot: -2 }, e: ease, arc: j === 0 ? 26 : 14 });
          }
          const w = f.r - f.l, c0 = cum;
          steps.push({ dur: Math.max(280, w / 0.6), from: { x: f.l, y: y, rot: -2 }, to: { x: f.r, y: y, rot: -2 }, e: sine, wiggle: true,
            ink: (p) => el.style.setProperty('--u', ((c0 + w * p) / total).toFixed(4)) });
          cum += w;
          cur = { x: f.r, y: y, rot: -2 };
        });
        el.style.setProperty('--u', '0');
      });
      const rp = restAt();
      steps.push({ dur: 980, from: cur, to: rp, e: ease, arc: 48 });
      let i = 0, t0 = win.performance.now();
      const frame = (now) => {
        if (this.qDead) return;
        const st = steps[i];
        const p = Math.min(1, (now - t0) / st.dur);
        const k = st.e(p);
        const x = st.from.x + (st.to.x - st.from.x) * k;
        let y = st.from.y + (st.to.y - st.from.y) * k;
        if (st.arc) y -= Math.sin(Math.PI * k) * st.arc;
        let rot = st.from.rot + (st.to.rot - st.from.rot) * k;
        if (st.wiggle) rot += Math.sin(p * Math.PI * 3) * 1.6;
        const sc = (st.from.sc || 1) + ((st.to.sc || 1) - (st.from.sc || 1)) * k;
        place(x, y, rot, st.fade ? Math.min(1, p * 2.5) : 1, sc);
        if (st.ink) st.ink(k);
        if (p >= 1) { i += 1; t0 = now; }
        if (i < steps.length) win.requestAnimationFrame(frame);
        else { this.qDone = true; inks.forEach((el) => el.style.setProperty('--u', '1')); toRest(); }
      };
      win.requestAnimationFrame(frame);
    };
    const t0 = win.performance.now();
    const go = () => {
      if (this.qStarted) return;
      this.qStarted = true;
      const wait = Math.max(0, 2250 - (win.performance.now() - t0));
      win.setTimeout(() => fontsReady.then(run), wait);
    };
    const para = inks[0].parentNode;
    if ('IntersectionObserver' in win) {
      this.qio = new win.IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { this.qio.disconnect(); go(); } }, { threshold: 0.45 });
      this.qio.observe(para);
    } else { go(); }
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
