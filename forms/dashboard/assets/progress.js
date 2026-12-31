/* «التقدّم»: one child's work over the last 3, 6, 9 or 12 months (2026-12-26), on «عيادتي» and in the clinic board, with a PDF.
   Four questions, in this order: how much work there was, which goals were achieved, how the results moved, and what is
   still being worked on. The apps' results come first; the assessments have their own graphs and never share one with the
   apps. The period starts N months ago today; what is older stays out of every number and graph here. */
window.FDProgress = api => {
    'use strict';
    const { W, esc, dt, dmy, A } = api, KEY = 'speech-progress-months-v1', PERIODS = [3, 6, 9, 12];
    let months = Number(localStorage.getItem(KEY)) || 3; if (!PERIODS.includes(months)) months = 3;
    const pad = n => String(n).padStart(2, '0'), key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const start = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setMonth(d.getMonth() - n); return d; };
    const sum = list => list.reduce((a, b) => a + b, 0);

    function gather(c, n) {
        const from = key(start(n)), today = key(new Date()), F = api.family, apps = api.appsOf(c), inside = d => d >= from && d <= today;
        const plan = api.mergedPlan(c), clinic = plan.plan.sessions.filter(s => inside(s.date)), list = apps.flatMap(g => g.sessions.map(s => ({ g, s, day: api.dayIso(s.date), home: F.atHome(s) }))).filter(x => inside(x.day));
        const met = plan.rows.filter(x => x.state === 'done').map(x => ({ text: x.kind === 'clinic' ? x.goal.text : x.r.text, by: x.kind === 'clinic' ? '' : x.g.app.id, on: String((x.kind === 'clinic' ? x.goal.metOn : typeof x.r.achieved === 'string' ? x.r.achieved : '') || '').slice(0, 10) })).filter(x => x.on && inside(x.on)).sort((a, b) => b.on.localeCompare(a.on));
        // One column for each calendar month the period touches.
        const cols = []; for (const d = new Date(start(n).getFullYear(), start(n).getMonth(), 1, 12); key(d) <= today; d.setMonth(d.getMonth() + 1)) cols.push({ id: key(d).slice(0, 7), m: d.getMonth(), y: d.getFullYear() });
        const minutes = c.family?.time || null, home = F.homeTime(c), homeSum = Object.entries(homeMinutes(c)).filter(([d]) => inside(d)).reduce((a, [, m]) => a + m, 0);
        const days = new Set([...list.map(x => x.day), ...clinic.map(s => s.date)]);
        return { n, from, today, apps, plan, clinic, list, met, cols, days, homeSum, homeKnown: !!minutes || sum(home.day) > 0 };
    }
    // Minutes at home per day, from the phones' own records (kept for a year on each phone).
    function homeMinutes(c) {
        const out = {}; for (const r of api.records(c.id) || []) if ((r.role === 'parents' || c.specialist) && r.child?._usage) for (const [d, s] of Object.entries(r.child._usage)) (out[d] ||= {})[`${r.device || r.id}|${r.app}`] = Math.round((Number(s) || 0) / 60);
        return Object.fromEntries(Object.entries(out).map(([d, parts]) => [d, sum(Object.values(parts))]));
    }
    const colName = (x, T) => T(...api.MONTHS[x.m]), colFull = x => `${x.m + 1}/${x.y}`;
    // Mean % correct of each app in each month: one line an app, only months with results.
    function appLines(d, T, name) {
        return d.apps.map(g => {
            const pts = d.cols.map((col, x) => { let right = 0, total = 0; for (const { s } of d.list.filter(v => v.g === g && v.day.startsWith(col.id))) for (const k of Object.values(s.skills || {})) { right += Number(k.correct) || 0; total += Number(k.total) || 0; } return total ? { x, y: Math.round(right / total * 100) } : null; }).filter(Boolean);
            return [name(g.app), pts, g.app.color, d.list.filter(v => v.g === g).length];
        }).filter(s => s[1].length).sort((a, b) => b[3] - a[3]);
    }
    // Goals still being worked on: the first value inside the period and the latest one.
    function moving(c, d) {
        const out = [];
        for (const g of d.apps) {
            const bank = api.bankOf(g.app), st = api.appGoals(g); if (!st) continue; let est = {}; try { est = bank?.estimate?.(g.child) || {}; } catch { /* this app has no estimate */ }
            for (const r of [...st.working, ...st.done]) {
                const h = (est[r.id]?.history || r.history || []).map(p => ({ on: api.dayIso(p.date), y: Number(p.percent) })).filter(p => p.on >= d.from && Number.isFinite(p.y)).sort((a, b) => a.on.localeCompare(b.on));
                if (h.length > 1 && h[0].on !== h.at(-1).on) out.push({ app: g.app, text: r.text, a: h[0].y, b: h.at(-1).y, from: h[0].on, to: h.at(-1).on });
            }
        }
        for (const goal of d.plan.plan.goals) { const h = d.clinic.filter(s => s.scores?.[goal.id] != null).sort((a, b) => a.date.localeCompare(b.date)); if (h.length > 1) out.push({ app: null, text: goal.text, a: Number(h[0].scores[goal.id]), b: Number(h.at(-1).scores[goal.id]), from: h[0].date, to: h.at(-1).date }); }
        return out.sort((x, y) => (y.b - y.a) - (x.b - x.a));
    }
    // From-to bars: the pale part is where the goal was, the full part where it is now, the dashed line 80%.
    const moveRow = (m, name) => `<li><div><b dir="auto">${esc(m.text)}</b><small>${esc(name)} · ${dt(m.from)} ← ${dt(m.to)}</small></div><span class="pg-track" role="img" aria-label="${m.a}% ← ${m.b}%"><i class="was" style="inline-size:${m.a}%"></i><i class="now" style="inline-size:${m.b}%"></i><s></s></span><strong><bdi dir="ltr">${m.b}%</bdi><small>${W('من', 'from')} <bdi dir="ltr">${m.a}%</bdi></small></strong></li>`;
    function body(c, n, paper = false) {
        const T = paper ? (ar => ar) : W, d = gather(c, n), F = api.family, name = app => paper ? app.name : api.appName(app), who = [T('مع المعالج', 'With the therapist'), T('مع الأهل', 'With the parents')];
        const kpi = (label, value, sub = '') => `<div class="fd-kpi"><span>${label}</span><strong>${value}</strong><small>${sub}</small></div>`;
        const mine = d.list.filter(x => !x.home).length + d.clinic.length, theirs = d.list.filter(x => x.home).length;
        if (!mine && !theirs && !d.met.length && !api.formsOf(c.id).some(a => api.dayOf(a) >= d.from)) return `<p class="fd-note">${T(`لا عمل مسجّل في آخر ${n} شهراً.`, `Nothing recorded in the last ${n} months.`)}</p>`;
        const cols = value => d.cols.map(col => ({ label: colName(col, T), full: colFull(col), v: value(col) }));
        const sessions = cols(col => c.specialist ? [d.list.filter(x => x.day.startsWith(col.id)).length + d.clinic.filter(s => s.date.startsWith(col.id)).length] : [d.list.filter(x => !x.home && x.day.startsWith(col.id)).length + d.clinic.filter(s => s.date.startsWith(col.id)).length, d.list.filter(x => x.home && x.day.startsWith(col.id)).length]);
        const goals = cols(col => [d.met.filter(g => g.on.startsWith(col.id)).length]);
        const lines = appLines(d, T, name), move = moving(c, d), forms = api.formsOf(c.id).filter(a => api.dayOf(a) >= d.from), first = [...d.list.map(x => x.day), ...d.clinic.map(s => s.date)].sort()[0];
        // At most four lines to a graph, so each one can be followed; more apps go on the next graph.
        const groups = []; for (let i = 0; i < lines.length; i += 4) groups.push(lines.slice(i, i + 4));
        const rows = (list, max) => `<ul class="pg-move">${list.slice(0, max).map(m => moveRow(m, m.app ? name(m.app) : T('خطة العيادة', 'Clinic plan'))).join('')}</ul>`;
        return `<div class="fd-kpis">${kpi(T('أهداف تحققت', 'Goals achieved'), d.met.length, T('80% أو أكثر', '80% or more'))}${kpi(T('جلسات', 'Sessions'), mine + theirs, c.specialist ? '' : `${who[0]} ${mine} · ${who[1]} ${theirs}`)}
                ${kpi(T('أيام عمل', 'Days of work'), d.days.size, first ? `${T('أولها', 'first')} ${dt(first)}` : '')}${kpi(c.specialist ? T('وقت العمل', 'Time at work') : T('تدريب في البيت', 'Practice at home'), d.homeSum ? `<bdi>${F.span(d.homeSum, T)}</bdi>` : '—', d.homeSum ? '' : T('لم يُسجَّل وقت', 'No time recorded'))}</div>
            <div class="fm-two">${goals.some(x => x.v[0]) ? F.bars(goals, T('أهداف تحققت كل شهر', 'Goals achieved each month'), '', null, paper, undefined, true) : ''}${sessions.some(x => sum(x.v)) ? F.bars(sessions, T('الجلسات كل شهر', 'Sessions each month'), '', c.specialist ? null : who, paper, undefined, true) : ''}</div>
            ${groups.map((g, i) => api.lineChart(d.cols.map(col => `${col.y}-${pad(col.m + 1)}`), g.map(([a, b], k) => [a, b, api.COLORS[(i * 4 + k) % api.COLORS.length]]), T('النتائج في التطبيقات كل شهر', 'App results each month') + (groups.length > 1 ? ` (${i + 1})` : ''), paper, T('التطبيق', 'App'))).join('')}
            ${move.length ? `<h3 class="fd-h3">${T('من بداية المدة إلى الآن', 'From the start of the period to now')} <small>${T('الخط المتقطع:', 'Dashed line:')} <bdi dir="ltr">80%</bdi></small></h3>${rows(move, paper ? 40 : 6)}${!paper && move.length > 6 ? `<details class="fd-done"><summary>${W('أهداف أخرى', 'Other goals')} <b>${move.length - 6}</b></summary>${rows(move.slice(6), 60)}</details>` : ''}` : ''}
            ${d.met.length ? `<h3 class="fd-h3">${T('ما تحقق', 'Achieved')} <small>${d.met.length}</small></h3><ul class="pg-met">${d.met.slice(0, paper ? 80 : 8).map(g => `<li><span dir="auto">${esc(g.text)}</span><small>${dt(g.on)}</small></li>`).join('')}</ul>${!paper && d.met.length > 8 ? `<details class="fd-done"><summary>${W('الأقدم', 'Older')} <b>${d.met.length - 8}</b></summary><ul class="pg-met">${d.met.slice(8).map(g => `<li><span dir="auto">${esc(g.text)}</span><small>${dt(g.on)}</small></li>`).join('')}</ul></details>` : ''}` : ''}
            ${forms.length ? `<h3 class="fd-h3">${T('التقييمات في هذه المدة', 'Assessments in this period')} <small>${forms.length}</small></h3>${api.charts(forms, paper) || `<ul class="pg-met">${forms.map(a => `<li><span>${esc(api.formName(a.form, a))}</span><small>${dt(api.dayOf(a))}</small></li>`).join('')}</ul>`}` : ''}`;
    }
    const seg = () => `<div class="fd-seg2 pg-seg" role="group" aria-label="${W('المدة', 'Period')}">${PERIODS.map(m => `<button type="button" data-pg-months="${m}" aria-pressed="${m === months}">${api.monthsLabel(m)}</button>`).join('')}</div>`;
    const view = c => `<div class="pg fm-card"><header class="fd-card-head pg-head"><h3>${W('التقدّم', 'Progress')} <small>${W('منذ', 'since')} ${dt(key(start(months)))}</small></h3><button type="button" class="fd-soft" data-pg-pdf>PDF</button></header>${seg()}${body(c, months)}</div>`;
    const report = c => `<h2>التقدّم في آخر ${api.monthsLabel(months, true)} <small>من ${dmy(key(start(months)))} إلى ${dmy(key(new Date()))}</small></h2>${body(c, months, true)}`;
    function click(c, t) {
        const m = t.closest('[data-pg-months]'); if (m) { months = Number(m.dataset.pgMonths); try { localStorage.setItem(KEY, String(months)); } catch { /* private mode */ } api.redraw(); return true; }
        if (t.closest('[data-pg-pdf]')) { api.printReport(c, 'التقدّم', report(c)); return true; }
        return false;
    }
    return { view, report, click, body };
};
