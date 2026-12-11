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
      } else if (/^\d{5,6}$/.test(s)) out.push({ k: 'train', t: s, x: r.x, y: r.y, w, h });
      else out.push({ k: 'word', t: s, n: noDia(s), x: r.x, y: r.y, w, h });
    });
    return out;
  }

  function findStations(words, yFrom, yTo) {
    const st = [], inRange = w => w.y > yFrom && w.y < yTo;
    const W = words.filter(inRange);
    const triaj = W.find(w => /triaj/.test(w.n));
    const add = (name, w) => { if (w && !st.find(s => s.name === name)) st.push({ name, y: w.y }); };
    if (triaj) add('Brasov Triaj', triaj);
    W.forEach(w => {
      if (/ploie/.test(w.n)) add('Ploiesti Vest', w);
      else if (/grivi/.test(w.n)) add('Grivita', w);
      else if (/banea/.test(w.n)) add('Baneasa', w);
      else if (/bucure/.test(w.n)) add('Bucuresti Nord', w);
    });
    const bra = W.filter(w => /bra[sș5]ov|brasov/.test(w.n) && !/triaj/.test(w.n));
    bra.sort((a, b) => a.y - b.y);
    const noTriaj = bra.filter(w => !triaj || Math.abs(w.y - triaj.y) > 6 || w === bra[0]);
    if (noTriaj.length) add('Brasov', noTriaj[0]);
    return st.sort((a, b) => a.y - b.y);
  }

  const nearestStation = (st, y, off) => st.reduce((b, s) => Math.abs(s.y - (y - (off || 0))) < Math.abs(b.y - (y - (off || 0))) ? s : b, st[0]);

  /* ───── parser principal ───── */
  function parse(rawTokens, img, opt) {
    opt = opt || {};
    const warn = [], dbg = [];
    const toks = normTokens(rawTokens), W = img.width, H = img.height;
    const words = toks.filter(t => t.k === 'word');
    const wP = words.find(w => /prezent/.test(w.n)), wR = words.find(w => /remiz/.test(w.n));
    if (!wP || !wR) return { err: 'Nu găsesc rândurile „Prezentare” și „Remizare” în document.', warn };
    const yP = wP.y, yR = wR.y, rs = (yR - yP) / 4, tol = rs * 0.48;
    const firstSt = Math.min(...words.filter(w => /brasov|bra.ov|ploie|grivi|banea|bucure|triaj/.test(w.n)).map(w => w.y).concat([yP]));
    const stations = findStations(words, firstSt - 3 * rs, yP - 0.5 * rs);
    if (stations.length < 3) return { err: 'Nu recunosc stațiile din coloana din stânga (am găsit ' + stations.length + ').', warn };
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
    tris.forEach(tr => {
      let best = -1, bd = 1e9;
      for (let i = 0; i < nSeg - 1; i++) {
        const a = segs[i].rx, b = segs[i + 1].px, lo = Math.min(a, b), hi = Math.max(a, b);
        const d = tr.x < lo ? lo - tr.x : tr.x > hi ? tr.x - hi : 0; if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0 && bd < D) gaps[best] = true;
    });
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
      const n = nearLine(img, t, Math.max(4, rs * 0.3), mask);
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
    const sc = Math.max(1, 2400 / im.naturalWidth), cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * sc); cv.height = Math.round(im.naturalHeight * sc);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0, cv.width, cv.height);
    if (!window.Tesseract) { onStatus('Încarc cititorul de text (OCR)…'); await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'); }
    onStatus('Recunosc textul din imagine (poate dura ~1 minut)…');
    const w = await window.Tesseract.createWorker('eng', 1, { logger: m => { if (m.status === 'recognizing text') onStatus('Recunosc textul… ' + Math.round(m.progress * 100) + '%'); } });
    await w.setParameters({ tessedit_pageseg_mode: '12', preserve_interword_spaces: '1' });
    const r = await w.recognize(cv, {}, { blocks: true }); await w.terminate();
    const raw = []; const words = (r.data.words) || [];
    words.forEach(wd => { const b = wd.bbox; raw.push({ t: wd.text, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0 }); });
    URL.revokeObjectURL(url);
    return [{ raw, img: ctx.getImageData(0, 0, cv.width, cv.height), ocr: true }];
  }

  async function fromFile(file, opt, onStatus) {
    onStatus = onStatus || function () { };
    const isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
    const pages = isPdf ? await fromPdf(file, onStatus) : await fromImage(file, onStatus);
    const all = { TN: {}, warn: [], dbg: [] }; let next = opt && opt.start || 1, used = 0;
    pages.forEach((pg, i) => {
      if (!pg.raw.some(r => /prezent/i.test(noDia(r.t)))) { all.dbg.push('Pagina ' + (i + 1) + ': nu e o schemă de turnus, o sar'); return; }
      const r = parse(pg.raw, pg.img, { start: next });
      if (r.err) { all.warn.push('Pagina ' + (i + 1) + ': ' + r.err); return; }
      Object.assign(all.TN, r.TN); all.warn.push(...r.warn); all.dbg.push(...r.dbg); next += Object.keys(r.TN).length; used++;
    });
    if (!used) all.err = 'Nu am găsit nicio schemă de turnus în fișier.';
    if (pages.some(p => p.ocr)) all.warn.unshift('Imaginea a fost citită prin OCR — verifică orele! Pentru rezultat exact folosește PDF-ul original.');
    return all;
  }

  root.TNImport = { parse: parse, fromFile: fromFile, _t: { normTokens, findTriangles, verticalBorders } };
  if (typeof module !== 'undefined') module.exports = root.TNImport;
})(typeof window !== 'undefined' ? window : globalThis);
