/* Decor de sezon: fes pe EMX (Crăciun), sanie cu reni (Crăciun), artificii (Anul Nou).
   Pe celelalte teme pagina rămâne neschimbată. */
(function(){
  function theme(){ try { var T = window.EMXTheme; return T.effectiveOf(T.config()); } catch(e){ return ''; } }

  var hat = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 92"><path d="M16 76C24 30 52 4 82 14C100 22 108 40 108 58C98 40 88 36 80 38C86 52 88 64 90 76Z" fill="#e3132c"/><path d="M34 74Q46 32 68 22Q52 44 52 76Z" fill="#8c0a1c" opacity=".6"/><rect x="8" y="68" width="88" height="21" rx="10" fill="#fff"/><circle cx="108" cy="62" r="11" fill="#fff"/></svg>');
  var sel = ['.logo .e', '.emx-logo .emx-e'].map(function(s){ return 'html.sz-craciun ' + s; });
  var st = document.createElement('style');
  st.textContent = sel.join(',') + '{position:relative;display:inline-block;overflow:visible}' +
    sel.map(function(s){ return s + '::after'; }).join(',') +
    '{content:"";position:absolute;width:.92em;height:.72em;left:-.27em;top:-.3em;transform:rotate(-16deg);background:url("' + hat + '") center/contain no-repeat;pointer-events:none}' +
    '.sz-text{display:none}html.sz-craciun .sz-text{display:block;margin-top:6px;font-size:22px;font-weight:700;color:#fff;text-shadow:0 0 12px #ff2d3f}';
  document.head.appendChild(st);

  /* toate paginile folosesc toată lățimea ecranului, pe telefon și pe PC */
  var lat = document.createElement('style');
  lat.textContent = 'html body main,html body .app,html body #app,html body #container,html body .wrap,html body .nav,html body .bar,html body .lockc,html body #main>*,html body #main>#azi,html body #azi,html body .actions{max-width:none !important}' +
    'html body .actions{grid-template-columns:repeat(auto-fit,minmax(76px,1fr)) !important}' +
    '#azi [hidden]{display:none !important}' +
    '#azi .az-pf{gap:6px}#azi .az-pf .az-pi{flex:1 1 0;min-width:0;width:0}#azi .az-pf .az-qb{flex:0 0 auto;padding-left:10px;padding-right:10px}#azi .az-pf .az-pm{font-size:12px;white-space:nowrap}' +
    '#azi .az-sg{max-height:260px;overflow:auto;margin-top:6px}#azi .az-sg .az-tab{display:block;width:100%;text-align:left;margin-bottom:4px}';
  document.head.appendChild(lat);

  function sync(){
    document.documentElement.classList.toggle('sz-craciun', theme() === 'craciun');
    var hi = document.querySelector('.ed-hi');
    if (hi && !document.querySelector('.sz-text')){
      var d = document.createElement('div'); d.className = 'sz-text'; d.textContent = 'Crăciun Fericit!'; hi.parentNode.appendChild(d);
    }
  }

  var W = 390, H = 700, TAU = Math.PI * 2;
  function rnd(a, b){ return a + Math.random() * (b - a); }
  var snow = [], i; for (i = 0; i < 90; i++) snow.push([rnd(0, 1), rnd(0, 1), rnd(.5, 2.4)]);
  var stars = []; for (i = 0; i < 60; i++) stars.push([rnd(0, 1), rnd(0, .75), rnd(.3, 1.1), rnd(0, 6)]);

  function path(g, d){ g.fill(new Path2D(d)); }
  function line(g, pts, w){ g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (var k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]); g.stroke(); }
  function leg(g, x, y, a, bend){
    var kx = x + Math.sin(a) * 15, ky = y + Math.cos(a) * 15, hx = kx + Math.sin(a + bend) * 16, hy = ky + Math.cos(a + bend) * 16;
    line(g, [x, y, kx, ky], 4.2); line(g, [kx, ky, hx, hy], 2.4);
  }
  function deer(g, x, y, t, col, red){
    var s = Math.sin(t), c = Math.cos(t);
    g.save(); g.translate(x, y + s * 3); g.rotate(c * .05); g.fillStyle = g.strokeStyle = col;
    leg(g, -15, 3, -.3 - s * .8, -.5 - c * .4); leg(g, -10, 4, -.1 - c * .8, -.5);
    leg(g, 13, 3, .5 + s * .8, -.9 + c * .5); leg(g, 17, 2, .3 + c * .8, -.9);
    path(g, 'M-23 -3C-18 -13 -2 -9 8 -10C16 -13 20 -20 27 -28L31 -30L29 -36L33 -31C37 -32 40 -28 47 -23Q48 -19 43 -19L35 -21C30 -16 30 -5 22 4C12 12 -5 6 -14 9C-22 10 -26 4 -23 -3L-29 -10L-22 -8Z');
    line(g, [31,-30, 26,-40, 28,-49, 34,-54], 1.7); line(g, [26,-40, 19,-45, 18,-52], 1.5); line(g, [28,-49, 23,-55], 1.3); line(g, [31,-30, 39,-38, 46,-39], 1.5);
    if (red){ g.shadowColor = '#ff2d3f'; g.shadowBlur = 12; g.fillStyle = '#ff4050'; g.beginPath(); g.arc(47, -21, 2.6, 0, TAU); g.fill(); }
    g.restore();
  }
  function santa(g, x, y, col){
    g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = col;
    path(g, 'M-33 2C-48 -4 -43 -28 -26 -27C-15 -29 -8 -16 -12 2Z');                       // sacul
    path(g, 'M-12 2C-14 -16 -7 -27 3 -28C12 -27 16 -18 15 2Z');                            // corpul
    g.beginPath(); g.arc(5, -33, 7, 0, TAU); g.fill();
    path(g, 'M0 -36C-2 -47 -10 -46 -18 -39C-10 -42 -5 -38 -1 -33ZM0 -37Q6 -48 13 -37ZM7 -32Q18 -30 12 -20Q6 -22 3 -30Z');
    g.beginPath(); g.arc(-18, -39, 2.8, 0, TAU); g.fill(); line(g, [8,-20, 24,-13], 5);
    path(g, 'M-44 -10C-42 14 -26 6 -6 6L14 6C24 6 24 -10 34 -14C42 -15 42 -6 37 -5C40 8 30 20 14 20L-24 20C-40 19 -47 6 -44 -10Z');
    g.lineWidth = 2.6; g.stroke(new Path2D('M-46 30L28 30C46 30 50 16 40 14M-27 19L-30 30M12 19L15 30'));
    g.restore();
  }

  function craciun(g, t){
    var sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#030817'); sky.addColorStop(1, '#17355c');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    stars.forEach(function(s){ g.globalAlpha = .4 + .4 * Math.sin(t * 2 + s[3]); g.fillStyle = '#fff'; g.fillRect(s[0] * W, s[1] * H, s[2], s[2]); }); g.globalAlpha = 1;
    g.save(); g.translate(W / 2 - 195, H * .4 - 140);
    var halo = g.createRadialGradient(215, 125, 60, 215, 125, 180); halo.addColorStop(0, 'rgba(200,220,255,.45)'); halo.addColorStop(1, 'rgba(200,220,255,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(215, 125, 180, 0, TAU); g.fill();
    var moon = g.createRadialGradient(190, 100, 10, 215, 125, 100); moon.addColorStop(0, '#fffdf2'); moon.addColorStop(.75, '#e6e3d3'); moon.addColorStop(1, '#bfc3c4');
    g.fillStyle = moon; g.beginPath(); g.arc(215, 125, 98, 0, TAU); g.fill();
    g.fillStyle = 'rgba(120,125,130,.16)';
    [[180,90,22],[240,150,30],[255,80,12],[175,165,15],[215,60,8]].forEach(function(m){ g.beginPath(); g.arc(m[0], m[1], m[2], 0, TAU); g.fill(); });
    var col = '#0a0d16', bob = Math.sin(t * 2) * 5, p = t * 8;
    g.save(); g.translate(-14, bob); g.shadowColor = 'rgba(150,185,255,.8)'; g.shadowBlur = 3; g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = col; g.beginPath(); g.moveTo(98, 160); g.quadraticCurveTo(160, 185, 205, 142); g.quadraticCurveTo(260, 165, 336, 98); g.lineWidth = 1.2; g.stroke();
    g.save(); g.translate(75, 172); g.rotate(-.12); santa(g, 0, 0, col); g.restore();
    deer(g, 170, 149, p + 4.2, col); deer(g, 232, 131, p + 2.8, col); deer(g, 294, 113, p + 1.4, col); deer(g, 345, 92, p, col, true);
    g.restore(); g.restore();
    g.save(); g.translate(0, H - 340); g.scale(W / 390, 1);
    g.fillStyle = '#0b1526'; path(g, 'M0 292Q60 262 130 286T270 278T390 270V340H0Z');
    [[22,282],[48,278],[338,272],[366,276],[312,280]].forEach(function(a){ path(g, 'M' + a[0] + ' ' + (a[1] - 34) + 'l13 36h-26z'); });
    g.fillStyle = '#ffc766'; [[96,281],[104,281],[252,281],[283,278]].forEach(function(a){ g.fillRect(a[0], a[1], 3, 4); });
    g.restore();
    g.fillStyle = '#fff';
    snow.forEach(function(s){ g.globalAlpha = .35 + s[2] / 4; g.beginPath(); g.arc((s[0] * W + Math.sin(t + s[1] * 40) * 8 + W) % W, (s[1] * H + t * s[2] * 26) % H, s[2], 0, TAU); g.fill(); });
    g.globalAlpha = 1; title(g, 'Crăciun Fericit!', '#e3132c');
  }

  var sparks = [], next = 0, last = 0;
  function artificii(g, t){
    var dt = Math.min(.05, Math.max(0, t - last)); last = t;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(3,4,14,.22)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    if (t >= next){
      next = t + rnd(.22, .5);
      var x = rnd(50, W - 50), y = rnd(H * .08, H * .62), hue = [0, 42, 130, 200, 285, 325][Math.random() * 6 | 0], v = rnd(100, 175);
      for (var n = 0; n < 110; n++){ var a = rnd(0, TAU), r = v * Math.sqrt(rnd(.1, 1)); sparks.push([x, y, Math.cos(a) * r, Math.sin(a) * r, 1, hue]); }
    }
    g.lineWidth = 1.8; g.lineCap = 'round';
    sparks = sparks.filter(function(s){
      var x = s[0], y = s[1]; s[2] *= 1 - 1.3 * dt; s[3] = s[3] * (1 - 1.3 * dt) + 55 * dt; s[0] += s[2] * dt; s[1] += s[3] * dt; s[4] -= dt * .75;
      if (s[4] <= 0) return false;
      g.strokeStyle = 'hsla(' + s[5] + ',100%,' + (55 + s[4] * 35) + '%,' + s[4] + ')';
      g.beginPath(); g.moveTo(x - s[2] * .03, y - s[3] * .03); g.lineTo(s[0], s[1]); g.stroke(); return true;
    });
    g.globalCompositeOperation = 'source-over'; title(g, 'La mulți ani!', '#b8860b');
  }
  function title(g, text, edge){
    g.font = '700 40px Georgia, serif'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 5; g.strokeStyle = edge; g.strokeText(text, W / 2, H * .585); g.fillStyle = '#fff'; g.fillText(text, W / 2, H * .585);
  }

  function loader(){
    var pre = document.getElementById('preloader'), stage = pre && pre.querySelector('.ball-stage');
    if (!stage) return;
    var old = Array.prototype.slice.call(stage.children), cv = document.createElement('canvas');
    var dpr = Math.min(window.devicePixelRatio || 1, 2), g = cv.getContext('2d');
    cv.style.cssText = 'display:none;position:fixed;left:0;top:0;width:100%;height:100%;z-index:0';
    Array.prototype.forEach.call(pre.children, function(e){ if (e !== stage){ e.style.position = 'relative'; e.style.zIndex = 1; } });
    pre.insertBefore(cv, pre.firstChild);
    function fit(){
      var w = window.innerWidth, h = window.innerHeight, k = Math.min(w / 390, h / 600);
      W = w / k; H = h / k; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); sparks = [];
    }
    fit(); window.addEventListener('resize', fit);
    var mode = null, t0 = performance.now(), end = 0;
    (function loop(now){
      if (pre.classList.contains('hide')){ end = end || now; if (now - end > 900) return; }
      var th = theme(), m = th === 'craciun' ? craciun : th === 'anulnou' ? artificii : null;
      if (m !== mode){
        mode = m; sparks = []; g.clearRect(0, 0, W, H);
        old.forEach(function(e){ e.style.display = m ? 'none' : ''; });
        cv.style.display = m ? 'block' : 'none';
      }
      if (m) m(g, Math.max(0, now - t0) / 1000);
      requestAnimationFrame(loop);
    })(t0);
  }

  function start(){ sync(); setInterval(sync, 1000); loader(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
