/* Import turnusuri din schemă (PDF sau imagine) — EMX
 * Logica schemei:
 *  - rândurile „Prezentare” / „Remizare” dau segmentele (perechi în ordine, de la stânga la dreapta)
 *  - triunghiul albastru (dormitor) între două segmente le leagă în același turnus
 *  - linia unui turnus e un drum cronologic prin stații: fiecare oră din grafic e un vârf (stația se citește
 *    după rândul stației); între stații diferite = tren, aceeași stație = așteptare
 *  - trenurile primesc numerele din etichete, în ordinea de la stânga la dreapta
 *  - o așteptare care are 2 etichete de tren în ea = deplasare scurtă (ex. București → Băneasa → București)
 */
(function (root) {
  'use strict';

  const noDia = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const T_RE = /(\d{1,2})[:.](\d{2})/g;
  const mins = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? (+m[1]) * 60 + (+m[2]) : -1; };
  const hhmm = t => { const m = /(\d{1,2})[:.](\d{2})/.exec(t); return m ? String(+m[1]).padStart(2, '0') + ':' + m[2] : ''; };
  const circ = (t, from) => ((mins(t) - mins(from)) % 1440 + 1440) % 1440;
  const inWin = (t, p, r) => circ(t, p) <= circ(r, p);

  /* ───── pixeli ───── */
  function px(img, x, y) { const i = (y * img.width + x) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; }
  function isDark(r, g, b) { return r < 120 && g < 120 && b < 120; }
  function isBlue(r, g, b) { return b > 150 && r < 100 && g < 100; }

  function findTriangles(img, minArea) {
    const W = img.width, H = img.height, seen = new Uint8Array(W * H), out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x; if (seen[k]) continue;
      const i = k * 4; if (!isBlue(img.data[i], img.data[i + 1], img.data[i + 2])) continue;
      const st = [k]; seen[k] = 1; let n = 0, sx = 0, sy = 0, mnx = x, mxx = x, mny = y, mxy = y;
      while (st.length) {
        const c = st.pop(), cx = c % W, cy = (c - cx) / W; n++; sx += cx; sy += cy;
        if (cx < mnx) mnx = cx; if (cx > mxx) mxx = cx; if (cy < mny) mny = cy; if (cy > mxy) mxy = cy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const nk = ny * W + nx; if (seen[nk]) continue; const ni = nk * 4;
          if (isBlue(img.data[ni], img.data[ni + 1], img.data[ni + 2])) { seen[nk] = 1; st.push(nk); }
        }
      }
      if (n >= minArea) out.push({ x: sx / n, y: sy / n, area: n, w: mxx - mnx + 1, h: mxy - mny + 1 });
    }
    return out;
  }

  function verticalBorders(img, y0, y1) {
    const W = img.width, cols = [];
    for (let x = 0; x < W; x++) {
      let c = 0; for (let y = y0; y <= y1; y++) { const [r, g, b] = px(img, x, y); if (isDark(r, g, b)) c++; }
      cols.push(c / (y1 - y0 + 1));
    }
    const xs = []; let run = [];
    for (let x = 0; x < W; x++) {
      if (cols[x] >= 0.72) run.push(x); else if (run.length) { xs.push((run[0] + run[run.length - 1]) / 2); run = []; }
    }
    if (run.length) xs.push((run[0] + run[run.length - 1]) / 2);
    return xs;
  }

  function nearLine(img, tk, pad, mask) {
    const W = img.width, H = img.height, x0 = Math.max(0, Math.floor(tk.x - tk.w / 2 - pad)), x1 = Math.min(W - 1, Math.ceil(tk.x + tk.w / 2 + pad));
    const y0 = Math.max(0, Math.floor(tk.y - tk.h / 2 - pad * 2.2)), y1 = Math.min(H - 1, Math.ceil(tk.y + tk.h / 2 + pad * 2.2));
    let n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (mask[y * W + x]) continue; const [r, g, b] = px(img, x, y); if (isDark(r, g, b)) n++;
    }
    return n;
  }

  function plateaus(img, x0, x1, y0, y1, minRun, maxRun) {
    const out = [];
    for (let y = y0; y <= y1; y++) {
      let s = -1;
      for (let x = x0; x <= x1 + 1; x++) {
        const d = x <= x1 && (() => { const [r, g, b] = px(img, x, y); return isDark(r, g, b); })();
        if (d && s < 0) s = x;
        if (!d && s >= 0) { const len = x - s; if (len >= minRun && len <= maxRun) out.push({ x0: s, x1: x - 1, y, len }); s = -1; }
      }
    }
    // unește rândurile consecutive (linia are grosime)
    const m = [];
    out.sort((a, b) => a.y - b.y || a.x0 - b.x0).forEach(r => {
      const q = m.find(o => Math.abs(o.y1 - r.y) <= 2 && r.x0 <= o.x1 && r.x1 >= o.x0);
      if (q) { q.y1 = r.y; q.x0 = Math.min(q.x0, r.x0); q.x1 = Math.max(q.x1, r.x1); q.ys.push(r.y); } else m.push({ x0: r.x0, x1: r.x1, y1: r.y, ys: [r.y] });
    });
    return m.map(o => ({ x0: o.x0, x1: o.x1, y: o.ys.reduce((a, b) => a + b, 0) / o.ys.length, len: o.x1 - o.x0 + 1 }));
  }

  /* ───── tokeni ───── */
  function normTokens(raw) {
    const out = [];
    raw.forEach(r => {
      const s = String(r.t || '').trim(); if (!s) return;
      const ms = [...s.matchAll(T_RE)];
      const w = r.w || s.length * (r.h || 10) * 0.55, h = r.h || 10;
      if (ms.length) {
        ms.forEach(m => {
          const cx = r.x - w / 2 + ((m.index + m[0].length / 2) / s.length) * w;
          out.push({ k: 'time', t: hhmm(m[0]), x: cx, y: r.y, w: Math.max(8, (m[0].length / s.length) * w), h });
        });
      } else if (/^\d{5,6}\*{0,2}$/.test(s)) out.push({ k: 'train', t: s.replace(/\*/g, ''), x: r.x, y: r.y, w, h });
      else if (/^R\*?$/.test(s) && r.isLab !== false) out.push({ k: 'train', t: 'R', x: r.x, y: r.y, w, h, lone: true });
      else out.push({ k: 'word', t: s, n: noDia(s), x: r.x, y: r.y, w, h });
    });
    return out;
  }

  const sq = s => noDia(s).replace(/[^a-z0-9]/g, '');

  /* lipește fragmentele de text (litere/silabe separate, cuvinte desparțite) de pe același rând */
  function mergeFragments(raw) {
    const items = raw.map(r => {
      const h = r.h || 10, s = String(r.t || ''), w = r.w || s.length * h * 0.55;
      return { s: s.trim(), x: r.x, y: r.y, h: h, l: r.x - w / 2, r: r.x + w / 2 };
    }).filter(r => r.s);
    const isNum = s => /^[\d:.]{1,4}$/.test(s);
    const isAlpha = s => !/\d{1,2}[:.]\d{2}/.test(s) && !/^\d{5,6}\*{0,2}$/.test(s) && !isNum(s) && !/^R\*?$/.test(s);
    const lines = [];
    items.sort((a, b) => a.y - b.y).forEach(it => {
      const ln = lines.find(l => Math.abs(l.y - it.y) <= 0.45 * Math.max(l.h, it.h));
      if (ln) { ln.its.push(it); ln.y = (ln.y * (ln.its.length - 1) + it.y) / ln.its.length; ln.h = Math.max(ln.h, it.h); } else lines.push({ y: it.y, h: it.h, its: [it] });
    });
    const out = [];
    lines.forEach(ln => {
      ln.its.sort((a, b) => a.l - b.l);
      let cur = null;
      const flush = () => { if (cur) out.push({ t: cur.s, x: (cur.l + cur.r) / 2, y: cur.y, w: cur.r - cur.l, h: cur.h }); cur = null; };
      ln.its.forEach(it => {
        if (!cur) { cur = { ...it }; return; }
        const gap = it.l - cur.r, h = Math.max(cur.h, it.h);
        if (isNum(cur.s) && isNum(it.s) && cur.s.length + it.s.length <= 5 && gap < 0.3 * h && gap > -0.5 * h) { cur.s += it.s; cur.r = Math.max(cur.r, it.r); }
        else if (isAlpha(cur.s) && isAlpha(it.s) && gap < 0.9 * h && gap > -0.5 * h) { cur.s += (gap > 0.28 * h ? ' ' : '') + it.s; cur.r = Math.max(cur.r, it.r); cur.h = h; }
        else { flush(); cur = { ...it }; }
      });
      flush();
    });
    return out;
  }

  /* fonturi fără tabel Unicode: codurile glifelor ies deplasate cu 29 (ex. „%UD܈RY” = „Brașov”) */
  function unshift29(t) {
    return Array.from(String(t)).map(ch => { const c = ch.charCodeAt(0); return c === 1800 ? 'ș' : c === 1799 ? 'Ș' : (c >= 3 && c <= 0x61) ? String.fromCharCode(c + 29) : ch; }).join('');
  }
  function classifyStation(t) {
    const q = sq(t);
    if (/tria[jl]/.test(q)) return 'Brasov Triaj';
    if (/bucur|ucures|bucu/.test(q)) return 'Bucuresti Nord';
    if (/b.?neas|aneasa/.test(q)) return 'Baneasa';
    if (/ploi|p1oi|oiest/.test(q)) return 'Ploiesti Vest';
    if (/griv/.test(q)) return 'Grivita';
    if (/^bra.{0,2}ov/.test(q) || /^bras/.test(q)) return 'Brasov';
    return '';
  }

  /* stațiile se caută DOAR în coloana din stânga (x < edge), ca să nu le încurce titlul */
  function findStations(words, yFrom, yTo, edge, rs) {
    const cand = words.filter(w => w.y > yFrom && w.y < yTo && w.x + w.w / 2 <= edge + 4)
      .map(w => ({ name: classifyStation(w.t), y: w.y })).filter(c => c.name).sort((a, b) => a.y - b.y);
    const st = [], add = c => { if (!st.find(s => s.name === c.name)) st.push({ name: c.name, y: c.y }); };
    cand.filter(c => c.name !== 'Brasov').forEach(add);
    const tr = st.find(s => s.name === 'Brasov Triaj');
    const b = cand.find(c => c.name === 'Brasov' && !(tr && Math.abs(c.y - tr.y) < 0.8 * rs));
    if (b) add(b);
    return st.sort((a, b) => a.y - b.y);
  }

  /* marginea dreaptă a coloanei „Stațiile/nr.ech” */
  function leftEdge(img, toks, yP, rs) {
    const W = img.width;
    const y0 = Math.max(0, Math.round(yP - 8 * rs)), y1 = Math.max(y0 + 2, Math.round(yP - rs));
    const b = verticalBorders(img, y0, Math.min(img.height - 1, y1));
    const lo = b.filter(x => x < 0.03 * W), hi = b.find(x => x >= 0.03 * W && x <= 0.3 * W);
    if (hi !== undefined) return { x0: lo.length ? lo[lo.length - 1] + 3 : 0, x1: hi };
    const tms = toks.filter(t => t.k === 'time' && t.y > yP - 20 * rs && t.y < yP + 6 * rs);
    const m = tms.length ? Math.min(...tms.map(t => t.x - t.w / 2)) - 2 : 0.1 * W;
    return { x0: 0, x1: m };
  }

  const nearestStation = (st, y, off) => st.reduce((b, s) => Math.abs(s.y - (y - (off || 0))) < Math.abs(b.y - (y - (off || 0))) ? s : b, st[0]);

  /* ───── parser principal ───── */
  function parse(rawTokens, img, opt) {
    opt = opt || {};
    const warn = [], dbg = [];
    const toks = normTokens(mergeFragments(rawTokens)), W = img.width, H = img.height;
    const words = toks.filter(t => t.k === 'word');
    const wP0 = words.find(w => /pre.?enta|rezentar/.test(w.n)), wR0 = words.find(w => /remi.?are|emizar/.test(w.n));
    let yP, yR;
    if (wP0 && wR0) { yP = wP0.y; yR = wR0.y; }
    else {
      // OCR-ul a ratat un rând: deduc poziția din celelalte etichete (Prezentare 0, Ieșire 1, Schimb 2, Intrare 3, Remizare 4, SCML 6, TCEL 7)
      const defs = [[0, /pre.?enta|rezentar/], [1, /ie.?ire/], [2, /schim/], [3, /intrar/], [4, /remi.?are|emizar/], [6, /scml/], [7, /tcel/]];
      const an = []; defs.forEach(d => { const w = words.find(x => x.x < 0.22 * W && d[1].test(sq(x.t))); if (w) an.push([d[0], w.y]); });
      if (!an.length) return { skip: true, err: 'Nu e o schemă de turnus (nu văd „Prezentare” / „Remizare”).', warn };
      if (an.length < 2) return { err: 'Citesc prea puțin din etichetele rândurilor (Prezentare/Remizare/Schimb…) — textul nu e citit complet.', warn };
      const sl = []; for (let i = 0; i < an.length; i++) for (let j = i + 1; j < an.length; j++) sl.push((an[j][1] - an[i][1]) / (an[j][0] - an[i][0]));
      sl.sort((a, b) => a - b); const r0 = sl[Math.floor(sl.length / 2)];
      const o = an.map(q => q[1] - q[0] * r0).sort((a, b) => a - b), y0 = o[Math.floor(o.length / 2)];
      yP = y0; yR = y0 + 4 * r0; warn.push('Rândurile Prezentare/Remizare le-am dedus din ' + an.length + ' etichete de rând citite.');
    }
    const rs = (yR - yP) / 4, tol = rs * 0.48;
    if (!(rs > 2)) return { err: 'Rândurile „Prezentare” și „Remizare” sunt într-o ordine/poziție neașteptată.', warn };
    words.forEach(w => { if (!classifyStation(w.t)) { const d = unshift29(w.t); if (classifyStation(d)) { w.t = d; w.n = noDia(d); } } });
    const edge = leftEdge(img, toks, yP, rs);
    const stations = findStations(words, yP - 40 * rs, yP - 0.3 * rs, edge.x1, rs);
    if (stations.length < 3) return { err: 'Nu recunosc stațiile din coloana din stânga (am găsit ' + stations.length + ').', warn,
      needOcr: !opt.noOcr, ocr: { x0: edge.x0, x1: edge.x1, y0: yP - 26 * rs, y1: yP - 0.2 * rs },
      seen: words.filter(w => w.x + w.w / 2 <= edge.x1 + 4 && w.y < yP).map(w => w.t).slice(0, 25) };
    const yTop = stations[0].y - 0.3 * rs, yBot = yP - 0.7 * rs;

    const times = toks.filter(t => t.k === 'time');
    const prez = times.filter(t => Math.abs(t.y - yP) < tol).sort((a, b) => a.x - b.x);
    const rem = times.filter(t => Math.abs(t.y - yR) < tol).sort((a, b) => a.x - b.x);
    if (!prez.length || prez.length !== rem.length) warn.push('Prezentări: ' + prez.length + ', remizări: ' + rem.length + ' — verifică');
    const nSeg = Math.min(prez.length, rem.length);
    const segs = []; for (let i = 0; i < nSeg; i++) segs.push({ prez: prez[i].t, iesire: rem[i].t, px: prez[i].x, rx: rem[i].x });

    // triunghiuri → dormitor între segmente
    const tris = findTriangles(img, Math.max(30, Math.round(rs * rs * 0.2)));
    const D = 0.045 * W, gaps = new Array(Math.max(0, nSeg - 1)).fill(false);
    // fiecare triunghi leagă un singur spațiu între segmente și fiecare spațiu primește cel mult un triunghi (potrivire cea mai apropiată întâi)
    const pairs = [];
    tris.forEach((tr, ti) => {
      for (let i = 0; i < nSeg - 1; i++) {
        const a = segs[i].rx, b = segs[i + 1].px, lo = Math.min(a, b), hi = Math.max(a, b);
        const d = tr.x < lo ? lo - tr.x : tr.x > hi ? tr.x - hi : 0; if (d < D) pairs.push({ ti, i, d });
      }
    });
    const usedT = new Set();
    pairs.sort((p, q) => p.d - q.d).forEach(p => { if (usedT.has(p.ti) || gaps[p.i]) return; usedT.add(p.ti); gaps[p.i] = true; });
    if (usedT.size < tris.length) warn.push('Am găsit ' + tris.length + ' triunghiuri dar doar ' + usedT.size + ' au putut fi legate de segmente — verifică grupările');
    dbg.push('triunghiuri: ' + tris.length + ', dormitoare între segmente: ' + gaps.map((g, i) => g ? (i + 1) + '→' + (i + 2) : '').filter(Boolean).join(', '));
    const groups = []; let cur = null;
    segs.forEach((s, i) => { if (!cur || !gaps[i - 1]) { cur = []; groups.push(cur); } cur.push(i); });

    // coloane (borduri verticale) → intervalul x al fiecărui turnus în grafic
    let borders = verticalBorders(img, Math.round(yTop + 4), Math.round(yBot - 4));
    if (borders.length < 3) { warn.push('Nu am găsit liniile verticale ale coloanelor; folosesc poziția segmentelor'); borders = [0, W]; }
    const colOf = x => { let c = 0; for (let i = 0; i < borders.length; i++) if (borders[i] <= x + 3) c = i; return c; };
    const colL = c => borders[c], colR = c => (c + 1 < borders.length ? borders[c + 1] : W);

    // vârfuri valide (aproape de o linie) și etichete de tren
    const mask = new Uint8Array(W * H);
    toks.forEach(t => { const x0 = Math.max(0, Math.floor(t.x - t.w / 2 - 2)), x1 = Math.min(W - 1, Math.ceil(t.x + t.w / 2 + 2)), y0 = Math.max(0, Math.floor(t.y - t.h / 2 - 2)), y1 = Math.min(H - 1, Math.ceil(t.y + t.h / 2 + 2)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mask[y * W + x] = 1; });
    const gTimes = times.filter(t => t.y > yTop - rs && t.y < yBot);
    const gTrains = toks.filter(t => t.k === 'train' && t.y > yTop && t.y < yBot).sort((a, b) => a.x - b.x);
    const okTimes = gTimes.filter(t => {
      const n = nearLine(img, t, Math.max(8, rs * 0.9), mask);
      if (n < 3) { dbg.push('ignor ora ' + t.t + ' (nu e lipită de nicio linie)'); return false; } return true;
    });

    const turnusuri = {}; const start = opt.start || 1;
    groups.forEach((gi, n) => {
      const code = String(start + n), S = gi.map(i => segs[i]);
      const L = colL(colOf(S[0].px)), R = colR(colOf(S[S.length - 1].rx));
      const win = t => { for (let k = 0; k < S.length; k++) if (inWin(t, S[k].prez, S[k].iesire)) return k; return -1; };
      const base = [0]; for (let k = 1; k < S.length; k++) base[k] = base[k - 1] + (circ(S[k].prez, S[k - 1].prez) || 1440);
      let lastK = 0;
      let vs = okTimes.filter(t => t.x >= L - 2 && t.x < R).sort((a, b) => a.x - b.x).map(t => {
        const ks = []; for (let k = 0; k < S.length; k++) if (inWin(t.t, S[k].prez, S[k].iesire)) ks.push(k);
        if (!ks.length) return null;
        const k = ks.find(q => q >= lastK); const kk = k === undefined ? ks[0] : k; lastK = Math.max(lastK, kk);
        return { ...t, k: kk, st: nearestStation(stations, t.y).name, off: base[kk] + circ(t.t, S[kk].prez) };
      }).filter(Boolean);
      vs.sort((a, b) => a.off - b.off || a.x - b.x);
      const labs = gTrains.filter(t => t.x >= L - 2 && t.x < R);
      // muchii
      const edges = []; for (let i = 0; i + 1 < vs.length; i++) edges.push({ a: vs[i], b: vs[i + 1], flat: vs[i].st === vs[i + 1].st });
      dbg.push('T'+code+' vârfuri: '+vs.map(v=>v.t+'@'+v.st).join(' '));
      const trainEdges = edges.filter(e => !e.flat).length, deficit = labs.length - trainEdges;
      const seg = e => e.a.k;
      const sameSeg = e => e.a.k === e.b.k;
      const cost = (expanded) => {
        const list = []; edges.forEach((e, i) => {
          if (!e.flat) list.push([Math.min(e.a.x, e.b.x), Math.max(e.a.x, e.b.x)]);
          else if (expanded.includes(i)) { const m = (e.a.x + e.b.x) / 2; list.push([Math.min(e.a.x, m), Math.max(e.a.x, m)], [Math.min(m, e.b.x), Math.max(m, e.b.x)]); }
        });
        if (list.length !== labs.length) return 1e9;
        return list.reduce((s, iv, k) => { const x = labs[k].x; return s + (x < iv[0] ? iv[0] - x : x > iv[1] ? x - iv[1] : 0); }, 0);
      };
      let expanded = [];
      if (deficit > 0 && deficit % 2 === 0) {
        const cand = edges.map((e, i) => i).filter(i => edges[i].flat && sameSeg(edges[i]) && circ(edges[i].b.t, edges[i].a.t) > 0);
        const k = deficit / 2; let best = 1e9;
        const rec = (from, pick) => { if (pick.length === k) { const c = cost(pick); if (c < best) { best = c; expanded = pick.slice(); } return; } for (let j = from; j < cand.length; j++) { pick.push(cand[j]); rec(j + 1, pick); pick.pop(); } };
        rec(0, []);
        if (best >= 1e9) warn.push('T' + code + ': nu pot plasa deplasările scurte');
      } else if (deficit !== 0) warn.push('T' + code + ': ' + labs.length + ' etichete de tren dar ' + trainEdges + ' tronsoane între stații diferite — verifică');

      const trene = []; let li = 0;
      const addTrain = (pl, op, so, os, g) => { trene.push({ nr: labs[li] ? labs[li].t : '?', g: g, pl: pl, op: op, so: so, os: os }); li++; };
      edges.forEach((e, i) => {
        if (!e.flat) addTrain(e.a.st, e.a.t, e.b.st, e.b.t, seg(e));
        else if (expanded.includes(i)) {
          // stația deplasării: platoul orizontal dintre cele două vârfuri
          const x0 = Math.min(e.a.x, e.b.x) - 12, x1 = Math.max(e.a.x, e.b.x) + 12;
          const aY = nearestStation(stations, e.a.y).y;
          const pl = plateaus(img, Math.max(0, Math.round(x0)), Math.min(W - 1, Math.round(x1)), Math.round(yTop), Math.round(yBot), Math.round(rs * 1.1), Math.round(rs * 6))
            .filter(p => Math.abs(p.y - aY) > rs * 1.2).sort((a, b) => b.len - a.len);
          const X = pl.length ? nearestStation(stations, pl[0].y, rs * 0.4).name : '';
          if (!X) warn.push('T' + code + ': nu am găsit stația deplasării dintre ' + e.a.t + ' și ' + e.b.t);
          addTrain(e.a.st, e.a.t, X, '', seg(e)); addTrain(X, '', e.b.st, e.b.t, seg(e));
        }
      });
      const gg = {}; trene.forEach(t => (gg[t.g] = gg[t.g] || []).push(t.nr));
      const note = Object.keys(gg).map(Number).sort((a, b) => a - b).map(k => gg[k].join(' ')).join(' / ');
      turnusuri[code] = { segmente: S.map(s => ({ prez: s.prez, iesire: s.iesire })), trene: trene, note: note };
      dbg.push('T' + code + ': ' + S.length + ' segm., ' + vs.length + ' ore în grafic, ' + labs.length + ' etichete → ' + trene.length + ' trenuri');
    });
    return { TN: turnusuri, warn, dbg, stations: stations.map(s => s.name) };
  }


  /* ═════ FORMAT NOU: coloane = zile ═════
   *  - sus: pe coloane, orele de prezentare/remizare și de sosire/plecare tren, pe stații
   *  - jos: tabelul PREZENTARE / IEȘIRE / SCHIMB / REMIZARE / … / ORE ODIHNA (dormitorul = „O” verde, scris și jos)
   *  - linie verticală CONTINUĂ între coloane = turnusul se termină; ÎNTRERUPTĂ = continuă în coloana următoare
   *  - „L” = zi liberă (nu e turnus)
   *  - segmentele (prezentare → remizare) se iau din tabelul de jos; trenurile din rândurile „Ora sosire/plecare tren”
   */
  function stationFromLabel(t) {
    const q = sq(t);
    if (/baneasa|grivita/.test(q)) return 'Baneasa';
    if (/tria[jl]/.test(q)) return 'Brasov Triaj';
    if (/ploiesti/.test(q)) return 'Ploiesti Vest';
    if (/bucur/.test(q)) return 'Bucuresti Nord';
    if (/brasov/.test(q)) return 'Brasov';
    if (/cluj/.test(q)) return 'Cluj Napoca';
    return '';
  }
  const ROW_LABELS = /^(timpodihna|oraprezentareremizare|orasosireplecaretren|denumireastatiei|prezentare|iesirepc|schimbstatie|intrarepc|remizare|totalore|scml|tcel|oreregie|oreasteptare|oreodihna|intocmit)$/;

  /* fracția rândurilor de pixeli care au un pixel întunecat (x-1..x+1) pe verticală: ~1 = linie continuă, ~0.4–0.8 = întreruptă */
  function darkFrac(img, x, y0, y1) {
    let c = 0, n = 0;
    for (let y = y0; y <= y1; y++) {
      n++;
      for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= img.width) continue; const [r, g, b] = px(img, xx, y); if (r < 200 && g < 200 && b < 200) { c++; break; } }
    }
    return n ? c / n : 0;
  }

  function parseCols(rawTokens, img, opt) {
    opt = opt || {};
    const warn = [], dbg = [];
    const toks = normTokens(mergeFragments(rawTokens)), W = img.width, H = img.height;
    const words = toks.filter(t => t.k === 'word');
    const rowOf = key => words.filter(w => sq(w.t) === key).sort((a, b) => a.y - b.y);
    const sosireRows = rowOf('orasosireplecaretren').filter(w => w.x < 0.3 * W);
    const wPrez = rowOf('prezentare')[0], wRem = rowOf('remizare')[0], wOdih = rowOf('oreodihna')[0], wDen = rowOf('denumireastatiei')[0];
    if (!wPrez || !wRem || sosireRows.length < 3) return { skip: true, notNew: true, warn };
    const rs = (wRem.y - wPrez.y) / 4;
    if (!(rs > 4)) return { err: 'Tabelul din josul schemei (PREZENTARE … REMIZARE) are o poziție neașteptată.', warn };
    const yDay = wPrez.y - rs;

    // marginea dreaptă a coloanei din stânga (etichete)
    let leftEdge = 0;
    words.forEach(w => { if (w.x < 0.3 * W && w.y < (wOdih ? wOdih.y : wRem.y) + rs && (ROW_LABELS.test(sq(w.t)) || /^\d{1,3},\d$/.test(w.t) || (stationFromLabel(w.t) && w.y > (wDen ? wDen.y : 0) && w.y < yDay))) leftEdge = Math.max(leftEdge, w.x + w.w / 2); });
    if (!leftEdge) return { err: 'Nu găsesc coloana cu numele stațiilor.', warn };
    const x0 = leftEdge + 3;
    const yChart0 = (wDen ? wDen.y : 0) + rs, yChart1 = yDay - rs * 0.6;

    // stațiile (etichetele din stânga)
    const stations = words.filter(w => w.x + w.w / 2 <= leftEdge + 2 && w.y > yChart0 - rs && w.y < yDay).map(w => ({ name: stationFromLabel(w.t), y: w.y })).filter(s => s.name).sort((a, b) => a.y - b.y);
    if (stations.length < 2) return { err: 'Nu recunosc stațiile din coloana din stânga (am găsit ' + stations.length + ').', warn };
    const stOf = y => stations.reduce((b, s) => Math.abs(s.y - y) < Math.abs(b.y - y) ? s : b, stations[0]).name;

    // zilele (numerele de coloană) și liniile dintre ele
    const days = words.filter(w => /^\d{1,2}$/.test(w.t) && Math.abs(w.y - yDay) < 0.6 * rs && w.x > x0).sort((a, b) => a.x - b.x);
    if (!days.length) return { err: 'Nu găsesc numerele coloanelor (zilele) deasupra tabelului.', warn };
    const bounds = [];   // {x, dashed}
    for (let i = 0; i + 1 < days.length; i++) {
      const a = Math.round(days[i].x + 3), b = Math.round(days[i + 1].x - 3);
      let best = -1, bx = (a + b) / 2;
      for (let x = a; x <= b; x++) {
        const f = darkFrac(img, x, Math.round(yChart0), Math.round(yChart1));
        if (f > best) { best = f; bx = x; }
      }
      bounds.push({ x: bx, f: best, dashed: best < 0.9 });
    }
    dbg.push('coloane: ' + days.map(d => d.t).join(',') + ' · linii: ' + bounds.map((b, i) => days[i].t + '|' + days[i + 1].t + (b.dashed ? ' ┆' : ' │') + ' (' + b.f.toFixed(2) + ')').join('  '));

    // grupuri = coloane legate prin linie întreruptă
    const groups = []; let cur = null;
    days.forEach((d, i) => { if (!cur || !bounds[i - 1].dashed) { cur = { c0: i, c1: i }; groups.push(cur); } else cur.c1 = i; });
    groups.forEach(g => { g.L = g.c0 === 0 ? x0 : bounds[g.c0 - 1].x; g.R = g.c1 === days.length - 1 ? W : bounds[g.c1].x; });

    const timeIn = (arr, yy) => arr.filter(t => t.k === 'time' && Math.abs(t.y - yy) < 0.45 * rs && t.x - t.w / 2 > x0);
    const prez = timeIn(toks, wPrez.y).sort((a, b) => a.x - b.x), rem = timeIn(toks, wRem.y).sort((a, b) => a.x - b.x);
    const odih = wOdih ? timeIn(toks, wOdih.y).sort((a, b) => a.x - b.x) : [];
    // ore de tren: doar rândurile „Ora sosire/plecare tren”
    const tt = toks.filter(t => t.k === 'time' && t.x - t.w / 2 > x0 && t.y > yChart0 - rs && t.y < yChart1 + rs * 0.3).map(t => {
      const r = sosireRows.reduce((b, s) => Math.abs(s.y - t.y) < Math.abs(b.y - t.y) ? s : b, sosireRows[0]);
      return Math.abs(r.y - t.y) <= 0.4 * rs ? { ...t, st: stOf(t.y) } : null;
    }).filter(Boolean);
    const labsAll = toks.filter(t => t.y > yChart0 && t.y < yChart1 + rs * 0.3 && t.x - t.w / 2 > x0 && (t.k === 'train' || (t.k === 'word' && t.n === 'regie'))).map(t => ({ ...t, t: t.k === 'word' ? 'R' : t.t })).sort((a, b) => a.x - b.x);

    const turnusuri = {}; let n = 0; const start = opt.start || 1;
    groups.forEach(g => {
      const P = prez.filter(t => t.x >= g.L && t.x < g.R), R = rem.filter(t => t.x >= g.L && t.x < g.R);
      const colTxt = days.slice(g.c0, g.c1 + 1).map(d => d.t).join('+');
      if (!P.length && !R.length) { dbg.push('coloanele ' + colTxt + ': zi liberă (L) — sar'); return; }
      if (P.length !== R.length) warn.push('Coloanele ' + colTxt + ': ' + P.length + ' prezentări dar ' + R.length + ' remizări — verifică');
      const ns = Math.min(P.length, R.length), S = [];
      for (let i = 0; i < ns; i++) S.push({ prez: P[i].t, iesire: R[i].t });
      if (!S.length) return;
      const code = String(start + n++);
      const base = [0]; for (let k = 1; k < S.length; k++) base[k] = base[k - 1] + (circ(S[k].prez, S[k - 1].prez) || 1440);
      let lastK = 0;
      const vs = tt.filter(t => t.x >= g.L && t.x < g.R).sort((a, b) => a.x - b.x).map(t => {
        const ks = []; for (let k = 0; k < S.length; k++) if (inWin(t.t, S[k].prez, S[k].iesire)) ks.push(k);
        if (!ks.length) { warn.push('Turnus ' + code + ': ora ' + t.t + ' (' + t.st + ') nu cade în niciun segment — o ignor'); return null; }
        const k = ks.find(q => q >= lastK), kk = k === undefined ? ks[0] : k; lastK = Math.max(lastK, kk);
        return { ...t, k: kk, off: base[kk] + circ(t.t, S[kk].prez) };
      }).filter(Boolean).sort((a, b) => a.off - b.off || a.x - b.x);
      const labs = labsAll.filter(t => t.x >= g.L && t.x < g.R);
      if (vs.length % 2) warn.push('Turnus ' + code + ': număr impar de ore de tren (' + vs.length + ') — verifică');
      const trene = [];
      for (let i = 0; i + 1 < vs.length; i += 2) {
        const a = vs[i], b = vs[i + 1];
        trene.push({ nr: labs[trene.length] ? labs[trene.length].t : '?', g: a.k, pl: a.st, op: a.t, so: b.st, os: b.t });
      }
      if (labs.length !== trene.length) warn.push('Turnus ' + code + ': ' + labs.length + ' numere de tren pe schemă dar ' + trene.length + ' tronsoane citite — verifică');
      // verificare: orele de odihnă scrise jos trebuie să fie dormitoare (remizare → prezentare următoare) din turnus
      const gaps = []; for (let k = 1; k < S.length; k++) gaps.push(circ(S[k].prez, S[k - 1].iesire));
      odih.filter(t => t.x >= g.L && t.x < g.R).forEach(o => { if (!gaps.some(gp => gp === mins(o.t))) warn.push('Turnus ' + code + ': odihna ' + o.t + ' scrisă jos nu corespunde niciunui dormitor dintre segmente — verifică segmentele'); });
      const gg = {}; trene.forEach(t => (gg[t.g] = gg[t.g] || []).push(t.nr));
      const note = Object.keys(gg).map(Number).sort((a, b) => a - b).map(k => gg[k].join(' ')).join(' / ');
      turnusuri[code] = { segmente: S, trene: trene, note: note };
      dbg.push('T' + code + ' (coloanele ' + colTxt + '): ' + S.map(s => s.prez + '–' + s.iesire).join(' | ') + ' · ' + trene.length + ' trenuri: ' + note);
    });
    if (!Object.keys(turnusuri).length) return { err: 'Nu am găsit niciun turnus în tabel (nicio prezentare/remizare).', warn, dbg };
    return { TN: turnusuri, warn, dbg, stations: stations.map(s => s.name) };
  }

  const parseAny = (raw, img, opt) => { const r = parseCols(raw, img, opt); return r.notNew ? parse(raw, img, opt) : r; };

  /* ───── încărcare PDF / imagine în browser ───── */
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Nu pot încărca ' + src)); document.head.appendChild(s); }); }

  async function fromPdf(file, onStatus) {
    if (!window.pdfjsLib) {
      onStatus('Încarc cititorul PDF…');
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      onStatus('Citesc pagina ' + p + ' din ' + pdf.numPages + '…');
      const page = await pdf.getPage(p), base = page.getViewport({ scale: 1 }), sc = Math.min(4, 2600 / base.width), vp = page.getViewport({ scale: sc });
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const tc = await page.getTextContent(), raw = [];
      tc.items.forEach(it => {
        if (!it.str || !it.str.trim()) return;
        const m = window.pdfjsLib.Util.transform(vp.transform, it.transform), h = Math.hypot(m[2], m[3]), w = it.width * sc;
        raw.push({ t: it.str, x: m[4] + w / 2, y: m[5] - h * 0.33, w: w, h: h * 0.8 });
      });
      pages.push({ raw, img: ctx.getImageData(0, 0, cv.width, cv.height) });
    }
    return pages;
  }

  async function fromImage(file, onStatus) {
    const url = URL.createObjectURL(file), im = new Image();
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Imagine invalidă')); im.src = url; });
    const sc = Math.min(4, Math.max(1, 3200 / im.naturalWidth)), cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * sc); cv.height = Math.round(im.naturalHeight * sc);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, 0, 0, cv.width, cv.height);
    await loadTess(onStatus);
    onStatus('Recunosc textul din imagine (poate dura ~1 minut)…');
    const w = await window.Tesseract.createWorker('eng', 1, { logger: m => { if (m.status === 'recognizing text') onStatus('Recunosc textul… ' + Math.round(m.progress * 100) + '%'); } });
    await w.setParameters({ tessedit_pageseg_mode: '12', preserve_interword_spaces: '1' });
    const r = await w.recognize(cv, {}, { blocks: true }); await w.terminate();
    const raw = []; const words = flatWords(r.data);
    words.forEach(wd => { const b = wd.bbox; raw.push({ t: wd.text, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0 }); });
    URL.revokeObjectURL(url);
    return [{ raw, img: ctx.getImageData(0, 0, cv.width, cv.height), ocr: true }];
  }

  async function loadTess(onStatus) {
    if (!window.Tesseract) { onStatus('Încarc cititorul de text (OCR)…'); await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'); }
  }
  function flatWords(d) {
    if (d.words && d.words.length) return d.words;
    const out = [];
    (d.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(w => out.push(w)))));
    return out;
  }
  /* OCR doar pe coloana stațiilor (când textul din PDF nu se poate citi) */
  async function ocrStations(img, o, onStatus) {
    await loadTess(onStatus);
    const full = document.createElement('canvas'); full.width = img.width; full.height = img.height; full.getContext('2d').putImageData(img, 0, 0);
    const x0 = Math.max(0, Math.round(o.x0)), x1 = Math.round(o.x1) - 3, y0 = Math.max(0, Math.round(o.y0)), y1 = Math.min(img.height, Math.round(o.y1));
    const cw = x1 - x0, ch = y1 - y0; if (cw < 10 || ch < 10) return [];
    const sc = Math.min(6, Math.max(2, 1000 / cw)), c2 = document.createElement('canvas');
    c2.width = Math.round(cw * sc); c2.height = Math.round(ch * sc);
    const g = c2.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c2.width, c2.height); g.imageSmoothingQuality = 'high';
    g.drawImage(full, x0, y0, cw, ch, 0, 0, c2.width, c2.height);
    onStatus('Citesc numele stațiilor din imagine…');
    const w = await window.Tesseract.createWorker('eng', 1, {});
    await w.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' });
    const r = await w.recognize(c2, {}, { blocks: true }); await w.terminate();
    return flatWords(r.data).map(wd => { const b = wd.bbox; return { t: wd.text, x: x0 + (b.x0 + b.x1) / 2 / sc, y: y0 + (b.y0 + b.y1) / 2 / sc, w: (b.x1 - b.x0) / sc, h: (b.y1 - b.y0) / sc }; });
  }

  async function fromFile(file, opt, onStatus) {
    onStatus = onStatus || function () { };
    const isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
    const pages = isPdf ? await fromPdf(file, onStatus) : await fromImage(file, onStatus);
    const all = { TN: {}, warn: [], dbg: [] }; let next = opt && opt.start || 1, used = 0;
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      let r = parseAny(pg.raw, pg.img, { start: next });
      if (r.needOcr) {
        try {
          const extra = await ocrStations(pg.img, r.ocr, onStatus);
          r = parseAny(pg.raw.concat(extra), pg.img, { start: next, noOcr: true });
          if (r.err && !r.skip) r.warn = (r.warn || []).concat('Text citit în coloana stațiilor: ' + (extra.map(e => e.t).join(' ') || '(nimic)'));
        } catch (e) { r.warn = (r.warn || []).concat('OCR stații eșuat: ' + e.message); }
      }
      if (r.skip) { all.dbg.push('Pagina ' + (i + 1) + ': nu e o schemă de turnus, o sar'); continue; }
      if (r.err) { all.warn.push('Pagina ' + (i + 1) + ': ' + r.err, ...(r.warn || []), ...(r.seen && r.seen.length ? ['Text găsit în stânga: ' + r.seen.join(' | ')] : [])); continue; }
      Object.assign(all.TN, r.TN); all.warn.push(...r.warn); all.dbg.push(...r.dbg); next += Object.keys(r.TN).length; used++;
    }
    if (!used) {
      const hadPageErr = all.warn.some(w => /^Pagina \d+:/.test(w));
      if (!hadPageErr) { all.err = 'Nu am găsit nicio schemă de turnus în fișier (nu am putut citi „Prezentare” / „Remizare”).' + (pages[0] && pages[0].ocr ? ' Imaginea e prea mică/neclară pentru OCR — încarcă PDF-ul original sau o poză mai mare.' : ''); }
      else { all.err = all.warn.shift(); }
    }
    if (pages.some(p => p.ocr)) all.warn.unshift('Imaginea a fost citită prin OCR — verifică orele! Pentru rezultat exact folosește PDF-ul original.');
    return all;
  }

  root.TNImport = { parse: parseAny, parseOld: parse, parseCols: parseCols, fromFile: fromFile, _t: { normTokens, findTriangles, verticalBorders } };
  if (typeof module !== 'undefined') module.exports = root.TNImport;
})(typeof window !== 'undefined' ? window : globalThis);
