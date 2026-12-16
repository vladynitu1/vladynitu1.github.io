/* ===== Teme site: Clasic / Iarnă / Crăciun / Ziua României / Paște / Anul Nou =====
   Se încarcă în <head> pe fiecare pagină. Setarea e salvată în data/theme.json și se aplică tuturor vizitatorilor.
   Două moduri:  manual  → tema aleasă de admin;
                 auto    → programare pe date: de la 00:00 (ora României) în ziua indicată se aplică tema respectivă,
                           până la următoarea dată din listă. Înainte de prima dată rămâne tema de bază.
   Format data/theme.json: {"theme":"clasic","mode":"auto","schedule":[{"date":"2026-12-01","theme":"craciun"},...],"updated":"..."}
   Culorile de stare (verde/roșu/galben) nu se schimbă. */
(function(){
  'use strict';
  var RAW  = 'https://raw.githubusercontent.com/vladynitu1/vladynitu1.github.io/main/data/theme.json';
  var KEY  = 'emx_theme';

  var THEMES = {
    clasic:  { label:'Clasic',   emoji:'🔴', sw:['#ff1f3d','#0d0808','#5c1c1c'], decor:null },
    iarna:   { label:'Iarnă',    emoji:'❄️', sw:['#6cc6ff','#0a121d','#3a6a94'], decor:'winter', greet:'❄️ Iarnă plăcută! ❄️',
      main:{ bg:'#030710', s1:'#09111c', s2:'#0e1a2a', s3:'#142538', b1:'#1f4263', b2:'#3a6a94', ac:'#6cc6ff', ac2:'#a8defc', grid:'108,198,255' } },
    craciun: { label:'Crăciun',  emoji:'🎄', sw:['#ff2d3f','#0a130b','#2f6b36'], decor:'snow', greet:'🎄 Crăciun Fericit! 🎅',
      main:{ bg:'#040805', s1:'#0a130b', s2:'#0f1c11', s3:'#152617', b1:'#1f4a24', b2:'#2f6b36', ac:'#ff2d3f', ac2:'#ff6b75', grid:'46,160,67' } },
    romania: { label:'Ziua României', emoji:'🎉', sw:['#ce1126','#fcd116','#2a52c9'], decor:'ro', greet:'🎉 La mulți ani, România! 🎉',
      main:{ bg:'#030616', s1:'#080e26', s2:'#0d1536', s3:'#131d46', b1:'#1f2f78', b2:'#2f48b0', ac:'#fcd116', ac2:'#ffe46b', grid:'252,209,22' } },
    paste:   { label:'Paște',    emoji:'🐣', sw:['#b98cff','#130e1d','#55407f'], decor:'easter', greet:'🐰 Paște Fericit! 🥚',
      main:{ bg:'#08060f', s1:'#130e1d', s2:'#1b1428', s3:'#241a35', b1:'#3a2a57', b2:'#55407f', ac:'#b98cff', ac2:'#d3b6ff', grid:'185,140,255' } },
    anulnou: { label:'Anul Nou', emoji:'🎆', sw:['#ffc933','#19140a','#7a6120'], decor:'confetti', greet:'🎆 La mulți ani! 🥂',
      main:{ bg:'#050403', s1:'#100d06', s2:'#19140a', s3:'#221b0d', b1:'#4a3a12', b2:'#7a6120', ac:'#ffc933', ac2:'#ffe08a', grid:'255,201,51' } }
  };

  function rgba(hex, a){
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n>>16) + ',' + ((n>>8)&255) + ',' + (n&255) + ',' + a + ')';
  }

  function css(t){
    var m = t.main; if (!m) return '';
    var g = 'linear-gradient(rgba(' + m.grid + ',0.035) 1px,transparent 1px),linear-gradient(90deg,rgba(' + m.grid + ',0.035) 1px,transparent 1px)';
    return ':root:root{' +
      /* pagini cu --surf/--acc */
      '--bg:' + m.bg + ';--surf:' + m.s1 + ';--surf2:' + m.s2 + ';--surf3:' + m.s3 + ';--bord:' + m.b1 + ';--bord2:' + m.b2 + ';' +
      '--acc:' + m.ac + ';--acc2:' + rgba(m.ac, .14) + ';' +
      /* pagini cu --s1/--ac (am, turnus) */
      '--s1:' + m.s1 + ';--s2:' + m.s2 + ';--s3:' + m.s3 + ';--b1:' + m.b1 + ';--b2:' + m.b2 + ';' +
      '--ac:' + m.ac + ';--ac2:' + m.ac2 + ';--acd:' + rgba(m.ac, .14) + ';--acg:' + rgba(m.ac, .28) + ';}' +
      'body::before{background-image:' + g + ' !important}' +
      'body::after{background:radial-gradient(ellipse 900px 600px at 50% 40%,' + rgba(m.ac, .10) + ',transparent 65%) !important}';
  }

  var styleEl = null, cnv = null, raf = 0, cur = 'clasic', parts = [], kind = null;

  /* ---------- felicitare ---------- */
  var greetEl = null, greetTimer = 0;
  function showGreeting(text){
    if (greetEl && greetEl.parentNode) greetEl.parentNode.removeChild(greetEl);
    clearTimeout(greetTimer); greetEl = null;
    if (!text) return;
    function go(){
      greetEl = document.createElement('div');
      greetEl.id = 'emx-greet';
      greetEl.textContent = text;
      greetEl.style.cssText = 'position:fixed;bottom:58px;left:50%;transform:translate(-50%,14px);z-index:90;max-width:92vw;' +
        'padding:10px 22px;border-radius:999px;font:700 15px/1.2 "Exo 2",system-ui,sans-serif;letter-spacing:.03em;white-space:nowrap;' +
        'color:var(--txt,#fff);background:var(--surf,#111);border:1px solid var(--acc,#fff);box-shadow:0 6px 28px rgba(0,0,0,.5);' +
        'opacity:0;transition:opacity .6s ease,transform .6s ease;cursor:pointer';
      greetEl.onclick = function(){ greetEl.style.opacity = '0'; };
      document.body.appendChild(greetEl);
      var el = greetEl;
      setTimeout(function(){ el.style.opacity = '1'; el.style.transform = 'translate(-50%,0)'; }, 2200);
      greetTimer = setTimeout(function(){ el.style.opacity = '0'; el.style.transform = 'translate(-50%,14px)'; }, 10500);
    }
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go, { once:true });
  }

  /* ---------- decor ---------- */
  function stopDecor(){
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (cnv && cnv.parentNode) cnv.parentNode.removeChild(cnv);
    cnv = null; parts = [];
  }
  function startDecor(k){
    stopDecor(); kind = k;
    if (!k) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', function(){ if (kind === k) startDecor(k); }, {once:true}); return; }
    cnv = document.createElement('canvas');
    cnv.setAttribute('aria-hidden', 'true');
    cnv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
    document.body.appendChild(cnv);
    var ctx = cnv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function size(){ W = innerWidth; H = innerHeight; cnv.width = W*dpr; cnv.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0); }
    size(); addEventListener('resize', size);
    var N = Math.max(26, Math.min(64, Math.round(W / 24)));
    if (k === 'easter') N = Math.round(N * .5);
    if (k === 'winter') N = Math.round(N * 1.35);     // iarna: ninsoare mai deasă
    if (k === 'ro') N = Math.round(N * .45);
    var snowy = (k === 'snow' || k === 'winter');
    var ROC = ['#2a52c9','#fcd116','#ce1126'];       // albastru, galben, roșu
    var RB = ['#2a52c9','#fcd116','#ce1126','#fcd116','#ffffff'];
    var EG = ['🐰','🥚','🥚','🐰','🐣','🌷','🥚','🐇'], CF = ['#ffc933','#ffe08a','#ffffff','#ff9f1c','#ff4d6d','#4dd6f0'];
    var bursts = [], nextBurst = 600;

    function mk(init){
      var p = { x:Math.random()*W, y: init ? Math.random()*H : -30, ph:Math.random()*6.28 };
      if (snowy){
        p.flake = Math.random() < (k === 'winter' ? .82 : .55);
        p.r = p.flake ? 5 + Math.random()*7 : 1 + Math.random()*2.2;
        p.vy = .35 + (p.flake ? .25 : p.r*.25) + Math.random()*.3;
        p.a = .55 + Math.random()*.4; p.sw = .35 + Math.random()*.7;
        p.rot = Math.random()*6.28; p.vr = (Math.random()-.5)*.03;
      }
      if (k === 'ro'){ p.s = 22 + Math.random()*14; p.vy = .45 + Math.random()*.7; p.rot = (Math.random()-.5)*.9; p.sw = .5 + Math.random()*.8; p.a = .95; }
      if (k === 'confetti'){ p.w = 4 + Math.random()*5; p.h = 7 + Math.random()*6; p.vy = .8 + Math.random()*1.3; p.rot = Math.random()*6.28; p.vr = (Math.random()-.5)*.14; p.c = CF[(Math.random()*CF.length)|0]; p.sw = .5 + Math.random(); p.a = .9; }
      if (k === 'easter'){ p.s = 22 + Math.random()*16; p.vy = .4 + Math.random()*.55; p.rot = (Math.random()-.5)*.7; p.e = EG[(Math.random()*EG.length)|0]; p.sw = .5 + Math.random()*.8; p.a = .95; }
      return p;
    }
    function drawFlake(x, y, r, rot){
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = (k === 'winter') ? '#dff3ff' : '#fff'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
      for (var i = 0; i < 6; i++){
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
        ctx.moveTo(0, -r*.55); ctx.lineTo(r*.28, -r*.8);
        ctx.moveTo(0, -r*.55); ctx.lineTo(-r*.28, -r*.8);
        ctx.stroke();
      }
      ctx.restore();
    }
    function spawnBurst(){
      var cx = W*.12 + Math.random()*W*.76, cy = H*.12 + Math.random()*H*.4, col = (k === 'ro' ? RB : CF)[(Math.random()*(k === 'ro' ? RB : CF).length)|0];
      for (var i = 0; i < 34; i++){
        var ang = i / 34 * 6.2832 + Math.random()*.2, sp = 1.6 + Math.random()*2.2;
        bursts.push({ x:cx, y:cy, vx:Math.cos(ang)*sp, vy:Math.sin(ang)*sp, life:1, c:col });
      }
    }

    for (var i = 0; i < N; i++) parts.push(mk(true));
    var last = performance.now();
    (function loop(now){
      raf = requestAnimationFrame(loop);
      if (document.hidden) { last = now; return; }
      var dt = Math.min(2.5, (now - last) / 16.67); last = now;
      ctx.clearRect(0, 0, W, H);
      if (k === 'ro'){                                  // fâșie tricoloră sus
        ctx.globalAlpha = 1;
        for (var si = 0; si < 3; si++){ ctx.fillStyle = ROC[si]; ctx.fillRect(W/3*si, 0, W/3 + 1, 4); }
      }

      for (var i = 0; i < parts.length; i++){
        var p = parts[i];
        p.y += p.vy * dt; p.ph += .018 * dt;
        p.x += Math.sin(p.ph) * p.sw * dt;
        if (p.y > H + 30 || p.x < -40 || p.x > W + 40){ parts[i] = mk(false); continue; }
        ctx.globalAlpha = p.a;
        if (snowy){
          if (p.flake){ p.rot += p.vr * dt; drawFlake(p.x, p.y, p.r, p.rot); }
          else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill(); }
        }
        else if (k === 'ro'){                           // steguleț tricolor (desenat, fără emoji: se vede la fel pe Windows)
          var fw = p.s, fh = p.s * 2 / 3;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.ph) * p.rot);
          for (var q = 0; q < 3; q++){ ctx.fillStyle = ROC[q]; ctx.fillRect(-fw/2 + fw/3*q, -fh/2, fw/3 + .6, fh); }
          ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.strokeRect(-fw/2, -fh/2, fw, fh);
          ctx.restore();
        }
        else if (k === 'confetti'){ p.rot += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.cos(p.ph*2)) * .9 + .1); ctx.fillStyle = p.c; ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h); ctx.restore(); }
        else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.ph) * p.rot); ctx.font = p.s + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.e, 0, 0); ctx.restore(); }
      }

      if (k === 'confetti' || k === 'ro'){
        nextBurst -= dt * 16.67;
        if (nextBurst <= 0){ spawnBurst(); nextBurst = 1300 + Math.random()*1500; }
        for (var j = bursts.length - 1; j >= 0; j--){
          var b = bursts[j];
          b.x += b.vx * dt; b.y += b.vy * dt; b.vy += .035 * dt; b.vx *= .992; b.life -= .011 * dt;
          if (b.life <= 0){ bursts.splice(j, 1); continue; }
          ctx.globalAlpha = Math.max(0, b.life); ctx.fillStyle = b.c;
          ctx.beginPath(); ctx.arc(b.x, b.y, 2.2, 0, 6.2832); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    })(last);
  }

  /* ---------- aplicare ---------- */
  function apply(name){
    if (!THEMES[name]) name = 'clasic';
    cur = name;
    var t = THEMES[name];
    if (!styleEl){ styleEl = document.createElement('style'); styleEl.id = 'emx-theme'; (document.head || document.documentElement).appendChild(styleEl); }
    styleEl.textContent = css(t);
    startDecor(t.decor);
    showGreeting(t.greet);
    document.documentElement.setAttribute('data-theme', name);
    try { window.dispatchEvent(new CustomEvent('emx-theme', { detail:name })); } catch(e){}
  }

  /* ---------- configurare (manual / programat) ---------- */
  var CKEY = KEY + '_cfg', TZ = 'Europe/Bucharest';
  function ts(x){ var d = Date.parse(x || ''); return isNaN(d) ? 0 : d; }
  function validDate(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  // data de azi în România, ca YYYY-MM-DD (schimbarea se face la 00:00 ora României, indiferent de fusul vizitatorului)
  function todayRO(){
    try { return new Intl.DateTimeFormat('en-CA', { timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date()); }
    catch(e){ var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
  }
  function normCfg(j){
    if (!j || typeof j !== 'object') return null;
    var sch = [];
    (j.schedule || []).forEach(function(e){ if (e && validDate(e.date) && THEMES[e.theme]) sch.push({ date:e.date, theme:e.theme }); });
    sch.sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return { theme: THEMES[j.theme] ? j.theme : 'clasic', mode: j.mode === 'auto' ? 'auto' : 'manual', schedule: sch, updated: j.updated || '' };
  }
  function effective(cfg){
    if (!cfg) return 'clasic';
    var res = cfg.theme;
    if (cfg.mode === 'auto'){
      var d = todayRO();
      cfg.schedule.forEach(function(e){ if (e.date <= d) res = e.theme; });   // lista e sortată: ultima dată trecută câștigă
    }
    return THEMES[res] ? res : 'clasic';
  }
  function cachedCfg(){
    try {
      var raw = localStorage.getItem(CKEY);
      if (raw) { var c = normCfg(JSON.parse(raw)); if (c) return c; }
      var v = localStorage.getItem(KEY);                       // format vechi: doar numele temei
      if (v && THEMES[v]) return { theme:v, mode:'manual', schedule:[], updated:localStorage.getItem(KEY + '_u') || '' };
    } catch(e){}
    return null;
  }
  function storeCfg(c){
    try { localStorage.setItem(CKEY, JSON.stringify(c)); localStorage.setItem(KEY, c.theme); localStorage.setItem(KEY + '_u', c.updated || ''); } catch(e){}
  }

  var curCfg = cachedCfg(), lastDay = todayRO();
  function applyEff(){ lastDay = todayRO(); var n = effective(curCfg); if (n !== cur) apply(n); }

  window.EMXTheme = {
    list: THEMES,
    current: function(){ return cur; },
    preview: apply,                                              // aplică local, fără a salva
    config: function(){ return curCfg; },
    effectiveOf: function(c){ return effective(normCfg(c)); },
    today: todayRO,
    setConfig: function(c){ var n = normCfg(c); if (!n) return; curCfg = n; storeCfg(n); applyEff(); },
    remember: function(n, u){                                    // compatibilitate cu versiunea veche
      if (!THEMES[n]) return;
      window.EMXTheme.setConfig({ theme:n, mode:'manual', schedule: curCfg ? curCfg.schedule : [], updated:u || new Date().toISOString() });
    }
  };

  if (curCfg) applyEff();

  // citește din două surse (raw GitHub + chiar site-ul) și o ia pe cea mai nouă
  function get(url){
    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache:'no-store' })
      .then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; });
  }
  Promise.all([ get(RAW), get('data/theme.json') ]).then(function(res){
    var best = null;
    res.forEach(function(j){ if (j && THEMES[j.theme] && (!best || ts(j.updated) > ts(best.updated))) best = j; });
    if (!best) return;                                           // nimic în repo → rămâne ce are
    var rc = normCfg(best);
    // dacă ai salvat tu mai recent decât ce vede CDN-ul, păstrează varianta ta
    if (curCfg && ts(curCfg.updated) > ts(rc.updated)) { applyEff(); return; }
    curCfg = rc; storeCfg(rc); applyEff();
  });

  // trecerea la ora 00:00: verifică schimbarea datei (și când revii pe tab / pagină)
  function tick(){ if (todayRO() !== lastDay && curCfg) applyEff(); }
  setInterval(tick, 15000);
  function sync(){ var c2 = cachedCfg(); if (c2) curCfg = c2; if (curCfg) applyEff(); }
  window.addEventListener('pageshow', function(e){ if (e.persisted) sync(); });
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') sync(); });
  window.addEventListener('storage', function(e){ if (e.key === KEY || e.key === CKEY) sync(); });
})();

/* ===== Designul site-ului: „Noapte pe linie” =====
   Doar aspect: culori, font, bannerul cu calea ferată și pictogramele butoanelor. Nimic din funcții nu se schimbă.
   Temele de sezon (Iarnă, Crăciun, Anul Nou...) își păstrează decorurile (fulgi etc.), dar culorile rămân cele ale acestui design.
   Dezactivare pe un dispozitiv: ?design=off   Reactivare: ?design=d */
(function(){
  'use strict';
  if (window.__emxDesignD) return; window.__emxDesignD = 1;
  var KEY = 'emx_design';
  function store(k, v){ try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(e){} }
  function load(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }

  var m = /[?&]design=([a-z]+)/i.exec(location.search);
  if (m) store(KEY, m[1].toLowerCase() === 'off' ? 'off' : null);
  if (load(KEY) === 'off') return;

  /* ---------- fonturi + culori + stil comun pe TOATE paginile ---------- */
  var lk = document.createElement('link');
  lk.rel = 'stylesheet';
  lk.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap';
  document.head.appendChild(lk);

  var css = document.createElement('style');
  css.id = 'emx-design-d';
  css.textContent =
    /* paleta: albastru-noapte + accent roșu semnal; câștigă și în fața culorilor temelor de sezon (rămân doar decorurile lor, ex. fulgii) */
    ':root:root:root{' +
      '--bg:#0a1220;--surf:#111c30;--surf2:#16233b;--surf3:#1b2b48;--bord:#1f2f4a;--bord2:#2b3f60;' +
      '--acc:#ef4452;--acc2:rgba(239,68,82,.14);--txt:#e8eef9;--txtm:#9fb0cc;--txtd:#6f83a3;' +
      '--s1:#111c30;--s2:#16233b;--s3:#1b2b48;--b1:#1f2f4a;--b2:#2b3f60;' +
      '--ac:#ef4452;--ac2:#ff7a85;--acd:rgba(239,68,82,.14);--acg:rgba(239,68,82,.28);' +
      '--tx:#e8eef9;--tx2:#9fb0cc;--tx3:#6f83a3}' +
    'html body::before,html body::after{display:none !important}' +
    'html body{background:var(--bg) !important;color:var(--txt)}' +
    /* tipografie: un singur font, fără majuscule și litere răsfirate */
    'html body *:not(code):not(pre):not(svg *){font-family:"Manrope",system-ui,-apple-system,"Segoe UI",sans-serif !important;' +
      'text-transform:none !important;letter-spacing:normal !important;font-variant-numeric:tabular-nums}' +
    '#preloader{display:none !important}' +
    /* ---------- antetul paginilor (banner) ---------- */
    '.ed-head{background-color:#0a1220 !important;background-size:cover !important;background-position:center top !important;background-repeat:no-repeat !important;' +
      'border:0 !important;border-radius:0 0 24px 24px !important;box-shadow:none !important;min-height:176px;display:flex !important;flex-direction:column;justify-content:flex-end;' +
      'text-align:left !important;padding:20px 16px 18px !important;position:relative}' +
    '.ed-head::before,.ed-head::after{display:none !important}' +
    '.ed-head,.ed-head .board-top,.ed-head .emx-brand,.ed-head .emx-sub{align-items:flex-start !important;text-align:left !important}' +
    '.ed-head .save-row{justify-content:flex-start !important}' +
    '.ed-head .emx-logo,.ed-head .logo{display:flex !important;align-items:center !important;justify-content:flex-start !important;margin:0 0 6px !important;gap:0 !important}' +
    '.ed-head .emx-e,.ed-head .emx-m,.ed-head .emx-x,.ed-head .e,.ed-head .m,.ed-head .x{font-size:34px !important;font-weight:800 !important;line-height:1 !important;color:#fff !important;text-shadow:none !important;animation:none !important}' +
    '.ed-head .emx-x,.ed-head .x{color:var(--acc) !important}' +
    '.ed-head .emx-dot,.ed-head .dot,.ed-head #statusDot,.ed-head #dot{font-size:11px !important;margin-left:10px !important;text-shadow:none !important}' +
    '.ed-head .board-sub,.ed-head .emx-tag,.ed-head .emx-sub,.ed-head .sub{color:#c4d2ea !important;font-size:14px !important;font-weight:600 !important;margin:0 !important}' +
    '.ed-head .tabs,.ed-head .gh-bar,.ed-head .bar,.ed-head .bnav,.ed-head .save-row{margin-top:12px}' +
    /* ---------- pagina principală ---------- */
    '#main{padding:0 0 64px !important;justify-content:flex-start !important}' +
    '#main>*{width:100%;max-width:520px}' +
    '.ed-ban{position:relative;height:236px;overflow:hidden;border-radius:0 0 26px 26px;flex:none}' +
    '.ed-ban>svg{position:absolute;inset:0;width:100%;height:100%;display:block}' +
    '.ed-ban .ed-tt{position:absolute;left:20px;right:20px;bottom:36px;text-align:left;z-index:2}' +
    '.ed-ban .logo{margin:0 !important;align-items:center !important;gap:0 !important}' +
    '.ed-ban .logo span{font-size:38px !important;font-weight:800 !important;line-height:1 !important;text-shadow:none !important;color:#fff !important;animation:none !important}' +
    '.ed-ban .logo .x{color:var(--acc) !important}' +
    '.ed-ban .logo .dot{font-size:11px !important;margin-left:10px !important;color:#34d399 !important;text-shadow:none !important}' +
    '.ed-ban .logo .dot.status-connected{color:#34d399 !important}' +
    '.ed-hi{margin-top:8px;font-size:14px;font-weight:500;color:#c4d2ea}' +
    '.tagline{display:none !important}' +
    '#main>#azi{width:calc(100% - 32px);max-width:488px;margin:-20px 16px 14px;position:relative;z-index:3;border-radius:16px;' +
      'background:var(--surf);border:1px solid var(--bord);box-shadow:0 12px 30px rgba(0,0,0,.45)}' +
    '#azi .az-tab.on,#azi .az-tabs .az-dt.on{background:var(--acc2);border-color:var(--acc);color:#ff8a94}' +
    '#azi .az-tg{background:var(--surf2);border-color:var(--bord2)}' +
    '.actions{display:grid !important;grid-template-columns:1fr 1fr;gap:10px !important;width:calc(100% - 32px) !important;max-width:488px;margin:0 16px}' +
    '.actions .action-btn{width:auto !important;min-height:118px;padding:14px !important;gap:14px !important;align-items:flex-start !important;text-align:left;' +
      'border-radius:16px !important;background:linear-gradient(180deg,var(--surf),var(--bg)) !important;border:1px solid var(--bord) !important}' +
    '.actions .action-btn::before{display:none !important}' +
    '.actions .action-btn:hover{transform:none !important;border-color:var(--acc) !important}' +
    '.actions .action-icon{width:38px;height:38px;border-radius:11px;background:var(--acc2);color:var(--acc);display:grid;place-items:center;font-size:0 !important;filter:none !important}' +
    '.actions .action-icon svg{width:20px;height:20px}' +
    '.actions .action-title{font-size:15.5px !important;font-weight:700 !important}' +
    '.actions .action-sub{display:block !important;font-size:12px !important;color:#8da0bf !important;margin-top:2px}' +
    '.admin-row{margin:20px 16px 0 !important;width:calc(100% - 32px) !important}';
  document.head.appendChild(css);

  /* ---------- pictograme (în locul emoji) ---------- */
  var P = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  var ICONS = {
    'fisalucru.html': '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/>',
    'salariu.html': '<rect x="3.5" y="6" width="17" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
    'intarzieri.html': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    'fisapontaj.html': '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.5h16M8.5 3.5v3M15.5 3.5v3M9 14.5l2 2 4-4.5"/>',
    'bani.html': '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M12 9v6M9.8 10.5c.5-.8 1.4-1 2.2-1s1.7.3 2.2 1M14.2 13.5c-.5.8-1.4 1-2.2 1s-1.7-.3-2.2-1"/>',
    'cs2.html': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>'
  };

  function sceneSvg(){
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 350 236" preserveAspectRatio="xMidYMid slice"><defs>' +
      '<linearGradient id="edsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a16"/><stop offset=".55" stop-color="#0f2547"/><stop offset="1" stop-color="#1b4378"/></linearGradient>' +
      '<radialGradient id="edglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7fb2ff" stop-opacity=".55"/><stop offset="1" stop-color="#7fb2ff" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="edgr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1a31"/><stop offset="1" stop-color="#0a1220"/></linearGradient>' +
      '<linearGradient id="edfade" x1="0" y1="0" x2="0" y2="1"><stop offset=".62" stop-color="#0a1220" stop-opacity="0"/><stop offset="1" stop-color="#0a1220"/></linearGradient>' +
      '<radialGradient id="edred" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff4a58" stop-opacity=".9"/><stop offset="1" stop-color="#ff4a58" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="350" height="236" fill="url(#edsky)"/>' +
      '<g fill="#cfe0ff" opacity=".7"><circle cx="40" cy="30" r=".9"/><circle cx="92" cy="18" r=".7"/><circle cx="150" cy="40" r=".8"/><circle cx="238" cy="24" r=".9"/><circle cx="300" cy="46" r=".7"/><circle cx="318" cy="16" r=".8"/><circle cx="64" cy="62" r=".6"/></g>' +
      '<ellipse cx="175" cy="126" rx="150" ry="34" fill="url(#edglow)"/>' +
      '<path d="M0 126 L60 118 L110 123 L175 116 L240 122 L300 117 L350 124 V236 H0Z" fill="#071022"/>' +
      '<rect y="126" width="350" height="110" fill="url(#edgr)"/>';
    var sl = '', i, t, y, k, xl, xr;
    for (i = 1; i <= 14; i++){
      t = Math.pow(i / 14, 1.9); y = 128 + t * 108; k = (y - 128) / 108;
      xl = 175 - (93 * k + 3); xr = 175 + (93 * k + 3);
      sl += '<line x1="' + (xl - 14 * k - 2).toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + (xr + 14 * k + 2).toFixed(1) + '" y2="' + y.toFixed(1) +
        '" stroke="#2a4670" stroke-linecap="round" stroke-width="' + (0.6 + 2.4 * k).toFixed(1) + '" opacity="' + (0.35 + 0.5 * k).toFixed(2) + '"/>';
    }
    return svg + sl +
      '<path d="M82 236 L172 128 M268 236 L178 128" stroke="#8fb4ea" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".85"/>' +
      '<g stroke="#0a1730" stroke-width="2.5"><path d="M286 140 V80"/><path d="M60 138 V94"/></g><path d="M286 84 H236 M60 98 H118" stroke="#0a1730" stroke-width="2"/>' +
      '<circle cx="236" cy="84" r="14" fill="url(#edred)"/><circle cx="236" cy="84" r="3" fill="#ff6b76"/>' +
      '<circle cx="118" cy="98" r="12" fill="#34d399" opacity=".2"/><circle cx="118" cy="98" r="2.6" fill="#5eead4"/>' +
      '<rect width="350" height="236" fill="url(#edfade)"/></svg>';
  }

  /* ---------- bannerul (doar pe prima pagină) ---------- */
  function banner(){
    var main = document.getElementById('main');
    if (!main || document.querySelector('.ed-ban')) return;
    var svg = sceneSvg();
    var ban = document.createElement('div'); ban.className = 'ed-ban'; ban.innerHTML = svg;
    var tt = document.createElement('div'); tt.className = 'ed-tt'; ban.appendChild(tt);
    var logo = main.querySelector('.logo'); if (logo) tt.appendChild(logo);
    var hi = document.createElement('div'); hi.className = 'ed-hi'; tt.appendChild(hi);
    main.insertBefore(ban, main.firstChild);

    function first(){
      try {
        var mm = JSON.parse(localStorage.getItem('emx_member') || 'null');
        if (!mm || !mm.n) return '';
        if (mm.pn) return String(mm.pn).split(' ')[0];
        var p = String(mm.n).split(' ');
        return p.length > 1 ? p[1] : p[0];
      } catch(e){ return ''; }
    }
    function hello(){
      var h = new Date().getHours(), g = h >= 5 && h < 11 ? 'Bună dimineața' : h >= 11 && h < 18 ? 'Bună ziua' : 'Bună seara';
      var n = first(); hi.textContent = n ? g + ', ' + n : g;
    }
    hello(); setInterval(hello, 5000);

    Array.prototype.forEach.call(main.querySelectorAll('.action-btn'), function(a){
      var ic = a.querySelector('.action-icon'), d = ICONS[(a.getAttribute('href') || '').split('?')[0]];
      if (ic && d) ic.innerHTML = '<svg viewBox="0 0 24 24" ' + P + '>' + d + '</svg>';
    });
  }


  /* ---------- bannerul pe celelalte pagini: antetul existent primește aceeași scenă ---------- */
  function subBanner(){
    if (document.getElementById('main')) return;
    var logo = document.querySelector('.emx-logo,.logo');
    if (!logo) return;
    var head = logo.closest('.board,.hdr,header.banner') || logo.parentNode;
    if (!head || head === document.body || head.classList.contains('ed-head')) return;
    head.classList.add('ed-head');
    head.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(sceneSvg()) + '")';
  }

  function ready(){ banner(); subBanner(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
