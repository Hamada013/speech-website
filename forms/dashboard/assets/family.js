/* The parents' board (hamada013.github.io/apps/): what the clinic sends to it and what the parents send back (2026-12-26).
   - Clinic to parents: children/{id}.family, written from here by itself whenever a case's goals, home time or home note
     changed. Only the clinic's Google account can write it, and a parents' phone may already read its own child's
     document, so the database rules stay as they are. It holds plain goals (now / achieved / next), minutes at home and
     the last note for home. It never holds a percentage, a test result or an assessment.
   - Parents to clinic: records/family_{phone} (their notes), next to the progress their apps already send.
   - The message to parents holds one private link. It opens the board signed in; the apps opened from the board are
     signed in too. There is no name, number or password to type (decided 2026-12-26).
   - The switches of the parents' access: all of it, or one app. Locked, their screens say «مقفل الآن» and the database
     refuses their phones; switched on again, everything opens by itself with the same link.
   Used by the clinic board (dashboard.js) and «عيادتي» (hub.js). */
window.FDFamily = api => {
    'use strict';
    const { W, esc, dt, dmy, A } = api, BOARD = 'https://hamada013.github.io/apps/', WEEKS = 6;
    const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const shift = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const noon = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
    const hash = text => { let h = 5381; for (let i = 0; i < text.length; i++) h = (h * 33 ^ text.charCodeAt(i)) >>> 0; return h.toString(36) + ':' + text.length; };
    const records = c => api.records(c.id) || [];
    // The apps chosen for the child: open for the parents (apps) or locked for now (locked). The therapist always has them all.
    const chosen = c => [...new Set([...(c.apps || []), ...(c.locked || [])])];

    // ---- What the parents see ----
    // A stage in words, not a percentage: 1 started, 2 moving forward, 3 close.
    const stage = p => p == null || p < 30 ? 1 : p < 60 ? 2 : 3;
    const plain = text => String(text || '').replace(/^يصل في «(.+?)» إلى 80% أو أكثر$/, 'نتحسّن في «$1».').replace(/\s*\(?\d+\s*%\)?/g, '').trim();
    const day = v => typeof v === 'string' ? v.slice(0, 10) : '';
    function goalsFor(c) {
        const rows = api.mergedPlan(c).rows.filter(x => x.state !== 'paused').map(x => x.kind === 'clinic'
            ? { id: 'clinic:' + x.goal.id, app: '', area: x.area, long: '', text: plain(x.goal.text), state: x.state === 'done' ? 'done' : 'now', on: day(x.goal.metOn), step: stage(x.now) }
            : { id: `${x.g.app.id}:${x.r.id}`, app: x.g.app.id, area: x.area, long: x.r.long || '', text: plain(x.r.text), state: x.state === 'done' ? 'done' : x.state === 'next' ? 'next' : 'now', on: day(x.r.achieved), step: stage(x.r.percent) });
        // Kept short: a phone reads this again every minute while an app is open.
        const count = {}, few = (g, n) => (count[g.app + g.state] = (count[g.app + g.state] || 0) + 1) <= n;
        const done = rows.filter(g => g.state === 'done').sort((a, b) => b.on.localeCompare(a.on));
        return { goals: [...rows.filter(g => g.state === 'now' && few(g, 10)), ...rows.filter(g => g.state === 'next' && few(g, 3)), ...done.slice(0, 24)], done: done.length };
    }
    const firstDay = () => { const d = noon(); return shift(d, -((d.getDay() + 1) % 7) - 7 * (WEEKS - 1)); };
    // Minutes each phone at home used each app, per day, for the last six weeks (from the apps' own records).
    function minutes(c) {
        const from = firstDay(), days = Array.from({ length: WEEKS * 7 }, (_, i) => key(shift(from, i))), phones = {};
        for (const r of records(c)) {
            if (r.role !== 'parents' || !r.child?._usage) continue;
            const row = days.map(k => Math.round((Number(r.child._usage[k]) || 0) / 60)); while (row.length && !row.at(-1)) row.pop();
            if (row.length) (phones[r.device || r.id] ||= {})[r.app] = row;
        }
        return { from: days[0], phones: A.oncePerPhone(phones) };
    }
    function lastVisit(c) {
        const days = [...api.mergedPlan(c).plan.sessions.map(s => s.date), ...api.appsOf(c).flatMap(g => g.sessions.filter(s => s.by !== 'parents').map(s => api.dayIso(s.date)))];
        return days.filter(Boolean).sort().pop() || '';
    }
    // The last note for home the therapist sent from an app (saved with the child there).
    const homeNote = c => records(c).filter(r => r.child?.homeNote?.text).map(r => ({ on: day(r.child.homeNote.at), at: r.child.homeNote.at, app: r.app, text: String(r.child.homeNote.text).slice(0, 2500) })).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null;
    function build(c) {
        const old = c.family || {}, note = homeNote(c), out = { v: 1, time: minutes(c), visit: lastVisit(c) };
        if (old.off) out.off = true; else Object.assign(out, goalsFor(c));
        // The newest of the two: a note sent from inside an app, or the day's message sent from «عيادتي».
        const mine = old.note?.hub ? old.note : null, latest = mine && String(mine.at).localeCompare(String(note?.at || '')) > 0 ? mine : note;
        if (latest) out.note = latest;
        if (old.read) out.read = old.read;
        return out;
    }

    // ---- Sending it: after every load, for each child whose parents can open the board ----
    const open = c => chosen(c).length && c.until && Date.parse(c.until) > Date.now(), sent = new Map();
    async function write(c, value) {
        c.family = value;
        if (api.demo) return;
        const { store, db } = await api.C.load();
        await store.setDoc(store.doc(db, 'children', c.id), { family: value }, { mergeFields: ['family'] });
    }
    async function send(c) {
        const next = build(c), mark = hash(JSON.stringify(next));
        if (c.family?.hash === mark || sent.get(c.id) === mark) return;
        sent.set(c.id, mark); await write(c, { ...next, hash: mark, updated: new Date().toISOString() });
    }
    let running = false;
    async function publish() {
        if (running) return; running = true;
        try {
            for (const c of api.cases.filter(open)) {
                const apps = api.appsOf(c); apps.forEach(g => api.bankOf(g.app));
                const banks = await Promise.all(apps.map(g => A.bank(g.app))); await new Promise(r => setTimeout(r));
                // A goal file that did not load must not empty the parents' board: try again next time.
                if (apps.some((g, i) => g.app.goals && !banks[i])) continue;
                await send(c);
            }
        } catch { /* offline: the next load sends it */ } finally { running = false; }
    }

    // ---- What the parents wrote ----
    const MOOD = { good: ['ممتاز', 'Great'], ok: ['جيد', 'Good'], hard: ['صعب قليلاً', 'A bit hard'], ask: ['لدينا سؤال', 'A question'] };
    const notes = c => records(c).filter(r => r.app === 'family').flatMap(r => r.child?.notes || []).filter(n => n?.at).sort((a, b) => b.at.localeCompare(a.at));
    const unread = c => notes(c).filter(n => n.at > (c.family?.read || ''));
    const hearts = c => Object.assign({}, ...records(c).filter(r => r.app === 'family').map(r => r.child?.hearts || {}));
    const opened = c => records(c).filter(r => r.app === 'family').map(r => String(r.child?.opened || '')).sort().pop() || '';

    // ---- «الأهل»: a tab of the case file, next to «التقييمات» and «التدخل», and a line in «عيادتي» ----
    // Everything that comes from home, apart from the therapist's own work: time, sessions, results, messages.
    const HUES = ['#007a9c', '#7c3aed'], WHO = paper => paper ? ['مع المعالج', 'مع الأهل'] : [W('مع المعالج', 'With the therapist'), W('مع الأهل', 'With the parents')];
    const atHome = s => s.by === 'parents', span = (m, T = W) => { const h = Math.floor(m / 60), r = m % 60; return h ? T(`${h} س${r ? ` ${r} د` : ''}`, `${h} h${r ? ` ${r} min` : ''}`) : T(`${m} د`, `${m} min`); };
    // Bars over dates, one or two parts per bar (two: who practised). The numbers are on the bars; the table is for screen readers.
    function bars(rows, title, sub, names, paper, format = v => v, narrow = false) {
        const max = Math.max(1, ...rows.map(r => r.v.reduce((a, b) => a + b, 0))), small = !paper && (narrow || innerWidth < 600), w = small ? 380 : 640, H = small ? 240 : 190, every = Math.ceil(rows.length / (small ? 8 : 16)), T = 22, B = 28, L = 6, step = (w - L * 2) / rows.length, bw = Math.min(34, step * .58), y = v => v / max * (H - T - B);
        const draw = rows.map((r, i) => {
            const x = L + i * step + (step - bw) / 2, total = r.v.reduce((a, b) => a + b, 0); let at = H - B, out = '';
            r.v.forEach((v, k) => { if (!v) return; const h = Math.max(3, y(v)), top = !r.v.slice(k + 1).some(Boolean); at -= h; out += top ? `<path d="M${x} ${at + h}V${at + Math.min(4, h)}q0 -4 4 -4h${bw - 8}q4 0 4 4V${at + h}z" fill="${names ? HUES[k] : HUES[0]}"/>` : `<rect x="${x}" y="${at + 2}" width="${bw}" height="${h - 2}" fill="${HUES[k]}"/>`; });
            return `<g><title>${esc(r.full)}: ${esc(names ? r.v.map((v, k) => `${names[k]} ${v}`).join(' · ') : format(r.v[0]))}</title><rect x="${L + i * step}" y="0" width="${step}" height="${H - B}" fill="transparent"/>${out}${total ? `<text x="${x + bw / 2}" y="${at - 6}" class="t v" text-anchor="middle">${total}</text>` : ''}<text x="${x + bw / 2}" y="${H - 9}" class="t" text-anchor="middle">${(rows.length - 1 - i) % every ? '' : esc(r.label)}</text></g>`; }).join('');
        return `<figure class="fd-chart fm-chart"><figcaption>${esc(title)} <small>${sub}</small></figcaption><svg viewBox="0 0 ${w} ${H}" role="img" aria-label="${esc(title)}" dir="ltr"><line x1="0" x2="${w}" y1="${H - B}" y2="${H - B}" class="g"/>${draw}</svg>
            ${names ? `<ul class="fd-legend">${names.map((n, k) => `<li style="--c:${HUES[k]}"><span aria-hidden="true"></span>${esc(n)} <b>${rows.reduce((a, r) => a + r.v[k], 0)}</b></li>`).join('')}</ul>` : ''}
            <table class="sr-only"><caption>${esc(title)}</caption><tr><th>${paper ? 'التاريخ' : W('التاريخ', 'Date')}</th>${(names || [title]).map(n => `<th>${esc(n)}</th>`).join('')}</tr>${rows.map(r => `<tr><th>${esc(r.full)}</th>${r.v.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table></figure>`;
    }
    // Minutes at home per day (all phones and apps), for the last n days; and per app over the six weeks.
    function homeTime(c) {
        const { from, phones } = minutes(c), start = new Date(from + 'T12:00:00'), today = noon(), last = Math.round((today - start) / 864e5), day = Array(last + 1).fill(0), apps = {};
        for (const list of Object.values(phones)) for (const [app, row] of Object.entries(list)) row.forEach((m, i) => { if (i <= last) { day[i] += m; apps[app] = (apps[app] || 0) + m; } });
        return { day, apps, at: i => shift(start, i) };
    }
    const short = d => `${d.getDate()}/${d.getMonth() + 1}`, sumOf = list => list.reduce((a, b) => a + b, 0);
    // One app: sessions and results with the therapist and with the parents, side by side over the same dates.
    function appBlock(c, g, time, paper) {
        const T = paper ? (ar => ar) : W, names = WHO(paper), n = [g.sessions.filter(s => !atHome(s)).length, g.sessions.filter(atHome).length], days = [...new Set(g.tests.map(s => api.dayIso(s.date)))].sort();
        const line = home => days.map((d, x) => { let right = 0, total = 0; for (const s of g.tests) if (atHome(s) === home && api.dayIso(s.date) === d) for (const k of Object.values(s.skills || {})) { right += Number(k.correct) || 0; total += Number(k.total) || 0; } return total ? { x, y: Math.round(right / total * 100) } : null; }).filter(Boolean);
        const series = [[names[0], line(false), HUES[0]], [names[1], line(true), HUES[1]]].filter(s => s[1].length), name = paper ? g.app.name : api.appName(g.app);
        return `<div class="fm-app"><header><img src="${g.app.logo}" alt="" width="36" height="36"><b>${esc(name)}</b><span>${T('في البيت', 'At home')} <bdi>${span(time, T)}</bdi></span><span>${names[0]} <b>${n[0]}</b></span><span>${names[1]} <b>${n[1]}</b></span></header>
            ${series.length ? api.lineChart(days, series, T(`${name}: النتائج`, `${name}: results`), paper, T('مع من', 'Who'), null, true) : ''}</div>`;
    }
    function homeRows(c) { return api.appsOf(c).flatMap(g => g.sessions.filter(atHome).map(s => ({ g, s, day: api.dayIso(s.date) }))).sort((a, b) => b.day.localeCompare(a.day)); }
    function sessionsTable(rows, paper) {
        const T = paper ? (ar => ar) : W;
        return `<table class="fd-table"><thead><tr><th>${T('التاريخ', 'Date')}</th><th>${T('التطبيق', 'App')}</th><th>${T('النشاط', 'Activity')}</th><th>${T('النتيجة', 'Result')}</th></tr></thead><tbody>${rows.map(({ g, s, day }) => { const v = A.scoreOf(s); return `<tr><td>${dt(day)}</td><td>${esc(paper ? g.app.name : api.appName(g.app))}</td><td>${esc(api.sourceName(g.app, s))}</td><td>${v == null ? '—' : `<bdi dir="ltr">${v}%</bdi>`}</td></tr>`; }).join('')}</tbody></table>`;
    }
    function homeReport(c, paper = false) {
        const T = paper ? (ar => ar) : W, names = WHO(paper), t = homeTime(c), last14 = t.day.slice(-14), from = t.day.length - last14.length, apps = api.appsOf(c).filter(g => g.sessions.length || t.apps[g.app.id]), all = apps.flatMap(g => g.sessions);
        const start = shift(noon(), -((noon().getDay() + 1) % 7) - 7 * (WEEKS - 1)), weeks = Array.from({ length: WEEKS }, (_, i) => { const a = key(shift(start, i * 7)), b = key(shift(start, i * 7 + 7)), list = all.filter(s => { const d = api.dayIso(s.date); return d >= a && d < b; }); return { label: short(shift(start, i * 7)), full: T(`الأسبوع من ${short(shift(start, i * 7))}`, `Week of ${short(shift(start, i * 7))}`), v: [list.filter(s => !atHome(s)).length, list.filter(atHome).length] }; });
        const kpi = (label, value, sub = '') => `<div class="fd-kpi"><span>${label}</span><strong>${value}</strong><small>${sub}</small></div>`, week = t.day.slice(-7), seen = opened(c), rows = homeRows(c), counts = [all.filter(s => !atHome(s)).length, all.filter(atHome).length];
        return `<div class="fd-kpis">${kpi(T('في البيت، آخر 7 أيام', 'At home, last 7 days'), `<bdi>${span(sumOf(week), T)}</bdi>`, T(`${week.filter(Boolean).length} من 7 أيام`, `${week.filter(Boolean).length} of 7 days`))}${kpi(T('في البيت، آخر 6 أسابيع', 'At home, last 6 weeks'), `<bdi>${span(sumOf(t.day), T)}</bdi>`, T(`${t.day.filter(Boolean).length} يوم تدريب`, `${t.day.filter(Boolean).length} days`))}
                ${kpi(T('جلسات في التطبيقات', 'App sessions'), counts[0] + counts[1], `${names[0]} ${counts[0]} · ${names[1]} ${counts[1]}`)}${kpi(T('آخر دخول للأهل', 'Parents last opened it'), seen ? dt(seen.slice(0, 10)) : '—', seen ? '' : T('لم يدخلوا بعد', 'Not yet'))}</div>
            ${sumOf(last14) ? bars(last14.map((m, i) => ({ v: [m], label: short(t.at(from + i)), full: dmy(key(t.at(from + i))) })), T('التدريب في البيت كل يوم', 'Practice at home each day'), T('بالدقائق، آخر 14 يوماً', 'minutes, last 14 days'), null, paper, v => span(v, T)) : `<p class="fd-note">${T('لم يُسجَّل وقت تدريب في البيت بعد.', 'No practice time at home yet.')}</p>`}
            <div class="fm-two">${weeks.some(w => sumOf(w.v)) ? bars(weeks, T('الجلسات كل أسبوع', 'Sessions each week'), T('آخر 6 أسابيع', 'last 6 weeks'), names, paper, undefined, true) : ''}${apps.map(g => appBlock(c, g, t.apps[g.app.id] || 0, paper)).join('')}</div>
            ${rows.length ? `<h3 class="fd-h3">${T('الجلسات في البيت', 'Sessions at home')} <small>${rows.length}</small></h3>${sessionsTable(paper ? rows.slice(0, 60) : rows.slice(0, 8), paper)}${!paper && rows.length > 8 ? `<details class="fd-done"><summary>${W('الأقدم', 'Older')} <b>${rows.length - 8}</b></summary>${sessionsTable(rows.slice(8), false)}</details>` : ''}` : ''}`;
    }
    const noteRow = (c, n) => `<li class="${n.at > (c.family?.read || '') ? 'new' : ''}"><span><b>${esc(W(...(MOOD[n.mood] || ['ملاحظة', 'Note'])))}</b><small>${dt(n.at.slice(0, 10))}</small></span>${n.text ? `<p dir="auto">${esc(n.text)}</p>` : ''}</li>`;
    // ---- The parents' access: one switch for everything, one for each app, the period, and the phones ----
    const accessOf = c => !c.until || !chosen(c).length ? 'none' : Date.parse(c.until) < Date.now() ? 'ended' : c.paused ? 'paused' : 'ok';
    const toggle = (on, attr, label, id, off = false) => `<button type="button" class="sm-switch" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-sm="${esc(id)}" ${attr} ${off ? 'disabled' : ''}><i></i></button>`;
    function accessCard(c) {
        const st = accessOf(c), until = c.until ? String(c.until).slice(0, 10) : '', ids = chosen(c), list = api.APP_LIST.filter(a => ids.includes(a.id)), rest = api.APP_LIST.filter(a => !ids.includes(a.id)), showsGoals = !c.family?.off;
        const phones = (api.devs || []).filter(d => !d.all && (d.children || []).includes(c.id)), ROLE = { therapist: W('المعالج', 'Therapist'), parents: W('الأهل', 'Parents'), other: W('معالج آخر', 'Other therapist') };
        const say = { none: !ids.length ? W('اختر التطبيقات أولاً، ثم مدة الحساب.', 'Choose the apps first, then the period.') : W('اختر مدة الحساب ليعمل الرابط.', 'Choose the period so the link works.'), ended: W(`انتهت المدة في ${dt(until)}. اختر مدة جديدة.`, `The period ended on ${dt(until)}. Choose a new one.`),
            paused: W('مقفل: يرى الأهل «اللوحة مقفلة الآن». كل ما تدرّبوا عليه محفوظ.', 'Locked: the parents see “locked for now”. Everything they practised is kept.'), ok: W(`مفتوح بالرابط الخاص حتى ${dt(until)}`, `Open with the private link until ${dt(until)}`) }[st];
        return `<section class="fd-card fm-card fm-access" aria-labelledby="fm-h"><header class="fd-card-head"><h3 id="fm-h">${W('لوحة الأهل', 'The parents’ board')}</h3><span class="fm-acts"><button type="button" class="fd-primary" data-fm-share>${W('مشاركة مع الأهل', 'Share with parents')}</button>${api.demo || st === 'none' ? '' : `<a class="fd-soft" href="${api.SITE}apps/#preview=${encodeURIComponent(c.id)}" target="_blank" rel="noopener">${W('معاينة', 'Preview')}</a>`}<button type="button" class="fd-soft" data-fm-pdf>PDF</button></span></header>
            <div class="fm-line fm-main" data-state="${st}"><span><b>${W('دخول الأهل', 'Parents’ access')}</b><small>${say}</small></span>${toggle(st === 'ok', 'data-fm-access', W('دخول الأهل', 'Parents’ access'), `access-${c.id}`, st === 'none' || st === 'ended')}</div>
            <div class="fm-line"><span id="fm-months"><b>${W('مدة الحساب', 'Account period')}</b></span><div class="fd-seg2" role="group" aria-labelledby="fm-months">${[3, 6, 9, 12].map(m => `<button type="button" data-fm-months="${m}" aria-pressed="${!!c.until && c.months === m}">${api.monthsLabel(m)}</button>`).join('')}</div></div>
            <div class="fm-line"><span><b>${W('الأهداف والخطة', 'Goals and plan')}</b><small>${showsGoals ? W('يراها الأهل بكلام بسيط، بلا نسب ولا نتائج.', 'The parents see them in plain words, with no percentages or results.') : W('مخفية عن الأهل.', 'Hidden from the parents.')}</small></span>${toggle(showsGoals, `data-fm-off="${showsGoals ? 1 : ''}"`, W('يرى الأهل الأهداف والخطة', 'Parents see the goals and the plan'), `goals-${c.id}`)}</div>
            <h4 class="fd-h4">${W('التطبيقات', 'Apps')} <b>${list.length || ''}</b></h4>
            ${list.length ? `<ul class="fm-apps">${list.map(a => { const on = (c.apps || []).includes(a.id); return `<li class="${on ? '' : 'off'}"><img src="${a.logo}" alt="" width="44" height="44" decoding="async"><span><b>${esc(appLabel(a))}</b><small>${on ? W('مفتوح', 'Open') : W('مقفل الآن', 'Locked for now')}</small></span>${toggle(on, `data-fm-app="${a.id}"`, W(`${appLabel(a)} عند الأهل`, `${appLabel(a)} for the parents`), `app-${c.id}-${a.id}`)}</li>`; }).join('')}</ul>` : ''}
            ${rest.length ? `<details class="fd-done fm-rest" ${list.length ? '' : 'open'}><summary>${W('إضافة تطبيق', 'Add an app')} <b>${rest.length}</b></summary><div class="fd-apps">${rest.map(a => `<button type="button" class="fd-app" data-fm-add="${a.id}">${esc(appLabel(a))}</button>`).join('')}</div></details>` : ''}
            ${phones.length ? `<details class="fd-done fm-phones"><summary>${W('الهواتف التي دخلت', 'Phones signed in')} <b>${phones.length}</b></summary><ul>${phones.map(d => `<li><span><b>${esc(ROLE[d.role] || d.label || W('هاتف', 'Phone'))}</b><small>${d.joined ? `${W('منذ', 'since')} ${dt(String(d.joined).slice(0, 10))}` : ''}</small></span><button type="button" class="fd-soft fd-danger" data-fm-phone="${esc(d.id)}" data-hold="${W('اضغط مطولاً', 'Press and hold')}">${W('فصل', 'Unlink')}</button></li>`).join('')}</ul></details>` : ''}</section>`;
    }
    const appLabel = a => W(a.ar, a.en);
    function tab(c) {
        const list = notes(c), fresh = unread(c).length, home = c.family?.note, liked = home && hearts(c)[home.at || home.on];
        return `<div class="fm">${accessCard(c)}
            <section class="fd-card fm-card" aria-labelledby="fm-n"><header class="fd-card-head"><h3 id="fm-n">${W('رسائل الأهل', 'Messages from the parents')} <small>${list.length || ''}</small></h3>${fresh ? `<button type="button" class="fd-soft" data-fm-read>${W('قرأتها', 'Mark as read')}</button>` : ''}</header>
                ${liked ? `<p class="fm-liked">${window.SuiteMotion ? `<span aria-pressed="true">${window.SuiteMotion.heart()}</span>` : ''}${W(`قرأ الأهل ملاحظة البيت (${dt(String(home.on || home.at).slice(0, 10))}) وشكروك`, `The parents read the note for home (${dt(String(home.on || home.at).slice(0, 10))}) and thank you`)}</p>` : ''}
                ${list.length ? `<ul class="fm-notes">${list.slice(0, 5).map(n => noteRow(c, n)).join('')}</ul>${list.length > 5 ? `<details class="fd-done"><summary>${W('الأقدم', 'Older')} <b>${list.length - 5}</b></summary><ul class="fm-notes">${list.slice(5).map(n => noteRow(c, n)).join('')}</ul></details>` : ''}` : `<p class="fd-note">${W('لا رسائل بعد. تصل هنا حين يكتب الأهل من لوحتهم.', 'No messages yet. They arrive here when the parents write from their board.')}</p>`}</section>
            ${homeReport(c)}</div>`;
    }
    const report = c => `<h2>العمل في البيت مع الأهل</h2>${homeReport(c, true)}${notes(c).length ? `<h2>رسائل الأهل</h2><table><tr><th>التاريخ</th><th>كيف كان التدريب</th><th>الرسالة</th></tr>${notes(c).slice(0, 30).map(n => `<tr><td>${dt(n.at.slice(0, 10))}</td><td>${esc((MOOD[n.mood] || [''])[0])}</td><td>${esc(n.text)}</td></tr>`).join('')}</table>` : ''}`;
    // In the summary tab and the case list: only when something new is waiting.
    const news = c => unread(c).length ? `<section class="fd-card fm-card" aria-label="${W('رسالة جديدة من الأهل', 'New message from the parents')}"><header class="fd-card-head"><h3>${W('رسالة جديدة من الأهل', 'New message from the parents')}</h3><button type="button" class="fd-soft" data-fm-read>${W('قرأتها', 'Mark as read')}</button></header><ul class="fm-notes">${unread(c).map(n => noteRow(c, n)).join('')}</ul></section>` : '';
    async function click(c, t) {
        if (t.closest('[data-fm-share]')) { share(c); return true; } if (t.closest('[data-fm-pdf]')) { api.printReport(c, 'العمل في البيت مع الأهل', report(c)); return true; }
        const fail = e => alert(api.C.explain?.(e) || W('تعذّر الحفظ.', 'Could not save.'));
        // Shown at once, saved after; when the save fails, everything goes back as it was.
        const change = async (next, save) => { const old = Object.fromEntries(Object.keys(next).map(k => [k, c[k]])); Object.assign(c, next); api.forget(c.id); api.redraw(); try { await save(); publish(); } catch (e) { Object.assign(c, old); api.forget(c.id); fail(e); } api.redraw(); return true; };
        const access = t.closest('[data-fm-access]'), one = t.closest('[data-fm-app]'), add = t.closest('[data-fm-add]'), months = t.closest('[data-fm-months]'), phone = t.closest('[data-fm-phone]');
        if (access) { const on = !!c.paused; return change({ paused: !on }, () => api.C.setAccess(c, on)); }
        if (one || add) {
            const id = one?.dataset.fmApp || add.dataset.fmAdd, on = !!add || !(c.apps || []).includes(id), apps = on ? [...(c.apps || []), id] : (c.apps || []).filter(x => x !== id), locked = on ? (c.locked || []).filter(x => x !== id) : [...(c.locked || []), id];
            return change({ apps, locked }, () => api.C.setApps(c.id, apps, locked));
        }
        if (months) { const m = Number(months.dataset.fmMonths); months.disabled = true; try { c.until = await api.C.setUntil(c, m); c.months = m; publish(); } catch (e) { fail(e); } api.redraw(); return true; }
        if (phone) { phone.disabled = true; try { await api.C.removeDevice(phone.dataset.fmPhone); api.devs = api.devs.filter(d => d.id !== phone.dataset.fmPhone); } catch (e) { fail(e); } api.redraw(); return true; }
        const off = t.closest('[data-fm-off]'), mark = t.closest('[data-fm-read]'); if (!off && !mark) return false;
        const before = c.family, value = { ...(c.family || {}), hash: '', updated: new Date().toISOString() };
        if (mark) { value.read = notes(c)[0]?.at || value.read; mark.disabled = true; }
        else if (off.dataset.fmOff) { value.off = true; delete value.goals; delete value.done; } else delete value.off;
        try { sent.delete(c.id); await write(c, value); publish(); }
        catch (e) { c.family = before; alert(api.C.explain?.(e) || W('تعذّر الحفظ.', 'Could not save.')); }
        api.redraw(); return true;
    }

    // ---- «مشاركة مع الأهل»: one private link that opens everything, nothing to type ----
    // The link stands alone on its line, with nothing before or after it: an invisible direction mark next to it became
    // part of the address in WhatsApp, and the first message sent to parents opened «404» (26/12/2026).
    const linkOf = link => `${BOARD}?k=${link}`;
    function message(c, ml, link) {
        const until = c.until ? dmy(String(c.until).slice(0, 10)) : '';
        return ml === 'en'
            ? ['Hello,', '', `This is ${c.name}’s board: the apps, the goals and the practice time at home, all in one place.`, '', 'Just open the link. The board opens by itself, with nothing to type:', linkOf(link), '', 'A new app shows there by itself when I add it.', 'The link is for your family only. Please do not forward it.', ...(until ? ['', `Valid until ${until}`] : [])].join('\n')
            : ['مرحباً،', '', `هذه لوحة ${c.name}: التطبيقات والأهداف ووقت التدريب في البيت، في مكان واحد.`, '', 'افتحوا الرابط فقط. تُفتح اللوحة وحدها، دون كتابة أي شيء:', linkOf(link), '', 'كل تطبيق جديد أضيفه يظهر فيها وحده.', 'الرابط لعائلتكم فقط، فلا ترسلوه لأحد.', ...(until ? ['', `صالح حتى ${until}`] : [])].join('\n');
    }
    async function share(c) {
        const title = W('مشاركة مع الأهل', 'Share with parents'), dialog = api.dialog, ok = `<footer><button type="button" class="fd-primary" data-close>${W('حسناً', 'OK')}</button></footer>`;
        if (!chosen(c).length || !c.until || Date.parse(c.until) < Date.now()) return api.openDialog(`<h2 id="fd-dialog-title">${title}</h2><p>${!chosen(c).length ? W('اختر أولاً التطبيقات التي يظهر فيها الطفل.', 'First choose the apps the child appears in.') : W('اختر أولاً مدة الحساب (3 أو 6 أو 9 أو 12 شهراً).', 'First choose the account period (3, 6, 9 or 12 months).')}</p>${ok}`);
        api.openDialog(`<h2 id="fd-dialog-title">${title}</h2><p>${W('جارٍ التجهيز…', 'Getting it ready…')}</p>`);
        try {
            let link = await api.C.ticket(c), qr = await api.qrSvg(linkOf(link)).catch(() => '');
            let ml = api.lang;
            const draw = () => {
                const text = message(c, ml, link);
                dialog.innerHTML = `<h2 id="fd-dialog-title">${title} · ${esc(c.name)}</h2>
                    <div class="fd-seg2 fd-share-lang" role="group" aria-label="${W('لغة الرسالة', 'Message language')}"><button type="button" data-ml="ar" aria-pressed="${ml === 'ar'}" lang="ar">العربية</button><button type="button" data-ml="en" aria-pressed="${ml === 'en'}" lang="en">English</button></div>
                    ${c.paused ? `<p class="fd-temp">${W('الدخول مقفل الآن: يعمل الرابط حين تفتحه من «دخول الأهل».', 'Access is locked now: the link works once you switch it on in “Parents’ access”.')}</p>` : ''}
                    <div class="fd-share fm-share"><pre dir="${ml === 'en' ? 'ltr' : 'rtl'}" lang="${ml}">${esc(text)}</pre>${qr ? `<div class="fm-qr"><div class="fd-qr" role="img" aria-label="${W('رمز QR للوحة الأهل', 'QR code of the parents’ board')}">${qr}</div><small>${W('في العيادة: وجّهوا كاميرا الهاتف إلى الرمز، فتُفتح اللوحة دون كتابة.', 'In the clinic: point the phone camera at the code and the board opens with no typing.')}</small></div>` : ''}</div>
                    <div class="fm-line fm-new"><span><b>${W('رابط جديد', 'A new link')}</b><small>${W('إن وصل الرابط إلى غير الأهل: يتوقف القديم فوراً على كل الهواتف.', 'If the link reached someone else: the old one stops at once on every phone.')}</small></span><button type="button" class="fd-soft fd-danger" data-fm-new data-hold="${W('اضغط مطولاً', 'Press and hold')}">${W('إنشاء', 'Create')}</button></div>
                    <footer><a class="fd-primary" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${W('واتساب', 'WhatsApp')}</a>${navigator.share ? `<button type="button" class="fd-soft" data-native-share>${W('مشاركة', 'Share')}</button>` : ''}<button type="button" class="fd-soft" data-copy>${W('نسخ', 'Copy')}</button><button type="button" class="fd-soft" data-close>${W('تم', 'Done')}</button></footer>`;
                dialog.querySelectorAll('[data-ml]').forEach(b => { b.onclick = () => { ml = b.dataset.ml; draw(); }; });
                dialog.querySelector('[data-native-share]')?.addEventListener('click', () => navigator.share({ text }).catch(() => {}));
                dialog.querySelector('[data-copy]').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(text); b.textContent = W('نُسخت', 'Copied'); } catch { /* no clipboard */ } };
                dialog.querySelector('[data-fm-new]').onclick = async e => {
                    const b = e.currentTarget, work = async () => { link = await api.C.ticket(c, true); qr = await api.qrSvg(linkOf(link)).catch(() => ''); };
                    try { await (window.SuiteMotion ? window.SuiteMotion.busy(b, work, W('رابط جديد جاهز', 'The new link is ready')) : work()); draw(); } catch (error) { alert(api.C.explain?.(error) || String(error)); }
                };
                dialog.querySelector('[data-close]').onclick = () => dialog.close();
            };
            draw();
        } catch (e) {
            dialog.innerHTML = `<h2 id="fd-dialog-title">${title}</h2><p class="fd-error">${esc(api.C.explain?.(e) || String(e))}</p>${ok}`;
            dialog.querySelector('[data-close]').onclick = () => dialog.close();
        }
    }
    // The day's message from «عيادتي» to the parents' board («للبيت، من اختصاصي الكلام واللغة أحمد غانم»).
    async function sendHome(c, text, day) { const at = new Date().toISOString(); sent.delete(c.id); await write(c, { ...(c.family || {}), v: 1, note: { hub: true, on: day || at.slice(0, 10), at, app: '', text: String(text).slice(0, 2500) }, hash: '', updated: at }); publish(); }
    return { publish, tab, report, news, unread, notes, click, share, message, build, chosen, sendHome, bars, homeTime, atHome, span, HUES, plain, stage, accessOf };
};
