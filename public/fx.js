const $ = id => document.getElementById(id);
// أنيميشن الماوس: تقطير دم خفيف وواقعي مع حركة الماوس (الماوس الطبيعي يبقى ظاهر)
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('fx'), g = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
  const fit = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr; c.style.width = '100%'; c.style.height = '100%'; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  fit(); addEventListener('resize', fit);
  const rnd = (a, b) => a + Math.random() * (b - a), ell = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const drips = [], sparks = [];
  let last = null, dist = 0, gap = rnd(60, 110), running = false, prev = 0;
  const wake = () => { if (!running) { running = true; prev = performance.now(); requestAnimationFrame(frame); } };

  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    if (last) dist += Math.hypot(e.clientX - last.x, e.clientY - last.y);
    last = { x: e.clientX, y: e.clientY };
    if (dist > gap && drips.length < 12) {   // نقطة دم وحدة كل مسافة، مو كل حركة
      dist = 0; gap = rnd(60, 120);
      drips.push({ x: last.x + rnd(-3, 3), y0: last.y + 6, t: 0, len: 0, v: 0, w: rnd(1.6, 3), max: rnd(50, 150), fall: Math.random() < .35, fy: 0, fv: 0, a: 1, state: 'form' });
      wake();
    }
  });
  addEventListener('pointerdown', e => {   // الضغط: شرار صغير بس
    if (e.pointerType === 'touch') return;
    for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28), v = rnd(1, 5); sparks.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 1 }); }
    wake();
  });

  function frame(now) {
    const dt = Math.min(50, now - prev), k = dt / 16.7; prev = now;
    g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = 'source-over';
    for (let i = drips.length; i--;) {
      const d = drips[i]; d.t += dt;
      let r = d.w * 1.15;
      if (d.state === 'form') { r *= Math.min(1, d.t / 450); if (d.t > 450) d.state = 'slide'; }   // الدم يتجمع أول
      else if (d.state === 'slide') {                                                                // ثم ينزل ببطء ويتسارع شوي وبعدين يبطّي
        d.v = Math.min(2.6, d.v + .02 * k); if (d.len > d.max * .6) d.v *= 1 - .02 * k;
        d.len += d.v * k; r *= 1 - .35 * d.len / d.max;
        if (d.len >= d.max || (d.len > d.max * .6 && d.v < .1)) d.state = d.fall ? 'drop' : 'dry';
      } else if (d.state === 'drop') { d.fv += .35 * k; d.fy += d.fv * k; d.a -= .03 * k; r *= .7; }  // بعضها ينفصل وينزل قطرة
      else { d.a -= .008 * k; r *= .65; }                                                           // والباقي ينشف ويختفي
      const by = d.y0 + d.len + d.fy;
      if (d.a <= 0 || by > innerHeight + 30) { drips[i] = drips[drips.length - 1]; drips.pop(); continue; }
      g.globalAlpha = d.a; g.fillStyle = '#6d0610'; ell(d.x, d.y0, d.w * 1.5, d.w * .8);
      if (d.len > 0) {
        const gr = g.createLinearGradient(0, d.y0, 0, d.y0 + d.len);
        gr.addColorStop(0, 'rgba(120,5,14,.25)'); gr.addColorStop(1, 'rgba(150,8,20,.95)');
        g.strokeStyle = gr; g.lineWidth = d.w * .7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(d.x, d.y0); g.lineTo(d.x, d.y0 + d.len); g.stroke();
      }
      const bead = g.createRadialGradient(d.x - r * .3, by - r * .35, r * .1, d.x, by, r * 1.15);
      bead.addColorStop(0, '#ff4a55'); bead.addColorStop(.45, '#bd1220'); bead.addColorStop(1, '#5b0510');
      g.fillStyle = bead; ell(d.x, by, r * .85, r * 1.2);
      g.fillStyle = 'rgba(255,215,215,.8)'; ell(d.x - r * .3, by - r * .45, r * .18, r * .3);
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'lighter';
    for (let i = sparks.length; i--;) {
      const s = sparks[i]; s.vy += .12 * k; s.x += s.vx * k; s.y += s.vy * k; s.life -= .035 * k;
      if (s.life <= 0) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
      g.fillStyle = `rgba(255,90,60,${s.life})`; ell(s.x, s.y, 1.7 * s.life, 1.7 * s.life);
    }
    if (drips.length || sparks.length) requestAnimationFrame(frame); else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
})();
