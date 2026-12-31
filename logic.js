/* Van: dates, pay maths and text reading. No screen code in this file. */
(function (root) {
  'use strict';
  const DAY = 864e5; let lang = 'en';
  const ANCHOR = Date.UTC(2026, 11, 21) / DAY; // Monday Dec 21, 2026: start of a pay period
  const pad = (n) => String(n).padStart(2, '0');
  const toDay = (iso) => { const p = iso.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]) / DAY; };
  const toISO = (day) => new Date(day * DAY).toISOString().slice(0, 10);
  const todayISO = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const validISO = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(toDay(s)) && toISO(toDay(s)) === s;
  const weekday = (iso) => (new Date(toDay(iso) * DAY).getUTCDay() + 6) % 7; // Monday = 0
  const periodOf = (iso) => Math.floor((toDay(iso) - ANCHOR) / 14);
  const periodStart = (q) => toISO(ANCHOR + q * 14);
  const periodEnd = (q) => toISO(ANCHOR + q * 14 + 13);
  const periodDays = (q) => Array.from({ length: 14 }, (_, i) => toISO(ANCHOR + q * 14 + i));
  const fmtDate = (iso, o) => new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', Object.assign({ timeZone: 'UTC' }, o)).format(new Date(toDay(iso) * DAY)).replace(/\./g, '');
  const rangeText = (q) => {
    const a = periodStart(q), b = periodEnd(q), f = { month: 'short', day: 'numeric' };
    if (lang === 'fr') return (a.slice(0, 7) === b.slice(0, 7) ? Number(a.slice(8)) : fmtDate(a, f)) + ' au ' + fmtDate(b, f);
    return fmtDate(a, f) + ' to ' + (a.slice(0, 7) === b.slice(0, 7) ? Number(b.slice(8)) : fmtDate(b, f));
  };
  const hm = (m) => Math.floor(m / 60) + ' h ' + pad(m % 60);
  const hmShort = (m) => Math.floor(m / 60) + ':' + pad(m % 60);
  const mins = (t) => { const p = /^(\d{1,2}):(\d\d)/.exec(t || ''); return p && +p[1] < 24 && +p[2] < 60 ? p[1] * 60 + +p[2] : null; };
  const between = (s, e) => { const a = mins(s), b = mins(e); return a === null || b === null ? null : (b - a + 1440) % 1440; };
  const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const money = (n) => '$' + r2(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const num = (s) => { // "17,60" "$1,024.25" "4 %"
    s = String(s == null ? '' : s).replace(/[$%\s]/g, '');
    if (!s) return null;
    s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    return /^\d*\.?\d+$|^\d+\.$/.test(s) ? parseFloat(s) : null;
  };

  /* ---- pay ---- */
  const rateOn = (rates, kind, iso) => {
    const l = rates.filter((r) => r.k === kind).sort((a, b) => (a.d < b.d ? -1 : 1));
    if (!l.length) return null;
    let v = l[0].v;
    l.forEach((r) => { if (r.d <= iso) v = r.v; });
    return v;
  };
  const dayMins = (days, iso) => (days[iso] || []).reduce((t, x) => t + x.m, 0);
  /* a shift with a forgotten clock time, as hours typed plus or minus an amount. Its real total m never changes. */
  const forgot = (x) => {
    if (!x.f) return { base: x.m, k: null, a: null }; const k = x.f.k, g = x.f.c == null ? 0 : x.m - x.f.c;
    return (k === 'in' && g > 0) || (k === 'out' && g < 0) ? { base: x.f.c, k, a: Math.abs(g) } : { base: x.m, k, a: null };
  };
  const periodSum = (days, rates, q) => {
    const groups = [], shifts = []; let total = 0; const weeks = [0, 0];
    periodDays(q).forEach((iso, i) => {
      (days[iso] || []).forEach((x) => shifts.push(Object.assign({ d: iso }, x)));
      const m = dayMins(days, iso); if (!m) return;
      total += m; weeks[i < 7 ? 0 : 1] += m;
      const w = rateOn(rates, 'w', iso) || 0, g = groups[groups.length - 1];
      if (g && g.w === w) g.m += m; else groups.push({ w: w, m: m });
    });
    return { total, shifts, groups, weeks, pay: r2(groups.reduce((t, g) => t + r2(g.m / 60 * g.w), 0)) };
  };
  const easter = (y) => { const a = y % 19, b = y / 100 | 0, c = y % 100, d = b >> 2, e = b % 4, f = (b + 8) / 25 | 0, g = (b - f + 1) / 3 | 0, h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 22 * l) / 451 | 0, n = h + l - 7 * m + 114; return y + '-' + pad(n / 31 | 0) + '-' + pad(n % 31 + 1); };
  const holidays = (y) => {
    const mon = (iso, back) => toISO(toDay(iso) + (back ? -(weekday(iso) || 7) : (7 - weekday(iso)) % 7));
    const e = toDay(easter(y));
    return [[y + '-01-01', "New Year's Day"], [toISO(e - 2), 'Good Friday'], [toISO(e + 1), 'Easter Monday'], [mon(y + '-05-25', true), "Patriots' Day"], [y + '-06-24', 'Fête nationale'], [y + (weekday(y + '-07-01') === 6 ? '-07-02' : '-07-01'), 'Canada Day'], [mon(y + '-09-01'), 'Labour Day'], [toISO(toDay(mon(y + '-10-01')) + 7), 'Thanksgiving'], [y + '-12-25', 'Christmas Day']];
  };
  const holidaysIn = (q) => {
    const a = periodStart(q), b = periodEnd(q), ys = [...new Set([+a.slice(0, 4), +b.slice(0, 4)])];
    return ys.flatMap(holidays).filter((h) => h[0] >= a && h[0] <= b);
  };

  /* the employer chooses Good Friday or Easter Monday, so those two are named together */
  const holidayText = (q) => [...new Set(holidaysIn(q).map((h) => /Friday|Monday/.test(h[1]) ? 'Good Friday or Easter Monday' : h[1] + ' (' + fmtDate(h[0], { month: 'short', day: 'numeric' }) + ')'))].join(' and ');

  /* Compare one paycheck (numbers typed or read) with the saved shifts. */
  const compare = (sum, stub, rates, q) => {
    const worked = sum.total / 60, diff = r2(worked - stub.hours), ok = Math.abs(worked - stub.hours) <= 0.055;
    const avg = sum.total ? sum.pay / worked : rateOn(rates, 'w', periodEnd(q)) || 0;
    const out = { ok, diff, worked: r2(worked), money: r2(Math.abs(worked - stub.hours) * avg), checks: [], notes: [] };
    const near = (a, b, t) => Math.abs(a - b) <= t;
    const add = (good, label, value) => out.checks.push({ good, label, value });
    add(ok, 'Hours paid', stub.hours.toFixed(2) + ' of ' + worked.toFixed(2));
    const split = sum.groups.length > 1;
    if (stub.rate != null) { const w = sum.groups.length ? sum.groups.map((g) => g.w) : [rateOn(rates, 'w', periodEnd(q))]; const good = w.some((x) => near(x, stub.rate, 0.005)); add(good, 'Hourly rate', money(stub.rate) + (good ? '' : ', yours is ' + money(w[w.length - 1]))); }
    if (stub.regular != null && !split && stub.rate != null) add(near(stub.regular, stub.hours * stub.rate, 0.1), 'Paid hours × rate', money(stub.regular));
    if (stub.regular != null && split) add(near(stub.regular, sum.pay, 1), 'Regular pay with your raise', money(stub.regular) + (near(stub.regular, sum.pay, 1) ? '' : ' of ' + money(sum.pay)));
    if (stub.tip != null) add(true, 'Tips, listed separately', money(stub.tip));
    const hol = holidayText(q);
    if (stub.holiday > 0) add(true, 'Holiday pay, listed separately', money(stub.holiday));
    else if (hol) out.notes.push('This period includes ' + hol + ', and no holiday pay is listed. Ask your manager if you should have some.');
    if (sum.weeks.some((w) => w > 2400) && !(stub.overtime > 0)) out.notes.push('You worked more than 40 hours in one week. In Quebec, extra hours are usually paid at 1.5 times the wage, and Van does not add that yet.');
    /* days when the person forgot to clock in or out: do they explain the difference? */
    const fg = sum.shifts.filter((x) => x.f), said = (x) => fmtDate(x.d, { weekday: 'long', month: 'short', day: 'numeric' }) + ', when you forgot to clock ' + x.f.k, list = (l) => l.map(said).join(', and ');
    if (fg.length && ok) out.notes.unshift('You were paid for your real hours, including ' + list(fg) + '.');
    else if (fg.length) {
      const known = fg.filter((x) => x.f.c != null && x.f.c !== x.m).slice(0, 10), real = worked - stub.hours; let hit = null;
      for (let b = 1; b < 1 << known.length; b++) { const l = known.filter((x, i) => b >> i & 1), g = l.reduce((t, x) => t + x.m - x.f.c, 0) / 60; if (Math.abs(g - real) <= 0.055 && (!hit || l.length < hit.length)) hit = l; }
      if (hit && diff > 0) out.notes.unshift('The missing ' + diff.toFixed(2) + ' h matches ' + list(hit) + '. Your paycheck used the clock, not your real hours. Ask your manager to correct it.');
      else if (hit) out.notes.unshift('The extra ' + Math.abs(diff).toFixed(2) + ' h matches ' + list(hit) + '. The clock shows more than you really worked.');
      else out.notes.unshift('This may have to do with ' + list(fg) + '. The difference does not match exactly, so please check it.');
    }
    out.allGood = out.checks.every((c) => c.good);
    /* paid less in any way is sad, right or more is a smile, and nothing to compare yet is calm */
    out.empty = !sum.total;
    const due = split ? sum.pay - 1 : stub.rate != null ? stub.hours * stub.rate - 0.1 : 0, own = sum.groups.map((g) => g.w);
    const less = (!ok && diff > 0) || (stub.rate != null && own.length && stub.rate < Math.min(...own) - 0.005) || (stub.regular != null && ok && stub.regular < due);
    out.mood = out.empty ? 'calm' : less ? 'sad' : 'smile';
    /* in words: exact, under or over, and by how much. With overtime the money is judged by hours only. */
    const got = stub.overtime > 0 ? null : stub.regular != null ? stub.regular : stub.rate != null ? stub.hours * stub.rate : null, net = got === null ? (ok ? 0 : diff * avg) : sum.pay - got;
    const more = !ok || (stub.rate != null && own.length && stub.rate > Math.max(...own) + 0.005) || net < -1;
    out.paid = out.empty ? 'empty' : less ? 'under' : more ? 'over' : out.allGood ? 'exact' : 'check';
    out.by = out.paid === 'under' && net > 0.005 ? r2(net) : out.paid === 'over' && net < -0.005 ? r2(-net) : null;
    if (((out.paid === 'under' && net < -0.005) || (out.paid === 'over' && net > 0.005)) && got !== null) out.paid = 'check';
    return out;
  };

  /* ---- reading ---- */
  const clean = (t) => t.replace(/[|]/g, ' ').replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0').replace(/(?<=\d)[lI](?=\d|:)|(?<=[\d:])[lI]/g, '1');
  const TIME = /(?<![\d/])([01]?\d|2[0-3])\s?[:.;]\s?([0-5]\d)(?!\d)/g;
  const DATE = /(\d{1,2})\s?[\/\-.]\s?(\d{1,2})\s?[\/\-.]\s?(20\d\d|\d\d)(?!\d)/;
  const parseReceipt = (text) => {
    const rows = [], loose = [];
    clean(text).split(/\n/).forEach((line) => {
      const d = DATE.exec(line), rest = d ? line.replace(d[0], ' ') : line;
      const times = [...rest.matchAll(TIME)].map((m) => pad(+m[1]) + ':' + m[2]);
      if (d && times.length) {
        const iso = (d[3].length === 2 ? '20' + d[3] : d[3]) + '-' + pad(+d[2]) + '-' + pad(+d[1]);
        rows.push({ d: validISO(iso) ? iso : null, t: times[times.length - 1] });
      } else if (times.length && !/20\d\d/.test(line)) loose.push(times[times.length - 1]);
    });
    if (rows.length < 2) return { found: false, score: rows.length, date: rows[0] && rows[0].d || null, start: rows[0] ? rows[0].t : null, end: null, total: null, match: false };
    const a = rows[0], b = rows[1], m = between(a.t, b.t);
    const totals = loose.map(mins).filter((x) => x);
    const total = totals.length ? (totals.includes(m) ? m : totals[totals.length - 1]) : null;
    const dates = a.d && b.d ? toDay(b.d) - toDay(a.d) : null;
    const dateOk = dates === 0 || (dates === 1 && mins(b.t) < mins(a.t));
    return { found: true, date: a.d || b.d, start: a.t, end: b.t, total, match: total !== null && total === m, dateOk, score: 2 + (total === m && total ? 3 : 0) + (dateOk ? 2 : 0) + (a.d ? 1 : 0) };
  };
  const STUB = {
    hours: /Wage\s*Hours/i, rate: /\bRate\b/i, regular: /Regular\s*Earnings?/i, overtime: /Overtime\s*Earnings?/i, tip: /\bTips?\b/i, holiday: /Holiday\s*Paid/i, gross: /(?:Total\s*Gross|Gross\s*Total\W*Total)/i,
  };
  const parseStub = (text) => {
    const out = { score: 0 }, t = clean(text);
    Object.keys(STUB).forEach((k) => {
      const m = new RegExp(STUB[k].source + '[^\\d\\n]{0,40}(\\d[\\d ,]*[.,]\\s?\\d{2})(?!\\d)', 'i').exec(t);
      const v = m ? num(m[1]) : null; out[k] = v; if (v !== null) out.score++;
    });
    const p = /From\W{0,3}(20\d\d-\d\d-\d\d)[^\n]{1,8}?(20\d\d-\d\d-\d\d)/i.exec(t.replace(/(20\d\d)\s?-\s?(\d\d)\s?-\s?(\d\d)/g, '$1-$2-$3'));
    out.from = p && validISO(p[1]) ? p[1] : null; out.to = p && validISO(p[2]) ? p[2] : null; if (out.from) out.score++;
    out.adds = out.hours !== null && out.rate !== null && out.regular !== null && Math.abs(out.hours * out.rate - out.regular) < 0.1;
    if (out.adds) out.score += 2;
    if (out.rate === null && out.hours > 0 && out.regular > 0) out.rate = r2(out.regular / out.hours);
    return out;
  };

  /* ---- backup ---- */
  const checkBackup = (o) => {
    if (!o || o.app !== 'van' || !o.state || typeof o.state.days !== 'object' || !Array.isArray(o.state.rates)) return false;
    return Object.keys(o.state.days).every((d) => validISO(d) && Array.isArray(o.state.days[d]) && o.state.days[d].every((x) => x && typeof x.id === 'string' && Number.isInteger(x.m) && x.m > 0 && x.m <= 1440 && (x.s === null || mins(x.s) !== null) && (x.e === null || mins(x.e) !== null)))
      && o.state.rates.every((r) => r && (r.k === 'w' || r.k === 'v') && typeof r.v === 'number' && r.v > 0 && validISO(r.d));
  };
  const backupDue = (st, today) => {
    const ds = Object.keys(st.days).filter((d) => st.days[d].length); if (!ds.length) return false;
    const now = periodOf(today), last = st.backup || null;
    /* once per pay period: when one with hours has ended and nothing was saved since */
    return ds.some((d) => periodOf(d) < now) && (!last || periodOf(last.day) < now);
  };
  const wageCheckDue = (st, today) => {
    const y = today.slice(0, 4), md = today.slice(5);
    return md >= '04-24' && md <= '05-31' && st.wageSeen !== y && !st.rates.some((r) => r.k === 'w' && r.d >= y + '-04-24');
  };

  const api = { toDay, toISO, todayISO, validISO, weekday, periodOf, periodStart, periodEnd, periodDays, fmtDate, rangeText, hm, hmShort, mins, between, r2, money, num, rateOn, dayMins, forgot, periodSum, holidays, holidaysIn, holidayText, setLang: (x) => { lang = x; }, lang: () => lang, compare, parseReceipt, parseStub, checkBackup, backupDue, wageCheckDue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.L = api;
})(typeof self !== 'undefined' ? self : this);
