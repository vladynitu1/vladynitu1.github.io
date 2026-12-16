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

