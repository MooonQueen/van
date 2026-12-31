/* Van: reads photos and PDFs on this device. Nothing is uploaded. */
(function () {
  'use strict';
  const base = new URL('.', document.currentScript.src).href;
  let worker = null, loading = null, onStep = null;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s); });
  const getWorker = () => {
    if (worker) return Promise.resolve(worker);
    if (!loading) loading = (async () => {
      if (!self.Tesseract) await script(base + 'vendor/tess/tesseract.min.js');
      /* the practice copy cannot carry a .gz file, so it brings the same data as text */
      const text = document.querySelector('meta[name=van-trial]') && await (await fetch(base + 'vendor/tess/eng.txt')).text();
      worker = await Tesseract.createWorker(text ? [{ code: 'eng', data: Uint8Array.from(atob(text), (c) => c.charCodeAt(0)) }] : 'eng', 1, { workerPath: base + 'vendor/tess/worker.min.js', corePath: base + 'vendor/tess', langPath: base + 'vendor/tess', workerBlobURL: false, logger: (m) => { if (onStep && m.status === 'recognizing text') onStep(m.progress); } });
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      return worker;
    })().catch((e) => { loading = null; throw e; });
    return loading;
  };
  const openImage = (file) => new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('image')); }; i.src = u; });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const grey = (c) => { const p = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, g = new Float32Array(c.width * c.height); for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11; return g; };
  /* how much darker each dot is than the paper around it: 0 is paper, above .2 is ink */
  const inkOf = (g, w, h, r) => {
    const S = new Float64Array((w + 1) * (h + 1)), out = new Float32Array(w * h);
    for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += g[j * w + i]; S[(j + 1) * (w + 1) + i + 1] = S[j * (w + 1) + i + 1] + s; } }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), e = Math.max(0, j - r), f = Math.min(h, j + r + 1);
      out[j * w + i] = 1 - g[j * w + i] / ((S[f * (w + 1) + b] - S[e * (w + 1) + b] - S[f * (w + 1) + a] + S[e * (w + 1) + a]) / ((b - a) * (f - e)) + 1);
    }
    return out;
  };
  const sizeOf = (img) => [img.naturalWidth || img.width, img.naturalHeight || img.height];
  /* Look at a small copy to find the paper and how far it is tilted. */
  const look = (img) => {
    const [w0, h0] = sizeOf(img), k = Math.min(1, 700 / Math.max(w0, h0)), c = canvas(w0 * k, h0 * k), w = c.width, h = c.height; c.getContext('2d').drawImage(img, 0, 0, w, h);
    const g = grey(c), N = 12, cw = Math.ceil(w / N), ch = Math.ceil(h / N), cell = new Float32Array(cw * ch), hist = new Array(256).fill(0);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const v = []; for (let y = j * N; y < Math.min(h, (j + 1) * N); y += 2) for (let x = i * N; x < Math.min(w, (i + 1) * N); x += 2) v.push(g[y * w + x]); v.sort((a, b) => a - b); const m = v[v.length * .8 | 0]; cell[j * cw + i] = m; hist[m | 0]++; }
    let sum = 0, sB = 0, wB = 0, top = -1, cut = 0; const n = cell.length; hist.forEach((q, i) => { sum += q * i; });
    hist.forEach((q, i) => { wB += q; sB += q * i; const wF = n - wB; if (!wB || !wF) return; const d = sB / wB - (sum - sB) / wF, v = wB * wF * d * d; if (v > top) { top = v; cut = i; } });
    /* biggest bright patch */
    const seen = new Uint8Array(n); let best = [];
    for (let s = 0; s < n; s++) { if (seen[s] || cell[s] <= cut) continue; const q = [s]; seen[s] = 1; for (let z = 0; z < q.length; z++) { const x = q[z] % cw, y = q[z] / cw | 0; [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(([a, b]) => { const t = b * cw + a; if (a >= 0 && b >= 0 && a < cw && b < ch && !seen[t] && cell[t] > cut) { seen[t] = 1; q.push(t); } }); } if (q.length > best.length) best = q; }
    let x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (best.length > n * .12) {
      const col = new Array(cw).fill(0), row = new Array(ch).fill(0); best.forEach((t) => { col[t % cw]++; row[t / cw | 0]++; });
      const span = (l) => { const m = Math.max(...l) * .25; let a = 0, b = l.length - 1; while (l[a] < m) a++; while (l[b] < m) b--; return [a, b + 1]; };
      const X = span(col), Y = span(row); x0 = X[0] * N; x1 = Math.min(w, X[1] * N); y0 = Y[0] * N; y1 = Math.min(h, Y[1] * N);
    }
    const ink = inkOf(g, w, h, 9), pts = []; for (let y = y0 + 6; y < y1 - 6; y++) for (let x = x0 + 6; x < x1 - 6; x++) { const v = ink[y * w + x]; if (v > .2 && v < .9) pts.push(x, y); }
    const sharp = (deg) => { const t = Math.tan(deg * Math.PI / 180), H = new Float64Array(h * 2 + w); let s = 0; const st = pts.length > 40000 ? 4 : 2; for (let i = 0; i < pts.length; i += st) H[(pts[i + 1] + pts[i] * t + w / 2) | 0]++; for (let i = 1; i < H.length; i++) s += (H[i] - H[i - 1]) ** 2; return s; };
    let deg = 0, hi = sharp(0) * 1.03; for (let d = -14; d <= 14; d += 1) { const v = sharp(d); if (v > hi) { hi = v; deg = d; } } const mid = deg; for (let d = mid - .75; d <= mid + .75; d += .25) { const v = sharp(d); if (v > hi) { hi = v; deg = d; } }
    return { box: [x0 / k, y0 / k, x1 / k, y1 / k], deg };
  };
  /* Cut out one part of the picture, straighten it and even out the shadows. */
  const prep = (img, box, deg, long, flat) => {
    const bw = box[2] - box[0], bh = box[3] - box[1], k = long / Math.max(bw, bh), c = canvas(bw * k, bh * k), w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.translate(w / 2, h / 2); x.rotate(deg * Math.PI / 180); x.scale(k, k); x.drawImage(img, -(box[0] + box[2]) / 2, -(box[1] + box[3]) / 2);
    x.setTransform(1, 0, 0, 1, 0, 0); if (!flat) return c;
    const g = inkOf(grey(c), w, h, Math.round(long / 40)), d = x.getImageData(0, 0, w, h), p = d.data;
    for (let i = 0; i < g.length; i++) p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = Math.max(0, Math.min(255, (.45 - g[i]) / .37 * 255));
    x.putImageData(d, 0, 0); return c;
  };
  const LIMIT = 10000, WAIT = 45000;
  const stop = (ms) => { let t; const p = new Promise((ok, no) => { t = setTimeout(() => no(new Error('slow')), ms); }); p.end = () => clearTimeout(t); p.catch(() => {}); return p; };
  const drop = () => { const w = worker; worker = loading = null; onStep = null; if (w) w.terminate().catch(() => {}); setTimeout(() => getWorker().catch(() => {}), 300); };
  /* Read the likeliest version first and stop as soon as the numbers agree. After ten seconds, use the best so far. */
  const best = async (tries, parse, enough, step) => {
    if (step) step(0, 'load'); const wait = stop(WAIT); let w, top = null;
    try { w = await Promise.race([getWorker(), wait]); } catch (e) { worker = loading = null; throw e; } finally { wait.end(); }
    if (step) step(.05, 'read'); const end = stop(LIMIT);
    try {
      for (let i = 0; i < tries.length; i++) {
        onStep = (p) => step && step(Math.min(.98, (i + p) / Math.min(tries.length, 2)), 'read');
        const text = (await Promise.race([w.recognize(tries[i]()), end])).data.text, r = parse(text);
        r.text = text; r.tries = i + 1; if (!top || r.score > top.score) top = r;
        if (enough(top)) break;
      }
    } catch (e) { drop(); } finally { end.end(); onStep = null; }
    return top;
  };
  const readReceipt = async (file, step) => {
    const img = await openImage(file), [w, h] = sizeOf(img), v = look(img), all = [0, 0, w, h];
    return await best([() => prep(img, v.box, v.deg, 1100, true), () => prep(img, all, v.deg, 1500, true), () => prep(img, all, 0, 1500, true), () => prep(img, all, v.deg, 1200, false)], L.parseReceipt, (r) => r.match && r.dateOk, step) || { found: false };
  };
  const pdfText = async (file) => {
    const pdf = await import(base + 'vendor/pdf/pdf.min.mjs'); pdf.GlobalWorkerOptions.workerSrc = base + 'vendor/pdf/pdf.worker.min.mjs';
    const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; const pages = [];
    for (let n = 1; n <= Math.min(doc.numPages, 6); n++) {
      const pg = await doc.getPage(n), items = (await pg.getTextContent()).items.filter((t) => t.str && t.str.trim()), rows = [];
      items.forEach((t) => { const y = t.transform[5], r = rows.find((q) => Math.abs(q.y - y) < 4); (r || (rows.push({ y, c: [] }), rows[rows.length - 1])).c.push([t.transform[4], t.str]); });
      let text = rows.sort((a, b) => b.y - a.y).map((r) => r.c.sort((a, b) => a[0] - b[0]).map((q) => q[1]).join(' ')).join('\n'), page = null;
      if (text.length < 40) { const v = pg.getViewport({ scale: 2.5 }); page = canvas(v.width, v.height); await pg.render({ canvasContext: page.getContext('2d'), viewport: v }).promise; }
      pages.push({ text, canvas: page });
    }
    return pages;
  };
  /* Everything Van needs is in the left half of the paycheck, so that half is read first. */
  const good = (r) => r.adds && r.score >= 7;
  const stubFrom = (img, step) => {
    const [w, h] = sizeOf(img), v = look(img), b = v.box, all = [0, 0, w, h], half = [b[0], b[1], b[0] + (b[2] - b[0]) * .5, b[3]];
    return best([() => prep(img, half, v.deg, 1400, false), () => prep(img, b, v.deg, 1800, true), () => prep(img, all, 0, 1800, false), () => prep(img, all, v.deg, 2200, true)], L.parseStub, good, step);
  };
  const readStub = async (file, step) => {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) {
      const all = []; for (const p of await pdfText(file)) { const r = p.canvas ? await stubFrom(p.canvas, step) : L.parseStub(p.text); if (r) all.push(r); }
      return all.filter((r) => r.score > 2);
    }
    const r = await stubFrom(await openImage(file), step); return r && r.score > 0 ? [r] : [];
  };
  const shrink = async (file) => { const i = await openImage(file), k = Math.min(1, 1300 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('image')), 'image/jpeg', .62)); };
  /* get the reading tool ready before it is needed */
  const warm = () => getWorker().then(() => true, () => false);
  self.Reader = { readReceipt, readStub, shrink, warm };
})();
