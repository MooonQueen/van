/* Van: screens and buttons */
(async function () {
  'use strict';
  const $ = (id) => document.getElementById(id), app = $('app'), sheet = $('sheet'), I = Art.I;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const fresh = () => ({ v: 1, rates: [], days: {}, notes: {}, stubs: {}, backup: null, wageSeen: '', setup: false, lang: '' });
  let S = fresh(), today = L.todayISO(), V = { view: 'cal', sel: today, month: today.slice(0, 7), q: L.periodOf(today) }, F = null, memoryOnly = false, busy = 0, toastT, install = null, squeakN = 0;
  const trial = !!document.querySelector('meta[name=van-trial]'); // practice copy, where files cannot be saved
  const now = () => L.periodOf(today);

  /* ---- saving ---- */
  let undo = null;
  const toast = (t, back) => { const x = $('toast'); x.textContent = t; undo = back || null; if (back) x.insertAdjacentHTML('beforeend', '<button data-act="undo">Undo</button>'); clearTimeout(toastT); toastT = setTimeout(() => { x.textContent = ''; undo = null; }, back ? 8000 : 3800); };
  const save = async (photo) => {
    if (memoryOnly) { if (!trial) toast('This browser is not letting Van save. Your hours will be lost when you close it.'); return true; }
    try { await Store.save(S, photo); return true; } catch (e) { toast('Not saved. Your phone may be out of space.'); return false; }
  };
  /* change S, and put it back if it could not be saved */
  const change = async (fn, photo) => { const old = JSON.stringify(S); fn(S); const ok = await save(photo); if (!ok) S = JSON.parse(old); return ok; };
  const load = async () => { const s = await Store.load(); if (s && s.v) { S = Object.assign(fresh(), s); S.rates = S.rates.filter((r) => r.k === 'w'); delete S.vacMode; delete S.sound; } };

  /* ---- language: the phone's, unless the person chose one. fr.js puts what is on the screen into French. ---- */
  const setLang = () => { const x = S.lang || (/^fr/i.test(navigator.language || '') ? 'fr' : 'en'); L.setLang(x); document.documentElement.lang = x; French.on(x === 'fr'); };
  const langs = () => `<div class="two seg" data-raw>${[['en', 'English'], ['fr', 'Français']].map((x) => `<button data-act="lang" data-l="${x[0]}" lang="${x[0]}"${L.lang() === x[0] ? ' class="on"' : ''} aria-pressed="${L.lang() === x[0]}">${x[1]}</button>`).join('')}</div>`;

  /* ---- sound and eyes ---- */
  let ac = null;
  const tone = (from, to, at, len, type, vol) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02); };
  const play = (kind) => {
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
  const nav = (on) => `<nav aria-label="Main menu">${[['cal', 'Calendar', I.cal], ['hist', 'Pay periods', I.pay]].map((n) => `<button data-act="go" data-v="${n[0]}"${n[0] === on ? ' class="on" aria-current="page"' : ''}>${n[2]}<span>${n[1]}</span></button>`).join('')}</nav>`;
  const gear = `<button class="ib gear" data-act="go" data-v="settings" aria-label="Settings: my wage and backup">${I.gear}</button>`;
  const backupCard = () => L.backupDue(S, today) ? `<section class="backup" aria-label="Backup reminder"><p>Time to save a copy of your hours, in case you lose your phone.</p>${Art.mouse('sit', 52, 'right:14px;top:12px')}<button class="big" data-act="backup">${I.save}<span>Back it up</span></button></section>` : '';
  const wageCard = () => L.wageCheckDue(S, today) ? `<section class="note"><p>Quebec usually changes its minimum wage on May 1. Is your hourly wage still right?</p><button class="plain" data-act="go" data-v="settings">Check my wage</button> &nbsp; <button class="plain" data-act="wageok">It's right</button></section>` : '';
  const three = (act, type) => `<div class="three"><button class="main" data-act="${act}-cam">${I.cam}<span>Take photo</span></button><button data-act="${act}-up">${I.up}<span>${act === 'r' ? 'Gallery' : 'Upload'}</span></button><button data-act="${act}-type">${I.pen}<span>${type}</span></button></div>`;
  const holidayNote = (q) => L.holidayText(q) ? `<p class="note" style="margin:12px 0 0"><b>Holiday pay</b><br>This period includes ${L.holidayText(q)}. Look for the line "Holiday Paid" on your paycheck. If you worked that day, your employer can give you a paid day off instead.</p>` : '';
  const sum = (q) => L.periodSum(S.days, S.rates, q);
  const cmp = (q) => S.stubs[q] ? L.compare(sum(q), S.stubs[q], S.rates, q) : null;
  const byText = (c) => c.by ? ' by ' + L.money(c.by) : '';
  /* the small sign on a finished period in the calendar */
  const sign = (q) => { const c = q < now() ? cmp(q) : null; if (!c || c.empty) return ''; const [t, k] = c.paid === 'exact' ? ['\u2713 Paid', 'g'] : c.paid === 'under' ? [c.by ? '\u2212' + L.money(c.by) : 'Underpaid', 'b'] : c.paid === 'over' ? [c.by ? '+' + L.money(c.by) : 'Overpaid', 'o'] : ['Check', 'o']; return `<i class="sign ${k}">${t}</i>`; };
  const status = (q) => {
    const c = cmp(q); if (c) return c.paid === 'empty' ? ['Paycheck saved, add your hours', 'wait'] : c.paid === 'exact' ? ['Paid exactly right', 'good'] : c.paid === 'under' ? ['Underpaid' + byText(c), 'bad'] : c.paid === 'over' ? ['Overpaid' + byText(c), 'wait'] : ['Something to check', 'wait'];
    return q > now() ? ['Not started', ''] : q === now() ? ['In progress', ''] : sum(q).total ? ['Waiting for paycheck', 'wait'] : ['No hours saved', ''];
  };
  const shiftRow = (x, label) => `<button class="shift" data-act="edit" data-d="${x.d}" data-id="${esc(x.id)}"><span>${label}</span><strong>${L.hm(x.m)}${I.r}</strong></button>`;
  const shiftTime = (x) => x.s ? `${x.s} to ${x.e}` : 'Total hours';
  const shiftTags = (x) => (x.f ? ', ' + FORGOT[x.f.k] + (L.forgot(x).a ? ` (${x.f.k === 'in' ? '+' : '\u2212'}${L.hm(L.forgot(x).a)})` : '') : '') + (x.photo ? ', photo saved' : '');
  const FORGOT = { in: 'forgot to clock in', out: 'forgot to clock out' };
  const pen = I.pen.replace('<svg', '<svg class="tiny"');
  const noteRow = (d, label) => `<button class="shift" data-act="note" data-d="${d}"><span class="notes">${label}${S.notes[d] ? `<span data-raw>${esc(S.notes[d])}</span>` : 'Add a note for this day'}</span><strong>${I.pen}</strong></button>`;
  const firstQ = () => { const d = Object.keys(S.days).filter((k) => S.days[k].length).sort()[0], s = Object.keys(S.stubs).map(Number); return Math.min(now(), d ? L.periodOf(d) : now(), ...s); };
  /* the pay period button and its list: choosing one closes the list */
  const qName = (q) => L.rangeText(q) + (L.lang() === 'fr' ? ' ' : ', ') + L.periodEnd(q).slice(0, 4);
  const pickQ = (id, q) => `<button class="pick" id="${id}" data-act="pickq" data-q="${q}" aria-haspopup="dialog"><span>${qName(q)}</span>${I.r}</button>`;

  /* the newest finished period that still needs its paycheck */
  const lastEnded = () => { for (let q = now() - 1; q >= firstQ(); q--) if (!S.stubs[q] && sum(q).total) return q; return null; };

  /* ---- screens ---- */
  const photoBox = (alt, again) => `<img class="shot" id="shot" src="${F.url}" alt="${alt}" style="margin-bottom:10px"><div class="two" style="margin-bottom:14px"><button class="ghost" data-act="${again}-${F.cam ? 'cam' : 'gal'}">${F.cam ? 'Take it again' : 'Choose another'}</button><button class="ghost del" data-act="trash">Delete photo</button></div>`;
  const views = {
    setup: () => `<div class="hero cal"><div>${Art.rays}</div><div class="in"><h1>Van</h1><div class="when">Your shifts and paychecks, checked for you.</div></div>${Art.heroCup(.7)}</div>
<div class="pad"><h2>Set up your pay</h2><p class="muted" style="margin:4px 0 12px">Only you can see this. It stays on this phone, and you can change it any time.</p><div class="card"><label>Hourly wage ($)<input id="sw" inputmode="decimal" autocomplete="off" placeholder="0.00"></label><p style="margin:14px 0 8px"><b>Not sure? I can read it from your paycheck.</b></p><div class="two"><button class="ghost" data-act="s-cam">Take photo</button><button class="ghost" data-act="s-up">Photo gallery</button></div><p class="small" id="smsg" role="status" style="margin-top:8px"></p></div><p class="err" id="serr" style="color:#ffb9ae"></p><button class="big" data-act="setup">Start using Van</button><p class="muted" style="text-align:center;margin-top:10px">You can add photos of your shifts on the next screen.</p><p class="muted" style="text-align:center;margin-top:22px">Used Van on another phone? <button class="plain" data-act="restore">Restore my saved copy</button></p><div class="card" style="margin-top:14px">${langs()}</div></div>`,
    cal: () => {
      const P = L.periodOf(V.sel), s = sum(P), a = V.month + '-01', y = +V.month.slice(0, 4), m = +V.month.slice(5), z = L.toISO(Date.UTC(y, m, 0) / 864e5);
      let html = ''; const w0 = L.toDay(a) - L.weekday(a), end = L.toDay(z); let q0 = null;
      for (let w = w0; w <= end; w += 7) {
        const q = L.periodOf(L.toISO(w));
        if (q !== q0) { const t = q === P ? s.total : sum(q).total; html += (q0 === null ? '' : '</div></div>') + `<div class="block${q === P ? ' on' : ''}"><button class="lab" data-act="summary" data-q="${q}" aria-label="Summary of ${L.rangeText(q)}${t ? ', ' + L.hm(t) : ''}${sign(q) ? ', ' + status(q)[0] : ''}"><span>${L.rangeText(q)}</span>${sign(q)}<span>${t ? L.hm(t) : ''}${I.r}</span></button><div class="g7">`; q0 = q; }
        for (let i = w; i < w + 7; i++) { const d = L.toISO(i), t = L.dayMins(S.days, d), fg = (S.days[d] || []).find((x) => x.f), nt = S.notes[d]; html += `<button class="day${t ? ' w' : ''}${d === today ? ' today' : ''}${d === V.sel ? ' sel' : ''}${d.slice(0, 7) !== V.month ? ' out' : ''}" data-act="day" data-d="${d}" aria-label="${L.fmtDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}${d === today ? ', today' : ''}, ${t ? L.hm(t) : 'no hours'}${fg ? ', ' + FORGOT[fg.f.k] : ''}${nt ? ', has a note' : ''}">${fg || nt ? `<i class="mk">${fg ? '<em>!</em>' : ''}${nt ? pen : ''}</i>` : ''}<b>${+d.slice(8)}</b><span>${t ? L.hmShort(t) : ''}</span></button>`; }
      }
      return `<div class="hero cal">${Art.rays}<div class="in"><h1>Van</h1><div class="when">${L.rangeText(P)}</div><div class="tot">${L.hm(s.total)}</div><button class="link" data-act="period" data-q="${P}" aria-label="Open this pay period, ${L.money(s.pay)}">${L.money(s.pay)}${I.r}</button></div>${Art.heroCup(s.total / 60 / 50)}${gear}</div>
${backupCard()}${wageCard()}${S.days[today] ? '' : `<div class="addtoday"><button class="big" data-act="day" data-d="${today}">${I.pen}Add today's hours</button></div>`}<div class="month"><button class="ib" data-act="month" data-n="-1" aria-label="Previous month">${I.l}</button><h2 aria-live="polite">${L.fmtDate(a, { month: 'long', year: 'numeric' })}</h2>${V.sel !== today || V.month !== today.slice(0, 7) ? '<button class="chip" data-act="today">Today</button>' : ''}<button class="ib" data-act="month" data-n="1" aria-label="Next month" style="transform:scale(1.1)">${I.r}</button></div>
<div class="wk g7" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => `<span>${x}</span>`).join('')}</div><div class="blocks">${html}</div></div></div>${nav('cal')}`;
    },
    hist: () => {
      let html = '', yr = ''; const w = lastEnded();
      for (let q = now(); q >= Math.min(firstQ(), now() - 1); q--) { const y = L.periodStart(q).slice(0, 4), s = sum(q), st = status(q); if (y !== yr) { html += `<h2 style="margin:12px 0 8px">${y}</h2>`; yr = y; } html += `<button class="per" data-act="period" data-q="${q}"><div><b>${L.rangeText(q)}</b><span class="small ${st[1]}">${st[0]}</span></div><div><b>${L.hm(s.total)}</b><span class="small">${L.money(s.pay)}</span></div></button>`; }
      return `<div class="hero" style="padding-bottom:16px"><h1 style="font-size:28px">Pay periods</h1><p style="font-size:15px;margin:4px 120px 0 0">Tap one to see your hours and check your paycheck.</p>${Art.mouse('sit', 58, 'right:58px;bottom:0')}${gear}</div>${backupCard()}<div class="pad" style="padding-top:2px">${w === null ? '' : `<button class="big gap" data-act="period" data-q="${w}">${I.pay}Add my paycheck for ${L.rangeText(w)}</button>`}${html}</div>${nav('hist')}`;
    },
    period: () => {
      const q = V.q, s = sum(q), stub = S.stubs[q], c = cmp(q), st = status(q);
      const result = () => {
        const top = Math.max(c.worked, stub.hours, 1), miss = !c.ok && c.diff > 0;
        const h = c.empty ? 'No hours to compare yet' : c.ok ? (c.allGood ? 'Everything matches' : 'Your hours match') : miss ? c.diff.toFixed(2) + ' hours are missing' : Math.abs(c.diff).toFixed(2) + ' extra hours paid';
        const p = c.empty ? 'Your paycheck is saved. Add your shifts for these two weeks, and Van will compare them.' : c.ok ? (c.allGood ? 'You were paid for every hour you saved.' : c.paid === 'under' || c.paid === 'over' ? 'But you were ' + st[0].toLowerCase() + '. See below.' : 'But something else needs a look below.') : miss ? (c.by ? 'That is about ' + L.money(c.by) + ' before deductions.' : 'Please check your paycheck.') : 'Check that all your shifts are saved in Van.';
        return `<h2 class="res">${h}</h2><p>${p}</p><div class="cups"><div>${Art.miniCup(c.worked / top * .95)}<b>${c.worked.toFixed(2)} h</b><span>You worked</span></div><div>${Art.miniCup(stub.hours / top * .95 - (miss ? .12 : 0), miss)}<b>${stub.hours.toFixed(2)} h</b><span>You were paid</span></div>${Art.mouse(c.mood, 58, 'left:calc(50% - 26px);bottom:14px')}</div>`;
      };
      const pay = c ? `${c.empty ? '' : `<ul class="card checks">${c.checks.map((x) => `<li>${x.good ? I.ok : I.no}<span>${esc(x.label)}</span><strong>${esc(x.value)}</strong></li>`).join('')}</ul>`}${c.notes.map((n) => `<p class="note" style="margin:12px 0 0">${esc(n)}</p>`).join('')}<p style="text-align:center;margin-top:6px"><button class="plain" data-act="editp">Edit this paycheck</button></p>`
        : q > now() ? '' : `<h2 style="font-size:18px">Add your paycheck</h2><p class="muted" style="margin:2px 0 10px">Van will check that you were paid for all your hours.</p>${three('p', 'Type it in')}`;
      return `<div class="hero" style="padding:calc(10px + var(--t)) 8px ${c ? 4 : 18}px"><div class="top" style="gap:0"><button class="ib" data-act="period" data-q="${q - 1}" aria-label="Previous pay period">${I.l}</button><h1 style="flex:1;text-align:center;font-size:20px">${L.rangeText(q)}</h1><button class="ib" data-act="period" data-q="${q + 1}" aria-label="Next pay period">${I.r}</button></div><div style="padding:0 8px">${c ? result() : `<div style="text-align:center"><div style="font-size:42px;font-weight:700;line-height:1.25">${L.hm(s.total)}</div><div style="font-weight:600">${(s.total / 60).toFixed(2)} hours, ${L.money(s.pay)}</div></div>`}</div>${c ? '' : Art.mouse('sit', 56, 'right:20px;bottom:0')}</div>
<div class="pad">${pay}${c ? '' : holidayNote(q)}</div>${stub && q < now() ? backupCard() : ''}<div class="pad">
<div class="row" style="margin-top:6px"><h2 style="font-size:18px">Shifts</h2>${c ? `<b class="small">${L.hm(s.total)}, ${L.money(s.pay)}</b>` : ''}</div>${s.groups.length > 1 ? `<div class="card" style="margin:8px 0"><b>Your wage changed in this period</b>${s.groups.map((g) => `<div class="row small" style="line-height:28px"><span>${L.hm(g.m)} at ${L.money(g.w)}</span><b>${L.money(g.m / 60 * g.w)}</b></div>`).join('')}</div>` : ''}${s.shifts.length ? s.shifts.map((x) => shiftRow(x, `${L.fmtDate(x.d, { weekday: 'long', month: 'short', day: 'numeric' })}<br><span class="muted">${shiftTime(x)}${shiftTags(x)}</span>`)).join('') : '<p style="margin-top:4px">No hours in this pay period.</p>'}${(() => { const n = L.periodDays(q).filter((d) => S.notes[d]); return n.length ? '<h2 style="font-size:18px;margin:20px 0 4px">Notes</h2>' + n.map((d) => noteRow(d, `<b>${L.fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' })}</b><br>`)).join('') : ''; })()}<p style="margin-top:8px"><button class="link" data-act="opencal" data-q="${q}">${s.total ? 'Open in calendar' : 'Add my shifts'}${I.r}</button></p></div>${nav('hist')}`;
    },
    wages: () => {
      const l = S.rates.map((r, i) => [r, i]).sort((a, b) => (a[0].d < b[0].d ? -1 : 1)), f = { month: 'short', day: 'numeric', year: 'numeric' }, w = L.rateOn(S.rates, 'w', today);
      const when = (n) => { const a = n ? 'From ' + L.fmtDate(l[n][0].d, f) : 'From the beginning', b = l[n + 1] ? ' until ' + L.fmtDate(L.toISO(L.toDay(l[n + 1][0].d) - 1), f) : n ? ' on' : ''; return a + b; };
      return `<section class="card"><h2>My wage</h2><p style="margin:4px 0 12px"><b style="font-size:27px;line-height:1.2">${w == null ? 'Not set' : L.money(w)}</b> an hour now</p><button class="ghost" data-act="rate">Change my wage</button><p class="small" style="margin-top:8px">You choose the day it starts. Days before that keep the old wage.</p>${l.map(([r, i], n) => `<button class="shift" data-act="rate" data-i="${i}"><span><b>${L.money(r.v)} an hour</b><br><span class="small">${when(n)}</span></span><strong>${I.pen}</strong></button>`).reverse().join('')}<p class="small" style="margin-top:6px">Tap a wage here only to fix a mistake.</p></section>`;
    },
    settings: () => `<div class="hero" style="padding-bottom:14px">${head('Settings', 'back')}</div>${backupCard()}<div class="pad">${views.wages()}<section class="card"><h2>Backup</h2><p class="small" style="margin:4px 0 10px">${S.backup ? 'Last backup: ' + L.fmtDate(S.backup.day, { month: 'long', day: 'numeric', year: 'numeric' }) + '.' : 'No backup yet.'} The file holds your hours, pay and receipt photos, so keep it private. ${ONE}</p>${same ? `<p class="small" style="margin:0 0 10px">Van replaces the same file every time: <b data-raw>${esc(same.name)}</b></p>` : ''}<button class="big" style="background:var(--hero);color:#fff" data-act="backup">Back it up</button><p style="text-align:center;margin-top:6px">${same ? '<button class="plain" data-act="newplace">Keep it in another place</button><br>' : ''}<button class="plain" data-act="restore">Restore from a backup file</button></p></section>
<section class="card"><h2>Put Van on your home screen</h2><p class="small" style="margin-top:4px">Do this once. It opens like an app, and your phone is less likely to clear your hours. If you already added hours in the browser, back up first, then restore the file in the new icon.</p>${install ? '<button class="big gap" style="background:var(--hero);color:#fff" data-act="install">Add to home screen</button>' : ''}<ol class="steps"><li><b>iPhone:</b> in Safari, tap Share, then Add to Home Screen.</li><li><b>Android:</b> in Chrome, tap the three dots, then Add to Home screen.</li></ol></section>
<section class="card"><h2>Language</h2><div style="margin-top:8px">${langs()}</div></section>
<section class="card"><h2>Privacy</h2><p class="small" style="margin-top:4px">Photos are read on this phone. Van has no accounts and sends your hours, pay and photos nowhere. Nobody else can see them, including the person who shared Van with you.</p><p><button class="plain danger" data-act="erase" style="color:var(--red)">Erase everything on this phone</button></p></section><p class="muted gap">Van is a personal project, not made or approved by any employer. Its numbers help you check your pay, and are not legal advice.</p></div>`,
    receipt: () => {
      return `<div class="hero" style="padding-bottom:16px">${head('Check your receipt', 'cancel')}</div><div class="pad">${photoBox('Your receipt photo', 'r')}<p class="msg" id="rmsg"></p><div class="two"><label class="full">Date<input type="date" id="fd" value="${esc(F.d)}"></label>${hmFields(F.m)}</div>${F.s && F.e ? `<p class="muted" style="margin-top:10px">Times on the receipt: ${esc(F.s)} to ${esc(F.e)}</p>` : ''}<div id="fgw" class="card" style="margin-top:14px"></div><p class="err" id="ferr" style="color:#ffb9ae"></p><div class="two"><button class="ghost" data-act="cancel">Cancel</button><button class="big" data-act="saver">Save</button></div></div>`;
    },
    stub: () => {
      const f = [['hours', 'Wage hours'], ['rate', 'Rate per hour'], ['regular', 'Regular earning'], ['overtime', 'Overtime earning'], ['tip', 'Tip'], ['holiday', 'Holiday paid'], ['gross', 'Total gross']];
      return `<div class="hero" style="padding-bottom:16px">${head(F.read ? 'Check your paycheck' : 'Type your paycheck', 'cancel')}</div><div class="pad">${F.url ? photoBox('Your paycheck photo', 'p') : ''}<p style="margin-bottom:12px">${esc(F.msg)}</p><div class="card"><p style="font-weight:600;font-size:15px">Pay period</p>${pickQ('fq', F.q)}<p class="small" id="fhol" style="margin-top:8px"></p>${f.map((x) => `<label class="line" for="f-${x[0]}"><span>${x[1]}</span><input id="f-${x[0]}" inputmode="decimal" autocomplete="off" value="${F.v[x[0]] == null ? '' : F.v[x[0]].toFixed(2)}"></label>`).join('')}</div><p class="muted gap">Use the "Current" column, not "YTD". Only wage hours are required. Your name, taxes and this photo are not saved.</p><p class="err" id="ferr" style="color:#ffb9ae"></p><button class="big" data-act="savepay" id="sp">Save</button><button class="ghost" style="margin-top:10px" data-act="savep">Compare with my hours</button><button class="plain" style="width:100%;margin-top:6px" data-act="cancel" id="spx">Cancel</button></div>`;
    },
  };
  const render = (keep) => {
    if (!S.setup) V.view = 'setup'; const y = scrollY;
    app.innerHTML = (trial ? '<p class="try">Practice copy. Please don\'t keep real hours here.</p>' : '') + views[V.view](); app.className = document.querySelector('nav') ? '' : 'bare';
    if (V.view === 'receipt') { $('fgw').innerHTML = forgotBox(); tickReceipt(); } if (V.view === 'stub') tellHoliday(); scrollTo(0, keep ? y : 0);
  };
  const go = (v, x) => { $('toast').textContent = ''; if (v === 'settings') x = { prev: V.view === 'settings' ? V.prev : V.view }; if (F && F.url && v !== 'receipt' && v !== 'stub') { URL.revokeObjectURL(F.url); F = null; } V = Object.assign({}, V, x, { view: v }); try { history.pushState(V, ''); } catch (e) { /* framed */ } render(); };
  addEventListener('popstate', (e) => { busy++; closeSheet(); if (e.state && views[e.state.view]) { V = e.state; if ((V.view === 'receipt' || V.view === 'stub') && !F) V.view = 'cal'; } else if (e.state) V.view = 'cal'; render(); });

  /* ---- sheets ---- */
  let from = null;
  const openSheet = (html) => { $('toast').textContent = ''; if (!sheet.innerHTML) from = document.activeElement; sheet.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" tabindex="-1"><div class="body">${html}</div></section>`; arrange(); app.inert = true; hold(true); fit(); sheet.firstChild.focus({ preventScroll: true }); };
  /* one part scrolls, wherever the finger is. The mouse sits on the edge, and the main buttons stay in view at the bottom. */
  const arrange = () => {
    const box = sheet.firstChild, body = box.firstChild, m = [...body.children].find((x) => x.matches('.mouse')), e = $('ferr') && body.contains($('ferr')) ? $('ferr') : null, list = body.querySelector(':scope > .mid');
    if (m) box.append(m); const l = e ? [e, e.nextElementSibling] : list ? [...body.children].slice([...body.children].indexOf(list) + 1) : []; if (l.length) { const f = document.createElement('div'); f.className = 'foot'; f.append(...l); body.append(f); }
  };
  /* the page behind stays still while a sheet is open, and comes back to the same place */
  let heldAt = null;
  const hold = (on) => { const b = document.body.style; if (on && heldAt === null) { heldAt = scrollY; b.top = -heldAt + 'px'; document.body.classList.add('held'); } else if (!on && heldAt !== null) { const y = heldAt; heldAt = null; document.body.classList.remove('held'); b.top = ''; scrollTo(0, y); } };
  /* a sheet only uses the part of the screen that can be seen, so also the part above the keyboard */
  const vv = window.visualViewport;
  const fit = () => {
    if (!sheet.innerHTML) return; const h = vv && vv.scale < 1.05 ? vv.height : innerHeight; sheet.style.top = (vv && vv.scale < 1.05 ? vv.offsetTop : 0) + 'px'; sheet.style.height = h + 'px';
    sheet.classList.toggle('tight', h < 600); sheet.classList.toggle('keys', h < innerHeight - 120);
    const a = document.activeElement; if (h < innerHeight - 120 && a && sheet.contains(a) && a.matches('input,textarea')) a.scrollIntoView({ block: 'center' });
  };
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', () => { if (sheet.innerHTML && vv.scale < 1.05) sheet.style.top = vv.offsetTop + 'px'; }); } addEventListener('resize', fit);
  const closeSheet = () => { sheet.innerHTML = ''; app.inert = false; hold(false); if (from && from.isConnected) from.focus({ preventScroll: true }); from = null; };
  let answer = null;
  const ask = (t, text, yes, red) => new Promise((ok) => { openSheet(`<h2 style="padding:0">${esc(t)}</h2><p style="margin-bottom:16px">${esc(text)}</p><div class="two"><button class="ghost" data-act="no">Cancel</button><button class="big${red ? ' red' : ''}" data-act="yes">${esc(yes)}</button></div>`); answer = (v) => { answer = null; closeSheet(); ok(v); }; });
  /* finished periods only: was the paycheck right? */
  const paidBox = (q, s) => {
    const c = cmp(q); if (q >= now() || (!c && !s.total)) return '';
    if (!c) return `<div class="paid"><b>Were you paid right?</b><p>No paycheck added for these two weeks yet.</p><button class="plain" data-act="period" data-q="${q}">Add paycheck</button></div>`;
    if (c.empty) return `<div class="paid"><b>Paycheck saved</b><p>Add your hours for these two weeks, and Van will compare them.</p></div>`;
    const h = Math.abs(c.diff).toFixed(2), why = !c.ok ? (c.diff > 0 ? `${h} hours are missing from your paycheck.` : `Your paycheck has ${h} more hours than you saved.`) : c.paid === 'exact' ? 'Your paycheck matches your hours.' : 'Your hours match, but the money does not.';
    return `<div class="paid ${c.paid === 'exact' ? 'g' : c.paid === 'under' ? 'b' : 'o'}">${Art.mouse(c.mood, 46, 'right:12px;bottom:8px')}<b>${c.paid === 'exact' ? 'You were paid exactly right' : c.paid === 'check' ? 'Something to check' : 'You were ' + (c.paid === 'under' ? 'underpaid' : 'overpaid') + byText(c)}</b><p>${why}</p><button class="plain" data-act="period" data-q="${q}">See the check</button></div>`;
  };
  const summary = (q) => {
    const s = sum(q), n = q === now(), w = L.rateOn(S.rates, 'w', n ? today : L.periodEnd(q)), one = s.groups.length < 2, tell = s.shifts.filter((x) => x.f);
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>${L.rangeText(q)}</h2><div class="scroll"><p class="small" style="margin:-8px 0 12px">${n ? 'Your current pay period' : q > now() ? 'This pay period has not started yet' : 'Finished pay period'}</p>${s.total ? `<p>${n ? 'Up to now, you have worked' : 'You worked'}</p><p class="sum">${L.hm(s.total)}</p><p>and ${n ? 'you have earned' : 'you earned'}</p><p class="sum">${L.money(s.pay)}</p>${one ? `<p>with your hourly wage of <b>${L.money(s.groups[0].w)}</b>.</p>` : `<p>Your wage changed during these two weeks:</p>${s.groups.map((g) => `<div class="row"><span>${L.hm(g.m)} at ${L.money(g.w)}</span><b>${L.money(g.m / 60 * g.w)}</b></div>`).join('')}`}<p class="small" style="margin-top:8px">Before tips and deductions.</p>` : `<p>No hours saved ${n ? 'yet' : 'in these two weeks'}. ${w == null ? '' : 'Your hourly wage is ' + L.money(w) + '.'}</p>`}${paidBox(q, s)}${!S.stubs[q] && L.holidayText(q) ? `<p class="small" style="margin-top:12px"><b>Holiday pay:</b> this period includes ${L.holidayText(q)}. Look for the line "Holiday Paid" on your paycheck.</p>` : ''}${tell.length ? `<div class="tell"><b>Tell your manager</b>${tell.map((x) => `<p style="font-weight:400;margin-top:4px">${L.fmtDate(x.d, { weekday: 'long', month: 'short', day: 'numeric' })}: ${FORGOT[x.f.k]}. You worked ${L.hm(x.m)}${x.f.c == null ? '' : ', the clock says ' + L.hm(x.f.c)}.</p>`).join('')}<button class="plain" data-act="tellboss" data-q="${q}">Send this to my manager</button></div>` : ''}<div class="two foot"><button class="ghost" data-act="close">Close</button><button class="big" data-act="period" data-q="${q}">Open this period</button></div></div>`);
  };
  /* a ready message about forgotten clock times; the person chooses who gets it */
  const tellBoss = async (q) => {
    const l = sum(q).shifts.filter((x) => x.f), en = 'Hi! ' + l.map((x) => `On ${L.fmtDate(x.d, { weekday: 'long', month: 'long', day: 'numeric' })}, I ${FORGOT[x.f.k]}. I worked ${L.hm(x.m)}${x.f.c == null ? '' : `, but the clock shows ${L.hm(x.f.c)}`}.`).join(' ') + ` Could you please correct ${l.length > 1 ? 'these' : 'it'}? Thank you!`, text = L.lang() === 'fr' ? French.say(en) : en;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Message copied. Paste it in your chat with your manager.'); } catch (e) { toast('Your phone did not allow copying.'); }
  };
  const noteSheet = (d) => {
    E = { d, note: true }; const n = S.notes[d];
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>${L.fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' })}</h2><label>My note<textarea id="nt" rows="4" maxlength="500" placeholder="Only you can see this">${esc(n)}</textarea></label><p class="err" id="ferr"></p><div class="two"><button class="ghost" data-act="close">Cancel</button><button class="big" data-act="saven">Save note</button></div>${n ? '<button class="plain danger" style="width:100%;margin-top:6px" data-act="deln">Delete this note</button>' : ''}`);
  };
  const putNote = (s, d, t) => { t = t.trim(); if (t) s.notes[d] = t; else delete s.notes[d]; };
  /* forgot to clock in or out: the time typed here is added to or taken off the hours above.
     Saved as m = the real total and f.c = what the clock said, which is what the paycheck check needs. */
  const holder = () => $('sv1') ? E : F;
  const forgotBox = () => {
    const f = holder().f; return `<div id="fg"><div class="two seg">${['in', 'out'].map((k) => `<button data-act="forgot" data-k="${k}"${f && f.k === k ? ' class="on"' : ''} aria-pressed="${!!f && f.k === k}">I ${FORGOT[k]}</button>`).join('')}</div>${f ? `<p style="margin:12px 0 4px"><b>${f.k === 'in' ? 'How much time should be added?' : 'How much time should be taken off?'}</b></p><div class="two"><label>Hours<input id="ch" class="hm" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="00" value="${f.a ? pad2(Math.floor(f.a / 60)) : ''}"></label><label>Minutes<input id="cm" class="hm" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="00" value="${f.a ? pad2(f.a % 60) : ''}"></label></div><p class="tell eq" id="fgt" role="status"></p><button class="plain" data-act="forgot" data-k="">I didn't forget, undo this</button>` : ''}</div>`;
  };
  const extra = () => { const f = holder().f; if (!f || !$('ch')) return 0; const m = +$('cm').value; return m < 60 ? +$('ch').value * 60 + m : null; };
  const real = () => { const b = typed(), a = extra(), f = holder().f; return b === null || a === null ? null : f && f.k === 'out' ? b - a : b + a; };
  const tickForgot = () => {
    const f = holder().f; if (!f || !$('ch')) return; const b = typed(), a = extra(), t = real(); f.a = a;
    $('fgt').textContent = t === null ? 'Minutes go from 00 to 59.' : t < 0 ? `You can't take off more than ${L.hm(b)}.` : !a ? `Total for this ${E && $('sv1') ? 'shift' : 'receipt'}: ${L.hm(b)}` : `${L.hm(b)} ${f.k === 'in' ? '+' : '\u2212'} ${L.hm(a)} = ${L.hm(t)}`;
  };
  const clock = () => { const f = holder().f, b = typed(), a = extra(); return !f ? null : { k: f.k, c: a ? b : f.was && f.was.k === f.k && f.was.b === b ? f.was.c : null }; };
  const cleanForgot = (f) => f && FORGOT[f.k] ? { k: f.k, c: Number.isInteger(f.c) && f.c >= 0 && f.c <= 1440 ? f.c : null } : null;
  /* what opens when a day is tapped: its one shift, or ways to add hours, or a list when there are two or more */
  const daySheet = (d) => {
    const l = S.days[d] || []; if (l.length === 1) return typeSheet(d, l[0].id);
    const h = `${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>${d === today ? 'Today, ' : ''}${L.fmtDate(d, { weekday: d === today ? 'short' : 'long', month: 'short', day: 'numeric' })}</h2>`, n = noteRow(d, S.notes[d] ? '<b>Note:</b> ' : '');
    openSheet(l.length ? `${h}<div class="scroll mid"><p>${L.hm(L.dayMins(S.days, d))} in ${l.length} shifts. Tap one to edit it.</p>${l.map((x) => shiftRow(Object.assign({ d }, x), shiftTime(x) + shiftTags(x))).join('')}${n}</div><button class="plain" style="width:100%;margin-top:8px" data-act="another">Add another shift on this day</button><button class="ghost" data-act="close">Close</button>`
      : `${h}<p style="margin-bottom:10px">Add your hours for this day.</p>${three('r', 'Type hours')}<div style="margin-top:8px">${n}</div><button class="plain" style="width:100%;margin-top:6px" data-act="close">Close</button>`);
  };
  let E = null; // shift or rate being edited
  const typeSheet = (d, id) => {
    const x = id && (S.days[d] || []).find((i) => i.id === id); E = { d, id: x ? id : null, f: null, photo: x && x.photo, s: x && x.s, e: x && x.e };
    const g = x ? L.forgot(x) : null; if (g && g.k) E.f = { k: g.k, a: g.a, was: { k: g.k, b: g.base, c: x.f.c } };
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>${L.fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' })}</h2><div class="scroll mid"><p style="margin-bottom:8px">How long did you work?</p><div class="two">${hmFields(g ? g.base : null)}</div>${x && x.s ? `<p class="small" style="margin-top:8px">Saved from ${x.s} to ${x.e}</p>` : ''}<div id="fgw" style="margin-top:14px"></div>${memoryOnly ? '' : '<div id="simg" style="margin-top:16px"></div>'}<label style="margin-top:16px">Note for this day <span class="small">(optional)</span><textarea id="nt" rows="2" maxlength="500" placeholder="Only you can see this">${esc(S.notes[d])}</textarea></label>${x ? `<label style="margin-top:14px">Date<input type="date" id="td" value="${d}"></label>` : ''}</div><p class="err" id="ferr"></p><div class="two"><button class="ghost" data-act="close">Cancel</button><button class="big" data-act="saves" id="sv1">Save</button></div>${x ? '<div class="two" style="margin-top:4px"><button class="plain danger" data-act="del">Remove this shift</button><button class="plain" data-act="another">Add another shift</button></div>' : ''}`);
    $('fgw').innerHTML = forgotBox(); tickType(); showProof(); const e = E;
    if (E.photo && !memoryOnly) Store.photo(E.photo).then((p) => { if (p && E === e && !e.touched) { e.shown = p; showProof(); } }).catch(() => {});
  };
  /* a photo kept as proof: it is saved with the shift and never read */
  const showProof = () => {
    const b = $('simg'); if (!b) return; const p = E.shown;
    b.innerHTML = p ? `<b>Photo proof</b><button data-act="zoom" aria-label="Make the photo bigger or smaller" style="display:block;width:100%;margin-top:6px"><img class="shot" alt="Photo proof for this shift" style="margin:0"></button><div class="two" style="margin-top:8px"><button class="ghost" data-act="${E.cam ? 'a-cam' : 'a-up'}">${E.cam ? 'Take it again' : 'Choose another'}</button><button class="ghost del" data-act="a-off">Delete photo</button></div>` : '<b>Add a photo as proof</b> <span class="small">(optional)</span><div class="two" style="margin-top:6px"><button class="ghost" data-act="a-cam">Take photo</button><button class="ghost" data-act="a-up">Gallery</button></div>';
    if (p) { const u = URL.createObjectURL(new Blob([p.buf], { type: p.type })), i = b.querySelector('img'); i.onload = () => URL.revokeObjectURL(u); i.src = u; }
  };
  const gotProof = (file, cam) => { const e = E; return e.load = addProof(e, file, cam); };
  const addProof = async (e, file, cam) => {
    let p; err('');
    try { const b = await Reader.shrink(file); p = { type: b.type, buf: await b.arrayBuffer() }; } catch (x) { if (E === e && $('ferr')) err("That file isn't a photo I can open."); return; }
    if (E !== e || !$('simg')) return; e.touched = true; e.cam = cam; e.shown = e.add = p; showProof();
  };
  /* hours and minutes boxes: 6 becomes 06, and the cursor moves on by itself */
  const hmFields = (m) => `<label>Hours<input id="th" class="hm" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="00" value="${m ? pad2(Math.floor(m / 60)) : ''}"></label><label>Minutes<input id="tm" class="hm" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="00" value="${m ? pad2(m % 60) : ''}"></label>`;
  const pad2 = (n) => String(n).padStart(2, '0');
  const typed = () => { const h = +$('th').value, m = +$('tm').value; return m < 60 ? h * 60 + m : null; };
  const badTime = (m) => extra() && m !== null && m <= 0 ? "You can't take off all the hours or more. To remove the hours, put 00 at the top." : m === null ? 'Minutes go from 00 to 59.' : !m ? 'Please enter how long you worked.' : m > 1440 ? 'One day has only 24 hours.' : '';
  const zero = () => E.id && typed() === 0 && !extra();
  const tickType = () => { const m = real(), b = $('sv1'); b.textContent = zero() ? 'Remove this shift' : m > 0 ? 'Save ' + L.hm(m) : 'Save'; b.classList.toggle('red', !!zero()); tickForgot(); };
  /* remove a shift, with a few seconds to change your mind. Its photo is deleted for good only after that. */
  const removeShift = async () => {
    const e = E, x = (S.days[e.d] || []).find((o) => o.id === e.id); if (!x || !(await change((s) => drop(s, e.d, e.id)))) return;
    const bin = x.photo && !memoryOnly ? setTimeout(() => Store.dropPhoto(x.photo).catch(() => {}), 9000) : 0; closeSheet(); render(true);
    toast('Shift removed.', async () => { clearTimeout(bin); if (await change((s) => put(s, e.d, x))) { render(true); toast('Shift is back.'); } });
  };
  const rateSheet = (i) => {
    const r = S.rates[i]; E = { i: r ? i : -1, k: r ? r.k : 'w' }; const first = r && !S.rates.some((o) => o.k === r.k && o.d < r.d), only = r && S.rates.filter((o) => o.k === r.k).length < 2; E.first = first;
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>${r ? 'Fix this wage' : 'Change my wage'}</h2><label>${r ? 'Hourly wage' : 'My new hourly wage'} ($)<input id="rv" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${r ? r.v.toFixed(2) : ''}"></label><label style="margin-top:12px"${first ? ' hidden' : ''}>From which day?<input type="date" id="rd" value="${r ? r.d : today}"></label><p class="tell" id="rtell" role="status"></p><p class="err" id="ferr"></p><div class="two"><button class="ghost" data-act="close">Cancel</button><button class="big" data-act="savec">Save</button></div>${r && !only && !first ? '<button class="plain danger" style="width:100%;margin-top:6px" data-act="delc">Remove this wage</button>' : ''}`); tellRate();
  };
  /* say in words what the change will do */
  const tellRate = () => {
    const v = L.num($('rv').value), d = $('rd').value, f = { month: 'long', day: 'numeric', year: 'numeric' }, o = S.rates.filter((r, i) => i !== E.i).sort((a, b) => (a.d < b.d ? -1 : 1)), before = o.filter((r) => r.d < d).pop(), after = o.find((r) => r.d > d), m = goodRate(v) ? L.money(v) : 'the new wage';
    $('rtell').textContent = E.first ? `This changes every day${after ? ' before ' + L.fmtDate(after.d, f) : ''} to ${m}.` : !L.validISO(d) ? 'Choose the day your new wage starts.' : `From ${L.fmtDate(d, f)}${after ? ' until ' + L.fmtDate(L.toISO(L.toDay(after.d) - 1), f) : ' on'}, your hours count at ${m}.` + (before ? ` Days before that stay at ${L.money(before.v)}.` : '');
  };
  const goodRate = (v) => v !== null && v > 0 && v < 500;
  const err = (t) => { $('ferr').textContent = t; };

  /* ---- shifts ---- */
  const put = (st, d, x) => { st.days[d] = (st.days[d] || []).filter((o) => o.id !== x.id).concat([x]).sort((a, b) => ((a.s || '') < (b.s || '') ? -1 : 1)); };
  const drop = (st, d, id) => { st.days[d] = (st.days[d] || []).filter((o) => o.id !== id); if (!st.days[d].length) delete st.days[d]; };
  const tickReceipt = () => {
    const d = $('fd').value, m = Math.max(0, real()), r = F.r, b = document.querySelector('[data-act=saver]'), t = L.between(F.s, F.e); F.d = d; F.m = typed(); tickForgot();
    b.textContent = 'Save' + (m ? ' ' + L.hm(m) : '') + (L.validISO(d) ? ' to ' + L.fmtDate(d, { month: 'short', day: 'numeric' }) : '');
    const same = F.s && (S.days[d] || []).find((x) => x.s === F.s && x.e === F.e), other = L.dayMins(S.days, d);
    $('rmsg').textContent = !r.found ? "I couldn't read this one clearly. Please type the date and the total from your receipt." : r.total && t && r.total !== t ? `The total on the receipt looks like ${L.hm(r.total)}, but its times make ${L.hm(t)}. Please check it.` : r.total && t ? 'This is what I read, and it matches the receipt total. Fix anything that looks wrong.' : 'This is what I read. Please check it against your receipt.';
    err(d > today ? 'This date is in the future. Please check it.' : same ? 'This shift is already saved. Saving again replaces it.' : other ? 'This day already has ' + L.hm(other) + '. This will be added as another shift.' : '');
  };
  const reading = () => openSheet(`<h2 style="padding:0">Reading your photo</h2><p id="rstep" role="status">One moment.</p><div class="bar"><i id="bar"></i></div><button class="ghost" style="width:100%" data-act="stop">I'll type it instead</button>`);
  const step = (p, phase) => { if (!$('bar')) return; $('bar').style.width = Math.max(4, p * 100) + '%'; const t = phase === 'load' ? 'Getting the reading tool ready. This only takes long the first time.' : 'This takes 10 seconds at most.'; if ($('rstep').textContent !== t) $('rstep').textContent = t; };
  const gotReceipt = async (file, cam) => {
    const my = ++busy; reading(); let r, data = null;
    try { r = await Reader.readReceipt(file, (p, t) => my === busy && step(p, t)); } catch (e) { r = { found: false }; if (e && e.message === 'image') { if (my === busy) { closeSheet(); toast("That file isn't a photo I can open."); } return; } }
    if (my !== busy) return;
    try { const b = await Reader.shrink(file); data = { type: b.type, buf: await b.arrayBuffer() }; } catch (e) { /* keep the hours without the photo */ }
    if (my !== busy) return; closeSheet(); if (F && F.url) URL.revokeObjectURL(F.url);
    F = { r, cam, data, url: URL.createObjectURL(file), d: r.date || V.sel, s: r.start || '', e: r.end || '', m: L.between(r.start, r.end) || r.total || null }; go('receipt');
  };
  const blank = () => ({ hours: null, rate: null, regular: null, overtime: null, tip: null, holiday: null, gross: null });
  const gotStub = async (file, cam) => {
    const my = ++busy; reading(); let a = [], pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    try { a = await Reader.readStub(file, (p, t) => my === busy && step(p, t)); } catch (e) { if (my === busy && e && e.message === 'image') { closeSheet(); toast("That file isn't a photo or PDF I can open."); return; } }
    if (my !== busy) return; closeSheet(); if (F && F.url) URL.revokeObjectURL(F.url);
    const qOf = (x) => x.from && L.periodStart(L.periodOf(x.from)) === x.from ? L.periodOf(x.from) : null, r = a.find((x) => qOf(x) === V.q) || a[a.length - 1], rq = r ? qOf(r) : null;
    const q = rq !== null && rq <= now() ? rq : V.q, v = blank(); if (r) Object.keys(v).forEach((k) => { v[k] = r[k] == null ? null : r[k]; });
    F = { read: true, cam, q, v, url: pdf ? null : URL.createObjectURL(file), msg: !r ? "I couldn't read this one clearly. Please type the numbers from your paycheck." : (r.adds ? 'This is what I read. Fix anything that looks wrong.' : 'I read part of it, but some numbers may be wrong. Please check each one.') + (rq === null ? ' Check that the pay period is right too.' : '') }; go('stub');
  };
  /* first screen: hourly wage from a paycheck photo */
  const gotSetup = async (file) => {
    const my = ++busy; reading(); let a = [], bad = false;
    try { a = await Reader.readStub(file, (p, t) => my === busy && step(p, t)); } catch (e) { bad = !!(e && e.message === 'image'); }
    if (my !== busy) return; closeSheet(); const x = a[a.length - 1] || {}, w = goodRate(x.rate || null);
    if (w) $('sw').value = x.rate.toFixed(2); $('serr').textContent = '';
    $('smsg').textContent = bad ? "That file isn't a photo I can open." : w ? 'I found your wage: ' + L.money(x.rate) + '. Please check it above.' : "I couldn't read your wage in this photo. Please type it above. It's next to the word Rate on your paycheck.";
  };
  const tellHoliday = () => { const h = L.holidayText(F.q); $('fhol').textContent = h ? `This period includes ${h}. Check the line "Holiday Paid".` : ''; };
  const unsaved = () => { if ($('sp') && F.kept) { $('sp').textContent = 'Save'; } };
  /* save the paycheck on the screen. If its period was changed after saving, put the first period back as it was. */
  const storePay = async () => {
    const v = {}; for (const k of Object.keys(blank())) { const t = $('f-' + k).value.trim(), n = L.num(t); if (t && n === null) { $('f-' + k).focus(); err('One of the numbers has a typo. Please check it.'); return false; } v[k] = n; }
    if (v.hours === null) { $('f-hours').focus(); err('Please enter the wage hours.'); return false; }
    err(''); const f = F, q = f.q, k = f.kept, before = k && k.q === q ? k.before : S.stubs[q] || null;
    const done = await change((s) => { if (k && k.q !== q) { if (k.before) s.stubs[k.q] = k.before; else delete s.stubs[k.q]; } s.stubs[q] = Object.assign(v, { at: Date.now() }); });
    if (done) { f.kept = { q, before }; f.v = v; } return done;
  };
  const typeStub = (q, v, msg) => { F = { read: false, q, v: Object.assign(blank(), v), msg: msg || 'Copy the numbers from your paycheck.' }; go('stub'); };

  /* ---- backup ---- */
  const b64 = (buf) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(new Blob([buf])); });
  const unb64 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const NAME = 'Van backup.json', ONE = 'Each backup holds everything, so you only ever need the newest file.';
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const canPick = () => !!window.showSaveFilePicker && !memoryOnly;
  let ready = null, same = null; // same: the one file this phone writes over, where the browser allows it
  const build = async () => {
    const photos = []; if (!memoryOnly) for (const id of await Store.photoIds()) { const p = await Store.photo(id); if (p) photos.push({ id, type: p.type, b64: await b64(p.buf) }); }
    return new File([JSON.stringify({ app: 'van', v: 1, made: today, state: S, photos })], NAME, { type: 'application/json' });
  };
  const saving = () => openSheet('<h2 style="padding:0">Saving your backup</h2><p>One moment.</p>');
  /* write over the chosen file, then read it back to be sure */
  const writeTo = async (h) => {
    const f = await build(), w = await h.createWritable(); await w.write(f); await w.close();
    const back = await (await h.getFile()).text(); if (back !== await f.text()) throw new Error('different');
  };
  const pickFile = async () => {
    let h; try { h = await window.showSaveFilePicker({ suggestedName: NAME, types: [{ description: 'Van backup', accept: { 'application/json': ['.json'] } }] }); } catch (e) { if (e && e.name === 'AbortError') return; return shareBackup(); }
    saving(); try { await writeTo(h); } catch (e) { return pickIntro('That place did not keep the file. Please choose another folder.'); }
    same = h; try { await Store.keep('file', h); } catch (e) { /* it will ask again next time */ } await backedUp('Backed up. Next time, Van replaces this same file.');
  };
  const pickIntro = (problem) => openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>Choose where to keep it</h2>${problem ? `<p class="err">${problem}</p>` : ''}<p style="margin-bottom:14px">You do this once. After that, Van replaces the same file every time, so you never get a pile of files. If you can, pick a place that is not only on this phone, like Google Drive. The file contains your pay, so keep it private.</p><button class="big" data-act="pickfile">Choose a folder</button><button class="plain" style="width:100%;margin-top:6px" data-act="sharebackup">Save it another way</button><button class="plain" style="width:100%" data-act="close">Not now</button>`);
  const replaceSame = async () => {
    try { if (await same.requestPermission({ mode: 'readwrite' }) !== 'granted') { toast('Not backed up. Tap Allow so Van can replace its file.'); return; } saving(); await writeTo(same); } catch (e) { same = null; Store.keep('file', null).catch(() => {}); return pickIntro('Van could not open your last backup file. It may have been moved or deleted.'); }
    await backedUp('Backed up. Your old file was replaced.');
  };
  const makeBackup = async () => {
    if (trial) return openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>This is the practice copy</h2><p style="margin-bottom:14px">In the real app, this button saves a backup file with your hours and photos. Practice copies can't save files.</p><button class="big" data-act="close">Got it</button>`);
    if (canPick()) return same ? replaceSame() : pickIntro();
    return shareBackup();
  };
  const shareBackup = async () => {
    openSheet('<h2 style="padding:0">Preparing your backup</h2><p>One moment.</p>');
    try {
      ready = await build();
    } catch (e) { closeSheet(); toast('The backup could not be made. Please try again.'); return; }
    let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [ready] })); } catch (e) { /* no sharing */ }
    openSheet(`${Art.mouse('peek', 58, 'right:28px;top:-43px')}<h2>Your backup is ready</h2>${can && iphone ? '<ol class="steps" style="margin-bottom:12px"><li>Tap the button below, then <b>Save to Files</b>.</li><li>Choose <b>iCloud Drive</b>, and use the same folder every time.</li><li>If your iPhone says the file already exists, tap <b>Replace</b>.</li></ol>' : can ? '<p style="margin-bottom:12px">Choose an app that keeps files, like Files or Google Drive, and replace the old file if it asks.</p>' : '<p style="margin-bottom:12px">It goes to your Downloads. Your phone may keep the old file too, and you can delete that one.</p>'}<p class="small" style="margin-bottom:14px">${ONE} It contains your pay, so keep it private.</p>${can ? '<button class="big" data-act="share">Save my backup</button><button class="plain" style="width:100%;margin-top:6px" data-act="down">Download it instead</button>' : '<button class="big" data-act="down">Download the backup</button>'}<button class="plain" style="width:100%" data-act="close">Not now</button>`);
  };
  const backedUp = async (say) => { await change((s) => { s.backup = { day: today, at: Date.now() }; }); ready = null; closeSheet(); render(true); toast(say || 'Backed up. The mice are happy.'); };
  const askSaved = () => openSheet('<h2 style="padding:0">Did the file save?</h2><p style="margin-bottom:16px">Only say yes if you can find the file named Van backup. If you picked a chat or another app, it may not have kept a file.</p><div class="two"><button class="ghost" data-act="close">No</button><button class="big" data-act="didsave">Yes, it saved</button></div>');
  const restore = async (file) => {
    let o; try { o = JSON.parse(await file.text()); } catch (e) { o = null; }
    if (!L.checkBackup(o)) return toast("That isn't a Van backup file.");
    const n = Object.values(o.state.days).reduce((t, d) => t + d.length, 0), has = Object.keys(S.days).length + Object.keys(S.notes).length;
    if (!(await ask('Restore this backup?', `It has ${n} shift${n === 1 ? '' : 's'}, saved on ${L.validISO(o.made) ? L.fmtDate(o.made, { month: 'long', day: 'numeric', year: 'numeric' }) : 'an unknown date'}.${has ? ' It will replace everything in Van on this phone.' : ''}`, 'Restore', !!has))) return;
    try {
      const st = Object.assign(fresh(), { rates: o.state.rates.filter((r) => r.k === 'w').map((r) => ({ k: r.k, v: r.v, d: r.d })), wageSeen: String(o.state.wageSeen || ''), setup: true, lang: S.lang, backup: { day: L.validISO(o.made) && o.made <= today ? o.made : today, at: Date.now() } });
      Object.keys(o.state.days).forEach((d) => { if (o.state.days[d].length) st.days[d] = o.state.days[d].map((x) => ({ id: x.id, s: x.s, e: x.e, m: x.m, photo: typeof x.photo === 'string' ? x.photo : null, f: cleanForgot(x.f) })); });
      Object.keys(o.state.notes || {}).forEach((d) => { if (L.validISO(d) && typeof o.state.notes[d] === 'string') putNote(st, d, o.state.notes[d].slice(0, 500)); });
      Object.keys(o.state.stubs || {}).forEach((q) => { const s = o.state.stubs[q], v = blank(); if (!/^-?\d+$/.test(q) || !s || typeof s.hours !== 'number') return; Object.keys(v).forEach((k) => { if (typeof s[k] === 'number' && isFinite(s[k])) v[k] = s[k]; }); st.stubs[q] = Object.assign(v, { at: Number(s.at) || 0 }); });
      const ph = (Array.isArray(o.photos) ? o.photos : []).filter((p) => p && typeof p.id === 'string' && typeof p.b64 === 'string').map((p) => ({ id: p.id, data: { type: 'image/jpeg', buf: unb64(p.b64) } }));
      if (!memoryOnly) await Store.replace(st, ph); S = st; V = { view: 'cal', sel: today, month: today.slice(0, 7), q: now() }; render(); toast('Restored ' + n + ' shift' + (n === 1 ? '' : 's') + '.');
    } catch (e) { toast('The backup could not be restored. Nothing was changed.'); }
  };

  /* ---- buttons ---- */
  const open = (id, then) => { const i = $(id); i.value = ''; i.onchange = () => { if (i.files[0]) then(i.files[0], id === 'cam'); }; i.click(); };
  const setQ = (q) => ({ q: Number(q) });
  const act = {
    go: (b) => go(b.dataset.v), back: () => go(V.prev || 'cal'), cancel: () => (V.view === 'stub' ? go('period', { q: F && F.kept ? F.kept.q : V.q }) : go('cal')),
    day: (b) => { V.sel = b.dataset.d; if (V.sel.slice(0, 7) !== V.month) V.month = V.sel.slice(0, 7); render(true); const n = app.querySelector(`[data-d="${V.sel}"].day`); if (n) n.focus({ preventScroll: true }); daySheet(V.sel); },
    month: (b) => { const y = +V.month.slice(0, 4), m = +V.month.slice(5) - 1 + +b.dataset.n; V.month = L.toISO(Date.UTC(y, m, 1) / 864e5).slice(0, 7); const w = Object.keys(S.days).filter((d) => d.startsWith(V.month)).sort().pop(); V.sel = V.month === today.slice(0, 7) ? today : w || V.month + '-01'; render(true); const n = app.querySelector(`[data-act=month][data-n="${b.dataset.n}"]`); if (n) n.focus({ preventScroll: true }); },
    summary: (b) => summary(+b.dataset.q), undo: () => { const u = undo; $('toast').textContent = ''; undo = null; if (u) u(); },
    today: () => { V.sel = today; V.month = today.slice(0, 7); render(true); }, period: (b) => { closeSheet(); go('period', setQ(b.dataset.q)); },
    opencal: (b) => { const q = +b.dataset.q, d = q === now() ? today : L.periodStart(q); go('cal', { sel: d, month: d.slice(0, 7) }); },
    'r-cam': () => open('cam', gotReceipt), 'r-up': () => open('gal', gotReceipt), 'r-gal': () => open('gal', gotReceipt), trash: () => { const k = F.kept; act.cancel(); toast(k ? 'Photo deleted. The numbers are still saved.' : 'Photo deleted. Nothing was saved.'); }, 'r-type': () => typeSheet(V.sel), 'p-cam': () => open('cam', gotStub), 'p-up': () => openSheet(`<h2 style="padding:0">Upload your paycheck</h2><button class="big" data-act="p-gal">Photo from my gallery</button><button class="ghost" style="width:100%;margin-top:10px" data-act="p-pdf">PDF file</button><button class="plain" style="width:100%;margin-top:6px" data-act="close">Cancel</button>`), 'p-gal': () => open('gal', gotStub), 'p-pdf': () => open('doc', gotStub), 's-cam': () => open('cam', gotSetup), 's-up': () => open('gal', gotSetup), 'p-type': () => typeStub(V.q),
    editp: () => typeStub(V.q, S.stubs[V.q], 'Change any number, then compare again.'), edit: (b) => typeSheet(b.dataset.d, b.dataset.id),
    another: () => { if (E && $('sv1')) V.sel = E.d; openSheet(`<h2 style="padding:0">Add another shift</h2><p style="margin-bottom:14px">Only if you worked twice on this day. It is added to the ${L.hm(L.dayMins(S.days, V.sel))} already saved.</p>${three('r', 'Type hours')}<button class="plain" style="width:100%;margin-top:10px" data-act="close">Cancel</button>`); }, stop: () => { busy++; closeSheet(); }, close: closeSheet, yes: () => answer && answer(true), no: () => answer && answer(false),
    rate: (b) => rateSheet(b.dataset.i === undefined ? -1 : +b.dataset.i),
    setup: async () => { const w = L.num($('sw').value); if (!goodRate(w)) { $('serr').textContent = 'Please enter your hourly wage, like 17.25.'; return; } if (await change((s) => { s.rates = [{ k: 'w', v: w, d: '2026-01-01' }]; s.setup = true; })) { try { navigator.storage.persist(); } catch (e) { /* fine */ } V.view = 'cal'; render(); } },
    pickq: (b) => {
      const q = +b.dataset.q; let o = ''; for (let i = now(); i >= Math.min(firstQ(), q, now() - 8); i--) o += `<button class="shift" data-act="pickto" data-to="${b.id}" data-q="${i}"${i === q ? ' aria-current="true"' : ''}><span><b>${qName(i)}</b><br><span class="small">${sum(i).total || S.stubs[i] || i === now() ? status(i)[0] : 'No hours saved'}</span></span><strong>${sum(i).total ? L.hm(sum(i).total) : ''}${i === q ? I.ok : ''}</strong></button>`;
      openSheet(`<h2 style="padding:0">Select the pay period</h2><div class="scroll mid">${o}</div><button class="ghost" style="margin-top:14px" data-act="close">Cancel</button>`);
    },
    pickto: (b) => { const q = +b.dataset.q, x = $(b.dataset.to); closeSheet(); F.q = q; x.dataset.q = q; x.firstChild.textContent = qName(q); tellHoliday(); unsaved(); },
    note: (b) => noteSheet(b.dataset.d), tellboss: (b) => tellBoss(+b.dataset.q),
    saven: async () => { const d = E.d, t = $('nt').value; if (await change((s) => putNote(s, d, t))) { closeSheet(); render(true); toast(t.trim() ? 'Note saved.' : 'Note deleted.'); } },
    deln: async () => { const d = E.d, t = S.notes[d]; if (await change((s) => putNote(s, d, ''))) { closeSheet(); render(true); toast('Note deleted.', async () => { if (await change((s) => putNote(s, d, t))) { render(true); toast('Note is back.'); } }); } },
    forgot: (b) => { const h = holder(), k = b.dataset.k; h.f = !k ? null : { k, a: h.f ? h.f.a : null, was: h.f ? h.f.was : null }; $('fgw').innerHTML = forgotBox(); if ($('sv1')) tickType(); else tickReceipt(); const n = k ? $('ch') : $('fgw').querySelector('button'); n.focus({ preventScroll: true }); if (k) $('fg').scrollIntoView({ block: 'nearest' }); },
    'a-cam': () => open('cam', gotProof), 'a-up': () => open('gal', gotProof), 'a-off': () => { E.touched = true; E.shown = E.add = null; showProof(); }, zoom: (b) => b.firstChild.classList.toggle('full-shot'),
    saves: async () => {
      if (E.load) await E.load; // a photo still being prepared
      const nt = $('nt').value, said = nt.trim() !== (S.notes[E.d] || ''), nd = $('td') && L.validISO($('td').value) ? $('td').value : E.d;
      if (zero()) { if (said) await change((s) => putNote(s, nd, nt)); return removeShift(); }
      if (!E.id && typed() === 0 && said && !E.f && !E.add) { if (await change((s) => putNote(s, nd, nt))) { closeSheet(); render(true); toast('Note saved.'); } return; }
      const m = real(), d = $('td') ? $('td').value : E.d, bad = badTime(m); if (bad) return err(bad); if (!L.validISO(d)) return err('Please choose a date.');
      const e = E, keep = e.s && L.between(e.s, e.e) === typed(), x = { id: e.id || uid(), s: keep ? e.s : null, e: keep ? e.e : null, m, photo: e.photo || null, f: clock() }, old = e.touched ? e.photo : null;
      if (e.touched) x.photo = e.add ? uid() : null;
      if (await change((s) => { if (e.id) drop(s, e.d, e.id); put(s, d, x); if (said) putNote(s, d, nt); }, e.add ? { id: x.photo, data: e.add } : null)) { if (old) Store.dropPhoto(old).catch(() => {}); if (V.view === 'cal') { V.sel = d; V.month = d.slice(0, 7); } closeSheet(); render(true); toast('Saved ' + L.hm(m) + '.'); }
    },
    del: removeShift,
    saver: async () => {
      const m = real(), bad = badTime(m), keep = F.s && L.between(F.s, F.e) === typed(); if (!L.validISO(F.d)) return err('Please choose the date.'); if (bad) return err(bad);
      const same = F.s && (S.days[F.d] || []).find((x) => x.s === F.s && x.e === F.e), pid = F.data && !memoryOnly ? uid() : null, d = F.d, old = same && same.photo;
      if (await change((s) => put(s, d, { id: same ? same.id : uid(), s: keep ? F.s : null, e: keep ? F.e : null, m, photo: pid || old || null, f: clock() }), pid ? { id: pid, data: F.data } : null)) { if (pid && old) Store.dropPhoto(old).catch(() => {}); go('cal', { sel: d, month: d.slice(0, 7) }); toast('Saved ' + L.hm(m) + '.'); }
    },
    savep: async () => { if (await storePay()) go('period', { q: F.q }); },
    savepay: async () => { if (await storePay()) { $('sp').innerHTML = I.ok + '<span>Saved for ' + L.rangeText(F.q) + '</span>'; $('spx').textContent = 'Back to this pay period'; } },
    savec: async () => {
      const v = L.num($('rv').value), d = $('rd').value, e = E; if (!goodRate(v)) return err('Please enter the hourly wage, like 17.25.'); if (!L.validISO(d)) return err('Please choose a start date.');
      if (!e.first && !S.rates.some((r, i) => r.k === e.k && i !== e.i && r.d < d)) return err('Please choose a date after your first rate, ' + L.fmtDate(S.rates.filter((r, i) => r.k === e.k && i !== e.i).map((r) => r.d).sort()[0], { month: 'long', day: 'numeric', year: 'numeric' }) + '.');
      if (await change((s) => { s.rates = s.rates.filter((r, i) => i !== e.i && !(r.k === e.k && r.d === d)).concat([{ k: e.k, v, d }]); })) { closeSheet(); render(true); toast(e.first ? 'Saved.' : 'Saved. Earlier days keep their old wage.'); }
    },
    delc: async () => { const i = E.i; if (await change((s) => { s.rates.splice(i, 1); })) { closeSheet(); render(true); toast('Removed.'); } },
    lang: async (b) => { const w = $('sw') ? $('sw').value : ''; if (await change((s) => { s.lang = b.dataset.l; })) { setLang(); render(true); if ($('sw')) $('sw').value = w; } },
    wageok: async () => { await change((s) => { s.wageSeen = today.slice(0, 4); }); render(true); }, backup: makeBackup, didsave: () => backedUp(), pickfile: pickFile, sharebackup: shareBackup, newplace: () => pickIntro(),
    share: async () => { try { await navigator.share({ files: [ready] }); askSaved(); } catch (e) { if (e && e.name !== 'AbortError') act.down(); } },
    down: () => { const u = URL.createObjectURL(ready), a = document.createElement('a'); a.href = u; a.download = ready.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); askSaved(); },
    restore: () => open('bak', restore), install: async () => { if (install) { install.prompt(); install = null; render(true); } },
    erase: async () => { if (!(await ask('Erase everything?', 'All hours, paychecks and photos in Van on this phone will be deleted. Without a backup file, they cannot come back.', 'Erase', true))) return; try { if (!memoryOnly) { await Store.replace(fresh(), []); await Store.keep('file', null); } same = null; const was = S.lang; S = fresh(); S.lang = was; render(); } catch (e) { toast('It could not be erased. Please try again.'); } },
    squeak: (b) => { play('mouse'); hop(b); if (b.classList.contains('asleep')) { b.classList.add('awake'); setTimeout(() => b.classList.remove('awake'), 2600); } }, cup: (b) => { play('cup'); hop(b); shut(b.querySelector('.face'), 160); },
  };
  const hop = (b) => { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); };
  let working = false;
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) { if (e.target === sheet && !$('bar')) { if (answer) answer(false); else closeSheet(); } return; }
    const f = act[b.dataset.act]; if (!f) return; if (/^(save|setup|del|undo|didsave|wageok)/.test(b.dataset.act)) { if (working) return; working = true; try { await f(b); } finally { working = false; } } else f(b);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.innerHTML) { if ($('bar')) act.stop(); else if (answer) answer(false); else closeSheet(); } });
  document.addEventListener('input', (e) => { const t = e.target; if (t.classList.contains('hm')) { t.value = t.value.replace(/\D/g, ''); if ((t.id === 'th' || t.id === 'ch') && e.inputType !== 'deleteContentBackward' && (t.value.length === 2 || +t.value > 2)) { const n = $(t.id === 'th' ? 'tm' : 'cm'); n.focus(); n.select(); } if ($('sv1')) tickType(); else tickReceipt(); } if (t.id === 'fd') tickReceipt(); if (/^f-/.test(t.id)) unsaved(); if (t.id === 'rv' || t.id === 'rd') tellRate(); });
  document.addEventListener('focusout', (e) => { const t = e.target; if (t.classList && t.classList.contains('hm') && t.value) t.value = pad2(+t.value); });
  document.addEventListener('change', async (e) => { const t = e.target;  });
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; });
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; const d = L.todayISO(), moved = d !== today; if (moved) { if (V.sel === today) { V.sel = d; V.month = d.slice(0, 7); } today = d; } if (V.view === 'receipt' || V.view === 'stub' || V.view === 'setup' || sheet.innerHTML || working) return; try { if (!memoryOnly) await load(); } catch (e) { /* keep what we have */ } render(true); });

  try { await Store.open(); await load(); } catch (e) { memoryOnly = true; }
  if (canPick()) try { same = await Store.kept('file') || null; } catch (e) { /* choose again */ }
  if (memoryOnly && !trial) toast('This browser is not letting Van save. Try opening the link in Safari or Chrome, not in private mode.');
  try { history.replaceState(V, ''); } catch (e) { /* framed */ }
  if (!memoryOnly) try { const used = new Set(Object.values(S.days).flat().map((x) => x.photo)); (await Store.photoIds()).forEach((id) => { if (!used.has(id)) Store.dropPhoto(id).catch(() => {}); }); } catch (e) { /* tidy up next time */ }
  setLang(); render(); setTimeout(blink, 900);
  setTimeout(() => { if (!(navigator.connection && navigator.connection.saveData)) Reader.warm(); }, 1200);
  if (!trial && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
