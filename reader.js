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
  /* grey, even out shadows, turn by a few degrees */
  const prep = (img, long, deg, flat) => {
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height, k = long / Math.max(w0, h0);
    const c = document.createElement('canvas'), w = c.width = Math.round(w0 * k), h = c.height = Math.round(h0 * k), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.translate(w / 2, h / 2); x.rotate(deg * Math.PI / 180); x.imageSmoothingQuality = 'high'; x.drawImage(img, -w / 2, -h / 2, w, h);
    const d = x.getImageData(0, 0, w, h), p = d.data, g = new Float32Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
    if (flat) {
      const S = new Float64Array((w + 1) * (h + 1)), r = Math.round(long / 40);
      for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += g[j * w + i]; S[(j + 1) * (w + 1) + i + 1] = S[j * (w + 1) + i + 1] + s; } }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), e = Math.max(0, j - r), f = Math.min(h, j + r + 1);
        const m = (S[f * (w + 1) + b] - S[e * (w + 1) + b] - S[f * (w + 1) + a] + S[e * (w + 1) + a]) / ((b - a) * (f - e)), q = g[j * w + i] / (m + 1);
        const v = Math.max(0, Math.min(255, (q - .55) / .37 * 255)), o = (j * w + i) * 4; p[o] = p[o + 1] = p[o + 2] = v;
      }
    } else for (let i = 0; i < g.length; i++) p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = g[i];
    x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(d, 0, 0); return c;
  };
  /* Try a few versions of the picture and keep the reading that adds up best. */
  const best = async (img, tries, parse, enough, step) => {
    const w = await getWorker(); let top = null;
    for (let i = 0; i < tries.length; i++) {
      onStep = (p) => step && step(Math.min(.98, (i + p) / Math.min(tries.length, 3)));
      const t = tries[i], text = (await w.recognize(prep(img, t[0], t[1], t[2]))).data.text, r = parse(text);
      r.text = text; r.tries = i + 1; if (!top || r.score > top.score) top = r;
      if (enough(top)) break;
    }
    onStep = null; return top;
  };
  const readReceipt = async (file, step) => best(await openImage(file), [[1500, 0, true], [1500, -4, true], [1500, 4, true], [1200, 0, false], [1900, -2, true], [1500, -8, true], [1500, 8, true]], L.parseReceipt, (r) => r.match && r.dateOk, step);
  const pdfText = async (file) => {
    const pdf = await import(base + 'vendor/pdf/pdf.min.mjs'); pdf.GlobalWorkerOptions.workerSrc = base + 'vendor/pdf/pdf.worker.min.mjs';
    const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; const pages = [];
    for (let n = 1; n <= Math.min(doc.numPages, 6); n++) {
      const pg = await doc.getPage(n), items = (await pg.getTextContent()).items.filter((t) => t.str && t.str.trim()), rows = [];
      items.forEach((t) => { const y = t.transform[5], r = rows.find((q) => Math.abs(q.y - y) < 4); (r || (rows.push({ y, c: [] }), rows[rows.length - 1])).c.push([t.transform[4], t.str]); });
      let text = rows.sort((a, b) => b.y - a.y).map((r) => r.c.sort((a, b) => a[0] - b[0]).map((q) => q[1]).join(' ')).join('\n'), canvas = null;
      if (text.length < 40) { const v = pg.getViewport({ scale: 2.5 }); canvas = document.createElement('canvas'); canvas.width = v.width; canvas.height = v.height; await pg.render({ canvasContext: canvas.getContext('2d'), viewport: v }).promise; }
      pages.push({ text, canvas });
    }
    return pages;
  };
  const TRY = [[1800, 0, false], [2200, 0, true], [1800, -3, true], [1800, 3, true]], good = (r) => r.adds && r.score >= 10;
  const readStub = async (file, step) => {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) {
      const all = []; for (const p of await pdfText(file)) all.push(p.canvas ? await best(p.canvas, TRY, L.parseStub, good, step) : L.parseStub(p.text));
      return all.filter((r) => r.score > 2);
    }
    const r = await best(await openImage(file), TRY, L.parseStub, good, step); return r.score > 2 ? [r] : [];
  };
  const shrink = async (file) => { const i = await openImage(file), k = Math.min(1, 1300 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('image')), 'image/jpeg', .62)); };
  self.Reader = { readReceipt, readStub, shrink };
})();
