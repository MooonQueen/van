/* Van: screens and buttons */
(async function () {
  'use strict';
  const $ = (id) => document.getElementById(id), app = $('app'), sheet = $('sheet'), I = Art.I;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const fresh = () => ({ v: 1, rates: [], vacMode: 'saved', days: {}, stubs: {}, backup: null, sound: true, wageSeen: '', setup: false });
  let S = fresh(), today = L.todayISO(), V = { view: 'cal', sel: today, month: today.slice(0, 7), q: L.periodOf(today) }, F = null, memoryOnly = false, busy = 0, toastT, install = null, squeakN = 0;
  const trial = !!document.querySelector('meta[name=van-trial]'); // practice copy, where files cannot be saved
  const now = () => L.periodOf(today);

  /* ---- saving ---- */
  const toast = (t) => { $('toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').textContent = ''; }, 3800); };
  const save = async (photo) => {
    if (memoryOnly) { if (!trial) toast('This browser is not letting Van save. Your hours will be lost when you close it.'); return true; }
    try { await Store.save(S, photo); return true; } catch (e) { toast('Not saved. Your phone may be out of space.'); return false; }
  };
  /* change S, and put it back if it could not be saved */
  const change = async (fn, photo) => { const old = JSON.stringify(S); fn(S); const ok = await save(photo); if (!ok) S = JSON.parse(old); return ok; };
  const load = async () => { const s = await Store.load(); if (s && s.v) S = Object.assign(fresh(), s); };

  /* ---- sound and eyes ---- */
  let ac = null;
  const tone = (from, to, at, len, type, vol) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02); };
  const play = (kind) => {
    if (!S.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      if (kind === 'cup') { tone(523, 540, 0, .22, 'sine', .16); tone(784, 800, .13, .34, 'sine', .14); } else { const p = .9 + Math.random() * .35; tone(1500 * p, 2700 * p, 0, .09, 'sine', .16); tone(2100 * p, 3100 * p, .12, .08, 'sine', .14); if (++squeakN % 3 === 0) tone(1800 * p, 2900 * p, .24, .1, 'sine', .13); }
    } catch (e) { /* no sound here */ }
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const shut = (f, ms) => { f.classList.add('blink'); setTimeout(() => f.classList.remove('blink'), ms); };
  const blink = () => { if (!calm.matches && !document.hidden) { const a = [...document.querySelectorAll('.face')]; if (a.length) { const f = a[Math.random() * a.length | 0]; shut(f, 130); if (Math.random() < .25) setTimeout(() => shut(f, 120), 260); } } setTimeout(blink, 500 + Math.random() * 1700); };

  /* ---- pieces ---- */
  const head = (t, back) => `<header class="top"><button class="back" data-act="${back}" aria-label="Back">${I.l}</button><h1>${t}</h1></header>`;
  const nav = (on) => `<nav aria-label="Main menu">${[['cal', 'Calendar', I.cal], ['hist', 'History', I.his], ['pay', 'Paycheck', I.pay]].map((n) => `<button data-act="go" data-v="${n[0]}"${n[0] === on ? ' class="on" aria-current="page"' : ''}>${n[2]}<span>${n[1]}</span></button>`).join('')}</nav>`;
  const backupCard = () => L.backupDue(S, today) ? `<section class="backup" aria-label="Backup reminder"><p>Time to save a copy of your hours, in case you lose your phone.</p>${Art.mouse('sit', 52, 'right:14px;top:12px')}<button class="big" data-act="backup">${I.save}<span>Back it up</span></button></section>` : '';
  const wageCard = () => L.wageCheckDue(S, today) ? `<section class="note"><p>Quebec usually changes its minimum wage on May 1. Is your hourly wage still right?</p><button class="plain" data-act="go" data-v="details">Check my wage</button> &nbsp; <button class="plain" data-act="wageok">It's right</button></section>` : '';
  const three = (act, type) => `<div class="three"><button class="main" data-act="${act}-cam">${I.cam}<span>Take photo</span></button><button data-act="${act}-up">${I.up}<span>${act === 'r' ? 'Gallery' : 'Upload'}</span></button><button data-act="${act}-type">${I.pen}<span>${type}</span></button></div>`;
  const sum = (q) => L.periodSum(S.days, S.rates, q);
  const cmp = (q) => S.stubs[q] ? L.compare(sum(q), S.stubs[q], S.rates, q, S.vacMode) : null;
  const status = (q) => {
    const c = cmp(q); if (c) return c.ok ? (c.allGood ? ['All correct', 'good'] : ['Something to check', 'wait']) : c.diff > 0 ? [c.diff.toFixed(2) + ' h missing', 'bad'] : [Math.abs(c.diff).toFixed(2) + ' h extra paid', 'wait'];
    return q > now() ? ['Not started', ''] : q === now() ? ['In progress', ''] : ['Waiting for paycheck', 'wait'];
  };
  const shiftRow = (x, label) => `<button class="shift" data-act="edit" data-d="${x.d}" data-id="${esc(x.id)}"><span>${label}</span><strong>${L.hm(x.m)}${I.r}</strong></button>`;
  const shiftTime = (x) => x.s ? `${x.s} to ${x.e}` : 'Total only';
  const firstQ = () => { const d = Object.keys(S.days).filter((k) => S.days[k].length).sort()[0], s = Object.keys(S.stubs).map(Number); return Math.min(now(), d ? L.periodOf(d) : now(), ...s); };
  const pickQ = (id, q, min) => { let o = ''; for (let i = now(); i >= Math.min(min, q, now() - 8); i--) o += `<option value="${i}"${i === q ? ' selected' : ''}>${L.rangeText(i)}, ${L.periodEnd(i).slice(0, 4)}</option>`; return `<select id="${id}" data-act="pickq">${o}</select>`; };

  /* ---- screens ---- */
  const views = {
    setup: () => `<div class="hero cal"><div>${Art.rays}</div><div class="in"><h1>Van</h1><div class="when">Your shifts and paychecks, checked for you.</div></div>${Art.heroCup(.7)}</div>
<div class="pad"><h2>Set up your pay</h2><p class="muted" style="margin:4px 0 12px">Only you can see this. It stays on this phone, and you can change it any time.</p><div class="card two"><label>Hourly wage ($)<input id="sw" inputmode="decimal" autocomplete="off" placeholder="0.00"></label><label>Vacation pay (%)<input id="sv" inputmode="decimal" autocomplete="off" value="4"></label><p class="small full">Vacation pay is usually 4% in Quebec, or 6% after 3 years with the same employer.</p></div><div class="card"><b>Not sure? I can read it from your paycheck</b><div class="two" style="margin-top:10px"><button class="ghost" data-act="s-cam">Take photo</button><button class="ghost" data-act="s-up">Photo gallery</button></div><p class="small" id="smsg" role="status" style="margin-top:8px"></p></div><p class="err" id="serr" style="color:#ffb9ae"></p><button class="big" data-act="setup">Start using Van</button><p class="muted" style="text-align:center;margin-top:10px">You can add photos of your shifts on the next screen.</p><p class="muted" style="text-align:center;margin-top:22px">Used Van on another phone? <button class="plain" data-act="restore">Restore my saved copy</button></p></div>`,
    cal: () => {
      const P = L.periodOf(V.sel), s = sum(P), a = V.month + '-01', y = +V.month.slice(0, 4), m = +V.month.slice(5), z = L.toISO(Date.UTC(y, m, 0) / 864e5);
      let html = ''; const w0 = L.toDay(a) - L.weekday(a), end = L.toDay(z); let q0 = null;
      for (let w = w0; w <= end; w += 7) {
        const q = L.periodOf(L.toISO(w));
        if (q !== q0) { const t = q === P ? s.total : sum(q).total; html += (q0 === null ? '' : '</div></div>') + `<div class="block${q === P ? ' on' : ''}"><div class="lab"><span>${L.rangeText(q)}</span><span>${t ? L.hm(t) : ''}</span></div><div class="g7">`; q0 = q; }
        for (let i = w; i < w + 7; i++) { const d = L.toISO(i), t = L.dayMins(S.days, d); html += `<button class="day${t ? ' w' : ''}${d === today ? ' today' : ''}${d === V.sel ? ' sel' : ''}${d.slice(0, 7) !== V.month ? ' out' : ''}" data-act="day" data-d="${d}"${d === V.sel ? ' aria-pressed="true"' : ''} aria-label="${L.fmtDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}${d === today ? ', today' : ''}, ${t ? L.hm(t) : 'no hours'}"><b>${+d.slice(8)}</b><span>${t ? L.hmShort(t) : ''}</span></button>`; }
      }
      const day = S.days[V.sel] || [], t = L.dayMins(S.days, V.sel);
      return `<div class="hero cal">${Art.rays}<div class="in"><h1>Van</h1><div class="when">${L.rangeText(P)}</div><div class="tot">${L.hm(s.total)}</div><button class="link" data-act="period" data-q="${P}" aria-label="Open this pay period, ${L.money(s.pay)}">${L.money(s.pay)}${I.r}</button></div>${Art.heroCup(s.total / 60 / 50)}</div>
${backupCard()}${wageCard()}<div class="month"><button class="ib" data-act="month" data-n="-1" aria-label="Previous month">${I.l}</button><h2 aria-live="polite">${L.fmtDate(a, { month: 'long', year: 'numeric' })}</h2>${V.sel !== today || V.month !== today.slice(0, 7) ? '<button class="chip" data-act="today">Today</button>' : ''}<button class="ib" data-act="month" data-n="1" aria-label="Next month" style="transform:scale(1.1)">${I.r}</button></div>
<div class="wk g7" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => `<span>${x}</span>`).join('')}</div><div class="blocks">${html}</div></div></div>
<section class="dayp"><div class="row"><h2>${V.sel === today ? 'Today, ' : ''}${L.fmtDate(V.sel, { weekday: 'short', month: 'short', day: 'numeric' })}</h2><span class="st">${t ? L.hm(t) + ' saved' : 'No hours yet'}</span></div>${three('r', 'Type hours')}${day.map((x) => shiftRow(Object.assign({ d: V.sel }, x), shiftTime(x))).join('')}<p style="text-align:right"><button class="link" data-act="go" data-v="settings">${I.gear}&nbsp;Backup and settings</button></p></section>${nav('cal')}`;
    },
    hist: () => {
      let html = '', yr = '';
      for (let q = now(); q >= firstQ(); q--) { const y = L.periodStart(q).slice(0, 4), s = sum(q), st = status(q); if (y !== yr) { html += `<h2 style="margin:12px 0 8px">${y}</h2>`; yr = y; } html += `<button class="per" data-act="period" data-q="${q}"><div><b>${L.rangeText(q)}</b><span class="small ${st[1]}">${st[0]}</span></div><div><b>${L.hm(s.total)}</b><span class="small">${L.money(s.pay)}</span></div></button>`; }
      return `<div class="hero" style="padding-bottom:16px"><h1 style="font-size:28px">History</h1><p style="font-size:15px;margin:4px 84px 0 0">Every pay period is kept here. Tap one to open it.</p>${Art.mouse('sit', 66, 'right:16px;bottom:0')}</div>${backupCard()}<div class="pad" style="padding-top:2px">${html}</div>${nav('hist')}`;
    },
    period: () => {
      const q = V.q, s = sum(q), st = status(q), stub = S.stubs[q];
      return `<div class="hero" style="padding:calc(10px + var(--t)) 8px 18px"><div class="top" style="gap:0"><button class="ib" data-act="period" data-q="${q - 1}" aria-label="Previous pay period">${I.l}</button><h1 style="flex:1;text-align:center;font-size:20px">${L.rangeText(q)}</h1><button class="ib" data-act="period" data-q="${q + 1}" aria-label="Next pay period">${I.r}</button></div><div style="text-align:center"><div style="font-size:42px;font-weight:700;line-height:1.25">${L.hm(s.total)}</div><div style="font-weight:600">${(s.total / 60).toFixed(2)} hours, ${L.money(s.pay)}</div></div>${Art.mouse(st[1] === 'bad' ? 'sad' : 'sit', 56, 'right:20px;bottom:0')}</div>
<div class="pad"><div class="card row" style="align-items:center"><div><div class="small">Paycheck</div><b class="${st[1]}">${st[0]}</b></div>${stub ? `<button class="plain" data-act="match" data-q="${q}">See the check</button>` : q <= now() ? `<button class="plain" data-act="addpay" data-q="${q}">Add paycheck</button>` : ''}</div>
${s.groups.length > 1 ? `<div class="card"><b>Your wage changed in this period</b>${s.groups.map((g) => `<div class="row small" style="line-height:28px"><span>${L.hm(g.m)} at ${L.money(g.w)}</span><b>${L.money(g.m / 60 * g.w)}</b></div>`).join('')}</div>` : ''}
<h2 style="font-size:18px;margin:16px 0 4px">Shifts</h2>${s.shifts.length ? s.shifts.map((x) => shiftRow(x, `${L.fmtDate(x.d, { weekday: 'long', month: 'short', day: 'numeric' })}<br><span class="muted">${shiftTime(x)}${x.photo ? ', receipt saved' : ''}</span>`)).join('') : '<p>No hours in this pay period.</p>'}<p style="margin-top:8px"><button class="link" data-act="opencal" data-q="${q}">Open in calendar${I.r}</button></p></div>${nav('hist')}`;
    },
    pay: () => {
      const q = V.q, s = sum(q), stub = S.stubs[q], w = L.rateOn(S.rates, 'w', today), v = L.rateOn(S.rates, 'v', today);
      const past = Object.keys(S.stubs).map(Number).sort((a, b) => b - a).slice(0, 4);
      return `<div class="hero" style="padding-bottom:18px"><h1 style="font-size:28px;margin-bottom:10px">Paycheck</h1><label>Pay period${pickQ('payq', q, firstQ())}</label><p style="margin:12px 0">You worked <b>${L.hm(s.total)}</b>, which is ${(s.total / 60).toFixed(2)} hours. ${stub ? 'You already added this paycheck. Adding it again replaces it.' : 'Add your paycheck and I will compare them.'}</p>${three('p', 'Type it in')}${stub ? `<p style="margin-top:10px"><button class="link" data-act="match" data-q="${q}">See the check${I.r}</button></p>` : ''}</div>${backupCard()}
<div class="pad"><section class="card"><div class="row"><h2>My pay details</h2><button class="plain" data-act="go" data-v="details">Edit</button></div><div class="two"><div><b style="font-size:27px;line-height:1.2">${w == null ? 'Not set' : L.money(w)}</b><div class="small">Hourly wage</div></div><div><b style="font-size:27px;line-height:1.2">${v == null ? 'Not set' : v + '%'}</b><div class="small">Vacation pay</div></div></div></section>
${past.length ? `<section class="card"><h2>Past paychecks</h2>${past.map((i) => { const t = status(i); return `<button class="shift" data-act="match" data-q="${i}"><span>${L.rangeText(i)}</span><strong class="${t[1]}">${t[0]}${I.r}</strong></button>`; }).join('')}</section>` : ''}<div style="position:relative;height:56px">${Art.mouse('nap', 92, 'left:10px;bottom:0')}</div></div>${nav('pay')}`;
    },
    details: () => `<div class="hero" style="padding-bottom:14px">${head('My pay details', 'back')}</div><div class="pad"><div class="card two"><div><div class="small">Hourly wage now</div><b style="font-size:27px">${L.rateOn(S.rates, 'w', today) == null ? 'Not set' : L.money(L.rateOn(S.rates, 'w', today))}</b></div><div><div class="small">Vacation pay now</div><b style="font-size:27px">${L.rateOn(S.rates, 'v', today) == null ? 'Not set' : L.rateOn(S.rates, 'v', today) + '%'}</b></div></div>
<button class="big gap" data-act="rate">Add a change</button><p class="muted" style="margin:8px 0 14px">Got a raise? Add it any day of the year. Older shifts keep the rate they had.</p>
<section class="card"><h2>All my changes</h2>${S.rates.map((r, i) => [r, i]).sort((a, b) => (a[0].d < b[0].d ? 1 : -1)).map(([r, i]) => `<button class="shift" data-act="rate" data-i="${i}"><span><b>${r.k === 'w' ? L.money(r.v) + ' an hour' : r.v + '% vacation pay'}</b><br><span class="small">${S.rates.some((o) => o.k === r.k && o.d < r.d) ? 'From ' + L.fmtDate(r.d, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Your first rate'}</span></span><strong>${I.r}</strong></button>`).join('')}</section>
<fieldset class="card" style="border:0;margin-inline:0"><legend style="float:left;width:100%;font-weight:700;padding:0">How is your vacation pay given?</legend><label class="radio" style="clear:both"><input type="radio" name="vm" value="saved"${S.vacMode === 'saved' ? ' checked' : ''}>Saved up for later</label><label class="radio"><input type="radio" name="vm" value="paid"${S.vacMode === 'paid' ? ' checked' : ''}>Paid on every paycheck</label></fieldset><p class="muted gap">Pay periods are the same for everyone, so they are already set.</p></div>`,
    settings: () => `<div class="hero" style="padding-bottom:14px">${head('Backup and settings', 'back')}</div>${backupCard()}<div class="pad"><section class="card"><h2>Backup</h2><p class="small" style="margin:4px 0 10px">${S.backup ? 'Last backup: ' + L.fmtDate(S.backup.day, { month: 'long', day: 'numeric', year: 'numeric' }) + '.' : 'No backup yet.'} The file holds your hours, pay and receipt photos, so keep it somewhere private, like your own cloud folder.</p><button class="big" style="background:var(--hero);color:#fff" data-act="backup">Back it up</button><p style="text-align:center;margin-top:6px"><button class="plain" data-act="restore">Restore from a backup file</button></p></section>
<section class="card"><label class="switch">Mouse and cup sounds<input type="checkbox" id="snd"${S.sound ? ' checked' : ''}></label></section>
<section class="card"><h2>Put Van on your home screen</h2><p class="small" style="margin-top:4px">Do this once. It opens like an app, and your phone is less likely to clear your hours. If you already added hours in the browser, back up first, then restore the file in the new icon.</p>${install ? '<button class="big gap" style="background:var(--hero);color:#fff" data-act="install">Add to home screen</button>' : ''}<ol class="steps"><li><b>iPhone:</b> in Safari, tap Share, then Add to Home Screen.</li><li><b>Android:</b> in Chrome, tap the three dots, then Add to Home screen.</li></ol></section>
<section class="card"><h2>Privacy</h2><p class="small" style="margin-top:4px">Photos are read on this phone. Van has no accounts and sends your hours, pay and photos nowhere. Nobody else can see them, including the person who shared Van with you.</p><p><button class="plain danger" data-act="erase" style="color:var(--red)">Erase everything on this phone</button></p></section><p class="muted gap">Van is a personal project, not made or approved by any employer. Its numbers help you check your pay, and are not legal advice.</p></div>`,
    receipt: () => {
      const r = F.r, m = L.between(F.s, F.e), ex = F.d ? (S.days[F.d] || []) : [];
      return `<div class="hero" style="padding-bottom:16px">${head('Check your receipt', 'cancel')}</div><div class="pad"><img class="shot" id="shot" src="${F.url}" alt="Your receipt photo"><p class="msg" id="rmsg"></p><div class="two"><label class="full">Date<input type="date" id="fd" value="${esc(F.d)}"></label><label>Start<input type="time" id="fs" value="${esc(F.s)}"></label><label>Finish<input type="time" id="fe" value="${esc(F.e)}"></label></div><div class="row" style="margin:14px 0"><b id="ftot" style="font-size:30px;color:var(--gold)"></b></div><p class="err" id="ferr" style="color:#ffb9ae"></p><button class="big" data-act="saver">Save</button><div class="row" style="justify-content:center;gap:28px;margin-top:8px"><button class="plain" data-act="r-cam">Retake photo</button><button class="plain" data-act="r-up">Choose another</button></div></div>`;
    },
    stub: () => {
      const f = [['hours', 'Wage hours'], ['rate', 'Rate per hour'], ['regular', 'Regular earning'], ['overtime', 'Overtime earning'], ['tip', 'Tip'], ['holiday', 'Holiday paid'], ['vacAcc', 'Vacation accrued'], ['vacPaid', 'Vacation paid'], ['gross', 'Total gross']];
      return `<div class="hero" style="padding-bottom:16px">${head(F.read ? 'Check your paycheck' : 'Type your paycheck', 'cancel')}</div><div class="pad">${F.url ? `<img class="shot" src="${F.url}" alt="Your paycheck photo">` : ''}<p style="margin-bottom:12px">${esc(F.msg)}</p><div class="card"><label>Pay period${pickQ('fq', F.q, firstQ())}</label>${f.map((x) => `<label class="line" for="f-${x[0]}"><span>${x[1]}</span><input id="f-${x[0]}" inputmode="decimal" autocomplete="off" value="${F.v[x[0]] == null ? '' : F.v[x[0]].toFixed(2)}"></label>`).join('')}</div><p class="muted gap">Use the "Current" column, not "YTD". Only wage hours are required. Your name, taxes and this photo are not saved.</p><p class="err" id="ferr" style="color:#ffb9ae"></p><button class="big" data-act="savep">Compare with my hours</button></div>`;
    },
    match: () => {
      const q = V.q, c = cmp(q); if (!c) { V.view = 'pay'; return views.pay(); }
      const st = S.stubs[q], top = Math.max(c.worked, st.hours, 1), miss = !c.ok && c.diff > 0;
      return `<div class="hero" style="padding-bottom:4px">${head(L.rangeText(q), 'back')}<h2 style="font-size:26px;margin-top:12px">${c.ok ? (c.allGood ? 'Everything matches' : 'Your hours match') : miss ? c.diff.toFixed(2) + ' hours are missing' : Math.abs(c.diff).toFixed(2) + ' extra hours paid'}</h2><p>${c.ok ? (c.allGood ? 'You were paid for every hour you saved.' : 'But something else needs a look below.') : miss ? 'That is about ' + L.money(c.money) + ' before deductions.' : 'Check that all your shifts are saved in Van.'}</p><div class="cups"><div>${Art.miniCup(c.worked / top * .95)}<b>${c.worked.toFixed(2)} h</b><span>You worked</span></div><div>${Art.miniCup(st.hours / top * .95 - (miss ? .12 : 0), miss)}<b>${st.hours.toFixed(2)} h</b><span>You were paid</span></div>${Art.mouse(c.allGood ? 'sit' : 'sad', 58, 'left:calc(50% - 26px);bottom:14px')}</div></div>
<div class="pad"><ul class="card checks">${c.checks.map((x) => `<li>${x.good ? I.ok : I.no}<span>${esc(x.label)}</span><strong>${esc(x.value)}</strong></li>`).join('')}</ul>${c.notes.map((n) => `<p class="note" style="margin:12px 0 0">${esc(n)}</p>`).join('')}<button class="big gap" data-act="period" data-q="${q}">Show my ${sum(q).shifts.length} shifts</button><p style="text-align:center;margin-top:8px"><button class="plain" data-act="editp">Edit this paycheck</button></p></div>${nav('pay')}`;
    },
  };
  const render = (keep) => {
    if (!S.setup) V.view = 'setup'; const y = scrollY;
    app.innerHTML = (trial ? '<p class="try">Practice copy. Please don\'t keep real hours here.</p>' : '') + views[V.view](); app.className = document.querySelector('nav') ? '' : 'bare';
    if (V.view === 'receipt') tickReceipt(); scrollTo(0, keep ? y : 0);
  };
  const go = (v, x) => { $('toast').textContent = ''; if (F && F.url && v !== 'receipt' && v !== 'stub') { URL.revokeObjectURL(F.url); F = null; } V = Object.assign({}, V, x, { view: v }); try { history.pushState(V, ''); } catch (e) { /* framed */ } render(); };
  addEventListener('popstate', (e) => { busy++; closeSheet(); if (e.state && views[e.state.view]) { V = e.state; if ((V.view === 'receipt' || V.view === 'stub') && !F) V.view = 'cal'; } render(); });

  /* ---- sheets ---- */
  let from = null;
  const openSheet = (html) => { $('toast').textContent = ''; if (!sheet.innerHTML) from = document.activeElement; sheet.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" tabindex="-1">${html}</section>`; app.inert = true; sheet.firstChild.focus(); };
  const closeSheet = () => { sheet.innerHTML = ''; app.inert = false; if (from && from.isConnected) from.focus({ preventScroll: true }); from = null; };
  let answer = null;
  const ask = (t, text, yes, red) => new Promise((ok) => { openSheet(`<h2 style="padding:0">${esc(t)}</h2><p style="margin-bottom:16px">${esc(text)}</p><div class="two"><button class="ghost" data-act="no">Cancel</button><button class="big${red ? ' red' : ''}" data-act="yes">${esc(yes)}</button></div>`); answer = (v) => { answer = null; closeSheet(); ok(v); }; });
  let E = null; // shift or rate being edited
  const typeSheet = (d, id) => {
    const x = id && (S.days[d] || []).find((i) => i.id === id); E = { d, id: x ? id : null, photo: x && x.photo, mode: x && !x.s ? 'total' : 'times' };
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>${L.fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' })}</h2><div class="scroll"><div id="simg"></div><div class="two seg"><button data-act="mode" data-m="times">Start and finish</button><button data-act="mode" data-m="total">Total only</button></div><div class="two" id="mt"><label>Start<input type="time" id="ts" value="${x && x.s || ''}"></label><label>Finish<input type="time" id="te" value="${x && x.e || ''}"></label></div><div class="two" id="mo"><label>Hours<input id="th" inputmode="numeric" autocomplete="off" value="${x ? Math.floor(x.m / 60) : ''}"></label><label>Minutes<input id="tm" inputmode="numeric" autocomplete="off" value="${x ? x.m % 60 : ''}"></label></div>${x ? `<label>Date<input type="date" id="td" value="${d}"></label>` : ''}<p class="err" id="ferr"></p><div class="two"><button class="ghost" data-act="close">Cancel</button><button class="big" data-act="saves" id="sv1">Save</button></div>${x ? '<button class="plain danger" style="width:100%;margin-top:6px" data-act="del">Remove this shift</button>' : ''}</div>`);
    mode(E.mode); if (E.photo && !memoryOnly) Store.photo(E.photo).then((p) => { if (p && $('simg')) { const u = URL.createObjectURL(new Blob([p.buf], { type: p.type })); $('simg').innerHTML = `<img class="shot" alt="Receipt for this shift" src="${u}">`; $('simg').firstChild.onload = () => URL.revokeObjectURL(u); } }).catch(() => {});
  };
  const typed = () => { if (E.mode === 'times') return L.between($('ts').value, $('te').value); const h = $('th').value.trim() || '0', m = $('tm').value.trim() || '0'; return /^\d+$/.test(h) && /^\d+$/.test(m) && +m < 60 ? +h * 60 + +m : null; };
  const mode = (m) => { E.mode = m; sheet.querySelectorAll('[data-m]').forEach((b) => { b.className = b.dataset.m === m ? 'on' : ''; b.setAttribute('aria-pressed', b.dataset.m === m); }); $('mt').hidden = m !== 'times'; $('mo').hidden = m !== 'total'; tickType(); };
  const tickType = () => { const m = typed(); $('sv1').textContent = m ? 'Save ' + L.hm(m) : 'Save'; };
  const rateSheet = (i) => {
    const r = S.rates[i]; E = { i: r ? i : -1, k: r ? r.k : 'w' }; const first = r && !S.rates.some((o) => o.k === r.k && o.d < r.d), only = r && S.rates.filter((o) => o.k === r.k).length < 2; E.first = first;
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>${r ? 'Edit this change' : 'What is changing?'}</h2><div class="two seg"${r ? ' hidden' : ''}><button data-act="kind" data-k="w">Hourly wage</button><button data-act="kind" data-k="v">Vacation pay</button></div><div class="two"><label><span id="rl"></span><input id="rv" inputmode="decimal" autocomplete="off" value="${r ? (r.k === 'w' ? r.v.toFixed(2) : r.v) : ''}"></label><label${first ? ' hidden' : ''}>Starts on<input type="date" id="rd" value="${r ? r.d : today}"></label></div><p class="small">${first ? 'This is your first rate. It covers every shift before your next change.' : 'Shifts before this date keep the old amount.'}</p><p class="err" id="ferr"></p><div class="two"><button class="ghost" data-act="close">Cancel</button><button class="big" data-act="savec">Save change</button></div>${r && !only && !first ? '<button class="plain danger" style="width:100%;margin-top:6px" data-act="delc">Remove this change</button>' : ''}`); kind(E.k);
  };
  const kind = (k) => { E.k = k; sheet.querySelectorAll('[data-k]').forEach((b) => { b.className = b.dataset.k === k ? 'on' : ''; b.setAttribute('aria-pressed', b.dataset.k === k); }); $('rl').textContent = k === 'w' ? 'Hourly wage ($)' : 'Vacation pay (%)'; };
  const goodRate = (k, v) => v !== null && v > 0 && (k === 'w' ? v < 500 : v <= 30);
  const err = (t) => { $('ferr').textContent = t; };

  /* ---- shifts ---- */
  const put = (st, d, x) => { st.days[d] = (st.days[d] || []).filter((o) => o.id !== x.id).concat([x]).sort((a, b) => ((a.s || '') < (b.s || '') ? -1 : 1)); };
  const drop = (st, d, id) => { st.days[d] = (st.days[d] || []).filter((o) => o.id !== id); if (!st.days[d].length) delete st.days[d]; };
  const tickReceipt = () => {
    const d = $('fd').value, s = $('fs').value, e = $('fe').value, m = L.between(s, e), r = F.r, b = document.querySelector('[data-act=saver]'); Object.assign(F, { d, s, e });
    $('ftot').textContent = m ? L.hm(m) : ''; b.textContent = L.validISO(d) ? 'Save to ' + L.fmtDate(d, { month: 'long', day: 'numeric' }) : 'Save';
    const same = (S.days[d] || []).find((x) => x.s === s && x.e === e), other = (S.days[d] || []).length;
    $('rmsg').textContent = !r.found ? "I couldn't read this one clearly. Please type the date and times from your receipt." : r.total && m && r.total !== m ? `The receipt total looks like ${L.hm(r.total)}, but these times make ${L.hm(m)}. Please check them.` : r.total && m ? 'This is what I read, and it matches the receipt total. Fix anything that looks wrong.' : 'This is what I read. Please check it against your receipt.';
    err(d > today ? 'This date is in the future. Please check it.' : same ? 'This shift is already saved. Saving again only updates its photo.' : other ? 'This day already has ' + L.hm(L.dayMins(S.days, d)) + '. This will be added as another shift.' : '');
  };
  const reading = () => openSheet(`<h2 style="padding:0">Reading your photo</h2><p>This happens on your phone. The first time can take longer.</p><div class="bar"><i id="bar"></i></div><button class="ghost" data-act="stop">Cancel</button>`);
  const step = (p) => { if ($('bar')) $('bar').style.width = Math.max(4, p * 100) + '%'; };
  const gotReceipt = async (file) => {
    const my = ++busy; reading(); let r, data = null;
    try { r = await Reader.readReceipt(file, (p) => my === busy && step(p)); } catch (e) { r = { found: false }; if (e && e.message === 'image') { if (my === busy) { closeSheet(); toast("That file isn't a photo I can open."); } return; } }
    if (my !== busy) return;
    try { const b = await Reader.shrink(file); data = { type: b.type, buf: await b.arrayBuffer() }; } catch (e) { /* keep the hours without the photo */ }
    if (my !== busy) return; closeSheet(); if (F && F.url) URL.revokeObjectURL(F.url);
    F = { r, data, url: URL.createObjectURL(file), d: r.date || V.sel, s: r.start || '', e: r.end || '' }; go('receipt');
  };
  const blank = () => ({ hours: null, rate: null, regular: null, overtime: null, tip: null, holiday: null, vacAcc: null, vacPaid: null, gross: null });
  const gotStub = async (file) => {
    const my = ++busy; reading(); let a = [], pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    try { a = await Reader.readStub(file, (p) => my === busy && step(p)); } catch (e) { if (my === busy && e && e.message === 'image') { closeSheet(); toast("That file isn't a photo or PDF I can open."); return; } }
    if (my !== busy) return; closeSheet(); if (F && F.url) URL.revokeObjectURL(F.url);
    const qOf = (x) => x.from && L.periodStart(L.periodOf(x.from)) === x.from ? L.periodOf(x.from) : null, r = a.find((x) => qOf(x) === V.q) || a[a.length - 1], rq = r ? qOf(r) : null;
    const q = rq !== null && rq <= now() ? rq : V.q, v = blank(); if (r) Object.keys(v).forEach((k) => { v[k] = r[k] == null ? null : r[k]; });
    F = { read: true, q, v, url: pdf ? null : URL.createObjectURL(file), msg: !r ? "I couldn't read this one clearly. Please type the numbers from your paycheck." : (r.adds ? 'This is what I read. Fix anything that looks wrong.' : 'I read part of it, but some numbers may be wrong. Please check each one.') + (rq === null ? ' Check that the pay period is right too.' : '') }; go('stub');
  };
  /* first screen: wage and vacation % from a paycheck photo */
  const gotSetup = async (file) => {
    const my = ++busy; reading(); let a = [], bad = false;
    try { a = await Reader.readStub(file, (p) => my === busy && step(p)); } catch (e) { bad = !!(e && e.message === 'image'); }
    if (my !== busy) return; closeSheet(); const x = a[a.length - 1] || {}, w = goodRate('w', x.rate || null), base = x.gross - (x.vacPaid || 0), raw = (x.vacAcc || x.vacPaid || 0) / base * 100, v = [4, 6, 8].find((n) => Math.abs(n - raw) < .1);
    if (w) $('sw').value = x.rate.toFixed(2); if (v) $('sv').value = v; $('serr').textContent = '';
    $('smsg').textContent = bad ? "That file isn't a photo I can open." : w && v ? 'I found your wage and vacation pay. Please check them above.' : w ? 'I found your wage, but not your vacation pay. Please check both above.' : "I couldn't read your wage in this photo. Try a clearer photo, or type it above.";
  };
  const typeStub = (q, v, msg) => { F = { read: false, q, v: Object.assign(blank(), v), msg: msg || 'Copy the numbers from your paycheck.' }; go('stub'); };

  /* ---- backup ---- */
  const b64 = (buf) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(new Blob([buf])); });
  const unb64 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  let ready = null;
  const makeBackup = async () => {
    if (trial) return openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>This is the practice copy</h2><p style="margin-bottom:14px">In the real app, this button saves a backup file with your hours and photos. Practice copies can't save files.</p><button class="big" data-act="close">Got it</button>`);
    openSheet('<h2 style="padding:0">Preparing your backup</h2><p>One moment.</p>');
    try {
      const photos = []; if (!memoryOnly) for (const id of await Store.photoIds()) { const p = await Store.photo(id); if (p) photos.push({ id, type: p.type, b64: await b64(p.buf) }); }
      ready = new File([JSON.stringify({ app: 'van', v: 1, made: today, state: S, photos })], `van-backup-${today}.json`, { type: 'application/json' });
    } catch (e) { closeSheet(); toast('The backup could not be made. Please try again.'); return; }
    let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [ready] })); } catch (e) { /* no sharing */ }
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>Your backup is ready</h2><p style="margin-bottom:14px">Save it somewhere that is not only on this phone, like iCloud Drive or Google Drive. It contains your pay, so keep it private.</p>${can ? '<button class="big" data-act="share">Choose where to save it</button><button class="plain" style="width:100%;margin-top:6px" data-act="down">Download it instead</button>' : '<button class="big" data-act="down">Download the backup</button>'}<button class="plain" style="width:100%" data-act="close">Not now</button>`);
  };
  const backedUp = async () => { await change((s) => { s.backup = { day: today, at: Date.now() }; }); ready = null; closeSheet(); render(true); toast('Backed up. The mice are happy.'); };
  const askSaved = () => openSheet('<h2 style="padding:0">Did the file save?</h2><p style="margin-bottom:16px">Look for a file whose name starts with van-backup.</p><div class="two"><button class="ghost" data-act="close">No</button><button class="big" data-act="didsave">Yes, it saved</button></div>');
  const restore = async (file) => {
    let o; try { o = JSON.parse(await file.text()); } catch (e) { o = null; }
    if (!L.checkBackup(o)) return toast("That isn't a Van backup file.");
    const n = Object.values(o.state.days).reduce((t, d) => t + d.length, 0), has = Object.keys(S.days).length;
    if (!(await ask('Restore this backup?', `It has ${n} shift${n === 1 ? '' : 's'}, saved on ${L.validISO(o.made) ? L.fmtDate(o.made, { month: 'long', day: 'numeric', year: 'numeric' }) : 'an unknown date'}.${has ? ' It will replace everything in Van on this phone.' : ''}`, 'Restore', !!has))) return;
    try {
      const st = Object.assign(fresh(), { rates: o.state.rates.map((r) => ({ k: r.k, v: r.v, d: r.d })), vacMode: o.state.vacMode === 'paid' ? 'paid' : 'saved', sound: o.state.sound !== false, wageSeen: String(o.state.wageSeen || ''), setup: true, backup: { day: L.validISO(o.made) && o.made <= today ? o.made : today, at: Date.now() } });
      Object.keys(o.state.days).forEach((d) => { if (o.state.days[d].length) st.days[d] = o.state.days[d].map((x) => ({ id: x.id, s: x.s, e: x.e, m: x.m, photo: typeof x.photo === 'string' ? x.photo : null })); });
      Object.keys(o.state.stubs || {}).forEach((q) => { const s = o.state.stubs[q], v = blank(); if (!/^-?\d+$/.test(q) || !s || typeof s.hours !== 'number') return; Object.keys(v).forEach((k) => { if (typeof s[k] === 'number' && isFinite(s[k])) v[k] = s[k]; }); st.stubs[q] = Object.assign(v, { at: Number(s.at) || 0 }); });
      const ph = (Array.isArray(o.photos) ? o.photos : []).filter((p) => p && typeof p.id === 'string' && typeof p.b64 === 'string').map((p) => ({ id: p.id, data: { type: 'image/jpeg', buf: unb64(p.b64) } }));
      if (!memoryOnly) await Store.replace(st, ph); S = st; V = { view: 'cal', sel: today, month: today.slice(0, 7), q: now() }; render(); toast('Restored ' + n + ' shift' + (n === 1 ? '' : 's') + '.');
    } catch (e) { toast('The backup could not be restored. Nothing was changed.'); }
  };

  /* ---- buttons ---- */
  const open = (id, then) => { const i = $(id); i.value = ''; i.onchange = () => { if (i.files[0]) then(i.files[0]); }; i.click(); };
  const setQ = (q) => ({ q: Number(q) });
  const act = {
    go: (b) => go(b.dataset.v, b.dataset.v === 'pay' ? { q: lastEnded() } : {}), back: () => go(V.view === 'match' ? 'pay' : V.view === 'details' ? 'pay' : 'cal'), cancel: () => go(V.view === 'stub' ? 'pay' : 'cal'),
    day: (b) => { V.sel = b.dataset.d; const f = V.sel; render(true); const n = app.querySelector(`[data-d="${f}"].day`); if (n) n.focus({ preventScroll: true }); },
    month: (b) => { const y = +V.month.slice(0, 4), m = +V.month.slice(5) - 1 + +b.dataset.n; V.month = L.toISO(Date.UTC(y, m, 1) / 864e5).slice(0, 7); const w = Object.keys(S.days).filter((d) => d.startsWith(V.month)).sort().pop(); V.sel = V.month === today.slice(0, 7) ? today : w || V.month + '-01'; render(true); const n = app.querySelector(`[data-act=month][data-n="${b.dataset.n}"]`); if (n) n.focus({ preventScroll: true }); },
    today: () => { V.sel = today; V.month = today.slice(0, 7); render(true); }, period: (b) => go('period', setQ(b.dataset.q)), match: (b) => go('match', setQ(b.dataset.q)), addpay: (b) => go('pay', setQ(b.dataset.q)),
    opencal: (b) => { const q = +b.dataset.q, d = q === now() ? today : L.periodStart(q); go('cal', { sel: d, month: d.slice(0, 7) }); },
    'r-cam': () => open('cam', gotReceipt), 'r-up': () => open('gal', gotReceipt), 'r-type': () => typeSheet(V.sel), 'p-cam': () => open('cam', gotStub), 'p-up': () => openSheet(`<h2 style="padding:0">Upload your paycheck</h2><button class="big" data-act="p-gal">Photo from my gallery</button><button class="ghost" style="width:100%;margin-top:10px" data-act="p-pdf">PDF file</button><button class="plain" style="width:100%;margin-top:6px" data-act="close">Cancel</button>`), 'p-gal': () => open('gal', gotStub), 'p-pdf': () => open('doc', gotStub), 's-cam': () => open('cam', gotSetup), 's-up': () => open('gal', gotSetup), 'p-type': () => typeStub(V.q),
    editp: () => typeStub(V.q, S.stubs[V.q], 'Change any number, then compare again.'), edit: (b) => typeSheet(b.dataset.d, b.dataset.id), stop: () => { busy++; closeSheet(); }, close: closeSheet, yes: () => answer && answer(true), no: () => answer && answer(false),
    mode: (b) => mode(b.dataset.m), kind: (b) => kind(b.dataset.k), rate: (b) => rateSheet(b.dataset.i === undefined ? -1 : +b.dataset.i),
    setup: async () => { const w = L.num($('sw').value), v = L.num($('sv').value); if (!goodRate('w', w)) { $('serr').textContent = 'Please enter your hourly wage, like 17.25.'; return; } if (!goodRate('v', v)) { $('serr').textContent = 'Please enter your vacation percentage, like 4.'; return; } if (await change((s) => { s.rates = [{ k: 'w', v: w, d: '2026-01-01' }, { k: 'v', v, d: '2026-01-01' }]; s.setup = true; })) { try { navigator.storage.persist(); } catch (e) { /* fine */ } V.view = 'cal'; render(); } },
    saves: async () => {
      const m = typed(), d = $('td') ? $('td').value : E.d; if (!m || m > 1440) return err(E.mode === 'times' ? 'Please enter a start and a finish time.' : 'Please enter how long you worked.'); if (!L.validISO(d)) return err('Please choose a date.');
      const e = E, x = { id: e.id || uid(), s: e.mode === 'times' ? $('ts').value : null, e: e.mode === 'times' ? $('te').value : null, m, photo: e.photo || null };
      if (x.s && (S.days[d] || []).some((o) => o.id !== x.id && o.s === x.s && o.e === x.e)) return err('This shift is already saved on that day.');
      if (await change((s) => { if (e.id) drop(s, e.d, e.id); put(s, d, x); })) { if (V.view === 'cal') { V.sel = d; V.month = d.slice(0, 7); } closeSheet(); render(true); toast('Saved ' + L.hm(m) + '.'); }
    },
    del: async () => { const e = E; if (!(await ask('Remove this shift?', 'The hours and the receipt photo will be deleted.', 'Remove', true))) return; if (await change((s) => drop(s, e.d, e.id))) { if (e.photo && !memoryOnly) Store.dropPhoto(e.photo).catch(() => {}); render(true); toast('Removed.'); } },
    saver: async () => {
      const m = L.between(F.s, F.e); if (!L.validISO(F.d)) return err('Please choose the date.'); if (!m) return err('Please enter the start and finish times.');
      const same = (S.days[F.d] || []).find((x) => x.s === F.s && x.e === F.e), pid = F.data && !memoryOnly ? uid() : null, d = F.d, old = same && same.photo;
      if (await change((s) => put(s, d, { id: same ? same.id : uid(), s: F.s, e: F.e, m, photo: pid || old || null }), pid ? { id: pid, data: F.data } : null)) { if (pid && old) Store.dropPhoto(old).catch(() => {}); go('cal', { sel: d, month: d.slice(0, 7) }); toast('Saved ' + L.hm(m) + '.'); }
    },
    savep: async () => {
      const v = {}; for (const k of Object.keys(blank())) { const t = $('f-' + k).value.trim(), n = L.num(t); if (t && n === null) { $('f-' + k).focus(); return err('One of the numbers has a typo. Please check it.'); } v[k] = n; }
      if (v.hours === null) { $('f-hours').focus(); return err('Please enter the wage hours.'); } const q = +$('fq').value;
      if (await change((s) => { s.stubs[q] = Object.assign(v, { at: Date.now() }); })) go('match', { q });
    },
    savec: async () => {
      const v = L.num($('rv').value), d = $('rd').value, e = E; if (!goodRate(e.k, v)) return err('Please enter the new amount.'); if (!L.validISO(d)) return err('Please choose a start date.');
      if (!e.first && !S.rates.some((r, i) => r.k === e.k && i !== e.i && r.d < d)) return err('Please choose a date after your first rate, ' + L.fmtDate(S.rates.filter((r, i) => r.k === e.k && i !== e.i).map((r) => r.d).sort()[0], { month: 'long', day: 'numeric', year: 'numeric' }) + '.');
      if (await change((s) => { s.rates = s.rates.filter((r, i) => i !== e.i && !(r.k === e.k && r.d === d)).concat([{ k: e.k, v, d }]); })) { closeSheet(); render(true); toast('Saved. Older shifts keep their rate.'); }
    },
    delc: async () => { const i = E.i; if (await change((s) => { s.rates.splice(i, 1); })) { closeSheet(); render(true); toast('Removed.'); } },
    wageok: async () => { await change((s) => { s.wageSeen = today.slice(0, 4); }); render(true); }, backup: makeBackup, didsave: backedUp,
    share: async () => { try { await navigator.share({ files: [ready] }); askSaved(); } catch (e) { if (e && e.name !== 'AbortError') act.down(); } },
    down: () => { const u = URL.createObjectURL(ready), a = document.createElement('a'); a.href = u; a.download = ready.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); askSaved(); },
    restore: () => open('bak', restore), install: async () => { if (install) { install.prompt(); install = null; render(true); } },
    erase: async () => { if (!(await ask('Erase everything?', 'All hours, paychecks and photos in Van on this phone will be deleted. Without a backup file, they cannot come back.', 'Erase', true))) return; try { if (!memoryOnly) await Store.replace(fresh(), []); S = fresh(); render(); } catch (e) { toast('It could not be erased. Please try again.'); } },
    squeak: (b) => { play('mouse'); hop(b); if (b.classList.contains('asleep')) { b.classList.add('awake'); setTimeout(() => b.classList.remove('awake'), 2600); } }, cup: (b) => { play('cup'); hop(b); shut(b.querySelector('.face'), 160); },
  };
  const hop = (b) => { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); };
  const lastEnded = () => { for (let q = now() - 1; q >= firstQ(); q--) if (!S.stubs[q] && sum(q).total) return q; return now() - 1; };
  let working = false;
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) { if (e.target === sheet && !$('bar')) { if (answer) answer(false); else closeSheet(); } return; } if (b.tagName === 'SELECT') return;
    const f = act[b.dataset.act]; if (!f) return; if (/^(save|setup|del|didsave|wageok)/.test(b.dataset.act)) { if (working) return; working = true; try { await f(b); } finally { working = false; } } else f(b);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.innerHTML) { if ($('bar')) act.stop(); else if (answer) answer(false); else closeSheet(); } });
  document.addEventListener('input', (e) => { const i = e.target.id; if (/^(ts|te|th|tm)$/.test(i)) tickType(); if (/^(fd|fs|fe)$/.test(i)) tickReceipt(); });
  document.addEventListener('change', async (e) => { const t = e.target; if (t.id === 'payq') { V.q = +t.value; render(true); $('payq').focus(); } if (t.name === 'vm') await change((s) => { s.vacMode = t.value; }); if (t.id === 'snd') { await change((s) => { s.sound = t.checked; }); play('mouse'); } });
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; });
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; const d = L.todayISO(), moved = d !== today; if (moved) { if (V.sel === today) { V.sel = d; V.month = d.slice(0, 7); } today = d; } if (V.view === 'receipt' || V.view === 'stub' || V.view === 'setup' || sheet.innerHTML || working) return; try { if (!memoryOnly) await load(); } catch (e) { /* keep what we have */ } render(true); });

  try { await Store.open(); await load(); } catch (e) { memoryOnly = true; }
  if (memoryOnly && !trial) toast('This browser is not letting Van save. Try opening the link in Safari or Chrome, not in private mode.');
  try { history.replaceState(V, ''); } catch (e) { /* framed */ }
  render(); setTimeout(blink, 900);
  if (!trial && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
