/* Живой фон главного меню: сеть узлов и связей. */
const MenuBg = {
  cv: null,
  cx: null,
  raf: 0,
  nodes: [],
  W: 1,
  H: 1,
  mouse: { x: 0, y: 0 },
  running: false,

  init() {
    if (this.cv) return;
    this.cv = document.getElementById('menuBg');
    if (!this.cv) return;
    this.cx = this.cv.getContext('2d');
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('pointermove', e => {
      this.mouse.x = (e.clientX / Math.max(1, innerWidth) - .5) * 2;
      this.mouse.y = (e.clientY / Math.max(1, innerHeight) - .5) * 2;
    }, { passive: true });
  },

  resize() {
    if (!this.cv) return;
    const r = this.cv.getBoundingClientRect();
    const d = Math.min(2, devicePixelRatio || 1);
    this.W = Math.max(1, r.width);
    this.H = Math.max(1, r.height);
    this.cv.width = this.W * d;
    this.cv.height = this.H * d;
    this.cx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.max(36, Math.min(90, Math.round(this.W * this.H / 22000)));
    if (this.nodes.length !== n) {
      this.nodes = Array.from({ length: n }, () => ({
        x: Math.random(), y: Math.random(),
        vx: (Math.random() - .5) * .00012,
        vy: (Math.random() - .5) * .00012,
        r: 1 + Math.random() * 2.2,
        p: Math.random() * Math.PI * 2
      }));
    }
  },

  start() {
    this.init();
    if (!this.cv || this.running) return;
    this.running = true;
    const reduce = (S.settings && S.settings.motion === false) || matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (reduce) { this.draw(0); this.running = false; return; }
    const loop = t => {
      if (!this.running) return;
      this.draw(t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  },

  draw(t) {
    if (!this.cx) return;
    const cs = getComputedStyle(document.documentElement);
    const ok = cs.getPropertyValue('--ok').trim() || '#25e6c3';
    const acc = cs.getPropertyValue('--acc').trim() || '#5aa9ff';
    const bg = cs.getPropertyValue('--bg').trim() || '#0b1020';
    const W = this.W, H = this.H;
    this.cx.clearRect(0, 0, W, H);
    const grd = this.cx.createRadialGradient(W * .62, H * .38, 20, W * .62, H * .38, Math.max(W, H) * .8);
    grd.addColorStop(0, 'rgba(37,230,195,.055)');
    grd.addColorStop(.55, 'rgba(90,169,255,.025)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    this.cx.fillStyle = grd;
    this.cx.fillRect(0, 0, W, H);

    const nodes = this.nodes;
    const dt = Math.min(2.5, (t - (this._t || t)) / 16.7);
    this._t = t;
    const parX = this.mouse.x * 18, parY = this.mouse.y * 18;
    const pos = nodes.map(n => {
      if (t) {
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        if (n.x < 0 || n.x > 1) n.vx *= -1;
        if (n.y < 0 || n.y > 1) n.vy *= -1;
        n.x = Math.max(0, Math.min(1, n.x));
        n.y = Math.max(0, Math.min(1, n.y));
      }
      const depth = .35 + n.r / 3.2;
      return { x: n.x * W + parX * depth, y: n.y * H + parY * depth, r: n.r, p: n.p, depth };
    });

    this.cx.lineWidth = 1;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const a = pos[i], b = pos[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const max = 170;
        if (d < max) {
          const al = (1 - d / max) * .22;
          this.cx.strokeStyle = 'rgba(90,169,255,' + al.toFixed(3) + ')';
          this.cx.beginPath();
          this.cx.moveTo(a.x, a.y);
          this.cx.lineTo(b.x, b.y);
          this.cx.stroke();
        }
      }
    }
    for (const n of pos) {
      const pulse = .55 + .45 * Math.sin((t || 0) / 900 + n.p);
      this.cx.beginPath();
      this.cx.arc(n.x, n.y, n.r * (1 + pulse * .25), 0, 7);
      this.cx.fillStyle = 'rgba(37,230,195,' + (.28 + .25 * pulse).toFixed(3) + ')';
      this.cx.fill();
      this.cx.beginPath();
      this.cx.arc(n.x, n.y, n.r * 3.2, 0, 7);
      this.cx.fillStyle = 'rgba(37,230,195,' + (.025 + .02 * pulse).toFixed(3) + ')';
      this.cx.fill();
    }
    /* Лёгкий «горизонт» внизу */
    const hg = this.cx.createLinearGradient(0, H * .72, 0, H);
    hg.addColorStop(0, 'rgba(0,0,0,0)');
    hg.addColorStop(1, 'rgba(0,0,0,.35)');
    this.cx.fillStyle = hg;
    this.cx.fillRect(0, H * .72, W, H * .28);
  }
};

window.MenuBg = MenuBg;
