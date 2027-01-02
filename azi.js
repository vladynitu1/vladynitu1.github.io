/* ===== Cardul „Azi / Mâine / Poimâine” de pe prima pagină =====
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
      if(words.length > 0 && words.every(w => NON_NAME.has(w) || /^efect?$/i.test(w))) return false; // "Serv efec" (fără t) apare la capăt de pagină
      if(/^(Ore|CO)\b/i.test(t)) return false; // etichete „Ore serv prestat”, „Ore de noapte”, „CO inceput luna” lipite de nume
      if(/Interregional|Călători|SRL|Brasov|Brașov|Bucuresti|București|Cluj/i.test(t)) return false; // antet de pagină lipit de nume (ex. SC Interregional Călători SRL PL Brasov)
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
    defs.push({ k, fl, segOf, sg, first, last, zl: turnusZile(segs), navS: t.navS, navE: t.navE, sch, sch2 });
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
    const toks = normalize(nm).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
    const key = t.cat + '|' + t.block.role + '|' + toks;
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
      for(const t of its){ if(t.block.days.indexOf(d) >= 0){ dayCodes[d] = (t.block.dayCodes[d] || []).slice(); break; } }
    }
    const newest = its[0];
    const block = Object.assign({}, newest.block, { dayCodes, merged: true });
    out.push({ pos: g.pos, t: { block, cat: newest.cat, doc: newest.doc, docs: its.map(x => x.doc) } });
  });
  out.sort((a, b) => a.pos - b.pos);
  return out.map(x => x.t);
}

function buildAnnotation(block, set){
  const defs = turnusDefs(set); if(!defs.length) return null;
  const cells = [];
  for(let d=1; d<=31; d++){
    cells[d] = [];
    (block.dayCodes[d] || []).forEach((tok, oi) => { const c = normTok(tok); if(TRAIN_RE.test(c)) cells[d].push({ c: c.toLowerCase(), oi }); });
  }
  const sol = solveTurnusuri(cells, 31, defs), byK = {}; defs.forEach(t => byK[t.k] = t);
  const ann = {};
  sol.res.forEach(r => {
    const t = byK[r.k];
    const cap = r.d === 1 && !r.used[0].take.some(x => x.f === 0);
    r.used.forEach(u => u.take.forEach(x => {
      const si = t.segOf[x.f], sg = t.sg[si], a = { k: t.k, ord: r.d * 1000 + x.f, cap: cap && x.oi === 0 };
      if(!cap && sg && t.first[si] === x.f && sg.prez) a.prez = sg.prez;
      if(sg && t.last[si] === x.f && sg.iesire) a.rem = sg.iesire;
      if(t.sch && t.sch[x.f] && !(cap && x.oi === 0 && t.sch[x.f] >= '12:00')) a.sch = t.sch[x.f];
      if(t.sch2 && t.sch2[x.f]) a.sch2 = t.sch2[x.f];
      const hasNav = v => v && (String(v.n || '').trim() || String(v.o || '').trim() || String(v.s || '').trim());
      if(!cap && si === 0 && t.first[si] === x.f && hasNav(t.navS)) a.navS = t.navS;
      if(si === t.sg.length - 1 && t.last[si] === x.f && hasNav(t.navE)) a.navE = t.navE;
      (ann[u.day] = ann[u.day] || {})[x.oi] = a;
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
function pickAnn(rk, sets, filename, block, year){
    var loc = fileLoc(filename), keys;
    // Fișa „... bucuresti.pdf” conține și oameni de la Brașov: încercăm întâi punctul din nume,
    // dar dacă alt set al rolului se potrivește mult mai bine persoanei, îl luăm pe acela.
    keys = Object.keys(sets).filter(function(k){ return k === rk || k.indexOf(rk + '|') === 0; }).sort(function(a, b){ return a === rk ? -1 : b === rk ? 1 : a < b ? -1 : 1; });
    if (loc) { var pref = nrmL(loc) === 'bucuresti' ? rk : rk + '|' + loc; keys.sort(function(a, b){ return a === pref ? -1 : b === pref ? 1 : 0; }); }
    var best = null, bs = -1;
    keys.forEach(function(k){
      if (!sets[k] || !Object.keys(sets[k]).length) return;
      var A = buildAnnotation(block, setVechi(k, sets[k], year)), sc = annScore(A);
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
      out.push({ name:o.block.name, role:o.block.role });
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
    return res;
  }

  /* ---- afișare ---- */
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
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
      if (tr) { var code = tr.getAttribute('data-tren'), iso2 = tr.getAttribute('data-iso'); ov.remove();
        if (typeof window.EMXOpenTrain === 'function') window.EMXOpenTrain(code, iso2);
        else { try { sessionStorage.setItem('emx_open_train', JSON.stringify({ code:code, iso:iso2 })); } catch(x){} location.href = 'index.html'; }
        return; }
      if (e.target === ov || e.target.closest('.emx-rama-x')) ov.remove();
    });
  }

  function css(){
    if (document.getElementById('azi-css')) return;
    var s = document.createElement('style'); s.id = 'azi-css';
    s.textContent =
      '#azi,#emx-pm .az-box{width:100%;max-width:520px;box-sizing:border-box;margin:0 0 12px;padding:14px;border-radius:14px;text-align:left;' +
        'background:var(--acc2,rgba(255,31,61,.14));border:1px solid var(--acc,#ff1f3d);color:var(--txt,#f0d8d8)}' +
      '#azi .az-tabs,#emx-pm .az-tabs{display:flex;gap:6px;margin-bottom:10px}' +
      '#azi,#emx-pm .az-tab{flex:1;padding:8px 4px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txtm,#c08a8a);font:600 13px inherit;font-family:inherit;cursor:pointer}' +
      '#azi,#emx-pm .az-tab.on{background:var(--acc2,rgba(255,31,61,.14));border-color:var(--acc,#ff1f3d);color:var(--acc,#ff1f3d)}' +
      '#azi,#emx-pm .az-tg{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;padding:10px;border-radius:9px;border:1px solid var(--acc,#ff1f3d);background:var(--surf,#0d0808);color:var(--txt,#f0d8d8);font:700 14px inherit;font-family:inherit;cursor:pointer}' +
      '#azi,#emx-pm .az-tg:hover{filter:brightness(1.15)}#azi .az-bd{margin-top:10px}' +
      '#azi,#emx-pm .az-date{font-size:13px;color:var(--txtm,#c08a8a);margin-bottom:8px}' +
      '#azi,#emx-pm .az-tr{padding:10px 0;border-top:1px solid var(--bord,#3d1414)}#azi .az-tr:first-of-type{border-top:0;padding-top:2px}' +
      '#azi,#emx-pm .az-code{font-size:17px;font-weight:700}#azi .az-code small{font-size:12px;font-weight:400;color:var(--txtm,#c08a8a)}' +
      '#azi,#emx-pm .az-hr{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}' +
      '#azi,#emx-pm .az-chip{font-size:13px;padding:4px 9px;border-radius:7px;background:var(--surf,#0d0808);color:var(--txt,#f0d8d8)}' +
      '#azi,#emx-pm .az-chip b{color:var(--acc,#ff1f3d)}' +
      '#azi,#emx-pm .az-crew{font-size:14px;line-height:1.45;color:var(--txt,#f0d8d8);margin-top:4px}#azi .az-crew span{color:var(--txtm,#c08a8a);font-size:12px}' +
      '#azi,#emx-pm .az-msg{font-size:14px;color:var(--txtm,#c08a8a);padding:6px 0}' +
      '#azi,#emx-pm .az-tm{margin-top:6px;font-size:13px;color:var(--txtm,#c08a8a)}#azi .az-tm b{color:var(--txt,#f0d8d8)}#azi .az-tm i{font-style:normal;color:var(--acc,#ff1f3d)}' +
      '#azi .az-tabs,#emx-pm .az-tabs .az-dt{flex:1.4;min-width:0;padding:7px 6px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txtm,#c08a8a);font:600 13px inherit;font-family:inherit;color-scheme:dark;cursor:pointer}#azi .az-tabs .az-dt.on{background:var(--acc2,rgba(255,31,61,.14));border-color:var(--acc,#ff1f3d);color:var(--acc,#ff1f3d)}' +
      '#azi,#emx-pm .az-nav{margin:0 0 10px;padding:10px 12px;border-radius:10px;border:2px solid var(--acc,#ff1f3d);background:var(--surf,#0d0808);box-shadow:0 0 14px var(--acc2,rgba(255,31,61,.14))}' +
      '#azi,#emx-pm .az-nav.intors{margin:10px 0 0}' +
      '#azi,#emx-pm .az-nl{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--acc,#ff1f3d)}' +
      '#azi,#emx-pm .az-nv{font-size:20px;font-weight:800;margin-top:3px;color:var(--txt,#f0d8d8)}#azi .az-nv b{color:var(--acc,#ff1f3d)}' +
      '#azi,#emx-pm .az-who{font-size:12px;color:var(--txtm,#c08a8a);margin-top:8px}' +
      '#azi,#emx-pm .az-me{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--bord,#3d1414);font-size:12px;color:var(--txtm,#c08a8a)}' +
      '#azi,#emx-pm .az-me b{color:var(--txt,#f0d8d8)}#azi .az-rs{padding:6px 10px;border-radius:8px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txtm,#c08a8a);font:600 12px inherit;font-family:inherit;cursor:pointer}#azi .az-rs:hover{color:var(--acc,#ff1f3d);border-color:var(--acc,#ff1f3d)}';
    s.textContent +=
      '#emx-pm{position:fixed;inset:0;z-index:99999;display:flex;align-items:flex-start;justify-content:center;padding:max(14px,env(safe-area-inset-top)) 12px 14px;background:rgba(0,0,0,.65);overflow:auto}' +
      '#emx-pm .az-box{width:100%;max-width:560px;box-sizing:border-box;margin:auto 0;padding:14px;border-radius:14px;background:var(--surf,#0d1420);border:1px solid var(--acc,#ff1f3d);color:var(--txt,#f0d8d8)}' +
      '#emx-pm .pm-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}#emx-pm .pm-n{font-size:18px;font-weight:800}' +
      '#emx-pm .pm-x{width:36px;height:36px;border-radius:9px;border:1px solid var(--bord2,#5c1c1c);background:var(--surf2,#160c0c);color:var(--txt,#f0d8d8);font-size:18px;cursor:pointer}' +
      '.az-pn,[data-person]{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}' +
      '.az-crew .az-pn{color:var(--acc,#ff1f3d);font-weight:600}';
    document.head.appendChild(s);
  }
  var cur = 0, pick = '', reqId = 0, lastName = '', box = null, isOpen = false;   // programul e ascuns până se apasă „Afișează programul”

  /* Rama care intră la revizie Alstom nu merge la Băneasa, ci la București-Grivița (aceleași ore);
     la fel trenul cu care iese a doua zi dimineață pleacă din Grivița, nu din Băneasa. */
  function grivitaFix(name, code, iso, isDest){
    if (!name || !/baneasa|băneasa/i.test(name) || !code || !iso || !RAME) return name;
    var c = String(code).replace(/\D/g, ''), day = rameDay(iso), r = ramaOf(c, iso);
    if (!day || !r) return name;
    var arr = day[r] || [];
    if (isDest && (day._revizie || []).indexOf(r) >= 0 && arr[arr.length - 1] === c) return 'Bucuresti-Grivita';
    if (!isDest && arr[0] === c) { var pd = rameDay(prevIso(iso)); if (pd && (pd._revizie || []).indexOf(r) >= 0) return 'Bucuresti-Grivita'; }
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
    var dus = kind === 'dus', parts = [v.n && ('Tren <b>' + esc(v.n) + ramaLink(v.n, iso) + '</b>'), v.o && ('plecare <b>' + esc(v.o) + '</b>'), v.s && ('sosire <b>' + esc(v.s) + '</b>')].filter(Boolean).join(' · ');
    return '<div class="az-nav ' + kind + '"><div class="az-nl">🚆 Navetă ' + (dus ? 'dus · Ploiești → București' : 'întors · București → Ploiești') + '</div><div class="az-nv">' + parts + '</div></div>';
  }
  function body(r){
    if (r.state === 'nomember') return '<div class="az-msg">Introdu numele ca să-ți arăt ziua.</div>';
    if (r.state === 'nofisa') return '<div class="az-msg">Nu există fișă încărcată pentru ' + esc(r.monthLabel) + '.</div>';
    if (r.state === 'notfound' && r.other) return '<div class="az-msg">Nu găsesc persoana în fișele din ' + esc(r.monthLabel) + '.</div>';
    if (r.state === 'notfound') return '<div class="az-msg">Nu te găsesc în fișele din ' + esc(r.monthLabel) + '. Verifică numele sau caută în Fișa de lucru.</div>';
    if (r.state === 'multi') return '<div class="az-msg">Numele tău se potrivește cu mai multe persoane. Caută în Fișa de lucru.</div>';
    if (r.state === 'free') return '<div class="az-msg">' + (r.other ? 'Nu are tren' : 'Nu ai tren') + ' în această zi (liber / CO / altă însemnare).</div>';
    if (r.state === 'free_') return '<div class="az-msg">Nu ai tren în această zi (liber / CO / altă însemnare).</div>';
    var nvTop = null, nvBot = null;
    r.trains.forEach(function(t){ if (t.navS && !nvTop) nvTop = t.navS; if (t.navE) nvBot = t.navE; });
    return navBox(nvTop, 'dus', isoD2(r.dt)) + r.trains.map(function(t){
      var hr = (t.prez ? '<span class="az-chip">Prezentare <b>' + esc(t.prez) + '</b></span>' : '') + (t.sch ? '<span class="az-chip">Schimb stația: <b>' + esc(t.sch) + '</b></span>' : '') + ((t.rem && !t.sch2) ? '<span class="az-chip">Remizare <b>' + esc(t.rem) + '</b></span>' : '');
      var crew = t.crew.length ? 'Cu: ' + t.crew.map(function(c){ return '<a class="az-pn" data-person="' + esc(c.name) + '" data-role="' + esc(c.role) + '">' + esc(c.name) + '</a> <span>(' + esc(c.role) + ')</span>'; }).join(', ') : '<span>Niciun coleg găsit pe acest tren.</span>';
      return '<div class="az-tr"><div class="az-code">Tren ' + esc(t.code) + ramaLink(t.code, isoD2(r.dt)) + (t.span ? ' <small>(ziua ' + esc(t.span) + ')</small>' : '') + '</div>' +
        (hr ? '<div class="az-hr"' + (t.sch ? ' style="flex-direction:column;align-items:flex-start"' : '') + '>' + hr + '</div>' : '') + tmHtml(t, t.code, isoD2(r.dt)) + (t.sch2 ? '<div class="az-hr" style="flex-direction:column;align-items:flex-start"><span class="az-chip">Schimb stația: <b>' + esc(t.sch2) + '</b></span>' + (t.rem ? '<span class="az-chip">Remizare <b>' + esc(t.rem) + '</b></span>' : '') + '</div>' : '') + '<div class="az-crew">' + crew + '</div></div>';
    }).join('') + navBox(nvBot, 'intors', isoD2(r.dt));
  }
  function paint(r, loading){
    var labels = ['Azi', 'Mâine', 'Poimâine'];
    box.innerHTML = '<div class="az-tabs">' + labels.map(function(l, i){ return '<button type="button" class="az-tab' + (i === cur ? ' on' : '') + '" data-o="' + i + '">' + l + '</button>'; }).join('') + '<input type="date" class="az-dt' + (cur === -1 && pick ? ' on' : '') + '" value="' + esc(pick) + '" title="Alege o dată" aria-label="Alege o dată"></div>' +
      '<div class="az-date">' + esc(r ? r.dateLabel : '') + '</div>' +
      '<button type="button" class="az-tg" aria-expanded="' + isOpen + '"></button>' +
      '<div class="az-bd"' + (isOpen ? '' : ' hidden') + '>' + (loading ? '<div class="az-msg">Se încarcă…</div>' : body(r)) +
      (r && r.person ? '<div class="az-who">' + esc(r.person) + ' · ' + esc(r.role) + '</div>' : '') + '</div>' +
      '<div class="az-me"><span>Nume: <b>' + esc(memberName()) + '</b></span><button type="button" class="az-rs">✎ Resetează numele</button></div>';
    var rs = box.querySelector('.az-rs');
    if (rs) rs.onclick = function(){ if (window.EMXMember) window.EMXMember.reset(); };
    var tg = box.querySelector('.az-tg'), bd = box.querySelector('.az-bd');
    function lab(){ tg.textContent = (isOpen ? 'Ascunde programul ▲' : 'Afișează programul ▼'); tg.setAttribute('aria-expanded', isOpen); if (isOpen) bd.removeAttribute('hidden'); else bd.setAttribute('hidden', ''); }
    lab();
    tg.onclick = function(){ isOpen = !isOpen; lab(); };
    Array.prototype.forEach.call(box.querySelectorAll('.az-tab'), function(b){
      b.onclick = function(){ cur = +b.getAttribute('data-o'); pick = ''; show(); };
    });
    var dt = box.querySelector('.az-dt');
    if (dt) dt.onchange = function(){ if (!dt.value) return; pick = dt.value; cur = -1; show(); };
  }
  async function show(){
    var my = ++reqId, o = (cur === -1 && pick) ? offsetOfDate(pick) : cur;
    if (o === null) { o = 0; cur = 0; pick = ''; }
    var now = new Date(), dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + o);
    paint({ dateLabel: labelOf(dt, now) }, true);
    var r;
    try { await loadRame(); r = await compute(o); } catch(e){ if (my === reqId) box.innerHTML = '<div class="az-msg">Nu am putut încărca fișa. Încearcă din nou.</div>'; return; }
    if (my !== reqId) return;     // între timp s-a ales altă zi
    paint(r, false);
  }
  /* ---- fereastra „Programul persoanei”: Azi / Mâine / Poimâine / Data ---- */
  var pm = null;
  function dayOfIso(v){ return offsetOfDate(v); }
  function openPerson(name, role, iso){
    css();
    var off = iso ? offsetOfDate(iso) : 0, st = { cur: off === null ? 0 : (off >= 0 && off <= 2 ? off : -1), pick: (off !== null && (off < 0 || off > 2)) ? iso : '', id: 0 };
    if (pm) pm.remove();
    pm = document.createElement('div'); pm.id = 'emx-pm';
    document.body.appendChild(pm);
    pm.addEventListener('click', function(e){ if (e.target === pm) close(); });
    function close(){ if (pm) { pm.remove(); pm = null; } }
    async function go(){
      var my = ++st.id, o = (st.cur === -1 && st.pick) ? offsetOfDate(st.pick) : st.cur; if (o === null) { o = 0; st.cur = 0; st.pick = ''; }
      var now = new Date(), dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + o);
      draw({ dateLabel: labelOf(dt, now) }, true);
      var r; try { await loadRame(); r = await compute(o, null, name, role); } catch(e){ r = { state:'notfound', other:true, monthLabel:'', dateLabel: labelOf(dt, now) }; }
      if (my === st.id && pm) draw(r, false);
    }
    function draw(r, loading){
      if (!pm) return;
      var L = ['Azi', 'Mâine', 'Poimâine'];
      pm.innerHTML = '<div class="az-box"><div class="pm-h"><div class="pm-n">' + esc(name) + '</div><button type="button" class="pm-x" aria-label="Închide">✕</button></div>' +
        '<div class="az-tabs">' + L.map(function(l, i){ return '<button type="button" class="az-tab' + (i === st.cur ? ' on' : '') + '" data-o="' + i + '">' + l + '</button>'; }).join('') +
        '<input type="date" class="az-dt' + (st.cur === -1 && st.pick ? ' on' : '') + '" value="' + esc(st.pick) + '" title="Alege o dată"></div>' +
        '<div class="az-date">' + esc(r.dateLabel || '') + '</div><div class="az-bd">' + (loading ? '<div class="az-msg">Se încarcă…</div>' : body(r)) +
        (r.person ? '<div class="az-who">' + esc(r.person) + ' · ' + esc(r.role) + '</div>' : '') + '</div></div>';
      pm.querySelector('.pm-x').onclick = close;
      Array.prototype.forEach.call(pm.querySelectorAll('.az-tab'), function(b){ b.onclick = function(){ st.cur = +b.getAttribute('data-o'); st.pick = ''; go(); }; });
      var d = pm.querySelector('.az-dt'); d.onchange = function(){ if (d.value) { st.pick = d.value; st.cur = -1; go(); } };
    }
    go();
  }
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && pm) { pm.remove(); pm = null; } });
  document.addEventListener('click', function(e){
    var rm = e.target.closest && e.target.closest('[data-rama]');
    if (rm) { e.preventDefault(); e.stopPropagation(); openRama(rm.getAttribute('data-rama'), rm.getAttribute('data-iso')); return; }
    var el = e.target.closest && e.target.closest('[data-person]'); if (!el) return;
    if (window.EMXAziInline && el.closest('#azi')) return;      // pe prima pagină programul se arată în cardul „Azi”, nu în fereastră
    e.preventDefault(); e.stopPropagation();
    var iso = el.getAttribute('data-iso') || '';
    if (!iso && pm && pm.contains(el)) { var t = pm.querySelector('.az-dt'); iso = t && t.value || isoOf(pm.querySelector('.az-tab.on') ? +pm.querySelector('.az-tab.on').getAttribute('data-o') : 0); }
    else if (!iso && box && box.contains(el)) iso = (cur === -1 && pick) ? pick : isoOf(cur < 0 ? 0 : cur);
    else if (!iso && typeof window.EMXPersonDay === 'function') iso = window.EMXPersonDay(el) || '';
    openPerson(el.getAttribute('data-person'), el.getAttribute('data-role') || '', iso);
  }, true);

  function init(){
    var anchor = document.getElementById('actions');
    if (!anchor || document.getElementById('azi')) return;
    css();
    box = document.createElement('div'); box.id = 'azi'; box.style.display = 'none';
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    function tick(){
      var n = memberName();
      if (!n) { box.style.display = 'none'; lastName = ''; return; }
      if (n !== lastName) { lastName = n; box.style.display = ''; cur = 0; pick = ''; show(); }
    }
    tick(); setInterval(tick, 2000);
    document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') { _monthCache = {}; _jc = {}; if (lastName) show(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.EMXAzi = { compute:compute, openPerson:openPerson, isoOf:isoOf };
})();
