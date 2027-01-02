/* ===== Teme site: Clasic / Iarnă / Crăciun / Ziua României / Paște / Anul Nou =====
   Se încarcă în <head> pe fiecare pagină. Setarea e salvată în data/theme.json și se aplică tuturor vizitatorilor.
   Două moduri:  manual  → tema aleasă de admin;
                 auto    → programare pe date: de la 00:00 (ora României) în ziua indicată se aplică tema respectivă,
                           până la următoarea dată din listă. Înainte de prima dată rămâne tema de bază.
   Format data/theme.json: {"theme":"clasic","mode":"auto","schedule":[{"date":"2026-12-01","theme":"craciun"},...],"updated":"..."}
   Culorile de stare (verde/roșu/galben) nu se schimbă. */
(function(){
  'use strict';

  /* ---------- gardă admin ----------
     Interfața de admin se deblochează doar cu un token GitHub al contului
     vladynitu1, cu drept de scriere pe repo-ul site-ului. Un token al altcuiva
     (sau unul invalid) e scos din localStorage înainte să ruleze scripturile
     paginii, ca să nu deblocheze butoanele de admin. Verificarea reușită e
     ținută minte 7 zile (legată de token printr-un hash), apoi se reverifică
     în fundal. Protecția reală a datelor rămâne GitHub: scrierile în repo
     sunt refuzate oricum pentru tokenurile fără drepturi. */
  var ADMIN_OWNER = 'vladynitu1';
  var ADMIN_REPO = 'vladynitu1.github.io';
  var ADMIN_TOKEN_KEYS = ['emx_gh_token', 'gh_token', 'gh_token_am'];
  var ADMIN_MARK_KEY = 'emx_admin_verified_v1';
  var ADMIN_MARK_TTL = 7 * 24 * 3600 * 1000;

  function adminHash(s){
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++){
      var ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
  }
  function adminMarks(){
    try { return JSON.parse(localStorage.getItem(ADMIN_MARK_KEY) || '{}') || {}; } catch(e){ return {}; }
  }
  function adminMark(tok){
    try {
      var m = adminMarks(); m[adminHash(tok)] = Date.now();
      localStorage.setItem(ADMIN_MARK_KEY, JSON.stringify(m));
    } catch(e){}
  }
  function adminUnmark(tok){
    try {
      var m = adminMarks(); delete m[adminHash(tok)];
      localStorage.setItem(ADMIN_MARK_KEY, JSON.stringify(m));
    } catch(e){}
  }
  /* true = tokenul e al adminului; false = respins sigur; null = nu s-a putut
     verifica acum (rețea / GitHub indisponibil / limită de cereri). */
  async function verifyAdminToken(tok){
    if (!tok) return false;
    var h = { 'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json' };
    try {
      var u = await fetch('https://api.github.com/user', { headers: h, cache: 'no-store' });
      if (u.status === 401) return false;
      if (!u.ok) return null;
      var user = await u.json();
      if (!user || String(user.login || '').toLowerCase() !== ADMIN_OWNER) return false;
      var r = await fetch('https://api.github.com/repos/' + ADMIN_OWNER + '/' + ADMIN_REPO, { headers: h, cache: 'no-store' });
      if (r.status === 401 || r.status === 404) return false;
      if (!r.ok) return null;
      var repo = await r.json();
      if (repo && repo.permissions && repo.permissions.push === false) return false;
      return true;
    } catch(e){ return null; }
  }
  window.EMXVerifyAdminToken = verifyAdminToken;
  window.EMXMarkAdminVerified = adminMark;

  (function adminGuard(){
    var entries = [];
    try {
      ADMIN_TOKEN_KEYS.forEach(function(k){
        var v = localStorage.getItem(k);
        if (v) entries.push({ key: k, tok: v });
      });
    } catch(e){ return; }
    if (!entries.length) return;
    var marks = adminMarks(), now = Date.now();
    var stale = {}, unknown = {};
    entries.forEach(function(en){
      var t = marks[adminHash(en.tok)];
      if (t && now - t < ADMIN_MARK_TTL) return;
      if (t) stale[en.tok] = true;
      else unknown[en.tok] = true;
    });
    /* Token fără verificare anterioară: scos imediat, înainte de scripturile
       paginii. Dacă se dovedește valid, e pus înapoi și pagina se reîncarcă. */
    var held = entries.filter(function(en){ return unknown[en.tok]; });
    held.forEach(function(en){ try { localStorage.removeItem(en.key); } catch(e){} });

    var toCheck = {};
    Object.keys(unknown).forEach(function(t){ toCheck[t] = 'held'; });
    Object.keys(stale).forEach(function(t){ if (!toCheck[t]) toCheck[t] = 'stale'; });
    Object.keys(toCheck).forEach(function(tok){
      verifyAdminToken(tok).then(function(ok){
        if (ok === true){
          adminMark(tok);
          if (toCheck[tok] === 'held'){
            held.filter(function(en){ return en.tok === tok; })
                .forEach(function(en){ try { localStorage.setItem(en.key, tok); } catch(e){} });
            location.reload();
          }
        } else if (ok === false){
          adminUnmark(tok);
          var removed = false;
          entries.filter(function(en){ return en.tok === tok; }).forEach(function(en){
            try {
              if (localStorage.getItem(en.key) === tok){ localStorage.removeItem(en.key); removed = true; }
            } catch(e){}
          });
          if (removed && toCheck[tok] === 'stale') location.reload();
        } else if (toCheck[tok] === 'held'){
          /* Nu s-a putut verifica (offline etc.): tokenul rămâne, dar pagina
             asta rămâne fără admin; verificarea se reia la următoarea încărcare. */
          held.filter(function(en){ return en.tok === tok; })
              .forEach(function(en){ try { localStorage.setItem(en.key, tok); } catch(e){} });
        }
      });
    });
  })();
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


/* ===== Completări (nume recomandate din membri, buton „Resetează numele”, cărtonaș nou, Preia din fișă) =====
   Totul e în acest fișier; nu mai trebuie înlocuite alte fișiere. */
(function(){
  'use strict';
  if (window.__emxExtra) return; window.__emxExtra = 1;
  var DB = 'https://vlad-79c7d-default-rtdb.firebaseio.com';
  var oF = window.fetch;

  /* (colegii înregistrați la „nume recomandate” sunt încărcați acum direct de nume-auto.js; fără fișe false în index.json) */

  /* ---- 2. „Resetează numele” (merge cu status.js vechi sau nou) ---- */
  function nameKey(n){
    var t = String(n||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean).sort();
    return 'n_' + t.join('_');
  }
  function rd(k){ try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch(e){ return null; } }
  window.__emxReset = function(){
    if (window.EMXMember && window.EMXMember.reset) return window.EMXMember.reset();
    var m = null; try { m = JSON.parse(rd('emx_member') || 'null'); } catch(e){}
    if (!m || !m.n) { location.reload(); return; }
    if (!confirm('Resetezi numele „' + m.n + '”? Ți se va cere din nou numele și prenumele.')) return;
    var key = nameKey(m.n), id = rd('st_id'), done = [];
    function api(p, o){ return oF.call(window, DB + p + '.json', o).then(function(r){ return r.ok ? r.json() : null; }); }
    done.push(api('/members/' + key + '/d').then(function(d){
      if (!d || !id || !d[id]) return;
      if (Object.keys(d).length <= 1) return Promise.all([ api('/members/' + key, { method: 'DELETE' }), api('/presence/' + key, { method: 'DELETE' }) ]);
      return api('/members/' + key + '/d/' + id, { method: 'DELETE' });
    }).catch(function(){}));
    var fin = function(){
      ['emx_member','st_reg','pontaj_nume'].forEach(function(k){ try { localStorage.removeItem(k); } catch(e){} try { sessionStorage.removeItem(k); } catch(e){} });
      location.reload();
    };
    Promise.all(done).then(fin, fin);
    setTimeout(fin, 4000);
  };
})();


/* ===== Pe fiecare pagină, după încărcare: cărtonaș nou (index) și Preia din fișă (fisapontaj) ===== */
(function(){
  'use strict';
  if (window.__emxExtra2) return; window.__emxExtra2 = 1;
  var FIS = "function splitBlocksStructured(rows){\n  const blocks = [];\n  let current = null;\n\n  function isHeaderRow(items){\n    const strs = items.map(i=>i.str);\n    const nrZile = strs.filter(s=>/^\\d{1,2}$/.test(s)).length;\n    if(nrZile < 15) return false;\n    if(strs.includes('Data')) return true;\n    // Unele persoane nu au „Data” în antet, ci „CO inceput luna NN” în aceeași celulă:\n    // fără asta, persoana respectivă se lipea de blocul celei de dinainte (nume + trenuri amestecate).\n    return strs.some(s => /inceput/i.test(s)) && strs.some(s => /^luna$/i.test(s) || /inceput.*luna/i.test(s));\n  }\n  function isTimeRow(items){\n    const timeLike = items.filter(i=>/^\\d{1,2}:\\d{2}$/.test(i.str) || /^\\d::\\d{2}$/.test(i.str)).length;\n    return items.length > 0 && (timeLike / items.length) > 0.5;\n  }\n  function isCoStartRow(items){\n  const strs = items.map(i=>i.str);\n  return (strs.includes('inceput') && strs.includes('luna')) ||\n    strs.some(s => /inceput/i.test(s) && /luna/i.test(s));\n}\n\n  let sectRole = '';\n  rows.forEach(row=>{\n    const rowTxt = row.items.map(i=>i.str).join(' ');\n    if(/PROGRAM/i.test(rowTxt)){\n      if(/VANZATORI\\s*BILETE\\s*II|VÂNZĂTORI\\s*BILETE\\s*II/i.test(rowTxt)) sectRole = 'Vânzător bilete II';\n      else if(/VÂNZĂTORI\\s*I\\b|VANZATORI\\s*I\\b/i.test(rowTxt)) sectRole = 'Vânzător bilete I';\n      else if(/[SȘ]EFI/i.test(rowTxt)) sectRole = 'Șef tren';\n      else if(/MECANICI/i.test(rowTxt)) sectRole = 'Mecanic';\n    }\n    if(isHeaderRow(row.items)){\n      if(current) blocks.push(current);\n      let dayTokens = row.items.filter(i=>/^\\d{1,2}$/.test(i.str))\n        .map(i=>({ x: i.x, w: i.w, str: i.str, day: parseInt(i.str, 10) }))\n        .filter(i=>i.day >= 1 && i.day <= 31);\n      // antetul „CO inceput luna 18” are un număr în plus în stânga zilei 1: îl scoatem din coloanele zilelor\n      { const i1 = dayTokens.findIndex((t,k)=>t.day===1 && dayTokens[k+1] && dayTokens[k+1].day===2);\n        if(i1 > 0) dayTokens = dayTokens.slice(i1); }\n      current = { headerRow: row, dayTokens, codeRows: [], allRows: [], sectRole };\n    } else if(current){\n      current.allRows.push(row);\n      if(!isTimeRow(row.items) && !isCoStartRow(row.items)){\n        current.codeRows.push(row);\n      }\n    }\n  });\n  if(current) blocks.push(current);\n\n  return blocks.map((b, idx)=>{\n    const colX = b.dayTokens.map(t=>t.x + (t.w||0)/2);\n    const colDay = b.dayTokens.map(t=>t.day);\n    const n = colX.length;\n    let gap = n > 1 ? (colX[n-1] - colX[0]) / (n-1) : 20;\n\n    const dayCodes = {};\n    for(let d=1; d<=31; d++) dayCodes[d] = [];\n\n    const allText = rowsToText(b.allRows);\n    const NON_NAME = new Set(['efect','Serv','Prenume','Nume','Data','ore','Total','crt','Nr','Sc','ASC','Reg','Reg.','Auto','Festive','Mecanic','Sef','tren','bilete','V','CO','L','ITS','SSM','SU','TL','CM','VPP','SMM','Ore','serv','prestat','noapte','CS','inceput','luna']);\n    function isAllCapsCode(t){\n      const letters = t.replace(/[^a-zA-ZăâîșțĂÂÎȘȚ]/g, '');\n      return letters.length > 0 && letters.length <= 2 && letters === letters.toUpperCase();\n    }\n    function isLabelToken(t){\n      if(NON_NAME.has(t)) return true;\n      if(isAllCapsCode(t)) return true;\n      const words = t.split(/\\s+/).filter(Boolean);\n      return words.length > 0 && words.every(w => NON_NAME.has(w) || isAllCapsCode(w));\n    }\n    function firstNameToken(tokens){\n      for(const t of tokens){\n        if(/\\d/.test(t)) continue;\n        if(isLabelToken(t)) continue;\n        if(t.length < 2) continue;\n        return t;\n      }\n      return '';\n    }\n    const nameColMaxX = (n > 1 && colX.length) ? (colX[0] - gap * 0.6) : 115;\n    function isNameFragment(t){\n      if(!t) return false;\n      if(/\\d/.test(t)) return false;\n      const words = t.split(/\\s+/).filter(Boolean);\n      if(words.length > 0 && words.every(w => NON_NAME.has(w) || /^efect?$/i.test(w))) return false; // \"Serv efec\" (fără t) apare la capăt de pagină\n      if(/^(Ore|CO)\\b/i.test(t)) return false; // etichete „Ore serv prestat”, „Ore de noapte”, „CO inceput luna” lipite de nume\n      if(/Interregional|Călători|SRL|Brasov|Brașov|Bucuresti|București|Cluj/i.test(t)) return false; // antet de pagină lipit de nume (ex. SC Interregional Călători SRL PL Brasov)\n      const letters = t.replace(/[^a-zA-ZăâîșțĂÂÎȘȚ]/g, '');\n      return letters.length >= 1;\n    }\n    let roleRowIdx = b.allRows.length;\n    for(let i=0;i<b.allRows.length;i++){\n      const rowText = b.allRows[i].items.map(it=>it.str).join(' ');\n      const isRoleRow = /Sef\\s*tren/i.test(rowText) || /Mecanic/i.test(rowText) || /bilete/i.test(rowText);\n      if(isRoleRow){ roleRowIdx = i; break; }\n    }\n    let festiveRowIdx = -1;\n    for(let i=0;i<roleRowIdx;i++){\n      if(b.allRows[i].items.some(it=>it.str === 'Festive')){ festiveRowIdx = i; break; }\n    }\n    const surnameFrags = [], firstnameFrags = [], nameRows = [];\n    for(let i=0;i<roleRowIdx;i++){\n      const frags = b.allRows[i].items.filter(it=>it.x < nameColMaxX).map(it=>it.str).filter(isNameFragment);\n      if(frags.length === 0) continue;\n      nameRows.push({ i, n: frags.length });\n      if(festiveRowIdx === -1 || i <= festiveRowIdx) surnameFrags.push(...frags);\n      else firstnameFrags.push(...frags);\n    }\n    // Variantă de fișă în care PRENUMELE e chiar pe rândul „Festive” și nu mai urmează nimic după el\n    // (ex. PARASCHIV / DENISA): rândul acela e prenumele, nu continuarea numelui de familie.\n    if(firstnameFrags.length === 0 && festiveRowIdx !== -1 && nameRows.length >= 2 && nameRows[nameRows.length-1].i === festiveRowIdx){\n      firstnameFrags.push(...surnameFrags.splice(surnameFrags.length - nameRows[nameRows.length-1].n));\n    }\n\n    // Numele e pe rânduri de sub „Festive” (nimic înainte): primul rând e numele de familie, restul prenumele\n    // (ex. TUDOR / DUMITRU), altfel ieșeau lipite: „TUDORDUMITRU”.\n    if(surnameFrags.length === 0 && firstnameFrags.length > 0 && nameRows.length >= 2){\n      surnameFrags.push(...firstnameFrags.splice(0, nameRows[0].n));\n    }\n    // Fragmentele lungi întregi (cuvinte complete) se unesc cu spațiu (ex. GABRIEL + SORIN),\n    // cele scurte sunt continuarea cuvântului rupt pe linie și se lipesc (ex. RADUL + ESCU).\n    function joinFrags(frags){\n      let out = '';\n      frags.forEach(f=>{\n        if(!out) out = f;\n        else if(f.length >= 4 && out.split(' ').pop().length >= 3) out += ' ' + f;\n        else out += f;\n      });\n      return out;\n    }\n    const surname = joinFrags(surnameFrags);\n    const firstname = joinFrags(firstnameFrags);\n    const name = (surname || firstname) ? (surname + ' ' + firstname).trim() : ('Bloc ' + (idx+1) + ' (nume neidentificat)');\n\n    let role = b.sectRole || 'Necunoscut';\n    if(/Sef\\s*tren/i.test(allText)) role = 'Șef tren';\n    else if(/V\\s*bilete\\s*II/i.test(allText)) role = 'Vânzător bilete II';\n    else if(/V\\s*bilete\\s*I\\b/i.test(allText)) role = 'Vânzător bilete I';\n    else if(/Mecanic/i.test(allText)) role = 'Mecanic';\n\n    const excludeTokens = new Set([surname, firstname, ...surnameFrags, ...firstnameFrags, 'Festive'].filter(Boolean));\n\n    if(n > 1){\n      const maxGapAllowed = gap * 0.75;\n      b.codeRows.forEach(row=>{\n        row.items.forEach(item=>{\n          if(excludeTokens.has(item.str)) return;\n          const x = item.x + (item.w||0)/2;\n          let bestDay = -1, bestDist = Infinity;\n          for(let k=0;k<n;k++){\n            const dist = Math.abs(x - colX[k]);\n            if(dist < bestDist){ bestDist = dist; bestDay = colDay[k]; }\n          }\n          if(bestDay === -1 || bestDist > maxGapAllowed) return;\n          dayCodes[bestDay].push(item.str);\n        });\n      });\n    }\n\n    return { id: idx, name, role, dayCodes, days: colDay.slice(), text: allText };\n  }).filter(b => b.text.trim().length > 0);\n}\nfunction solveCells(cells,n){\n  const keys=Object.keys(TN).map(k=>({k:/^\\d+$/.test(k)?+k:k,fl:flatOf(TN[k]),zl:((TN[k].segmente||[]).some(g=>p2m(g.prez)>=0&&p2m(g.iesire)>=0)?calcTurnusAuto(TN[k].segmente).zile+1:3)})).filter(x=>x.fl.length).sort((x,y)=>y.fl.length-x.fl.length); // +1: trenurile din fișă pot fi scrise pe ziua următoare (ex. T7 16535 pe 13 și 14)\n  function plans(rem,d,fl,zl,loose,cb){\n    let stop=false;\n    (function go(o,left,used){\n      if(stop)return;\n      if(!left.length){if(cb(used,false))stop=true;return}\n      if(loose&&used.length){\n        const startHasFirst=used[0].take.some(i=>rem[used[0].day][i]===fl[0]);\n        if(startHasFirst){\n          // tolerant: în fișă pot lipsi trenurile 2xxxxx (ex. 216575) sau ultima parte a turnusului, dacă ziua următoare e fără trenuri (L, sfârșit de lună)\n          if(left.every(x=>/^2\\d{5}$/.test(x))){if(cb(used,true))stop=true;return}\n          if(d+o-1>=n&&used[0].day>=n-1){if(cb(used,2))stop=true;return} // turnusul începe în ultima zi, restul e în luna următoare (T5 pe 31 ian, T2 pe 30-31)\n          if(o<zl&&(d+o>n||!rem[d+o].length)){if(cb(used,true))stop=true;return}\n          // tolerant: ultima parte a turnusului cade în ziua următoare, care are deja alt turnus (ex. T4 pe 12, 216531 pe 13)\n          // NU dacă ziua următoare conține trenurile rămase — atunci e același turnus continuat (ex. T7 pe 13+14), nu unul nou.\n          if(o===zl-1&&left.length<=2&&!(rem[d+o]&&left.some(x=>rem[d+o].includes(x)))){if(cb(used,true))stop=true;return}\n        }\n      }\n      if(o>=zl)return;const day=d+o;if(day>n)return;\n      const c=rem[day],m=c.length;\n      // ziua de start trebuie să conțină primul tren al turnusului (altfel e coada altui turnus, ex. 16535 pe 14 = T7 din 13)\n      if(o===0&&!c.includes(fl[0])&&!(day>=n-1&&fl.some(x=>c.includes(x))))return; // la sfârșit de lună turnusul poate începe cu trenurile din ziua a doua (T2 pe 31: 216587...)\n      // trenurile se iau în ordine, fără săriri: ziua următoare ia următoarele trenuri din turnus, nu unele mai târzii\n      // (altfel T7 pe 13 lua 16535+216512+16532+216532 de pe 14 și lăsa 16535 de pe 14 ca turnus nou)\n      const pref=[];const cUsed=new Set();let skipped=0;\n      for(let xi=0;xi<left.length;xi++){const x=left[xi];const ix=c.findIndex((v,i)=>v===x&&!cUsed.has(i));\n        if(ix<0){if(o===0&&day>=n-1&&!pref.length){skipped++;continue}break}\n        cUsed.add(ix);pref.push(ix)}\n      for(let takeN=pref.length;takeN>=1;takeN--){\n        const lf=left.slice(skipped+takeN);\n        go(o+1,lf,used.concat([{day,take:pref.slice(0,takeN)}]));\n        if(stop)return;\n      }\n      if(o>0&&o<zl-1)go(o+1,left,used); // ziua fără trenuri din turnus (L între segmente)\n    })(0,fl,[]);\n    return stop;\n  }\n  function run(loose){\n    const rem=[];for(let d=1;d<=n;d++)rem[d]=cells[d].slice();\n    const res=[],unid=[];let nodes=0,best=null;\n    function dfs(d,sk){\n      if(++nodes>80000||(best&&sk>=best.sk))return false;\n      while(d<=n&&!rem[d].length)d++;\n      if(d>n){if(!best||sk<best.sk)best={sk,res:res.slice(),unid:unid.slice()};return sk===0}\n      for(const lz of (loose?[false,true]:[false]))for(const t of keys){\n        const f=plans(rem,d,t.fl,t.zl,lz,(used,lo)=>{\n          const saved=used.map(u=>[u.day,rem[u.day]]);\n          used.forEach(u=>{rem[u.day]=rem[u.day].filter((_,i)=>!u.take.includes(i))});\n          res.push({d,k:t.k,loose:lo});\n          // planurile tolerante costă mult: altfel T7 pe 13 (doar 16535) + T7 pe 14 bate T7 întreg pe 13+14 cu 16535 rămas neidentificat\n          if(dfs(d,sk+(lo===2?0:lo?5:0)))return true;\n          res.pop();saved.forEach(x=>rem[x[0]]=x[1]);return false;\n        });\n        if(f)return true;\n      }\n      const sv=rem[d];unid.push(d+' ('+sv.join(' ')+')');rem[d]=[];\n      const r=dfs(d,sk+sv.length);unid.pop();rem[d]=sv;return r;\n    }\n    dfs(1,0);\n    return best||{res:[],unid:['toate zilele']};\n  }\n  const strict=run(false);\n  if(!strict.unid.length)return strict;\n  const lax=run(true);\n  return(lax.unid.length<strict.unid.length||lax.res.length>strict.res.length)?lax:strict;\n}\nfunction importBlock(b,luna,restore){\n  const m=luna-1,n=new Date(curYear,luna,0).getDate(),cells={};\n  if(m===0&&typeof derivePrevYearJan1==='function')derivePrevYearJan1();\n  for(let d=1;d<=n;d++)cells[d]=trainsOf(b.dayCodes[d]);\n  const keep1=(()=>{const o=gd(m,1);return !o.src&&(o.tn||o.ol||o.prez||(o.overflow&&/continuare/.test(o.note||'')))})();\n  if(keep1)cells[1]=[];\n  const manual={};const isNituDec=curYear===2026&&luna===12&&/nitu/.test(normS(b.name||''))&&/ionut/.test(normS(b.name||''));\n  if(isNituDec)for(let d=1;d<=12;d++){const o=gd(m,d);if(!o.src&&(o.tn||o.ol||o.prez))manual[d]=1}\n  Object.keys(manual).forEach(d=>cells[d]=[]);\n  // Luna se rescrie complet din fișă, chiar dacă erau date vechi puse (excepție: zilele manuale protejate mai sus).\n  for(let d=1;d<=n;d++){if(d===1&&keep1)continue;if(manual[d])continue;const o=gd(m,d);db[m][d]=blankDay();db[m][d].supp=o.supp}\n  const sol=solveCells(cells,n),by={},loose={};\n  sol.res.forEach(r=>{(by[r.d]=by[r.d]||[]).push(r.k);if(r.loose)loose[r.d]=1});\n  let ok=0;\n  Object.keys(by).forEach(d=>{\n    if(manual[d])return;\n    const ks=by[d].sort((x,y)=>x-y),dd=gd(m,+d);\n    dd.src=ks.map(lbl).join('+');dd.snap=snapOf(ks,[curYear,m]);clearSupp(m,+d);ok+=ks.length;\n  });\n  for(let d=1;d<=n;d++){\n    if(manual[d])continue;\n    if(cells[d].length)continue;\n    const dd=gd(m,d),codes=(b.dayCodes[d]||[]).map(t=>t.toUpperCase());\n    const hit=codes.find(c=>/^[A-Z]{1,6}$/.test(c)&&TN[c]&&TN[c].segmente&&TN[c].segmente.length);\n    if(hit&&!dd.src){dd.src=hit;dd.snap=snapOf([hit],[curYear,m]);clearSupp(m,d);ok++;by[d]=[hit];continue}\n    if(!dd.src){if(codes.includes('CO')){dd.src='CO';dd.snap={CO:{segmente:[{prez:'08:00',iesire:'16:00'}],note:'Concediu'}};clearSupp(m,d);ok++;by[d]=['CO']}else if(false)dd.note='Concediu';else if(codes.includes('CM'))dd.note='CM';else if(codes.includes('TL'))dd.note='TL'}\n  }\n  if(restore)restore();\n  curM=m;recalcAll();if(m===0&&typeof derivePrevYearJan1==='function')derivePrevYearJan1();save();renderTabs();renderTable();\n  const lines=[];\n  for(let d=1;d<=n;d++)if(cells[d].length||(by[d]&&by[d].some(k=>typeof k==='string')))lines.push(String(d).padStart(2,'0')+': '+(cells[d].length?cells[d].join(' '):'cod')+' → '+(by[d]?by[d].map(lbl).join('+')+(loose[d]?' ≈':''):'(continuare / neidentificat)'));\n  return{ok,neid:sol.unid,lines,nLoose:Object.keys(loose).length};\n}\nasync function openPreia(){\n  document.getElementById('preiaLuna').value=curM+1;\n  let nm='';try{nm=memberNameP()||localStorage.getItem('pontaj_nume')||(JSON.parse(localStorage.getItem('pontaj_names')||'[]')[0])||''}catch(e){}\n  document.getElementById('preiaNume').value=nm;\n  document.getElementById('preiaOverlay').classList.add('open');\n  document.getElementById('preiaDocs').textContent='Se încarcă...';\n  const re0=document.getElementById('preiaRol');if(re0)re0.textContent='Rolul (mecanic / șef tren / vânzător bilete) se alege automat după numele tău din fișă.';\n  const [a,b]=await Promise.all([ghRaw('data/mecanici/index.json'),ghRaw('data/conductori/index.json')]);\n  PREIA_DOCS=[];\n  (Array.isArray(a)?a:[]).forEach(d=>PREIA_DOCS.push(Object.assign({},d,{_cat:'mecanici'})));\n  (Array.isArray(b)?b:[]).forEach(d=>PREIA_DOCS.push(Object.assign({},d,{_cat:'conductori'})));\n  fillPreiaLuni();\n}\nfunction mergePersonP(list){\n  const out=[],groups={},order=[];\n  list.forEach(t=>{\n    const nm=t.b.name||'';\n    if(/^Bloc \\d+/.test(nm)||!Array.isArray(t.b.days)){out.push({pos:order.length,t});order.push(1);return}\n    const tl=toksP(nm).slice().sort();\n    let key=t.doc._cat+'|'+t.b.role+'|'+tl.join(' ');\n    // același om scris mai scurt/lung în fișe diferite („NITU IONUT” / „NITU IONUT VLADUT”): se unesc\n    if(!groups[key]&&tl.length>=2){const pre=t.doc._cat+'|'+t.b.role+'|';Object.keys(groups).forEach(k2=>{\n      if(groups[key]||k2.indexOf(pre)!==0)return;\n      const ol=k2.slice(pre.length).split(' ');if(ol.length<2)return;\n      const sub=(a,b)=>a.every(x=>b.indexOf(x)>=0);\n      if(sub(tl,ol)||sub(ol,tl))key=k2;\n    })}\n    if(!groups[key]){groups[key]={pos:order.length,items:[]};order.push(1)}\n    groups[key].items.push(t);\n  });\n  Object.keys(groups).forEach(k=>{\n    const g=groups[k],its=g.items;\n    if(its.length<2||new Set(its.map(x=>x.doc.id)).size!==its.length){its.forEach(t=>out.push({pos:g.pos,t}));return}\n    its.sort((a,b)=>(new Date(b.doc.uploadedAt)||0)-(new Date(a.doc.uploadedAt)||0)); // cea mai nouă întâi\n    const dayCodes={};\n    for(let d=1;d<=31;d++){dayCodes[d]=[];for(const t of its){if(t.b.days.indexOf(d)>=0){const c=(t.b.dayCodes[d]||[]).slice();if(c.length){dayCodes[d]=c;break}}}}\n    out.push({pos:g.pos,t:{b:Object.assign({},its[0].b,{dayCodes,merged:true}),doc:its[0].doc,docs:its.map(x=>x.doc)}});\n  });\n  out.sort((a,b)=>a.pos-b.pos);\n  return out.map(x=>x.t);\n}\nfunction roleOfBlock(b,doc){\n  const r=String(b&&b.role||'');\n  if(/sef/i.test(normS(r)))return 'sefi';\n  if(/bilete/i.test(normS(r)))return 'vanzatori';\n  if(/mecanic/i.test(normS(r)))return 'mecanici';\n  return doc&&doc._cat==='mecanici'?'mecanici':null;\n}\nasync function preiaNume(name){\n  const luna=parseInt(document.getElementById('preiaLuna').value);\n  const key=parseInt(document.getElementById('preiaLunaFisa').value,10);\n  const docs=docsLoc(key),lbl=EMXLuni.labelOf(key);\n  if(!docs.length){alert('Nu există fișe pentru '+lbl+'!');return}\n  if(!luna||luna<1||luna>12){alert('Luna invalidă!');return}\n  setPreiaStatus('⏳ Caut în '+docs.length+(docs.length===1?' fișă':' fișe')+' din '+lbl+'...','var(--yel)');\n  const q=normS(name).split(' ');\n  const datas=await Promise.all(docs.map(d=>ghRaw('data/'+d._cat+'/'+d.id+'.json').then(x=>({d,x})).catch(()=>({d,x:null}))));\n  const found0=[];let unread=0;\n  datas.forEach(({d,x})=>{\n    if(!x||!x.rows){unread++;return}\n    splitBlocksStructured(x.rows).forEach(b=>found0.push({b,doc:d}));\n  });\n  const found=findPersonP(mergePersonP(findPersonP(found0,name)),name);\n  if(!found.length){setPreiaStatus('❌ Nu găsesc numele \"'+name+'\" în cele '+docs.length+(docs.length===1?' fișă':' fișe')+' din '+lbl+':\\n'+docs.map(d=>'• '+d.filename).join('\\n')+(unread?'\\n⚠ '+unread+' fișe nu au putut fi citite.':''),'var(--red)');return}\n  found.sort((a,b)=>Math.abs(normS(a.b.name).length-normS(name).length)-Math.abs(normS(b.b.name).length-normS(name).length));\n  const c0=found[0].b;\n  const autoRole=roleOfBlock(c0,found[0].doc);\n  if(autoRole&&autoRole!==ROLE)switchScope(autoRole,LOC);\n  const rolEl=document.getElementById('preiaRol');if(rolEl)rolEl.textContent='Rol detectat din fișă: '+ROLES[ROLE];\n  if(!Object.keys(SHAREDS||{}).length)await loadShared();\n  const chosen=pickPreiaSet(c0,found[0].doc.filename,luna);\n  if(IS_ADMIN&&chosen){const loc=chosen.key.includes('|')?chosen.key.split('|')[1]:DEF_LOC;if(normL(loc)!==normL(LOC))switchScope(ROLE,loc)}\n  const saved=TN;\n  if(chosen)TN={...chosen.set};else if(!ghToken)TN={...SHARED};\n  const nUsed=Object.keys(TN).length;\n  if(!nUsed){TN=saved;setPreiaStatus('❌ Nu există turnusuri pentru '+RL()+'. Adaugă-le din ⚙ Turnus-uri sau alege alt rol de mai sus.','var(--red)');return}\n  let r;try{r=importBlock(c0,luna,()=>{TN=saved})}finally{TN=saved}\n  const usedLbl=chosen?ROLES[ROLE]+' · '+(chosen.key.includes('|')?chosen.key.split('|')[1]:DEF_LOC):RL();\n  let msg=`✅ ${c0.name} (${found[0].doc.filename.replace(/\\.pdf$/i,'')}): ${r.ok} turnusuri puse în ${MO[luna-1]} ${curYear}.\\nℹ Turnusuri folosite — ${usedLbl}: ${nUsed} (${ghToken?'ale tale':'publicate de administrator + ale tale; la același cod se folosește al tău'}).`;\n  if(found[0].docs&&found[0].docs.length>1)msg+=`\\nℹ Fișe combinate: ${found[0].docs.map(x=>x.filename.replace(/\\.pdf$/i,'')).join(' + ')} (fiecare zi din fișa cea mai nouă care o conține).`;\n  if(found.length>1)msg+=`\\nℹ Am mai găsit și: ${found.slice(1).map(x=>x.b.name+' ('+x.doc.filename.replace(/\\.pdf$/i,'')+')').join(', ')}`;\n  if(r.nLoose)msg+=`\\n≈ ${r.nLoose} ${r.nLoose===1?'turnus potrivit':'turnusuri potrivite'} aproximativ (în fișă lipsesc unele trenuri) — marcate cu ≈, verifică-le.`;\n  if(unread)msg+=`\\n⚠ ${unread} fișe din lună nu au putut fi citite.`;\n  msg+='\\n\\nCitit din fișă:\\n'+r.lines.join('\\n');\n  if(r.neid.length)msg+=`\\n⚠ Zile fără turnus potrivit (verifică manual): ${r.neid.join(', ')}`;\n  setPreiaStatus(msg);\n}";
  function aziNew(){
    var old = document.getElementById('azi');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var oc = document.getElementById('azi-css'); if (oc && oc.parentNode) oc.parentNode.removeChild(oc);
    if (!document.getElementById('actions')) return;
    try { (function(){ /* ===== Cardul „Azi / Mâine / Poimâine” de pe prima pagină =====
   Arată, pentru numele introdus la prima intrare: trenul, Prezentarea/Remizarea și colegii.
   Logica de calcul e copiată identic din Fișa de lucru (fisalucru.html), ca să dea aceleași rezultate. */
(function(){
  'use strict';
  var GH_OWNER = 'vladynitu1', GH_REPO = 'vladynitu1.github.io', GH_BRANCH = 'main', DATA_DIR = 'data', TOKEN_KEY = 'emx_gh_token';
  var CATS = { conductori:'Conductori', mecanici:'Mecanici' };

  /* ---- citire date: întâi de pe site (fără limită GitHub), apoi API/CDN ---- */
  function getToken(){ try { return localStorage.getItem(TOKEN_KEY) || ''; } catch(e){ return ''; } }
  function encodePath(p){ return p.split('/').map(encodeURIComponent).join('/'); }
  var _jc = {};
  function getJson(path){
    if (_jc[path]) return _jc[path];
    return (_jc[path] = (async function(){
      try {
        var r = await fetch(path + '?t=' + Math.floor(Date.now() / 60000), { cache:'no-cache' });
        if (r.status === 404) return null;
        if (r.ok) { try { return await r.json(); } catch(e){} }
      } catch(e){}
      try {
        var h = { Accept:'application/vnd.github.raw' }, tk = getToken(); if (tk) h.Authorization = 'Bearer ' + tk;
        var a = await fetch('https://api.github.com/repos/' + GH_OWNER + '/' + GH_REPO + '/contents/' + encodePath(path) + '?ref=' + GH_BRANCH, { cache:'no-store', headers:h });
        if (a.status === 404) return null;
        if (a.ok) return JSON.parse(await a.text());
      } catch(e){}
      try {
        var c = await fetch('https://raw.githubusercontent.com/' + GH_OWNER + '/' + GH_REPO + '/' + GH_BRANCH + '/' + path + '?t=' + Date.now(), { cache:'no-store' });
        if (c.ok) return await c.json();
      } catch(e){}
      return null;
    })());
  }

  /* ---- logica din Fișa de lucru (copiată) ---- */
function normalize(s){
  return (s||'').toLowerCase()
    .replace(/[ăâ]/g,'a').replace(/î/g,'i').replace(/ș/g,'s').replace(/ț/g,'t');
}

function rowsToText(rows){
  return rows.map(r => r.items.map(i=>i.str).join(' ')).join('\n');
}

// ---- Split positioned rows into per-employee blocks, with a day->codes map ----

function splitBlocksStructured(rows){
  const blocks = [];
  let current = null;

  function isHeaderRow(items){
    const strs = items.map(i=>i.str);
    const nrZile = strs.filter(s=>/^\d{1,2}$/.test(s)).length;
    if(nrZile < 15) return false;
    if(strs.includes('Data')) return true;
    // Unele persoane nu au „Data” în antet, ci „CO inceput luna NN” în aceeași celulă:
    // fără asta, persoana respectivă se lipea de blocul celei de dinainte (nume + trenuri amestecate).
    return strs.some(s => /inceput/i.test(s)) && strs.some(s => /^luna$/i.test(s) || /inceput.*luna/i.test(s));
  }
  function isTimeRow(items){
    const timeLike = items.filter(i=>/^\d{1,2}:\d{2}$/.test(i.str) || /^\d::\d{2}$/.test(i.str)).length;
    return items.length > 0 && (timeLike / items.length) > 0.5;
  }
  function isCoStartRow(items){
  const strs = items.map(i=>i.str);
  return (strs.includes('inceput') && strs.includes('luna')) ||
    strs.some(s => /inceput/i.test(s) && /luna/i.test(s));
}

  let sectRole = '';
  rows.forEach(row=>{
    const rowTxt = row.items.map(i=>i.str).join(' ');
    if(/PROGRAM/i.test(rowTxt)){
      if(/VANZATORI\s*BILETE\s*II|VÂNZĂTORI\s*BILETE\s*II/i.test(rowTxt)) sectRole = 'Vânzător bilete II';
      else if(/VÂNZĂTORI\s*I\b|VANZATORI\s*I\b/i.test(rowTxt)) sectRole = 'Vânzător bilete I';
      else if(/[SȘ]EFI/i.test(rowTxt)) sectRole = 'Șef tren';
      else if(/MECANICI/i.test(rowTxt)) sectRole = 'Mecanic';
    }
    if(isHeaderRow(row.items)){
      if(current) blocks.push(current);
      let dayTokens = row.items.filter(i=>/^\d{1,2}$/.test(i.str))
        .map(i=>({ x: i.x, w: i.w, str: i.str, day: parseInt(i.str, 10) }))
        .filter(i=>i.day >= 1 && i.day <= 31);
      // antetul „CO inceput luna 18” are un număr în plus în stânga zilei 1: îl scoatem din coloanele zilelor
      { const i1 = dayTokens.findIndex((t,k)=>t.day===1 && dayTokens[k+1] && dayTokens[k+1].day===2);
        if(i1 > 0) dayTokens = dayTokens.slice(i1); }
      current = { headerRow: row, dayTokens, codeRows: [], allRows: [], sectRole };
    } else if(current){
      current.allRows.push(row);
      if(!isTimeRow(row.items) && !isCoStartRow(row.items)){
        current.codeRows.push(row);
      }
    }
  });
  if(current) blocks.push(current);

  return blocks.map((b, idx)=>{
    const colX = b.dayTokens.map(t=>t.x + (t.w||0)/2);
    const colDay = b.dayTokens.map(t=>t.day);
    const n = colX.length;
    let gap = n > 1 ? (colX[n-1] - colX[0]) / (n-1) : 20;

    const dayCodes = {};
    for(let d=1; d<=31; d++) dayCodes[d] = [];

    const allText = rowsToText(b.allRows);
    const NON_NAME = new Set(['efect','Serv','Prenume','Nume','Data','ore','Ore','serv','prestat','noapte','inceput','luna','Total','crt','Nr','Sc','ASC','Reg','Reg.','Auto','Festive','Mecanic','Sef','tren','bilete','V','CO','L','ITS','SSM','SU','TL','CM','VPP','SMM']);
    function isAllCapsCode(t){
      // Codurile SCURTE din grafic (TL, CO, L, CM, R etc.) sunt scrise doar cu MAJUSCULE și au
      // cel mult 2 litere. Codurile mai lungi, tot cu majuscule (SSM, VPP, ASC, ITS, SMM...), sunt
      // cunoscute și adăugate explicit în NON_NAME mai sus, nu mai sunt „ghicite" după lungime.
      // NU mai tratăm orice token 100% majuscul ca fiind cod, indiferent de lungime, pentru că în
      // unele fișiere (ex. Brasov-Bucuresti, Cluj) și NUMELE angajaților sunt scrise integral cu
      // MAJUSCULE (ex. "RADU", "NELUTA", "CHIFOR", "SUCEAVA", "POPA", "TUDORACHE") — un prag de
      // lungime le desparte corect de coduri, pentru că niciun nume real din aceste fișiere nu are
      // 1-2 litere.
      const letters = t.replace(/[^a-zA-ZăâîșțĂÂÎȘȚ]/g, '');
      return letters.length > 0 && letters.length <= 2 && letters === letters.toUpperCase();
    }
    function isLabelToken(t){
      if(NON_NAME.has(t)) return true;
      if(isAllCapsCode(t)) return true;
      const words = t.split(/\s+/).filter(Boolean);
      return words.length > 0 && words.every(w => NON_NAME.has(w) || isAllCapsCode(w));
    }
    function firstNameToken(tokens){
      for(const t of tokens){
        if(/\d/.test(t)) continue;
        if(isLabelToken(t)) continue;
        if(t.length < 2) continue;
        return t;
      }
      return '';
    }
    // Numele lungi (ex. "RADULESCU", "CRISTIAN") depășesc lățimea celulei din PDF și
    // se rup pe o a doua linie fizică ("RADUL" / "ESCU"), care ajunge într-un rând
    // (y-cluster) DIFERIT de restul rândului (codurile zilnice + "Festive"/orele totale).
    // Vechea logică citea un singur rând (cel cu "Festive") și lua doar fragmentul rămas
    // acolo — de-asta ieșeau nume ca "CRISTI" sau "ESCU CRISTI" în loc de "RADULESCU CRISTIAN".
    // Noua logică scanează coloana Nume/Prenume (imediat la stânga zilei 1) pe toate
    // rândurile blocului, de la început până la rândul de rol ("Sef tren"/"Mecanic"/"V bilete"),
    // și reasamblează fragmentele în ordine: tot ce e până la (și inclusiv) rândul cu "Festive"
    // e numele de familie, tot ce urmează e prenumele. Fragmentele se lipesc fără spațiu,
    // pentru că o linie ruptă e continuarea aceluiași cuvânt, nu un cuvânt nou.
    const nameColMaxX = (n > 1 && colX.length) ? (colX[0] - gap * 0.6) : 115;
    function isNameFragment(t){
      if(!t) return false;
      if(/\d/.test(t)) return false;
      // Respinge etichete cunoscute, inclusiv varianta combinată "Serv efect" (eticheta
      // verticală a coloanei apare uneori ca un singur token cu spațiu, alteori ca două
      // separate) — dar NU folosim isAllCapsCode aici, ca să nu respingem un fragment de
      // nume legitim de 2 litere (ex. "AN" din "CRISTIAN").
      const words = t.split(/\s+/).filter(Boolean);
      if(words.length > 0 && words.every(w => NON_NAME.has(w) || /^efect?$/i.test(w))) return false;
      if(/^(Ore|CO)\b/i.test(t)) return false; // "Serv efec" (fără t) apare la capăt de pagină
      const letters = t.replace(/[^a-zA-ZăâîșțĂÂÎȘȚ]/g, '');
      return letters.length >= 1;
    }
    let roleRowIdx = b.allRows.length;
    for(let i=0;i<b.allRows.length;i++){
      // Verificăm textul ÎNTREGULUI rând, nu doar tokenii individuali: în funcție de PDF,
      // "Sef tren" / "V bilete II" pot ieși ca un singur token combinat SAU ca tokeni separați
      // ("Sef" + "tren"), iar o verificare doar pe tokeni exacți ratează varianta combinată.
      const rowText = b.allRows[i].items.map(it=>it.str).join(' ');
      const isRoleRow = /Sef\s*tren/i.test(rowText) || /Mecanic/i.test(rowText) || /bilete/i.test(rowText);
      if(isRoleRow){ roleRowIdx = i; break; }
    }
    let festiveRowIdx = -1;
    for(let i=0;i<roleRowIdx;i++){
      if(b.allRows[i].items.some(it=>it.str === 'Festive')){ festiveRowIdx = i; break; }
    }
    const surnameFrags = [], firstnameFrags = [], nameRows = [];
    for(let i=0;i<roleRowIdx;i++){
      const frags = b.allRows[i].items.filter(it=>it.x < nameColMaxX).map(it=>it.str).filter(isNameFragment);
      if(frags.length === 0) continue;
      nameRows.push({ i, n: frags.length });
      if(festiveRowIdx === -1 || i <= festiveRowIdx) surnameFrags.push(...frags);
      else firstnameFrags.push(...frags);
    }
    // Variantă de fișă în care PRENUMELE e chiar pe rândul „Festive” și nu mai urmează nimic după el
    // (ex. PARASCHIV / DENISA): rândul acela e prenumele, nu continuarea numelui de familie.
    if(firstnameFrags.length === 0 && festiveRowIdx !== -1 && nameRows.length >= 2 && nameRows[nameRows.length-1].i === festiveRowIdx){
      firstnameFrags.push(...surnameFrags.splice(surnameFrags.length - nameRows[nameRows.length-1].n));
    }

    // Numele e pe rânduri de sub „Festive” (nimic înainte): primul rând e numele de familie, restul prenumele
    // (ex. TUDOR / DUMITRU), altfel ieșeau lipite: „TUDORDUMITRU”.
    if(surnameFrags.length === 0 && firstnameFrags.length > 0 && nameRows.length >= 2){
      surnameFrags.push(...firstnameFrags.splice(0, nameRows[0].n));
    }
    // Fragmentele lungi întregi (cuvinte complete) se unesc cu spațiu (ex. GABRIEL + SORIN),
    // cele scurte sunt continuarea cuvântului rupt pe linie și se lipesc (ex. RADUL + ESCU).
    function joinFrags(frags){
      let out = '';
      frags.forEach(f=>{
        if(!out) out = f;
        else if(f.length >= 4 && out.split(' ').pop().length >= 3) out += ' ' + f;
        else out += f;
      });
      return out;
    }
    const surname = joinFrags(surnameFrags);
    const firstname = joinFrags(firstnameFrags);
    const name = (surname || firstname) ? (surname + ' ' + firstname).trim() : ('Bloc ' + (idx+1) + ' (nume neidentificat)');

    let role = b.sectRole || 'Necunoscut';
    if(/Sef\s*tren/i.test(allText)) role = 'Șef tren';
    else if(/V\s*bilete\s*II/i.test(allText)) role = 'Vânzător bilete II';
    else if(/V\s*bilete\s*I\b/i.test(allText)) role = 'Vânzător bilete I';
    else if(/Mecanic/i.test(allText)) role = 'Mecanic';

    const excludeTokens = new Set([surname, firstname, ...surnameFrags, ...firstnameFrags, 'Festive'].filter(Boolean));

    if(n > 1){
      const maxGapAllowed = gap * 0.75;
      b.codeRows.forEach(row=>{
        row.items.forEach(item=>{
          if(excludeTokens.has(item.str)) return;
          const x = item.x + (item.w||0)/2;
          let bestDay = -1, bestDist = Infinity;
          for(let k=0;k<n;k++){
            const dist = Math.abs(x - colX[k]);
            if(dist < bestDist){ bestDist = dist; bestDay = colDay[k]; }
          }
          if(bestDay === -1 || bestDist > maxGapAllowed) return;
          dayCodes[bestDay].push(item.str);
        });
      });
    }

    return { id: idx, name, role, dayCodes, days: colDay.slice(), text: allText };
  }).filter(b => b.text.trim().length > 0);
}

const TRAIN_RE = /^\d{3,6}(\/\d+)?$/;
function normTok(s){ return String(s||'').replace(/\s*\*+\s*$/,'').trim(); }
function roleKey(role){
  if(/mecanic/i.test(role||'')) return 'mecanici';
  if(/[sș]ef\s*tren/i.test(role||'')) return 'sefi';
  if(/bilete/i.test(role||'')) return 'vanzatori';
  return null;
}
function t2m(s){ const r = String(s||'').trim().match(/^(\d{1,3})[:\.](\d{2})$/); return r ? (+r[1])*60 + (+r[2]) : -1; }
function turnusZile(sg){
  let cur=0, end=0, any=false;
  (sg||[]).forEach(s=>{
    const a=t2m(s.prez), b=t2m(s.iesire); if(a<0||b<0) return; any=true;
    let st=a; while(st<cur) st+=1440; let en=b; while(en<=st) en+=1440; cur=en; end=en;
  });
  return any ? Math.max(1, Math.ceil(end/1440)) : 3;
}
// Nota turnusului: grupurile de trenuri (câte un grup pe segment) se despart cu " / "
function turnusDefs(set){
  const defs = [];
  Object.keys(set||{}).forEach(k=>{
    const t = set[k], segs = (t && t.segmente) || [];
    const note = String((t && t.note) || '').replace(/(\d)\/(\d{3,})/g, '$1 / $2');
    const groups = note.split(/\s+\/\s*|\s*\/\s+/).map(g => g.split(/\s+/).map(normTok).filter(x => TRAIN_RE.test(x)));
    const fl = [], segOf = [];
    groups.forEach((g, gi) => g.forEach(c => { fl.push(c.toLowerCase()); segOf.push(gi); }));
    if(!fl.length || !segs.length) return;
    let sg, first, last;
    if(groups.length === segs.length){
      sg = segs.map(x => ({ prez: x.prez, iesire: x.iesire }));
      first = groups.map(() => -1); last = groups.map(() => -1);
      segOf.forEach((gi, fi) => { if(first[gi] < 0) first[gi] = fi; last[gi] = fi; });
    } else {
      // nota nu are tot atâtea grupuri cât segmente: tratăm turnusul ca un tot (prima prezentare / ultima remizare)
      sg = [{ prez: segs[0].prez, iesire: segs[segs.length-1].iesire }];
      for(let i=0;i<segOf.length;i++) segOf[i] = 0;
      first = [0]; last = [fl.length-1];
    }
    const trn = (t.trene || []).slice().sort((a,b)=>(+a.g||0)-(+b.g||0));
    const sch = fl.map((c,fi)=>{ const x = trn[fi]; return (x && String(x.nr||'').trim().toLowerCase()===c && x.sch) ? x.sch : ''; });
    const sch2 = fl.map((c,fi)=>{ const x = trn[fi]; return (x && String(x.nr||'').trim().toLowerCase()===c && x.sch2) ? x.sch2 : ''; });
    const so = fl.map((c,fi)=>{ const x = trn[fi]; return (x && String(x.nr||'').trim().toLowerCase()===c && x.so) ? x.so : ''; });
    defs.push({ k, fl, segOf, sg, first, last, zl: turnusZile(segs), navS: t.navS, navE: t.navE, sch, sch2, so });
  });
  return defs.sort((a,b) => b.fl.length - a.fl.length);
}
// Potrivește trenurile din fiecare zi cu turnusurile (aceeași logică ca "Preia din fișă" din Pontaj):
// trenurile se iau în ordine, ziua de start conține primul tren, planuri tolerante la sfârșit de lună.
function solveTurnusuri(cells, n, defs){
  function plans(rem, d, t, loose, cb){
    let stop = false;
    (function go(o, left, used){
      if(stop) return;
      if(!left.length){ if(cb(used, false)) stop = true; return; }
      if(loose && used.length){
        const startHasFirst = used[0].take.some(x => x.f === 0);
        if(startHasFirst){
          if(o > 0 && left.every(f => /^2\d{5}$/.test(t.fl[f]))){ if(cb(used, true)) stop = true; return; }
          if(o > 0 && d + o - 1 >= n && used[0].day >= n - 1){ var allDay = rem[used[0].day].every(function(c){ return used[0].take.some(function(x){ return x.oi === c.oi; }); }); if(cb(used, allDay ? 2 : true)) stop = true; return; }
          if(o > 0 && o < t.zl + 1 && (d + o > n || !rem[d + o].length)){ if(cb(used, true)) stop = true; return; }
          if(o === t.zl && left.length <= 2 && !(rem[d + o] && left.some(f => rem[d + o].some(c => c.c === t.fl[f])))){ if(cb(used, true)) stop = true; return; }
        }
      }
      if(o >= t.zl + 1) return; const day = d + o; if(day > n) return;
      const c = rem[day];
      if(o === 0 && !c.some(x => x.c === t.fl[0]) && !((day >= n - 1 || day === 1) && t.fl.some(f => c.some(x => x.c === f)))) return;
      const pref = [], cUsed = new Set(); let skipped = 0;
      for(let xi = 0; xi < left.length; xi++){
        const f = left[xi], ix = c.findIndex((x, i) => x.c === t.fl[f] && !cUsed.has(i));
        if(ix < 0){ if(o === 0 && (day >= n - 1 || day === 1) && !pref.length){ skipped++; continue; } break; }
        cUsed.add(ix); pref.push({ i: ix, f: f, oi: c[ix].oi });
      }
      for(let takeN = pref.length; takeN >= 1; takeN--){
        const lf = left.slice(skipped + takeN);
        go(o + 1, lf, used.concat([{ day: day, take: pref.slice(0, takeN) }]));
        if(stop) return;
      }
      if(o > 0 && o < t.zl) go(o + 1, left, used);
    })(0, t.fl.map((_, i) => i), []);
    return stop;
  }
  function run(loose){
    const rem = []; for(let d = 1; d <= n; d++) rem[d] = cells[d].slice();
    const res = [], unid = []; let nodes = 0, best = null;
    function dfs(d, sk){
      if(++nodes > 80000 || (best && sk >= best.sk)) return false;
      while(d <= n && !rem[d].length) d++;
      if(d > n){ if(!best || sk < best.sk) best = { sk: sk, res: res.slice(), unid: unid.slice() }; return sk === 0; }
      for(const lz of (loose ? [false, true] : [false])) for(const t of defs){
        const f = plans(rem, d, t, lz, (used, lo) => {
          const saved = used.map(u => [u.day, rem[u.day]]);
          used.forEach(u => { const ti = u.take.map(x => x.i); rem[u.day] = rem[u.day].filter((_, i) => !ti.includes(i)); });
          res.push({ d: d, k: t.k, used: used });
          if(dfs(d, sk + (lo === 2 ? 0 : lo ? 5 : 0))) return true;
          res.pop(); saved.forEach(x => rem[x[0]] = x[1]); return false;
        });
        if(f) return true;
      }
      const sv = rem[d]; unid.push(d); rem[d] = [];
      const r = dfs(d, sk + sv.length * 10); unid.pop(); rem[d] = sv; return r;
    }
    dfs(1, 0);
    return best || { res: [], unid: [] };
  }
  const strict = run(false);
  if(!strict.unid.length) return strict;
  const lax = run(true);
  var cov = function(s){ var c = 0; s.res.forEach(function(r){ r.used.forEach(function(u){ c += u.take.length; }); }); return c; }; return (cov(lax) > cov(strict) || lax.unid.length < strict.unid.length) ? lax : strict;
}
// ann[zi][indexul tokenului în dayCodes] = { k: turnus, prez?, rem? }

/* ---- Unește aceeași persoană din mai multe fișe ale aceleiași luni (ex. „01-12 Decembrie” + „13-31 Decembrie”) ----
   Fiecare zi se ia din fișa cea mai nouă care o acoperă (coloana zilei există în antet); zilele acoperite doar de fișa
   veche rămân de acolo. Rezultatul e un singur program 1-31 pentru persoană. */
function mergePersonBlocks(list){
  const out = [], groups = {}, order = [];
  list.forEach(t => {
    const nm = t.block.name || '';
    if(/^Bloc \d+/.test(nm) || !Array.isArray(t.block.days)){ out.push({ pos: order.length, t }); order.push(1); return; }
    const tl = normalize(nm).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean).sort();
    let key = t.cat + '|' + t.block.role + '|' + tl.join(' ');
    // același om scris mai scurt/lung în fișe diferite (ex. „NITU IONUT” și „NITU IONUT VLADUT”): se unesc
    if(!groups[key] && tl.length >= 2) Object.keys(groups).forEach(k2 => {
      if(groups[key] || k2.indexOf(t.cat + '|' + t.block.role + '|') !== 0) return;
      const ol = k2.slice((t.cat + '|' + t.block.role + '|').length).split(' ');
      if(ol.length < 2) return;
      const sub = (a, b) => a.every(x => b.indexOf(x) >= 0);
      if(sub(tl, ol) || sub(ol, tl)) key = k2;
    });
    if(!groups[key]){ groups[key] = { pos: order.length, items: [] }; order.push(1); }
    groups[key].items.push(t);
  });
  Object.keys(groups).forEach(k => {
    const g = groups[k], its = g.items;
    const ids = new Set(its.map(x => x.doc.id));
    if(its.length < 2 || ids.size !== its.length){ its.forEach(t => out.push({ pos: g.pos, t })); return; }
    its.sort((a, b) => (new Date(b.doc.uploadedAt) || 0) - (new Date(a.doc.uploadedAt) || 0));   // cea mai nouă întâi
    const dayCodes = {};
    for(let d = 1; d <= 31; d++){
      dayCodes[d] = [];
      // fișa cea mai nouă care are ziua; dacă acolo celula e goală dar o fișă mai veche are trenuri, se iau cele din fișa veche
      for(const t of its){ if(t.block.days.indexOf(d) >= 0){ const c = (t.block.dayCodes[d] || []).slice(); if(c.length){ dayCodes[d] = c; break; } } }
    }
    const newest = its[0];
    const block = Object.assign({}, newest.block, { dayCodes, merged: true });
    out.push({ pos: g.pos, t: { block, cat: newest.cat, doc: newest.doc, docs: its.map(x => x.doc) } });
  });
  out.sort((a, b) => a.pos - b.pos);
  return out.map(x => x.t);
}

function buildAnnotation(block, set, winStart, winEnd){
  const defs = turnusDefs(set); if(!defs.length) return null;
  const ws = winStart || 1, we = winEnd || 31, cells = [];
  for(let d=ws; d<=we; d++){
    cells[d-ws+1] = [];
    (block.dayCodes[d] || []).forEach((tok, oi) => { const c = normTok(tok); if(TRAIN_RE.test(c)) cells[d-ws+1].push({ c: c.toLowerCase(), oi }); });
  }
  const sol = solveTurnusuri(cells, we-ws+1, defs), byK = {}; defs.forEach(t => byK[t.k] = t);
  const ann = {};
  sol.res.forEach(r => {
    const t = byK[r.k];
    const startDay = ws + r.d - 1;
    const cap = startDay === 1 && !r.used[0].take.some(x => x.f === 0);
    r.used.forEach(u => u.take.forEach(x => {
      const si = t.segOf[x.f], sg = t.sg[si], a = { k: t.k, ord: startDay * 1000 + x.f, cap: cap && x.oi === 0, si: si, f: x.f, startDay: startDay };
      if(!cap && sg && t.first[si] === x.f && sg.prez) a.prez = sg.prez;
      if(sg && t.last[si] === x.f && sg.iesire) a.rem = sg.iesire;
      if(t.sch && t.sch[x.f] && !(cap && x.oi === 0 && t.sch[x.f] >= '12:00')) a.sch = t.sch[x.f];
      if(t.sch2 && t.sch2[x.f]) a.sch2 = t.sch2[x.f];
      const hasNav = v => v && (String(v.n || '').trim() || String(v.o || '').trim() || String(v.s || '').trim());
      if(!cap && si === 0 && t.first[si] === x.f && hasNav(t.navS)) a.navS = t.navS;
      if(si === t.sg.length - 1 && t.last[si] === x.f && hasNav(t.navE)) a.navE = t.navE;
      (ann[ws + u.day - 1] = ann[ws + u.day - 1] || {})[x.oi] = a;
    }));
  });
  return { ann, unid: sol.unid };
}

function trainEntriesForDay(block, day, A){
  const out = [];
  (block.dayCodes[day] || []).forEach((tok, oi) => { if(/\d/.test(tok)) out.push({ code: tok, oi }); });
  // trenurile potrivite cu un turnus se afișează în ordinea din turnus (PDF-ul le poate lista altfel)
  const ann = A && A.ann && A.ann[day];
  if(ann){
    const slots = out.map((e, i) => i).filter(i => ann[out[i].oi]);
    const sorted = slots.map(i => out[i]).sort((a, b) => ann[a.oi].ord - ann[b.oi].ord);
    slots.forEach((i, j) => { out[i] = sorted[j]; });
  }
  return out;
}
// Ca dayRangeLabel, dar trenurile deja potrivite cu un turnus rămân pe ziua lor (nu se mai contopesc "x/x+1")
function dayRangeLabelA(block, day, code, oi, A){
  const ann = A && A.ann;
  const isAnn = (d, i) => !!(ann && ann[d] && ann[d][i]);
  if(isAnn(day, oi)) return String(day);
  const norm = c => (c||'').toLowerCase();
  // Tren de noapte = ultimul cod al zilei X și primul cod al zilei X+1 (pleacă seara, ajunge după miezul nopții).
  // Dacă doar se repetă aceleași trenuri în două zile la rând (ex. 25 și 26), sunt ture separate, nu un singur tren.
  const nums = d => { const r = []; (block.dayCodes[d] || []).forEach((c, i) => { if(/\d/.test(c)) r.push({ c: norm(c), i }); }); return r; };
  const cur = nums(day), nx = nums(day + 1), pv = nums(day - 1), k = norm(code);
  const isNext = cur.length && cur[cur.length-1].c === k && nx.length && nx[0].c === k && !isAnn(day+1, nx[0].i);
  const isPrev = cur.length && cur[0].c === k && pv.length && pv[pv.length-1].c === k && !isAnn(day-1, pv[pv.length-1].i);
  if(isNext) return day + '/' + (day+1);
  if(isPrev) return (day-1) + '/' + day;
  return String(day);
}

  /* ---- turnuri (Prezentare / Remizare), ca în Fișa de lucru ---- */
  var _turnusSetsCache = {}, TRAIN_TIMES = {}, LOCNAMES = [];
  function nrmL(s){ return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function addLocName(l){ l = String(l || '').trim(); if (l && LOCNAMES.indexOf(l) < 0) LOCNAMES.push(l); }

  function fileLoc(filename){
    var n = nrmL(filename), best = null;
    LOCNAMES.forEach(function(l){ if (nrmL(l) && n.indexOf(nrmL(l)) >= 0 && (!best || l.length > best.length)) best = l; });
    return best;
  }
  function annScore(A){ var c = 0; if (A && A.ann) Object.keys(A.ann).forEach(function(d){ c += Object.keys(A.ann[d] || {}).length; }); return c; }
  /* Fișa are punctul în nume („… cluj.pdf”) -> doar setul acelui punct. Fără punct în nume (ex. „Decembrie”, comună
     București + Brașov) -> încearcă toate seturile rolului și îl ia pe cel care se potrivește cel mai bine persoanei. */
  /* Valabilitate turnusuri: setul poate avea valabilDeLa + vechi (orele dinainte de data aceea) */
function setVechi(key, set, year){ if(!set||!set.valabilDeLa||!set.vechi) return set; var vy=+String(set.valabilDeLa).split('-')[0]; if(year>=vy) return set; var o={}; Object.keys(set).forEach(function(k){ o[k]=Object.assign({},set[k]); var v=set.vechi[k]; if(v) o[k].segmente=v.map(function(x){return{prez:x[0],iesire:x[1]}}); }); return o; }
function pickAnn(rk, sets, filename, block, year, winStart, winEnd){
    var loc = fileLoc(filename), keys;
    // Fișa „... bucuresti.pdf” conține și oameni de la Brașov: încercăm întâi punctul din nume,
    // dar dacă alt set al rolului se potrivește mult mai bine persoanei, îl luăm pe acela.
    keys = Object.keys(sets).filter(function(k){ return k === rk || k.indexOf(rk + '|') === 0; }).sort(function(a, b){ return a === rk ? -1 : b === rk ? 1 : a < b ? -1 : 1; });
    if (loc) { var pref = nrmL(loc) === 'bucuresti' ? rk : rk + '|' + loc; keys.sort(function(a, b){ return a === pref ? -1 : b === pref ? 1 : 0; }); }
    var best = null, bs = -1;
    keys.forEach(function(k){
      if (!sets[k] || !Object.keys(sets[k]).length) return;
      var A = buildAnnotation(block, setVechi(k, sets[k], year), winStart, winEnd), sc = annScore(A);
      if (A) A.setKey = k;
      if (sc > bs) { best = A; bs = sc; }
    });
    return best;
  }
  function addTimes(set){ Object.keys(set || {}).forEach(function(k){ ((set[k] || {}).trene || []).forEach(function(t){ var n = String(t.nr || '').trim(); if (n && (t.pl || t.op || t.so || t.os)) TRAIN_TIMES[n] = t; }); }); }
  function trTimes(code){ var c = String(code || '').replace(/\s*\*+\s*$/, '').trim(); return TRAIN_TIMES[c] || TRAIN_TIMES[c.split('/')[0]] || null; }
  async function ghFetchOwnPontaj(){
    var token = getToken(); if (!token) return null;
    try {
      var res = await fetch('https://api.github.com/repos/' + GH_OWNER + '/Vlad/contents/turnusuri.json?t=' + Date.now(),
        { cache:'no-store', headers:{ Accept:'application/vnd.github.raw', Authorization:'Bearer ' + token } });
      if (!res.ok) return null;
      return JSON.parse(await res.text());
    } catch(e){ return null; }
  }
  async function loadTurnusSets(year){
    if (_turnusSetsCache[year]) return _turnusSetsCache[year];
    var out = { mecanici:{}, sefi:{}, vanzatori:{} };
    var sh = await getJson(DATA_DIR + '/turnusuri-partajate.json');
    if (sh) { var S = sh.TNS || { mecanici: sh.TN || {} }; Object.keys(S).forEach(function(r){ out[r] = S[r] || {}; addTimes(out[r]); var i = r.indexOf('|'); if (i > 0) addLocName(r.slice(i + 1)); }); (sh.LOCS || []).forEach(addLocName); }
    var own = await ghFetchOwnPontaj();
    var y = own && own['cfr_' + year];
    if (y) {
      var X = y.TNX || {}, O = { mecanici: y.TN || {}, sefi: X.sefi || {}, vanzatori: X.vanzatori || {} };
      Object.keys(y.TNL || {}).forEach(function(k){ O[k] = y.TNL[k]; var i = k.indexOf('|'); if (i > 0) addLocName(k.slice(i + 1)); });
      Object.keys(O).forEach(function(r){ if (Object.keys(O[r] || {}).length) { out[r] = O[r]; addTimes(O[r]); } });
    }
    return (_turnusSetsCache[year] = out);
  }

  /* ---- încărcare luna: toate blocurile (persoanele) din fișe ---- */
  var _monthCache = {};
  function loadMonth(key){
    if (_monthCache[key]) return _monthCache[key];
    return (_monthCache[key] = (async function(){
      var all = [], docsFound = 0;
      for (var cat in CATS) {
        var meta = await getJson(DATA_DIR + '/' + cat + '/index.json');
        var docs = EMXLuni.filter(Array.isArray(meta) ? meta : [], key).filter(function(d){ return !/^mem_/.test(String(d.id)); });
        for (var i = 0; i < docs.length; i++) {
          var data = await getJson(DATA_DIR + '/' + cat + '/' + docs[i].id + '.json');
          var rows = data && Array.isArray(data.rows) ? data.rows : [];
          if (!rows.length) continue;
          docsFound++;
          splitBlocksStructured(rows).forEach(function(b){ all.push({ block:b, cat:cat, doc:docs[i] }); });
        }
      }
      return { all:mergePersonBlocks(all), docs:docsFound };
    })());
  }

  /* ---- persoana: numele din formularul de la prima intrare ---- */
  function memberName(){
    try { var m = JSON.parse(localStorage.getItem('emx_member') || sessionStorage.getItem('emx_member') || 'null'); return m && m.n ? String(m.n) : ''; } catch(e){ return ''; }
  }
  function toks(s){ return normalize(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean); }
  function findPerson(all, name){
    var mt = toks(name), key = mt.slice().sort().join(' ');
    if (!mt.length) return { hits:[] };
    var hits = all.filter(function(t){ return toks(t.block.name).sort().join(' ') === key; });          // nume identic
    if (!hits.length && mt.length >= 2) {
      // fișa are numele mai scurt (ex. „NITU IONUT”, iar tu ai „Nitu Ionut Vladut”): același nume de familie + toate cuvintele din fișă se regăsesc la tine
      var short = all.filter(function(t){ var bt = toks(t.block.name); return bt.length >= 2 && bt[0] === mt[0] && bt.every(function(x){ return mt.indexOf(x) >= 0; }); });
      var best = 0; short.forEach(function(t){ best = Math.max(best, toks(t.block.name).length); });
      hits = short.filter(function(t){ return toks(t.block.name).length === best; });
    }
    if (!hits.length && mt.length >= 2) hits = all.filter(function(t){ var bt = toks(t.block.name); return mt.every(function(x){ return bt.indexOf(x) >= 0; }); });   // fișa are numele mai lung
    var names = {}; hits.forEach(function(t){ names[t.block.name] = 1; });
    return { hits:hits, multi:Object.keys(names).length > 1 };
  }
  function crewFor(all, m, d, code){
    var seen = {}, out = [];
    all.forEach(function(o){
      if (o === m || o.block.role === m.block.role) return;
      if (!(o.block.dayCodes[d] || []).includes(code)) return;
      var k = o.block.name + '|' + o.block.role; if (seen[k]) return; seen[k] = 1;
      out.push({ name:o.block.name, role:o.block.role, o:o });
    });
    return out;
  }

  var DN = ['duminică','luni','marți','miercuri','joi','vineri','sâmbătă'];
  var MS = ['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','noi','dec'];

  function labelOf(dt, now){ return DN[dt.getDay()] + ', ' + dt.getDate() + ' ' + MS[dt.getMonth()] + (dt.getFullYear() !== (now || new Date()).getFullYear() ? ' ' + dt.getFullYear() : ''); }
  /* nr. de zile de la azi până la data aleasă din calendar („AAAA-LL-ZZ”) */
  function offsetOfDate(v){
    var p = String(v || '').split('-'); if (p.length !== 3) return null;
    var n = new Date();
    var a = Date.UTC(+p[0], +p[1] - 1, +p[2]), b = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
    return isNaN(a) ? null : Math.round((a - b) / 86400000);
  }
  function isoOf(off){ var n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + off); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* ---- calculul pentru o zi (offset 0/1/2 sau față de azi pentru o dată aleasă) ---- */
  var _atCache = {};
  async function timesOf(o, day, code){
    try {
      var rk = roleKey(o.block.role); if (!rk) return '';
      var ck = (o.doc && o.doc.id) + '|' + o.block.name + '|' + o.block.role, A = _atCache[ck];
      if (A === undefined) { var sets = await loadTurnusSets(EMXLuni.info(o.doc).y); A = pickAnn(rk, sets, o.doc.filename || '', o.block) || null; _atCache[ck] = A; }
      if (!A || !A.ann || !A.ann[day]) return '';
      var codes = o.block.dayCodes[day] || [];
      for (var i = 0; i < codes.length; i++) {
        var c = normTok(codes[i]);
        if (c === code || c.split('/').indexOf(code) >= 0) {
          var a = A.ann[day][i]; if (!a) continue;
          var p = []; if (a.prez) p.push('Prezentare ' + a.prez); if (a.rem) p.push('Remizare ' + a.rem);
          if (p.length) return p.join(' · ');
        }
      }
    } catch(e){}
    return '';
  }
  async function compute(offset, nowDate, who, whoRole){
    var now = nowDate || new Date();
    var dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    var res = { offset:offset, dt:dt, day:dt.getDate(), dateLabel:labelOf(dt, now) };
    var name = who || memberName(); res.other = !!who;
    if (!name) { res.state = 'nomember'; return res; }
    res.name = name;
    var key = dt.getFullYear() * 12 + dt.getMonth();
    res.monthLabel = EMXLuni.labelOf(key);
    var M = await loadMonth(key);
    if (!M.docs) { res.state = 'nofisa'; return res; }
    var p = findPerson(M.all, name);
    if (whoRole && p.hits.length > 1) { var rh = p.hits.filter(function(t){ return t.block.role === whoRole; }); if (rh.length) p = { hits:rh, multi:false }; }
    if (!p.hits.length) { res.state = 'notfound'; return res; }
    if (p.multi) { res.state = 'multi'; return res; }
    var m = p.hits[0]; res.person = m.block.name; res.role = m.block.role;
    m.ann = null;
    var rk = roleKey(m.block.role);
    var sets = await loadTurnusSets(EMXLuni.info(m.doc).y);
    if (rk) { var A0 = pickAnn(rk, sets, m.doc.filename || '', m.block, Math.floor(key/12)); if (A0) m.ann = A0; }
    var entries = trainEntriesForDay(m.block, res.day, m.ann);
    entries = entries.filter(function(e){ return !(e.code.length > 14 && /\s/.test(e.code)); });   // ignoră texte lungi din subsolul PDF-ului (ex. „PROGRAM LUCRU ... NORMA 160”)
    if (!entries.length) { res.state = 'free'; return res; }
    res.state = 'ok';
    res.trains = entries.map(function(e){
      var label = dayRangeLabelA(m.block, res.day, e.code, e.oi, m.ann);
      var a = m.ann && m.ann.ann && m.ann.ann[res.day] && m.ann.ann[res.day][e.oi];
      return { code:e.code, oi:e.oi, span: label.indexOf('/') !== -1 ? label : '', prez: a && a.prez || '', sch: (rk === 'mecanici' && a && a.sch) || '', sch2: (rk === 'mecanici' && a && a.sch2) || '', rem: a && a.rem || '', navS: a && a.navS || null, navE: a && a.navE || null, cap: !!(a && a.cap), crew: (a && a.cap) ? [] : crewFor(M.all, m, res.day, e.code), tm: trTimes(e.code) };
    });
    for (var ti = 0; ti < res.trains.length; ti++) {
      var tr = res.trains[ti];
      await Promise.all(tr.crew.map(function(c){ return timesOf(c.o, res.day, normTok(tr.code)).then(function(x){ c.tm = x; }); }));
    }
    return res;
  }

  /* ---- afișare ---- */
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }

  /* ---- Dormitor (doar admin): cine e la dormitor în București / Brașov, din fișe + turnusuri ---- */
  var _dormCache = {};
  function dormCity(loc){
    var n = nrmL(loc);
    if (n.indexOf('brasov') >= 0) return 'Brasov';
    if (n.indexOf('bucuresti') >= 0 || n.indexOf('baneasa') >= 0) return 'Bucuresti';
    return '';
  }
  function dormTimeline(sg){
    var cur = 0, out = [];
    (sg || []).forEach(function(s){
      var a = t2m(s.prez), b = t2m(s.iesire); if (a < 0 || b < 0) { out.push(null); return; }
      var st = a; while (st < cur) st += 1440;
      var en = b; while (en <= st) en += 1440;
      out.push({ st: st, en: en }); cur = en;
    });
    return out;
  }
  async function dormitorList(dateStr, city){
    var p = String(dateStr).split('-'), y = +p[0], mo = +p[1] - 1, dd = +p[2];
    var key = y * 12 + mo;
    var M = await loadMonth(key);
    var sets = await loadTurnusSets(y);
    var dayStart = new Date(y, mo, dd).getTime(), dayEnd = dayStart + 86400000;
    var winStart = Math.max(1, dd - 4), winEnd = Math.min(31, dd + 3);
    var out = [], seen = {};
    M.all.forEach(function(o){
      var rk = roleKey(o.block.role); if (!rk) return;
      if (/cluj/i.test(o.doc.filename || '')) return; // Cluj nu are turnusuri încărcate, nu-l potrivi cu Brașov/București
      var hasCodes = false; for (var wd = winStart; wd <= winEnd; wd++) if ((o.block.dayCodes[wd] || []).some(function(t){ return TRAIN_RE.test(normTok(t)); })) { hasCodes = true; break; }
      if (!hasCodes) return;
      var ck = key + '|' + winStart + '|' + o.block.name + '|' + o.block.role;
      var ent = _dormCache[ck];
      if (ent === undefined) {
        var A = pickAnn(rk, sets, o.doc.filename || '', o.block, y, winStart, winEnd);
        var defs = {};
        if (A && A.setKey && sets[A.setKey]) turnusDefs(setVechi(A.setKey, sets[A.setKey], y)).forEach(function(t){ defs[t.k] = t; });
        ent = { A: A, defs: defs };
        _dormCache[ck] = ent;
      }
      var A2 = ent.A; if (!A2 || !A2.ann) return;
      var home = (A2.setKey && A2.setKey.indexOf('|') > 0) ? A2.setKey.split('|')[1] : 'București';
      var occ = {};
      Object.keys(A2.ann).forEach(function(day){
        Object.keys(A2.ann[day]).forEach(function(oi){
          var a = A2.ann[day][oi]; if (a.si === undefined || a.startDay === undefined) return;
          var ok = a.k + '|' + a.startDay;
          occ[ok] = occ[ok] || { k: a.k, startDay: a.startDay, segs: {} };
          occ[ok].segs[a.si] = occ[ok].segs[a.si] || {};
          if (a.prez) occ[ok].segs[a.si].prez = a.prez;
          if (a.rem) occ[ok].segs[a.si].rem = a.rem;
        });
      });
      Object.keys(occ).forEach(function(ok){
        var oc = occ[ok], def = ent.defs[oc.k]; if (!def || def.sg.length < 2) return;
        var tl = dormTimeline(def.sg);
        for (var i = 0; i < def.sg.length - 1; i++){
          if (!oc.segs[i] || !oc.segs[i].rem || !oc.segs[i + 1] || !oc.segs[i + 1].prez) continue;
          if (!tl[i] || !tl[i + 1]) continue;
          var c = dormCity(def.so && def.so[def.last[i]]);
          if (c !== city) continue;
          var base = new Date(y, mo, oc.startDay).getTime();
          var from = base + tl[i].en * 60000, to = base + tl[i + 1].st * 60000;
          if (!(from < dayEnd && to > dayStart)) continue;
          var dk = o.block.name + '|' + o.block.role + '|' + from;
          if (seen[dk]) continue; seen[dk] = 1;
          out.push({ name: o.block.name, role: o.block.role, home: home, k: oc.k, from: from, to: to });
        }
      });
    });
    out.sort(function(a, b){ return a.from - b.from || a.name.localeCompare(b.name); });
    return out;
  }
  function dormFmt(ts, refDay){
    var d = new Date(ts), hh = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    return (d.getDate() === refDay ? '' : d.getDate() + ' ' + MS[d.getMonth()] + ' ') + hh;
  }
  function openDormitor(){
    if (!getToken()) return;
    var old = document.getElementById('emx-dorm'); if (old) old.remove();
    var now = new Date();
    var st = { city: 'Bucuresti', date: now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2) };
    var ov = document.createElement('div'); ov.id = 'emx-dorm';
    ov.style.cssText = 'position:fixed;inset:0;z-index:999999;display:flex;align-items:flex-start;justify-content:center;padding:max(14px,env(safe-area-inset-top)) 12px 14px;background:rgba(0,0,0,.65);overflow:auto';
    document.body.appendChild(ov);
    function paint(list, loading){
      var refDay = +st.date.split('-')[2];
      var rows = loading ? '<div style="color:var(--txtm,#c08a8a);padding:10px 0">Se încarcă din fișe…</div>'
        : (!list.length ? '<div style="color:var(--txtm,#c08a8a);padding:10px 0">Nimeni la dormitor în ' + (st.city === 'Brasov' ? 'Brașov' : 'București') + ' în ziua aleasă.</div>'
        : list.map(function(x){
            var dur = Math.round((x.to - x.from) / 60000);
            var fd = new Date(x.from), td = new Date(x.to);
            var span = (fd.getDate() !== td.getDate() || fd.getMonth() !== td.getMonth()) ? fd.getDate() + '/' + td.getDate() + ' ' + MS[td.getMonth()] + ' · ' : '';
            return '<div style="display:flex;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:10px;background:var(--surf2,#160c0c);border:1px solid var(--bord,#3d1414)">' +
              '<div><b>' + esc(x.name) + '</b><div style="font-size:12px;color:var(--txtm,#c08a8a)">' + esc(x.role) + ' · ' + esc(x.home) + ' · Turnus ' + esc(x.k) + '</div></div>' +
              '<div style="text-align:right;white-space:nowrap"><b>' + span + dormFmt(x.from, fd.getDate()) + ' → ' + dormFmt(x.to, td.getDate()) + '</b>' +
              '<div style="font-size:12px;color:var(--txtm,#c08a8a)">' + Math.floor(dur / 60) + ':' + ('0' + (dur % 60)).slice(-2) + ' ore</div></div></div>';
          }).join(''));
      ov.innerHTML = '<div style="width:100%;max-width:560px;box-sizing:border-box;margin:auto 0;padding:14px;border-radius:14px;background:var(--surf,#0d0808);border:1px solid var(--acc,#ff1f3d);color:var(--txt,#f0d8d8)">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px"><div style="font-size:18px;font-weight:800">🛏️ Dormitor</div>' +
        '<button type="button" class="emx-dorm-x" aria-label="Închide" style="width:36px;height:36px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8);font-size:18px;cursor:pointer">✕</button></div>' +
        '<div style="display:flex;gap:6px;margin-bottom:10px">' +
        '<button type="button" data-city="Bucuresti" style="flex:1;padding:9px;border-radius:9px;cursor:pointer;font:700 14px inherit;border:1px solid var(--acc,#ff1f3d);' + (st.city === 'Bucuresti' ? 'background:var(--acc,#ff1f3d);color:#fff' : 'background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8)') + '">București</button>' +
        '<button type="button" data-city="Brasov" style="flex:1;padding:9px;border-radius:9px;cursor:pointer;font:700 14px inherit;border:1px solid var(--acc,#ff1f3d);' + (st.city === 'Brasov' ? 'background:var(--acc,#ff1f3d);color:#fff' : 'background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8)') + '">Brașov</button>' +
        '<input type="date" class="emx-dorm-dt" value="' + st.date + '" style="flex:1.2;padding:8px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8);font:600 13px inherit;color-scheme:dark">' +
        '</div><div style="display:flex;flex-direction:column;gap:6px">' + rows + '</div></div>';
      ov.querySelector('.emx-dorm-x').onclick = function(){ ov.remove(); };
      Array.prototype.forEach.call(ov.querySelectorAll('[data-city]'), function(b){
        b.onclick = function(){ st.city = b.getAttribute('data-city'); load(); };
      });
      ov.querySelector('.emx-dorm-dt').onchange = function(e){ if (e.target.value) { st.date = e.target.value; load(); } };
    }
    var req = 0;
    function load(){
      var my = ++req; paint([], true);
      dormitorList(st.date, st.city).then(function(list){ if (my === req) paint(list, false); })
        .catch(function(){ if (my === req) paint([], false); });
    }
    ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); });
    load();
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('#dormitorBtn');
    if (b) { e.preventDefault(); openDormitor(); }
  });

  /* ---- rame (programul zilnic la rame, din grupul WhatsApp; data/rame.json) ---- */
  var RAME = null, _rameP = null;
  function loadRame(){
    if (!_rameP) _rameP = fetch('data/rame.json?t=' + Math.floor(Date.now() / 60000), { cache:'no-cache' })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){ RAME = j || {}; return RAME; })
      .catch(function(){ RAME = {}; return RAME; });
    return _rameP;
  }
  function isoD2(d){ return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : ''; }
  function rameDay(iso){ var d = RAME && RAME[iso]; return (d && typeof d === 'object') ? d : null; }
  function ramaOf(code, iso){
    var day = rameDay(iso); if (!day) return '';
    var c = String(code || '').replace(/\D/g, '');
    var alt = /^2\d{5}$/.test(c) ? c.slice(1) : '';
    for (var k in day){ if (k.charAt(0) === '_') continue; var arr = day[k] || [];
      if (arr.indexOf(c) >= 0 || (alt && arr.indexOf(alt) >= 0)) return k; }
    return '';
  }
  function prevIso(iso){ var p = String(iso).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] - 1); return isoD2(d); }
  function nextIso(iso){ var p = String(iso).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + 1); return isoD2(d); }
  function ramaLink(code, iso, cap){
    if (!iso || !RAME) return '';
    return String(code).split('/').map(function(x){
      x = x.trim();
      var r = ramaOf(x, iso), useIso = iso;
      /* Trenurile de după miezul nopții (plecare înainte de 03:00, ex. 216534 la 00:30) aparțin
         programului de rame din ziua precedentă, chiar dacă în programul persoanei apar pe ziua
         următoare. La fel, un tren de seară care trece de miezul nopții, afișat pe ziua sosirii,
         ia rama din ziua plecării dacă ziua afișată n-are program de rame pentru el. */
      var tm = (typeof trTimes === 'function') ? trTimes(x) : null;
      var opH = tm && tm.op ? parseInt(tm.op, 10) : null;
      var night = opH !== null && opH < 3;
      if (cap && !night && opH >= 12) { var pv2 = prevIso(iso), rp2 = ramaOf(x, pv2), nx2 = nextIso(iso), rn2 = ramaOf(x, nx2); if (rp2 && rp2 !== r) { r = rp2; useIso = pv2; } }
      if (night) {
        var pv = prevIso(iso), rp = ramaOf(x, pv);
        if (rp) { r = rp; useIso = pv; } /* tren de noapte afisat pe ziua sosirii: rama e din ziua plecarii */
      }
      return r ? ' <span data-rama="' + esc(r) + '" data-iso="' + esc(useIso) + '" title="Programul ramei ' + esc(r) + '" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px;color:var(--acc,#ff1f3d);font-weight:700">(' + esc(r) + ')</span>' : '';
    }).join('');
  }
  function openRama(rama, iso){
    var day = rameDay(iso); if (!day || !day[rama]) return;
    var old = document.getElementById('emx-rama'); if (old) old.remove();
    var p = iso.split('-'), label = (+p[2]) + '.' + p[1] + '.' + p[0];
    var rows = day[rama].map(function(c){
      var tm = (typeof trTimes === 'function') ? trTimes(c) : null;
      var t = tm ? ((grivitaFix(tm.pl, c, iso, false) || '') + (tm.op ? ' ' + tm.op : '') + ' → ' + (grivitaFix(tm.so, c, iso, true) || '') + (tm.os ? ' ' + tm.os : '')).trim() : '';
      return '<div data-tren="' + esc(c) + '" data-iso="' + esc(iso) + '" title="Cine e la trenul ' + esc(c) + '" style="display:flex;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:10px;background:var(--surf2,#160c0c);border:1px solid var(--bord,#3d1414);cursor:pointer"><b style="text-decoration:underline dotted;text-underline-offset:3px">Tren ' + esc(c) + '</b>' + (t ? '<span style="color:var(--txtm,#c08a8a);font-size:13px;text-align:right">' + esc(t) + '</span>' : '') + '</div>';
    }).join('');
    var note = day._note ? '<div style="margin-top:10px;font-size:13px;color:var(--txtm,#c08a8a)">⚠ ' + esc(day._note) + '</div>' : '';
    var ov = document.createElement('div'); ov.id = 'emx-rama';
    ov.style.cssText = 'position:fixed;inset:0;z-index:999999;display:flex;align-items:flex-start;justify-content:center;padding:max(14px,env(safe-area-inset-top)) 12px 14px;background:rgba(0,0,0,.65);overflow:auto';
    ov.innerHTML = '<div style="width:100%;max-width:520px;box-sizing:border-box;margin:auto 0;padding:14px;border-radius:14px;background:var(--surf,#0d0808);border:1px solid var(--acc,#ff1f3d);color:var(--txt,#f0d8d8)">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px"><div style="font-size:18px;font-weight:800">Rama ' + esc(rama) + '</div>' +
      '<button type="button" class="emx-rama-x" aria-label="Închide" style="width:36px;height:36px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8);font-size:18px;cursor:pointer">✕</button></div>' +
      '<div style="font-size:13px;color:var(--txtm,#c08a8a);margin-bottom:10px">Programul ramei · ' + esc(label) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px">' + rows + '</div>' + note + '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function(e){
      var tr = e.target.closest && e.target.closest('[data-tren]');
      if (tr) { ov.remove(); openTrain(tr.getAttribute('data-tren'), tr.getAttribute('data-iso')); return; }
      if (e.target === ov || e.target.closest('.emx-rama-x')) ov.remove();
    });
  }

  function css(){
    if (document.getElementById('azi-css')) return;
    var s = document.createElement('style'); s.id = 'azi-css';
    s.textContent =
      '#azi{width:100%;max-width:520px;box-sizing:border-box;margin:0 0 12px;padding:14px;border-radius:14px;text-align:left;' +
        'background:var(--acc2,rgba(255,31,61,.14));border:1px solid var(--acc,#ff1f3d);color:var(--txt,#f0d8d8)}' +
      '#azi,#azi *{min-width:0;box-sizing:border-box}#azi{max-width:100%;overflow:hidden}#azi .az-tabs{display:flex;gap:6px;margin-bottom:10px}#azi .az-tab{padding:8px 2px}#azi .az-dtw{overflow:hidden}' +
      '#azi .az-tab{flex:1;padding:8px 4px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txtm,#c08a8a);font-weight:600;font-size:13px;font-family:inherit;cursor:pointer}' +
      '#azi .az-tab.on{background:var(--acc2,rgba(255,31,61,.14));border-color:var(--acc,#ff1f3d);color:var(--acc,#ff1f3d)}' +
      '#azi .az-tg{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;padding:10px;border-radius:9px;border:1px solid var(--acc,#ff1f3d);background:var(--surf,#0d0808);color:var(--txt,#f0d8d8);font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}' +
      '#azi .az-tg:hover{filter:brightness(1.15)}#azi .az-bd{margin-top:10px}' +
      '#azi .az-date{font-size:13px;color:var(--txtm,#c08a8a);margin-bottom:8px}' +
      '#azi .az-tr{padding:10px 0;border-top:1px solid var(--bord,#3d1414)}#azi .az-tr:first-of-type{border-top:0;padding-top:2px}' +
      '#azi .az-code{font-size:17px;font-weight:700}#azi .az-code small{font-size:12px;font-weight:400;color:var(--txtm,#c08a8a)}' +
      '#azi .az-hr{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}' +
      '#azi .az-chip{font-size:13px;padding:4px 9px;border-radius:7px;background:var(--surf,#0d0808);color:var(--txt,#f0d8d8)}' +
      '#azi .az-chip b{color:var(--acc,#ff1f3d)}' +
      '#azi .az-crew{font-size:14px;line-height:1.45;color:var(--txt,#f0d8d8);margin-top:4px}#azi .az-crew span{color:var(--txtm,#c08a8a);font-size:12px}' +
      '#azi .az-msg{font-size:14px;color:var(--txtm,#c08a8a);padding:6px 0}' +
      '#azi .az-tm{margin-top:6px;font-size:13px;color:var(--txtm,#c08a8a)}#azi .az-tm b{color:var(--txt,#f0d8d8)}#azi .az-tm i{font-style:normal;color:var(--acc,#ff1f3d)}' +
      '#azi .az-dtw{position:relative;flex:1.5;min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 6px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txtm,#c08a8a);font-weight:600;font-size:13px;line-height:1.1;font-family:inherit;cursor:pointer;overflow:hidden;white-space:nowrap}' +
      '#azi .az-dtw.on{background:var(--acc2,rgba(255,31,61,.14));border-color:var(--acc,#ff1f3d);color:var(--acc,#ff1f3d)}' +
      '#azi .az-dtw input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px;border:0;padding:0;margin:0;-webkit-appearance:none;appearance:none;color-scheme:dark}' +
      '#azi .az-sum{margin:0 0 10px}#azi .az-sn{font-size:17px;font-weight:800;color:var(--txt,#f0d8d8);margin-bottom:6px}' +
      '#azi .az-st{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:5px}#azi .az-st b{font-size:20px;font-weight:800;color:var(--acc,#ff1f3d);margin-right:4px}' +
      '#azi .az-st span{font-size:13px;padding:4px 9px;border-radius:7px;background:var(--surf,#0d0808);color:var(--txtm,#c08a8a)}#azi .az-st i{font-style:normal;font-weight:700;color:var(--txt,#f0d8d8)}' +
      '#azi .az-q{margin-top:14px;padding-top:12px;border-top:1px solid var(--bord,#3d1414)}' +
      '#azi .az-ql{font-size:13px;font-weight:700;color:var(--txt,#f0d8d8);margin-bottom:8px}' +
      '#azi .az-qf{display:flex;gap:8px}' +
      '#azi .az-qi{flex:1;min-width:0;padding:10px 12px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8);font-weight:600;font-size:16px;font-family:inherit;color-scheme:dark}' +
      '#azi .az-qb{padding:10px 16px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--acc,#ff1f3d);font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}' +
      '#azi .az-qr{margin-top:10px}' +
      '#azi .az-qh{font-size:12.5px;color:var(--txtm,#c08a8a);margin-bottom:6px}#azi .az-qh b{color:var(--txt,#f0d8d8)}' +
      '#azi .az-vh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;padding:8px 10px;border-radius:9px;background:var(--surf,#0d0808);border:1px solid var(--acc,#ff1f3d);font-size:14px}#azi .az-vh[hidden]{display:none}#azi .az-vh b{color:var(--acc,#ff1f3d)}#azi .az-vb{padding:6px 10px;border-radius:8px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8);font-weight:600;font-size:12px;font-family:inherit;cursor:pointer;white-space:nowrap}' +
      '#azi .az-p[data-person]{cursor:pointer}#azi .az-pp{display:flex;flex-direction:column;gap:6px}' +
      '#azi .az-p{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:10px;background:var(--surf2,#160c0c);border:1px solid var(--bord,#3d1414)}' +
      '#azi .az-p b{font-size:14px;font-weight:700;color:var(--txt,#f0d8d8);min-width:0;overflow-wrap:anywhere}' +
      '#azi .az-p span{flex:none;font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;background:var(--acc2,rgba(255,31,61,.14));color:var(--acc,#ff1f3d)}' +
      '#azi .az-p em{display:block;font-style:normal;font-size:12px;font-weight:500;color:var(--txtm,#c08a8a);margin-top:3px}#azi .az-p>div{min-width:0}' +
      '#azi .az-p.me{border-color:var(--acc,#ff1f3d)}' +
      '#azi .az-cl{font-size:12px;font-weight:700;color:var(--txtm,#c08a8a);margin:8px 0 6px}' +
      '#azi .az-mcrew{margin:4px 0 8px 10px;padding-left:10px;border-left:2px solid var(--bord,#3d1414)}#azi .az-mcrew .az-mcr{display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:13px;cursor:pointer}#azi .az-mcrew .az-mcr b{font-weight:600;color:var(--txt,#f0d8d8)}#azi .az-mcrew .az-mcr span{flex:none;font-size:11px;color:var(--txtm,#c08a8a)}#azi .az-mcrew .az-none{font-size:12.5px;color:var(--txtm,#c08a8a);padding:3px 0}' +
      '#azi .az-nav{margin:0 0 10px;padding:10px 12px;border-radius:10px;border:2px solid var(--acc,#ff1f3d);background:var(--surf,#0d0808);box-shadow:0 0 14px var(--acc2,rgba(255,31,61,.14))}' +
      '#azi .az-nav.intors{margin:10px 0 0}' +
      '#azi .az-nl{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--acc,#ff1f3d)}' +
      '#azi .az-nv{font-size:20px;font-weight:800;margin-top:3px;color:var(--txt,#f0d8d8)}#azi .az-nv b{color:var(--acc,#ff1f3d)}' +
      '#azi .az-who{font-size:12px;color:var(--txtm,#c08a8a);margin-top:8px}' +
      '#azi .az-me{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--bord,#3d1414);font-size:12px;color:var(--txtm,#c08a8a)}' +
      '#azi .az-me b{color:var(--txt,#f0d8d8)}#azi .az-rs{padding:6px 10px;border-radius:8px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txtm,#c08a8a);font-weight:600;font-size:12px;font-family:inherit;cursor:pointer}#azi .az-rs:hover{color:var(--acc,#ff1f3d);border-color:var(--acc,#ff1f3d)}';
    document.head.appendChild(s);
  }
  var cur = 0, pick = '', reqId = 0, lastName = '', box = null, isOpen = false, viewName = '', viewRole = '';   // programul e ascuns până se apasă „Afișează programul”

  /* Rama care intră la revizie Alstom nu merge la Băneasa, ci la Revizie Alstom (aceleași ore);
     la fel trenul cu care iese a doua zi dimineață pleacă din Revizie Alstom, nu din Băneasa. */
  function grivitaFix(name, code, iso, isDest){
    if (!name || !/baneasa|băneasa/i.test(name) || !code || !iso || !RAME) return name;
    var c = String(code).replace(/\D/g, ''), day = rameDay(iso), r = ramaOf(c, iso);
    if (!day || !r) return name;
    var arr = day[r] || [];
    if (isDest && (day._revizie || []).indexOf(r) >= 0 && arr[arr.length - 1] === c) return 'ALSTOM';
    if (!isDest && arr[0] === c) { var pd = rameDay(prevIso(iso)); if (pd && (pd._revizie || []).indexOf(r) >= 0) return 'ALSTOM'; }
    return name;
  }
  function tmHtml(t, code, iso){
    var m = t.tm; if (!m) return '';
    var pl = grivitaFix(m.pl, code || t.code, iso, false), so = grivitaFix(m.so, code || t.code, iso, true);
    var a = [pl && '<b>' + esc(pl) + '</b>', m.op && esc(m.op)].filter(Boolean).join(' ');
    var b = [so && '<b>' + esc(so) + '</b>', m.os && esc(m.os)].filter(Boolean).join(' ');
    return '<div class="az-tm">🚆 <i>Plecat</i> ' + (a || '–') + ' → <i>Sosit</i> ' + (b || '–') + '</div>';
  }
  function navBox(v, kind, iso){
    if (!v) return '';
    var dus = kind === 'dus', parts = [v.n && ('Tren <b>' + trLink(v.n, iso) + '</b>'), v.o && ('plecare <b>' + esc(v.o) + '</b>'), v.s && ('sosire <b>' + esc(v.s) + '</b>')].filter(Boolean).join(' · ');
    return '<div class="az-nav ' + kind + '"><div class="az-nl">🚆 Navetă ' + (dus ? 'dus · Ploiești → București' : 'întors · București → Ploiești') + '</div><div class="az-nv">' + parts + '</div></div>';
  }
  function isoD(d){ return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : ''; }
  function body(r){
    if (r.state === 'nomember') return '<div class="az-msg">Introdu numele ca să-ți arăt ziua.</div>';
    if (r.state === 'nofisa') return '<div class="az-msg">Nu există fișă încărcată pentru ' + esc(r.monthLabel) + '.</div>';
    if (r.state === 'notfound' && r.other) return '<div class="az-msg">Nu găsesc persoana în fișele din ' + esc(r.monthLabel) + '.</div>';
    if (r.state === 'notfound') return '<div class="az-msg">Nu te găsesc în fișele din ' + esc(r.monthLabel) + '. Verifică numele sau caută în Fișa de lucru.</div>';
    if (r.state === 'multi') return '<div class="az-msg">Numele tău se potrivește cu mai multe persoane. Caută în Fișa de lucru.</div>';
    if (r.state === 'free') return '<div class="az-msg">' + (r.other ? 'Nu are tren' : 'Nu ai tren') + ' în această zi (liber / CO / altă însemnare).</div>';
    var nvTop = null, nvBot = null;
    r.trains.forEach(function(t){ if (t.navS && !nvTop) nvTop = t.navS; if (t.navE) nvBot = t.navE; });
    return navBox(nvTop, 'dus', isoD(r.dt)) + r.trains.map(function(t){
      var hr = (t.prez ? '<span class="az-chip">Prezentare <b>' + esc(t.prez) + '</b></span>' : '') + (t.sch ? '<span class="az-chip">Schimb stația: <b>' + esc(t.sch) + '</b></span>' : '') + ((t.rem && !t.sch2) ? '<span class="az-chip">Remizare <b>' + esc(t.rem) + '</b></span>' : '');
      var crew = t.crew.length ? '<div class="az-cl">Cine e la tren</div><div class="az-pp">' + t.crew.map(function(c){ return '<div class="az-p" data-person="' + esc(c.name) + '" data-role="' + esc(c.role) + '" data-iso="' + isoD(r.dt) + '"><div><b>' + esc(c.name) + '</b>' + (c.tm ? '<em>' + esc(c.tm) + '</em>' : '') + '</div><span>' + esc(c.role) + '</span></div>'; }).join('') + '</div>' : '<span>Niciun coleg găsit pe acest tren.</span>';
      return '<div class="az-tr"><div class="az-code">Tren ' + trLink(t.code, isoD(r.dt), t.cap) + (t.span ? ' <small>(ziua ' + esc(t.span) + ')</small>' : '') + '</div>' +
        (hr ? '<div class="az-hr"' + (t.sch ? ' style="flex-direction:column;align-items:flex-start"' : '') + '>' + hr + '</div>' : '') + tmHtml(t, t.code, isoD(r.dt)) + (t.sch2 ? '<div class="az-hr" style="flex-direction:column;align-items:flex-start"><span class="az-chip">Schimb stația: <b>' + esc(t.sch2) + '</b></span>' + (t.rem ? '<span class="az-chip">Remizare <b>' + esc(t.rem) + '</b></span>' : '') + '</div>' : '') + '<div class="az-crew">' + crew + '</div></div>';
    }).join('') + navBox(nvBot, 'intors', isoD(r.dt));
  }
  var curOff = 0, qCode = '', qOff = null, built = false;
  function trLink(code, iso, cap){
    return String(code).split('/').map(function(x){
      return /\d{3}/.test(x) ? '<span data-tren="' + esc(x.trim()) + '" data-iso="' + iso + '" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">' + esc(x) + '</span>' + ramaLink(x.trim(), iso, cap) : esc(x);
    }).join('/');
  }
  /* apăsare pe un număr de tren: rezultatul apare în „Cine e la trenul?” */
  function openTrain(code, iso){
    if (!built) { try { sessionStorage.setItem('emx_open_train', JSON.stringify({ code:String(code), iso:iso || '' })); } catch(e){} if (!/index\.html$/.test(location.pathname) && !/\/$/.test(location.pathname)) location.href = 'index.html'; return; }
    var off = iso ? offsetOfDate(iso) : null;
    qCode = String(code).replace(/\D/g, ''); qOff = off === null ? curOff : off;
    box.querySelector('.az-qi').value = qCode;
    function go(){ box.querySelector('.az-q').scrollIntoView({ block:'start', behavior:'smooth' }); }
    fold('.az-qr', '.az-qt', true, false);
    var p = runQuery(); go();
    p.then(function(){ fold('.az-qr', '.az-qt', true, true); go(); });
  }
  function roleRank(r){ r = normalize(r || ''); return /mecanic/.test(r) ? 0 : /sef/.test(r) ? 1 : 2; }
  /* cine e la un tren într-o zi: toți din fișe (mecanic, șef tren, vânzători) */
  async function whoOnTrain(offset, code){
    var now = new Date(), dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    var M = await loadMonth(dt.getFullYear() * 12 + dt.getMonth());
    var prevCodes = {};
    if (dt.getDate() === 1) { try { var PM = await loadMonth(dt.getFullYear() * 12 + dt.getMonth() - 1); PM.all.forEach(function(o){ if ((o.block.dayCodes[31] || []).some(function(c){ c = normTok(c); var parts = c.split('/'); return c === code || parts.indexOf(code) >= 0; })) prevCodes[o.block.name + '|' + o.block.role] = 1; }); } catch(e){} }
    var d = dt.getDate(), seen = {}, out = [], mine = findPerson(M.all, memberName()).hits.map(function(t){ return t.block.name; });
    M.all.forEach(function(o){
      var has = (o.block.dayCodes[d] || []).some(function(c){ c = normTok(c); var parts = c.split('/'); return c === code || parts.indexOf(code) >= 0; });
      if (!has) return;
      // Trenul de noapte scris pe ziua următoare (continuarea turnusului început ieri):
      // dacă aceeași persoană are codul și ieri, azi e doar continuarea — nu o mai arătăm azi.
      if (d > 1 && (o.block.dayCodes[d-1] || []).some(function(c){ c = normTok(c); var parts = c.split('/'); return c === code || parts.indexOf(code) >= 0; })) return;
      if (d === 1 && prevCodes[o.block.name + '|' + o.block.role]) return;
      var k = o.block.name + '|' + o.block.role; if (seen[k]) return; seen[k] = 1;
      out.push({ name:o.block.name, role:o.block.role, me:mine.indexOf(o.block.name) >= 0, o:o });
    });
    out.sort(function(a, b){ return roleRank(a.role) - roleRank(b.role) || a.name.localeCompare(b.name); });
    await Promise.all(out.map(function(p){ return timesOf(p.o, d, code).then(function(x){ p.tm = x; }); }));
    try { await loadTurnusSets(dt.getFullYear()); } catch(e){}   // încarcă orele trenurilor (plecat / sosit din stație)
    return { dt:dt, now:now, people:out, docs:M.docs, tm:trTimes(code) };
  }
  async function runQuery(){
    var qr = box.querySelector('.az-qr'); if (!qr) return;
    if (!qCode) { qr.innerHTML = ''; return; }
    qr.innerHTML = '<div class="az-msg">Se caută…</div>';
    var off = qOff === null ? curOff : qOff, code = qCode, R;
    try { await loadRame(); R = await whoOnTrain(off, code); } catch(e){ qr.innerHTML = '<div class="az-msg">Nu am putut încărca fișa. Încearcă din nou.</div>'; return; }
    if (off !== (qOff === null ? curOff : qOff) || code !== qCode) return;
    var head = '<div class="az-qh">Tren <b>' + esc(code) + ramaLink(code, isoD(R.dt)) + '</b> · ' + esc(labelOf(R.dt, R.now)) + '</div>';
    if (!R.docs) { qr.innerHTML = '<div class="az-msg">Nu există fișă încărcată pentru această lună.</div>'; return; }
    head += tmHtml({ tm:R.tm }, code, isoD(R.dt));
    qr.innerHTML = R.people.length
      ? head + '<div class="az-pp">' + R.people.map(function(p){ return '<div class="az-p' + (p.me ? ' me' : '') + '" data-person="' + esc(p.name) + '" data-role="' + esc(p.role) + '" data-iso="' + isoD(R.dt) + '"><div><b>' + esc(p.name) + (p.me ? ' (tu)' : '') + '</b>' + (p.tm ? '<em>' + esc(p.tm) + '</em>' : '') + '</div><span>' + esc(p.role) + '</span></div>'; }).join('') + '</div>'
      : head + '<div class="az-msg">Nu am găsit pe nimeni la acest tren în ziua aleasă.</div>';
  }
  function fold(area, btn, open, show){
    var a = box.querySelector(area), b = box.querySelector(btn);
    a.hidden = !open; b.hidden = !show;
    b.textContent = open ? 'Ascunde programul ▲' : 'Afișează programul ▼';
    b.onclick = function(){ fold(area, btn, !open, true); };
  }
  var pReq = 0, pName = '', pMonth = false;
  function selDate(){
    var now = new Date(), off = cur === -1 && pick ? offsetOfDate(pick) : Math.max(cur, 0);
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + (off || 0));
  }
  async function monthHtml(hits, dt, key, all){
    var now = new Date(), y = dt.getFullYear(), m = dt.getMonth(), rows = [], last = new Date(y, m + 1, 0).getDate();
    try { await loadTurnusSets(y); } catch(e){} await loadRame();
    for (var d = 1; d <= last; d++){
      var parts = [], seen = {};
      for (var i = 0; i < hits.length; i++){
        var codes = hits[i].block.dayCodes[d] || [];
        for (var j = 0; j < codes.length; j++){
          var c = normTok(codes[j]); if (!c || seen[c]) continue;
          var train = TRAIN_RE.test(c);
          if (!train && !/^(L|CO|CM|TL|REGIE|MAN|MSC|CCC|SP\+SC|SSM|SU|ZLP|VM|EP|CP|AUT|Reg\.Aut)$/i.test(c)) continue; // antete/semnături din PDF, nu coduri de program
          seen[c] = 1;
          var tm = train ? await timesOf(hits[i], d, c) : '';
          var crew = train ? crewFor(all || [], hits[i], d, codes[j]) : [];
          var crewHtml = train ? '<div class="az-mcrew">' + (crew.length ? crew.map(function(x){ return '<div class="az-mcr" data-person="' + esc(x.name) + '" data-role="' + esc(x.role) + '" data-iso="' + isoD(new Date(y, m, d)) + '"><b>' + esc(x.name) + '</b><span>' + esc(x.role) + '</span></div>'; }).join('') : '<div class="az-none">— niciun coleg găsit —</div>') + '</div>' : '';
          parts.push('<b>' + (train ? 'Tren ' + trLink(c, isoD(new Date(y, m, d))) : esc(c)) + '</b>' + (tm ? '<em>' + esc(tm) + '</em>' : '') + (train ? tmHtml({ tm:trTimes(c) }, c, isoD(new Date(y, m, d))) : '') + crewHtml);
        }
      }
      var today = d === now.getDate() && m === now.getMonth() && y === now.getFullYear();
      rows.push('<div class="az-p' + (today ? ' me' : '') + '"><div>' + (parts.join('<br>') || '—') + '</div><span>' + DN[new Date(y, m, d).getDay()] + ' ' + d + '</span></div>');
    }
    return '<div class="az-qh"><b>' + esc(hits[0].block.name) + '</b> · ' + esc(EMXLuni.labelOf(key)) + '</div><div class="az-pp">' + rows.join('') + '</div>';
  }
  async function showPerson(){
    if (!pName) return;
    var pr = box.querySelector('.az-pr'), my = ++pReq, dt = selDate(), key = dt.getFullYear() * 12 + dt.getMonth();
    pr.innerHTML = '<div class="az-msg">Se caută…</div>';
    try {
      await loadRame(); var M = await loadMonth(key), hits = findPerson(M.all.filter(function(o){ return !/neidentificat/i.test(o.block.name); }), pName).hits, html;
      if (!hits.length) html = '<div class="az-msg">Nu găsesc persoana în fișele din ' + esc(EMXLuni.labelOf(key)) + '.</div>';
      else if (pMonth) html = await monthHtml(hits, dt, key, M.all);
      else {
        var now = new Date(), off = Math.round((Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
        var r = await compute(off, null, hits[0].block.name);
        html = '<div class="az-qh"><b>' + esc(hits[0].block.name) + '</b> · ' + esc(r.dateLabel) + '</div>' + body(r);
      }
      if (my === pReq) pr.innerHTML = html;
    } catch(e){ if (my === pReq) pr.innerHTML = '<div class="az-msg">Nu am putut încărca fișa. Încearcă din nou.</div>'; }
  }
  function bindPerson(){
    var inp = box.querySelector('.az-pi'), list = box.querySelector('.az-sg'), sq = 0;
    function go(name, month){
      list.hidden = true; if (name.length < 2) return;
      inp.value = pName = name; pMonth = month; inp.blur();
      fold('.az-pr', '.az-pt', true, true); showPerson();
    }
    async function suggest(){
      var q = toks(inp.value).join(' '), my = ++sq;
      if (!q) { list.hidden = true; return; }
      var dt = selDate(), M = await loadMonth(dt.getFullYear() * 12 + dt.getMonth());
      if (my !== sq) return;
      var seen = {}, first = [], rest = [];
      M.all.forEach(function(o){
        var n = o.block.name, k = toks(n).join(' ');
        if (seen[n] || /neidentificat/i.test(n) || k.indexOf(q) < 0) return; seen[n] = 1;
        ((' ' + k).indexOf(' ' + q) >= 0 ? first : rest).push(n);
      });
      var names = first.sort().concat(rest.sort());
      list.innerHTML = names.length ? names.map(function(n){ return '<button type="button" class="az-tab" data-n="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') : '<div class="az-msg">Niciun nume găsit.</div>';
      list.hidden = false;
    }
    inp.addEventListener('input', suggest);
    list.onclick = function(e){ var el = e.target.closest('[data-n]'); if (el) go(el.getAttribute('data-n'), false); };
    box.querySelector('.az-pf').onsubmit = function(e){ e.preventDefault(); go(inp.value.trim(), false); };
    box.querySelector('.az-pm').onclick = function(){ go(inp.value.trim(), true); };
  }
  /* scheletul se construiește o singură dată: inputul de dată nu mai e recreat (recrearea închidea calendarul și golea câmpul) */
  function build(){
    box.innerHTML = '<div class="az-tabs">' + ['Azi', 'Mâine', 'Poimâine'].map(function(l, i){ return '<button type="button" class="az-tab" data-o="' + i + '">' + l + '</button>'; }).join('') +
      '<label class="az-dtw"><span class="az-dtl">Data</span><input type="date" class="az-dt" aria-label="Selectează data"></label></div>' +
      '<div class="az-vh" hidden></div><div class="az-date"></div><div class="az-sum"></div>' +
      '<button type="button" class="az-tg"></button>' +
      '<div class="az-bd" hidden></div>' +
      '<div class="az-q"><div class="az-ql">Cine e la trenul?</div><form class="az-qf"><input class="az-qi" size="1" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="Număr tren, ex. 16575" aria-label="Număr tren"><button type="submit" class="az-qb">Caută</button></form><button type="button" class="az-tg az-qt" hidden></button><div class="az-qr"></div></div>' +
      '<div class="az-q"><div class="az-ql">Programul unei persoane</div><form class="az-qf az-pf"><input class="az-qi az-pi" size="1" autocomplete="off" placeholder="Scrie numele" aria-label="Numele persoanei"><button type="submit" class="az-qb">Caută</button><button type="button" class="az-qb az-pm">Afișează toată luna</button></form><div class="az-sg" hidden></div><button type="button" class="az-tg az-pt" hidden></button><div class="az-pr"></div></div>';
    bindPerson();
    var qi0 = box.querySelector('.az-qi'), tapAt = 0;   /* tastatura se deschide doar când atingi tu câmpul */
    function lock(){ qi0.readOnly = true; qi0.setAttribute('inputmode', 'none'); }
    function unlock(){ tapAt = Date.now(); qi0.readOnly = false; qi0.setAttribute('inputmode', 'numeric'); }
    lock();
    ['pointerdown','touchstart','mousedown'].forEach(function(ev){ qi0.addEventListener(ev, unlock, { passive:true }); });
    qi0.addEventListener('focus', function(){ if (Date.now() - tapAt > 1500) { lock(); qi0.blur(); } });
    qi0.addEventListener('blur', lock);
    [0, 300, 1000, 2500].forEach(function(t){ setTimeout(function(){ if (document.activeElement === qi0 && Date.now() - tapAt > 1500) qi0.blur(); }, t); });
    var tg = box.querySelector('.az-tg'), bd = box.querySelector('.az-bd');
    tg.onclick = function(){ isOpen = !isOpen; syncToggle(); };
    Array.prototype.forEach.call(box.querySelectorAll('.az-tab'), function(b){
      b.onclick = function(){ cur = +b.getAttribute('data-o'); pick = ''; box.querySelector('.az-dt').value = ''; show(); };
    });
    var dt = box.querySelector('.az-dt');
    dt.onchange = function(){ if (!dt.value) return; pick = dt.value; cur = -1; show(); };
    dt.addEventListener('click', function(){ try { if (dt.showPicker) dt.showPicker(); } catch(e){} });
    box.querySelector('.az-qf').onsubmit = function(e){
      e.preventDefault();
      var v = box.querySelector('.az-qi').value.replace(/\D/g, '');
      var qr = box.querySelector('.az-qr');
      if (v.length < 3) { qCode = ''; qr.innerHTML = '<div class="az-msg">Scrie numărul trenului (cel puțin 3 cifre).</div>'; return; }
      qCode = v; qOff = null; fold('.az-qr', '.az-qt', true, false); runQuery().then(function(){ fold('.az-qr', '.az-qt', true, true); });
    };
    box.addEventListener('click', function(e){
      var t = e.target; if (!t || !t.closest) return;
      var rm = t.closest('[data-rama]');
      if (rm) { openRama(rm.getAttribute('data-rama'), rm.getAttribute('data-iso')); return; }
      var tr = t.closest('[data-tren]');
      if (tr) { openTrain(tr.getAttribute('data-tren'), tr.getAttribute('data-iso')); return; }
      if (t.closest('.az-vb')) { viewName = ''; viewRole = ''; isOpen = true; show(); return; }
      var el = t.closest('[data-person]'); if (!el || !box.contains(el)) return;
      viewName = el.getAttribute('data-person'); viewRole = el.getAttribute('data-role') || '';
      var iso = el.getAttribute('data-iso'), of = iso ? offsetOfDate(iso) : null;
      if (of !== null) { if (of >= 0 && of <= 2) { cur = of; pick = ''; } else { cur = -1; pick = iso; } }
      isOpen = true; show();
      try { box.scrollIntoView({ block:'nearest', behavior:'smooth' }); } catch(x){}
    });
    built = true;
    try { var pend = sessionStorage.getItem('emx_open_train'); if (pend) { sessionStorage.removeItem('emx_open_train'); var pj = JSON.parse(pend); if (pj && pj.code) setTimeout(function(){ openTrain(pj.code, pj.iso); }, 50); } } catch(e){}
  }
  window.EMXOpenTrain = openTrain;
  function syncToggle(){
    var tg = box.querySelector('.az-tg'), bd = box.querySelector('.az-bd');
    tg.textContent = (isOpen ? 'Ascunde programul ▲' : 'Afișează programul ▼'); tg.setAttribute('aria-expanded', isOpen);
    if (isOpen) bd.removeAttribute('hidden'); else bd.setAttribute('hidden', '');
  }
  function sumHtml(r){
    return '<div class="az-sn">' + esc(r.person || memberName()) + '</div>' + r.trains.map(function(t){
      return '<div class="az-st"><b>Tren ' + esc(t.code) + ramaLink(t.code, isoD(r.dt)) + '</b>' +
        (t.prez ? '<span>Prezentare <i>' + esc(t.prez) + '</i></span>' : '') + (t.rem ? '<span>Remizare <i>' + esc(t.rem) + '</i></span>' : '') + '</div>';
    }).join('');
  }
  function paint(r, loading){
    if (!built) build();
    Array.prototype.forEach.call(box.querySelectorAll('.az-tab'), function(b, i){ b.classList.toggle('on', i === cur); });
    var w = box.querySelector('.az-dtw'), dt = box.querySelector('.az-dt'), has = cur === -1 && !!pick;
    w.classList.toggle('on', has);
    if (has) { var p = pick.split('-'); box.querySelector('.az-dtl').textContent = (+p[2]) + ' ' + MS[+p[1] - 1] + (p[0] !== String(new Date().getFullYear()) ? ' ' + p[0] : ''); if (dt.value !== pick) dt.value = pick; }
    else box.querySelector('.az-dtl').textContent = 'Data';
    box.querySelector('.az-date').textContent = r ? r.dateLabel : '';
    box.querySelector('.az-sum').innerHTML = '';
    var vh = box.querySelector('.az-vh');
    if (viewName) { vh.hidden = false; vh.innerHTML = '<span>Programul lui <b>' + esc(viewName) + '</b></span><button type="button" class="az-vb">← Programul meu</button>'; } else { vh.hidden = true; vh.innerHTML = ''; }
    box.querySelector('.az-bd').innerHTML = (loading ? '<div class="az-msg">Se încarcă…</div>' : body(r)) +
      (r && r.person ? '<div class="az-who">' + esc(r.person) + ' · ' + esc(r.role) + '</div>' : '');
    syncToggle();
  }
  async function show(){
    pMonth = false; showPerson();
    var my = ++reqId, o = (cur === -1 && pick) ? offsetOfDate(pick) : cur;
    if (o === null) { o = 0; cur = 0; pick = ''; }
    var changed = o !== curOff; curOff = o;
    var now = new Date(), dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + o);
    paint({ dateLabel: labelOf(dt, now) }, true);
    if (qCode && changed) { qOff = null; runQuery(); }      // căutarea „cine e la tren” urmează ziua aleasă în cărtonaș
    var r;
    try { await loadRame(); r = await compute(o, null, viewName, viewRole); } catch(e){ if (my === reqId) { paint({ dateLabel: labelOf(dt, now) }, false); box.querySelector('.az-bd').innerHTML = '<div class="az-msg">Nu am putut încărca fișa. Încearcă din nou.</div>'; } return; }
    if (my !== reqId) return;     // între timp s-a ales altă zi
    paint(r, false);
  }
  function init(){
    var anchor = document.getElementById('actions');
    if (!anchor || document.getElementById('azi')) return;
    css();
    box = document.createElement('div'); box.id = 'azi'; box.style.display = 'none';
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    function tick(){
      var n = memberName();
      if (!n) { box.style.display = 'none'; lastName = ''; return; }
      if (n !== lastName) { lastName = n; box.style.display = ''; cur = 0; pick = ''; viewName = ''; viewRole = ''; show(); }
    }
    tick(); setInterval(tick, 2000);
    document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') { _monthCache = {}; _jc = {}; if (lastName) show(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.EMXAzi = { compute:compute }; window.EMXAziInline = true;
})();

    })(); } catch(e){ console.error('azi', e); }
  }
  function fis(){
    if (!document.getElementById('preiaNume')) return;
    if (typeof window.preiaNume !== 'function' || typeof window.solveCells !== 'function') return;
    try {
      var bar = null;
      document.querySelectorAll('.roleBar').forEach(function(b){ if (!bar && b.style.marginBottom === '10px') bar = b; });
      if (bar) {
        var info = document.createElement('div');
        info.id = 'preiaRol'; info.style.cssText = 'font-size:.72rem;color:var(--yel);margin-bottom:6px';
        info.textContent = 'Rolul (mecanic / șef tren / vânzător bilete) se alege automat după numele tău din fișă.';
        bar.parentNode.replaceChild(info, bar);
      }
      (0, eval)(FIS);
    } catch(e){ console.error('fisa', e); }
  }
  function go(){ aziNew(); fis(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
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
    /* ---------- antetul paginilor (banner) ---------- */
    '.ed-head{background-color:#0a1220 !important;background-size:auto 100% !important;background-position:center bottom !important;background-repeat:no-repeat !important;' +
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
    '.ed-hi{position:relative}.ed-nm{font:inherit;color:inherit;background:none;border:0;border-bottom:1px dashed var(--acc);padding:0;cursor:pointer}' +
    '.ed-w{position:relative;display:inline-block}.ed-menu{position:absolute;left:100%;margin-left:10px;top:-12px;z-index:20;background:var(--surf2);border:1px solid var(--bord2);border-radius:10px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,.45)}' +
    '.ed-menu[hidden]{display:none}.ed-rs{display:block;white-space:nowrap;background:none;border:0;color:var(--txt);font:600 14px Manrope,sans-serif;padding:10px 14px;cursor:pointer;border-radius:8px}.ed-rs:active{background:var(--acc2)}' +
    '#main{min-width:0;max-width:100%}#main>#azi{min-width:0;width:calc(100% - 32px);max-width:488px;margin:-20px 16px 14px;position:relative;z-index:3;border-radius:16px;' +
      'background:var(--surf);border:1px solid var(--bord);box-shadow:0 12px 30px rgba(0,0,0,.45)}' +
    '#azi .az-tab.on,#azi .az-dtw.on{background:var(--acc2);border-color:var(--acc);color:#ff8a94}' +
    '#azi .az-tg{background:var(--surf2);border-color:var(--bord2)}' +
    '#azi .az-dtw{background:var(--surf2)}#azi .az-qb{background:var(--surf2);border:1px solid var(--bord2);color:var(--acc)}' +
    '.actions{display:grid !important;grid-template-columns:repeat(auto-fit,minmax(76px,1fr));gap:8px !important;width:calc(100% - 32px) !important;max-width:488px;margin:0 16px 12px !important}' +
    '.actions .action-btn{width:auto !important;min-height:0 !important;padding:9px 4px !important;gap:4px !important;flex-direction:column !important;align-items:center !important;justify-content:center;text-align:center;' +
      'border-radius:12px !important;background:var(--surf) !important;border:1px solid var(--bord) !important}' +
    '.actions .action-btn::before{display:none !important}' +
    '.actions .action-btn:hover{transform:none !important;border-color:var(--acc) !important}' +
    '.actions .action-icon{width:30px;height:30px;border-radius:9px;background:var(--acc2);color:var(--acc);display:grid;place-items:center;font-size:0 !important;filter:none !important}' +
    '.actions .action-icon svg{width:17px;height:17px}' +
    '.actions .action-title{font-size:11.5px !important;font-weight:600 !important;line-height:1.15;text-align:center}' +
    '.actions .action-sub{display:none !important}' +
    '.admin-row{margin:20px 16px 0 !important;width:calc(100% - 32px) !important}' +
    /* ---------- ecrane de PC ---------- */
    '@media(min-width:900px){' +
      '#main>*{max-width:1040px}.ed-ban{height:300px}.ed-ban .ed-tt{left:36px;bottom:48px}.ed-ban .logo span{font-size:56px !important}.ed-hi{font-size:18px}' +
      '#main>#azi{max-width:1008px}.actions{max-width:1008px;grid-template-columns:repeat(auto-fit,minmax(110px,150px));justify-content:center;gap:12px !important}' +
      '.actions .action-btn{padding:12px 6px !important}.actions .action-title{font-size:13px !important}' +
      'body>.app{max-width:1280px !important}body>#app{display:block;max-width:1280px;margin:0 auto}' +
    '}';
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
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1825 0 4000 236" preserveAspectRatio="xMidYMid slice"><defs>' +
      '<linearGradient id="edsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a16"/><stop offset=".55" stop-color="#0f2547"/><stop offset="1" stop-color="#1b4378"/></linearGradient>' +
      '<radialGradient id="edglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7fb2ff" stop-opacity=".55"/><stop offset="1" stop-color="#7fb2ff" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="edgr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1a31"/><stop offset="1" stop-color="#0a1220"/></linearGradient>' +
      '<linearGradient id="edfade" x1="0" y1="0" x2="0" y2="1"><stop offset=".62" stop-color="#0a1220" stop-opacity="0"/><stop offset="1" stop-color="#0a1220"/></linearGradient>' +
      '<radialGradient id="edred" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff4a58" stop-opacity=".9"/><stop offset="1" stop-color="#ff4a58" stop-opacity="0"/></radialGradient></defs>' +
      '<rect x="-1825" width="4000" height="236" fill="url(#edsky)"/>' +
      '<g fill="#cfe0ff" opacity=".7"><circle cx="40" cy="30" r=".9"/><circle cx="92" cy="18" r=".7"/><circle cx="150" cy="40" r=".8"/><circle cx="238" cy="24" r=".9"/><circle cx="300" cy="46" r=".7"/><circle cx="318" cy="16" r=".8"/><circle cx="64" cy="62" r=".6"/></g>' +
      '<ellipse cx="175" cy="126" rx="150" ry="34" fill="url(#edglow)"/>' +
      '<path d="M-1825 124 L0 126 L60 118 L110 123 L175 116 L240 122 L300 117 L350 124 L2175 122 V236 H-1825Z" fill="#071022"/>' +
      '<rect x="-1825" y="126" width="4000" height="110" fill="url(#edgr)"/>';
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
      '<rect x="-1825" width="4000" height="236" fill="url(#edfade)"/></svg>';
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
      var n = first();
      if (!hi.firstChild) hi.innerHTML = '<span class="ed-g"></span><span class="ed-w"><button type="button" class="ed-nm" aria-haspopup="true"></button><div class="ed-menu" hidden><button type="button" class="ed-rs">✎ Resetează numele</button></div></span>';
      hi.querySelector('.ed-g').textContent = n ? g + ', ' : g;
      var nb = hi.querySelector('.ed-nm'); nb.textContent = n; hi.querySelector('.ed-w').style.display = n ? '' : 'none';
    }
    hello(); setInterval(hello, 5000);
    var menu = hi.querySelector('.ed-menu');
    hi.querySelector('.ed-nm').addEventListener('click', function(e){ e.stopPropagation(); menu.hidden = !menu.hidden; });
    hi.querySelector('.ed-rs').addEventListener('click', function(){ menu.hidden = true; if (window.__emxReset) window.__emxReset(); else if (window.EMXMember) window.EMXMember.reset(); });
    document.addEventListener('click', function(){ menu.hidden = true; });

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
