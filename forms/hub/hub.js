/* «عيادتي | My clinic» (2026-12-21): the therapist's own app, for the iPad as much as the Mac.
   One child at a time: pick the child once («تبديل»), and every app of that child opens on that child in therapist mode
   (the apps' shared assets/speech-entry.js follows the choice). The side list holds the child's card, the case state
   (نشطة / توقفت / انتهت), the assessments and the apps; each one's full report shows here from the clinic database,
   so nothing has to be opened to be read. Every report prints for the parents (plain) or for the centre (full).
   «الملخص» shows the clinic in numbers only, no names. Everything updates by itself.
   Uses the clinic board's code (../dashboard/assets/dashboard.js → window.FDBoard) for the data, charts and dialogs. */
(() => {
    'use strict';
    const B = () => window.FDBoard;
    const $ = s => document.querySelector(s);
    const HUB_KEY = 'speech-hub-child-v1', PRINT_KEY = 'speech-hub-print-v1', SITE = 'https://hamada013.github.io/';
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const IC = {
        print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
        close: '<path d="M6 6l12 12M18 6 6 18"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4-4"/>',
        home: '<path d="M4 11.5 12 5l8 6.5M6 10v9h12v-9"/><path d="M12 16.500s-2.700-1.500-2.700-3.200a1.350 1.350 0 0 1 2.700-.7 1.350 1.350 0 0 1 2.700.7c0 1.700-2.700 3.200-2.700 3.200z"/>',
        form: '<path d="M9 4h6v3H9zM8 5H6v15h12V5h-2"/>', chart: '<path d="M4 19V5M4 19h16M8 15l3-4 3 2 4-6"/>'
    };
    const STATES = [['active', 'نشطة', 'Active'], ['stopped', 'توقفت', 'Stopped'], ['finished', 'انتهت', 'Finished']];
    const statusOf = c => STATES.some(s => s[0] === c.status) ? c.status : 'active';

    // ---- The chosen child (shared with every app on this site) ----
    let picked = get(HUB_KEY, null), sel = null, view = location.hash === '#summary' ? 'summary' : 'child';
    const child = () => B()?.cases.find(c => c.id === picked?.id) || null;
    function pick(c) {
        picked = { id: c.id, name: c.name, apps: c.apps || [], at: Date.now() }; put(HUB_KEY, picked); sel = null;
        if (view !== 'child') { view = 'child'; history.replaceState(null, '', location.pathname); }
        render(); scrollTo(0, 0);
    }
    // The app's address with the child, for when the app runs in its own home-screen container (no shared storage).
    const appHref = (app, c) => `${app.url}#hub=${encodeURIComponent(c.name)}&at=${picked?.at || Date.now()}&apps=${encodeURIComponent((c.apps || []).join(','))}`;

    // ---- Small helpers ----
    const dmy = s => B().dmy(s);
    const day = d => B().dayIso(d);
    const head = id => { const all = window.VB_AVATARS || {}, keys = Object.keys(all); if (!keys.length) return ''; let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const [bg, inner] = all[keys[h % keys.length]]; return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${bg}"/>${inner}</svg>`; };
    const pct = v => v == null ? '—' : `<bdi dir="ltr">${v}%</bdi>`;
    const lastDayOf = g => g.sessions.length ? day(g.sessions.at(-1).date) : '';

    // ---- Word names (كلمة keeps keys like 5_3 in its records; its game data gives the words) ----
    const WORDS = { voc: SITE + 'vocabulary-builder/assets/game-data.js' }, words = new Map();
    function wordNames(app) {
        if (!WORDS[app.id]) return null;
        if (!words.has(app.id)) {
            words.set(app.id, undefined);
            fetch(WORDS[app.id]).then(r => r.ok ? r.text() : Promise.reject()).then(code => {
                const sandbox = {}; new Function('window', code)(sandbox);
                const map = new Map(); for (const cat of sandbox.VOC_GAME_DATA?.categories || []) for (const item of cat.items || []) map.set(item.key, item.name);
                words.set(app.id, map); render();
            }).catch(() => words.set(app.id, null));
        }
        return words.get(app.id);
    }
    const recordsOf = s => Array.isArray(s.raw?.records) ? s.raw.records : [];
    const keyOf = r => typeof r.key === 'string' ? r.key : r.key && typeof r.key === 'object' ? `${r.key.catId}_${r.key.id}` : '';
    const missed = r => r.correct === false || r.correct === 0 || (Number(r.total) > 0 && Number(r.correct) < Number(r.total)) || r.result === 'skip' || Number(r.attempts) > 1;
    const nameOf = (map, k) => map?.get(k) || '';

    // ---- An app's days: one row per day it was used ----
    function daysOf(g) {
        const byDay = new Map();
        for (const s of g.sessions) { const d = day(s.date); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(s); }
        return [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, list], i) => {
            let correct = 0, total = 0; for (const s of list) for (const k of Object.values(s.skills || {})) { correct += Number(k.correct) || 0; total += Number(k.total) || 0; }
            const keys = [...new Set(list.flatMap(s => recordsOf(s).map(keyOf)).filter(Boolean))];
            const help = [...new Set(list.flatMap(s => recordsOf(s).filter(missed).map(keyOf)).filter(Boolean))];
            return { day: d, n: i + 1, sessions: list, games: [...new Set(list.map(s => B().sourceName(g.app, s)))], keys, help, score: total ? Math.round(correct / total * 100) : null };
        });
    }
    const wordsText = (g, keys, max = 4) => {
        if (!keys.length) return '—';
        const map = wordNames(g.app), names = keys.map(k => nameOf(map, k)).filter(Boolean);
        if (!names.length) return B().W(`${keys.length} ${keys.length > 10 ? 'كلمة' : 'كلمات'}`, `${keys.length} words`);
        return B().esc(names.slice(0, max).join('، ')) + (names.length > max ? ` <small><bdi dir="ltr">+${names.length - max}</bdi></small>` : '');
    };

    // ---- Goals: the app's own estimate per goal and day (from its goal file) ----
    function estimates(g) {
        const b = B().bankOf(g.app); if (!b?.estimate) return null;
        try { return { b, est: b.estimate(g.child) || {} }; } catch { return null; }
    }
    // A line per plan goal over the days it was measured (the app's estimate), dashed 80%.
    // Apps without goal estimates show their skills over the tests instead.
    const goalChart = g => goalLines(g) || B().appChart(g);
    function goalLines(g) {
        const st = B().appGoals(g), e = estimates(g), W = B().W;
        if (!st || !e) return '';
        const rows = [...st.working, ...st.done].filter(r => e.est[r.id]?.history?.length).slice(0, 6);
        if (!rows.length) return '';
        const dates = [...new Set(rows.flatMap(r => e.est[r.id].history.map(h => day(h.date))))].sort();
        const series = rows.map(r => { const byDay = new Map(); for (const h of e.est[r.id].history) byDay.set(day(h.date), h.percent); return [r.text, [...byDay].map(([d, y]) => ({ x: dates.indexOf(d), y })).sort((a, b) => a.x - b.x)]; });
        return B().lineChart(dates, series, W('تقدّم الأهداف عبر الجلسات', 'Goals over the sessions'), false, W('الهدف', 'Goal'));
    }
    // Goals worked on one day: before (the last value before that day) and that day's value.
    function dayGoals(g, d) {
        const e = estimates(g);
        if (e) {
            const rows = Object.entries(e.est).map(([id, x]) => {
                const h = x.history || [], at = h.map(p => day(p.date)), last = at.lastIndexOf(d); if (last < 0) return null;
                const first = at.indexOf(d), short = e.b.short?.(id);
                return { text: short?.text || id, long: short?.long?.title || '', before: first > 0 ? h[first - 1].percent : null, now: h[last].percent };
            }).filter(Boolean);
            if (rows.length) return rows;
        }
        // Apps without goal estimates: each skill tested that day against its previous test day.
        const { days, lines } = B().A.series(g), x = days.indexOf(d); if (x < 0) return [];
        return lines.map(([id, pts]) => { const i = pts.findIndex(p => p.x === x); return i < 0 ? null : { text: B().skillName(g.app, id), long: '', before: i > 0 ? pts[i - 1].y : null, now: pts[i].y }; }).filter(Boolean);
    }
    const beforeNow = rows => rows.map((r, i) => `<div class="hb-goal"><div><b dir="auto">${B().esc(r.text)}</b>${r.long ? `<small>${B().esc(r.long)}</small>` : ''}</div>
        <div class="hb-bars" role="img" aria-label="${B().W('قبل', 'Before')} ${r.before ?? '—'}%، ${B().W('اليوم', 'Today')} ${r.now}%">
            <div class="hb-bar"><span>${B().W('قبل', 'Before')}</span><span class="hb-track"><i class="was" style="inline-size:${r.before || 0}%"></i><s></s></span><em>${pct(r.before)}</em></div>
            <div class="hb-bar"><span>${B().W('اليوم', 'Today')}</span><span class="hb-track"><i style="inline-size:${r.now || 0}%;--c:${B().COLORS[i % B().COLORS.length]}"></i><s></s></span><em>${pct(r.now)}</em></div></div></div>`).join('');

    // ---- Screens ----
    function render() {
        const b = B(); if (!b) return;
        applyLang();
        const main = $('#hub-main'), W = b.W;
        $('#hub-cloud').hidden = b.demo || !b.C;
        $('#hub-cloud').classList.toggle('on', !!b.user);
        $('#hub-sum').setAttribute('aria-pressed', String(view === 'summary'));
        const say = (text, button = '') => { main.innerHTML = `<div class="hub-msg"><p>${text}</p>${button}</div>`; };
        if (b.state === 'none') return say(W('قاعدة بيانات العيادة غير متاحة الآن.', 'The clinic database is not available now.'));
        if (b.state === 'signed-out') return say(W('سجّل الدخول بحساب العيادة لعرض الأطفال.', 'Sign in with the clinic account to see the children.'), `<button type="button" class="fd-primary" data-signin>${W('تسجيل الدخول', 'Sign in')}</button>`);
        if (b.state === 'error') return say(b.esc(b.error), `<button type="button" class="fd-soft" data-retry>${W('إعادة المحاولة', 'Try again')}</button>`);
        if (b.state !== 'ready') return say(W('جارٍ التحميل…', 'Loading…'));
        if (view === 'summary') return summary(main);
        const c = child();
        if (!c) return say(W('اختر الطفل مرة واحدة، فيُفتح حسابه في كل تطبيقاته.', 'Choose the child once; their account opens in all their apps.'), `<button type="button" class="fd-primary" data-switch>${W('اختيار الطفل', 'Choose the child')}</button>`);
        const forms = formGroups(c), apps = b.appsOf(c);
        if (!sel || (sel.type === 'app' ? !apps.some(g => g.app.id === sel.id) : sel.type === 'form' && !forms.some(f => f.id === sel.id))) {
            const used = apps.filter(g => g.sessions.length).sort((x, y) => lastDayOf(y).localeCompare(lastDayOf(x)))[0];
            sel = used ? { type: 'app', id: used.app.id } : forms[0] ? { type: 'form', id: forms[0].id } : apps[0] ? { type: 'app', id: apps[0].app.id } : null;
        }
        main.innerHTML = `<div class="hub-shell"><aside class="hub-side" aria-label="${W('الطفل', 'Child')}">${side(c, forms, apps)}</aside>
            <section class="hub-view" aria-live="polite">${sel?.type === 'app' ? appView(c, apps.find(g => g.app.id === sel.id)) : sel?.type === 'home' ? homeView(c) : sel ? formView(c, sel.id) : `<p class="hub-empty">${W('لا تقييمات ولا تطبيقات لهذا الطفل بعد.', 'No assessments or apps for this child yet.')}</p>`}</section></div>`;
    }
    // One entry per kind of form, newest visit first.
    function formGroups(c) {
        const out = new Map();
        for (const a of B().formsOf(c.id)) { if (!out.has(a.form)) out.set(a.form, { id: a.form, visits: [] }); out.get(a.form).visits.push(a); }
        return [...out.values()];
    }
    function side(c, forms, apps) {
        const b = B(), W = b.W, st = statusOf(c);
        const meta = [b.age(c.birth), b.code(c) ? `<bdi dir="ltr">${b.esc(b.code(c))}</bdi>` : ''].filter(Boolean).join(' · ');
        const item = (on, attr, pic, name, date) => `<button type="button" class="hub-item" ${attr} aria-current="${on}">${pic}<span><b>${name}</b>${date ? `<small>${b.dt(date)}</small>` : ''}</span></button>`;
        return `<div class="hub-kid"><span class="hub-av">${head(c.id)}</span><span class="hub-kid-name"><b>${b.esc(c.name)}</b><small>${meta}</small></span><button type="button" class="fd-soft" data-switch>${W('تبديل', 'Switch')}</button></div>
            <div class="hub-seg" role="group" aria-label="${W('حالة الملف', 'Case state')}">${STATES.map(([k, ar, en]) => `<button type="button" data-status="${k}" aria-pressed="${st === k}">${W(ar, en)}</button>`).join('')}</div>
            ${item(sel?.type === 'home', 'data-home', `<span class="hub-ic" style="--cat:#007a9c">${svg(IC.home)}</span>`, W('الأهل', 'Parents') + (b.family.unread(c).length ? ` <mark>${b.family.unread(c).length}</mark>` : ''), '')}
            <div class="hub-grp"><h2>${W('التقييمات', 'Assessments')}</h2><button type="button" class="hub-add" data-new>${W('تقييم جديد', 'New assessment')}</button></div>
            ${forms.map(f => item(sel?.type === 'form' && sel.id === f.id, `data-form="${b.esc(f.id)}"`, `<span class="hub-ic" style="--cat:${b.CATS[b.catOf(f.id)].color}">${svg(f.id === 'case-history' ? IC.form : IC.chart)}</span>`, b.esc(b.formName(f.id, f.visits[0])), b.dayOf(f.visits[0]))).join('') || `<p class="hub-none">${W('لا تقييمات بعد.', 'No assessments yet.')}</p>`}
            <div class="hub-grp"><h2>${W('التطبيقات', 'Apps')}</h2></div>
            ${apps.map(g => item(sel?.type === 'app' && sel.id === g.app.id, `data-app="${g.app.id}"`, `<img src="${g.app.logo}" alt="" decoding="async">`, b.esc(b.appName(g.app)), lastDayOf(g))).join('') || `<p class="hub-none">${W('لم يُفتح له أي تطبيق بعد. افتحه من لوحة العيادة.', 'No apps turned on yet. Turn them on in the clinic board.')}</p>`}`;
    }
    // «الأهل»: everything that comes from home, next to the therapist's own work (dashboard/assets/family.js draws it).
    const homeView = c => `<header class="hub-head"><span class="hub-ic big" style="--cat:#007a9c">${svg(IC.home)}</span><div><h2>${B().W('الأهل', 'Parents')} · ${B().esc(c.name)}</h2><small>${B().W('ما تدرّبوا عليه في البيت، ورسائلهم', 'What they practised at home, and their messages')}</small></div></header>${B().family.tab(c)}`;
    const LEVEL = { easy: ['سهل', 'easy'], moderate: ['متوسط', 'moderate'], advanced: ['متقدم', 'advanced'] };
    function appView(c, g) {
        const b = B(), W = b.W; if (!g) return '';
        const days = daysOf(g).reverse(), st = b.appGoals(g), first = g.sessions[0];
        const sub = [g.level && LEVEL[g.level] ? `${W('المستوى', 'Level')} ${W(...LEVEL[g.level])}` : '', `${g.sessions.length} ${W(g.sessions.length === 1 ? 'جلسة' : 'جلسات', 'sessions')}`, first ? `${W('من', 'since')} ${b.dt(day(first.date))}` : ''].filter(Boolean).join(' · ');
        const help = new Map(); for (const s of g.sessions) for (const r of recordsOf(s)) if (missed(r) && keyOf(r)) help.set(keyOf(r), (help.get(keyOf(r)) || 0) + 1);
        const map = wordNames(g.app), helpList = [...help].sort((x, y) => y[1] - x[1]).map(([k, n]) => [nameOf(map, k), n]).filter(x => x[0]).slice(0, 16);
        return `<header class="hub-head"><img src="${g.app.logo}" alt=""><div><h2>${b.esc(b.appName(g.app))} · ${b.esc(c.name)}</h2><small>${sub}</small></div>
                <button type="button" class="fd-icon" data-print-report aria-label="${W('طباعة التقرير', 'Print the report')}" title="${W('طباعة التقرير', 'Print the report')}">${svg(IC.print)}</button>
                <a class="fd-primary" href="${appHref(g.app, c)}" target="_blank" rel="noopener">${W(`فتح ${g.app.name}`, `Open ${b.appName(g.app)}`)}</a></header>
            ${goalChart(g) || `<p class="hub-card hub-note">${W('لا نتائج بعد. تظهر هنا بعد أول جلسة في التطبيق.', 'No results yet. They show here after the first session in the app.')}</p>`}
            <section class="hub-card"><h3>${W('أهداف الخطة', 'Plan goals')}${st?.percent != null ? ` <small>${pct(st.percent)}</small>` : ''}</h3>${b.appGoalsHtml(g, st)}</section>
            <section class="hub-card"><h3>${W('سجل الأيام', 'Day log')} <small>${W('اضغط يوماً لتفاصيله', 'Tap a day for its details')}</small></h3>
                ${days.length ? `<table class="hub-log"><thead><tr><th>${W('التاريخ', 'Date')}</th><th>${W('اليوم', 'Day')}</th><th>${W('الألعاب', 'Games')}</th><th>${W('الكلمات', 'Words')}</th><th>${W('الصحيح', 'Correct')}</th></tr></thead>
                <tbody>${days.map(d => `<tr data-day="${d.day}" tabindex="0" role="button" aria-label="${W('تفاصيل', 'Details of')} ${dmy(d.day)}"><td>${b.dt(d.day)}</td><td>${W('اليوم', 'Day')} ${d.n}</td><td>${b.esc(d.games.join(' · '))}</td><td>${wordsText(g, d.keys)}</td><td>${pct(d.score)}</td></tr>`).join('')}</tbody></table>` : `<p class="hub-note">${W('لا أيام بعد.', 'No days yet.')}</p>`}</section>
            ${helpList.length ? `<section class="hub-card"><h3>${W('الكلمات التي احتاجت مساعدة', 'Words that needed help')}</h3><p class="hub-words">${helpList.map(([w, n]) => `<span>${b.esc(w)} <small>(${n})</small></span>`).join('')}</p></section>` : ''}`;
    }
    // Bars for each «النتائج» line: the latest visit beside the one before (each chart's own scale).
    function visitBars(asc) {
        const b = B(), W = b.W, form = asc[0].form, n = asc.length;
        return b.CHARTS.filter(([f]) => f === form).map(([, title, en, key = form]) => {
            const P = b.POINTS[key], max = P?.max || 100, min = P?.min || 0, unit = P ? '' : '%';
            const rows = b.seriesOf(asc, key).map(([label, pts]) => ({ label, now: pts.find(p => p.x === n - 1)?.y, was: pts.find(p => p.x === n - 2)?.y })).filter(r => r.now != null);
            if (!rows.length) return '';
            const w = v => v == null ? 0 : Math.max(0, Math.min(100, (v - min) / (max - min) * 100)), show = v => v == null ? '—' : `<bdi dir="ltr">${v}${unit}</bdi>`;
            return `<figure class="hub-card hub-bars"><figcaption>${b.esc(W(title, en))} <small>${P ? b.esc(W(P.note, P.noteEn || P.note)) : `${W('الخط المتقطع:', 'Dashed line:')} <bdi dir="ltr">80%</bdi>`}</small></figcaption>
                ${rows.map(r => `<div class="hb-row"><span dir="auto">${b.esc(r.label)}</span><span class="hb-two">${n > 1 ? `<span class="hb-track"><i class="was" style="inline-size:${w(r.was)}%"></i>${P ? '' : '<s></s>'}</span>` : ''}<span class="hb-track"><i style="inline-size:${w(r.now)}%"></i>${P ? '' : '<s></s>'}</span></span><span class="hb-val">${show(r.now)}${n > 1 ? `<small>${show(r.was)}</small>` : ''}</span></div>`).join('')}
                <ul class="fd-legend"><li style="--c:#0e7490"><span aria-hidden="true"></span>${b.dt(b.dayOf(asc[n - 1]))}</li>${n > 1 ? `<li style="--c:#b8c6d1"><span aria-hidden="true"></span>${b.dt(b.dayOf(asc[n - 2]))}</li>` : ''}</ul>
                <table class="sr-only"><caption>${b.esc(W(title, en))}</caption><tr><th>${W('البند', 'Item')}</th>${n > 1 ? `<th>${b.esc(b.dayOf(asc[n - 2]))}</th>` : ''}<th>${b.esc(b.dayOf(asc[n - 1]))}</th></tr>${rows.map(r => `<tr><th>${b.esc(r.label)}</th>${n > 1 ? `<td>${r.was ?? '—'}</td>` : ''}<td>${r.now}</td></tr>`).join('')}</table></figure>`;
        }).join('');
    }
    const goalsIn = a => (a?.sections || []).find(s => s.title === 'الأهداف المقترحة')?.items || [];
    function formView(c, id) {
        const b = B(), W = b.W, visits = b.formsOf(c.id).filter(a => a.form === id); if (!visits.length) return '';
        const a = visits[0], asc = visits.slice().reverse(), f = b.FORMS[id];
        const goals = goalsIn(a);
        return `<header class="hub-head"><span class="hub-ic big" style="--cat:${b.CATS[b.catOf(id)].color}">${svg(id === 'case-history' ? IC.form : IC.chart)}</span><div><h2>${b.esc(b.formName(id, a))}</h2><small>${b.dt(b.dayOf(a))}${visits[1] ? ` · ${W('السابق:', 'previous:')} ${b.dt(b.dayOf(visits[1]))}` : ''}${a.examiner ? ` · ${b.esc(a.examiner)}` : ''}</small></div>
                <button type="button" class="fd-icon" data-print-report aria-label="${W('طباعة التقرير', 'Print the report')}" title="${W('طباعة التقرير', 'Print the report')}">${svg(IC.print)}</button>
                ${f ? `<a class="fd-primary" href="${f.url}${f.withCase ? `?case=${encodeURIComponent(c.id)}` : ''}">${id === 'case-history' ? W('تحديث', 'Update') : W('تقييم جديد', 'New assessment')}</a>` : ''}</header>
            ${visitBars(asc)}
            ${visits.length > 2 ? b.charts(visits).replace(/<figure class="fd-chart">/g, '<figure class="fd-chart hub-line">') : ''}
            ${goals.length ? `<section class="hub-card"><h3>${W('الأهداف المقترحة من هذا التقييم', 'Goals suggested by this assessment')}</h3><ul class="hub-goals">${goals.map(x => `<li dir="auto">${b.esc(x.value)}</li>`).join('')}</ul></section>` : ''}
            <section class="hub-card"><h3>${W('كل الأجزاء والبنود', 'Every part and item')} <small>${b.dt(b.dayOf(a))}</small></h3><div class="fd-entry-body hub-sections">${b.sectionsHtml(a)}</div></section>
            ${visits.slice(1).map(v => `<details class="hub-card hub-old"><summary>${W('زيارة', 'Visit')} ${b.dt(b.dayOf(v))}${v.examiner ? ` <small>${b.esc(v.examiner)}</small>` : ''}</summary><div class="fd-entry-body hub-sections">${b.sectionsHtml(v)}</div></details>`).join('')}`;
    }

    // ---- «الملخص»: the clinic in numbers, no names ----
    const shown = new Map();
    function counts() {
        const b = B(), cases = b.cases, now = new Date(), month = now.toISOString().slice(0, 7);
        const byState = k => cases.filter(c => statusOf(c) === k).length;
        const ages = [[W => W('أقل من 3 سنوات', 'Under 3'), m => m < 36], [W => W('3 إلى 5 سنوات', '3 to 5'), m => m >= 36 && m < 72], [W => W('6 إلى 12 سنة', '6 to 12'), m => m >= 72 && m < 156], [W => W('13 إلى 17 سنة', '13 to 17'), m => m >= 156 && m < 216], [W => W('بالغون', 'Adults'), m => m >= 216]];
        const months = cases.map(c => b.monthsOld(c.birth));
        const areas = new Map();
        for (const c of cases) {
            const set = new Set(b.catsOf(c.id).filter(k => k !== 'history' && k !== 'other'));
            for (const id of c.apps || []) { const k = b.areasOf(id)[0]; if (k && k !== 'other') set.add(k); }
            for (const k of set) areas.set(k, (areas.get(k) || 0) + 1);
        }
        const keys = []; for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
        const perMonth = keys.map(k => [k, cases.filter(c => String(c.created || '').slice(0, 7) === k).length]);
        return {
            totals: [['all', b.W('كل الحالات', 'All cases'), cases.length], ['active', b.W('نشطة', 'Active'), byState('active')], ['stopped', b.W('توقفت', 'Stopped'), byState('stopped')], ['finished', b.W('انتهت', 'Finished'), byState('finished')],
                ['new', b.W('جديدة هذا الشهر', 'New this month'), cases.filter(c => String(c.created || '').slice(0, 7) === month).length], ['forms', b.W('تقييمات', 'Assessments'), cases.reduce((n, c) => n + b.formsOf(c.id).length, 0)]],
            ages: [...ages.map(([name, test], i) => [`age${i}`, name(b.W), months.filter(m => m != null && test(m)).length]), ...(months.some(m => m == null) ? [['age-x', b.W('العمر غير مسجّل', 'Age not recorded'), months.filter(m => m == null).length]] : [])],
            areas: Object.keys(b.CATS).filter(k => areas.get(k)).map(k => [`area-${k}`, b.catName(k), areas.get(k)]),
            perMonth
        };
    }
    const boxes = list => `<div class="hub-stats">${list.map(([k, label, n]) => `<div><b data-count="${k}" data-n="${n}">${shown.has(k) ? n : 0}</b><span>${label}</span></div>`).join('')}</div>`;
    function monthChart(perMonth, paper = false) {
        const W = B().W, max = Math.max(4, ...perMonth.map(x => x[1])), top = Math.ceil(max / 4) * 4, H = 200, L = 36, T = 14, Bt = 30, w = 960, bw = (w - L) / perMonth.length;
        const y = v => T + (top - v) * (H - T - Bt) / top, label = k => `${+k.slice(5)}/${k.slice(0, 4)}`;
        const grid = [0, top / 2, top].map(v => `<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="${L - 6}" y="${y(v) + 4}" class="t" text-anchor="end">${v}</text>`).join('');
        const bars = perMonth.map(([k, n], i) => `${n ? `<rect x="${L + i * bw + bw * .2}" y="${y(n)}" width="${bw * .6}" height="${y(0) - y(n)}" rx="4"/><text x="${L + i * bw + bw / 2}" y="${y(n) - 5}" class="t v" text-anchor="middle">${n}</text>` : ''}<text x="${L + i * bw + bw / 2}" y="${H - 8}" class="t" text-anchor="middle">${label(k)}</text>`).join('');
        return `<figure class="fd-chart hub-months"><figcaption>${W('حالات جديدة كل شهر', 'New cases each month')}</figcaption><svg viewBox="0 0 ${w} ${H}" role="img" aria-label="${W('حالات جديدة كل شهر', 'New cases each month')}" dir="ltr">${grid}${bars}</svg>
            <table class="sr-only"><tr><th>${W('الشهر', 'Month')}</th><th>${W('حالات جديدة', 'New cases')}</th></tr>${perMonth.map(([k, n]) => `<tr><td>${label(k)}</td><td>${n}</td></tr>`).join('')}</table></figure>`;
    }
    function summary(main) {
        const W = B().W, n = counts();
        main.innerHTML = `<div class="hub-summary"><header class="hub-head"><span class="hub-ic big" style="--cat:#0e7490">${svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')}</span><div><h2>${W('الملخص', 'Summary')}</h2><small>${W('أعداد فقط، بلا أسماء · يتحدّث وحده', 'Numbers only, no names · updates by itself')}</small></div>
                <button type="button" class="fd-icon" data-print-summary aria-label="${W('طباعة الملخص', 'Print the summary')}" title="${W('طباعة الملخص', 'Print the summary')}">${svg(IC.print)}</button>
                <button type="button" class="fd-icon" data-back aria-label="${W('إغلاق', 'Close')}" title="${W('إغلاق', 'Close')}">${svg(IC.close)}</button></header>
            ${boxes(n.totals)}<h3 class="hub-sumh">${W('حسب العمر', 'By age')}</h3>${boxes(n.ages)}
            <h3 class="hub-sumh">${W('حسب المجال', 'By area')}</h3>${n.areas.length ? boxes(n.areas) : `<p class="hub-note">${W('لا تقييمات ولا تطبيقات بعد.', 'No assessments or apps yet.')}</p>`}
            ${monthChart(n.perMonth)}</div>`;
        roll();
    }
    // Numbers count up when the page opens; later updates count from the old number.
    function roll() {
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        document.querySelectorAll('[data-count]').forEach(el => {
            const k = el.dataset.count, end = Number(el.dataset.n), from = shown.get(k) ?? 0; shown.set(k, end);
            if (still || from === end) { el.textContent = end; return; }
            const t0 = performance.now(), d = 900;
            const step = t => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (end - from) * e); if (p < 1) requestAnimationFrame(step); };
            requestAnimationFrame(step);
        });
    }

    // ---- Sheets: the child switcher, one day, printing ----
    const sheet = () => $('#hub-sheet');
    function openSheet(html, wide = false) { const s = sheet(); s.classList.toggle('wide', wide); s.innerHTML = html; if (!s.open) s.showModal(); s.querySelector('[data-sheet-close]')?.addEventListener('click', () => s.close()); }
    const closeBtn = () => `<button type="button" class="fd-icon" data-sheet-close aria-label="${B().W('إغلاق', 'Close')}" title="${B().W('إغلاق', 'Close')}">${svg(IC.close)}</button>`;
    function switcher() {
        const b = B(), W = b.W;
        openSheet(`<header class="hub-sheet-head"><h2 id="hub-sheet-title">${W('حسابات الأطفال', 'Children’s accounts')}</h2>${closeBtn()}</header>
            <label class="hub-search">${svg(IC.search)}<input type="search" autocomplete="off" dir="auto" placeholder="${W('ابحث عن طفل', 'Search for a child')}" aria-label="${W('ابحث عن طفل', 'Search for a child')}"></label>
            <p class="hub-count"></p><div class="hub-kids" role="list"></div>`);
        const s = sheet(), input = s.querySelector('input'), list = s.querySelector('.hub-kids'), count = s.querySelector('.hub-count');
        const norm = x => (b.C?.normalizeName || (v => String(v).toLowerCase()))(x);
        const draw = () => {
            const raw = input.value.trim(), q = norm(raw), digits = raw.replace(/\D/g, '');
            const found = b.cases.filter(c => !raw || norm(c.name).includes(q) || (digits.length >= 2 && String(c.code || '').includes(digits)))
                .sort((x, y) => (statusOf(x) === 'active' ? 0 : 1) - (statusOf(y) === 'active' ? 0 : 1) || String(x.name).localeCompare(String(y.name), 'ar'));
            count.textContent = `${W('عدد الأطفال:', 'Children:')} ${found.length}`;
            list.innerHTML = found.map(c => `<button type="button" role="listitem" data-pick="${b.esc(c.id)}" aria-current="${c.id === picked?.id}"><span class="hub-av">${head(c.id)}</span><b>${b.esc(c.name)}</b></button>`).join('') || `<p class="hub-note">${W('لا يوجد طفل بهذا الاسم أو الرقم.', 'No child with this name or number.')}</p>`;
        };
        input.oninput = draw; draw();
        list.onclick = e => { const p = e.target.closest('[data-pick]'); if (!p) return; s.close(); pick(b.cases.find(c => c.id === p.dataset.pick)); };
        if (matchMedia('(pointer: fine)').matches) input.focus(); else s.querySelector('#hub-sheet-title').focus();
    }
    function daySheet(c, g, d) {
        const b = B(), W = b.W, info = daysOf(g).find(x => x.day === d); if (!info) return;
        const goals = dayGoals(g, d), map = wordNames(g.app);
        const rows = info.sessions.map(s => { const keys = [...new Set(recordsOf(s).map(keyOf).filter(Boolean))], help = [...new Set(recordsOf(s).filter(missed).map(keyOf).filter(Boolean))];
            return `<tr><td>${b.esc(b.sourceName(g.app, s))}</td><td>${wordsText(g, keys, 6)}</td><td>${help.length ? (map ? b.esc(help.map(k => nameOf(map, k)).filter(Boolean).join('، ')) || help.length : help.length) : '—'}</td><td>${pct(b.A.scoreOf(s))}</td></tr>`; }).join('');
        openSheet(`<header class="hub-sheet-head"><h2 id="hub-sheet-title">${b.esc(b.appName(g.app))} · ${b.dt(d)} · ${W('اليوم', 'Day')} ${info.n}</h2>
                <button type="button" class="fd-icon" data-print-day="${d}" aria-label="${W('طباعة اليوم', 'Print the day')}" title="${W('طباعة اليوم', 'Print the day')}">${svg(IC.print)}</button>${closeBtn()}</header>
            <p class="hub-sub">${b.esc(c.name)}${g.level && LEVEL[g.level] ? ` · ${W('المستوى', 'Level')} ${W(...LEVEL[g.level])}` : ''}</p>
            ${dayBody(g, info, goals, rows)}`, true);
        sheet().dataset.day = d;
    }
    function dayBody(g, info, goals, rows) {
        const W = B().W;
        return `<section class="hub-card"><h3>${W('الأهداف التي عُمل عليها', 'Goals worked on')} <small>${W('الخط المتقطع:', 'Dashed line:')} <bdi dir="ltr">80%</bdi></small></h3>${goals.length ? beforeNow(goals) : `<p class="hub-note">${W('لا قياس للأهداف في هذا اليوم.', 'No goal measured on this day.')}</p>`}</section>
            <section class="hub-card"><h3>${W('الألعاب', 'Games')}</h3><table class="hub-log"><thead><tr><th>${W('اللعبة', 'Game')}</th><th>${W('الكلمات', 'Words')}</th><th>${W('احتاج مساعدة', 'Needed help')}</th><th>${W('الصحيح', 'Correct')}</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    }
    // Print: for the parents (plain) or for the centre (full), and the period.
    function printSheet(what) {
        const b = B(), W = b.W, c = child(), saved = get(PRINT_KEY, {}); let who = saved.who || 'parents', period = saved.period || 'month';
        const name = what.kind === 'app' ? b.appName(b.appsOf(c).find(g => g.app.id === what.id).app) : what.kind === 'form' ? b.formName(what.id) : `${W('يوم', 'Day')} ${dmy(what.day)}`;
        const draw = () => {
            openSheet(`<header class="hub-sheet-head"><h2 id="hub-sheet-title">${W('طباعة تقرير', 'Print the report:')} ${b.esc(name)} · ${b.esc(c.name)}</h2>${closeBtn()}</header>
                <div class="hub-who" role="group" aria-label="${W('لمن التقرير', 'Who the report is for')}">
                    <button type="button" data-who="parents" aria-pressed="${who === 'parents'}"><b>${W('للأهل', 'For the parents')}</b><span>${W('كلام بسيط: ماذا تدرّب الطفل، رسم تقدّم واضح، ونصائح للبيت. بلا تفاصيل التقييم.', 'Plain words: what the child practised, a clear progress chart and tips for home. No assessment details.')}</span></button>
                    <button type="button" data-who="center" aria-pressed="${who === 'center'}"><b>${W('للمركز', 'For the centre')}</b><span>${W('التقرير الكامل: الأهداف ونسبها، الرسوم، الجلسات، والأجزاء والبنود.', 'The full report: goals and their percentages, charts, sessions, parts and items.')}</span></button></div>
                ${what.kind === 'day' ? '' : `<div class="hub-per"><span id="hub-per-l">${W('المدة', 'Period')}</span><div class="hub-seg" role="group" aria-labelledby="hub-per-l">${[['last', what.kind === 'form' ? W('آخر زيارة', 'Last visit') : W('آخر جلسة', 'Last session')], ['month', W('آخر شهر', 'Last month')], ['all', W('كل المدة', 'All')]].map(([k, n]) => `<button type="button" data-period="${k}" aria-pressed="${period === k}">${n}</button>`).join('')}</div></div>`}
                <div class="hub-acts"><button type="button" class="fd-primary" data-go="print">${W('طباعة', 'Print')}</button><button type="button" class="fd-soft" data-go="share">${W('مشاركة', 'Share')}</button></div>
                <p class="hub-note hub-share-note" hidden>${W('في نافذة الطباعة اضغط زر المشاركة لإرسال الملف PDF بواتساب أو البريد.', 'In the print window, tap the share button to send the PDF by WhatsApp or email.')}</p>`);
            const s = sheet();
            s.querySelectorAll('[data-who]').forEach(x => x.onclick = () => { who = x.dataset.who; draw(); });
            s.querySelectorAll('[data-period]').forEach(x => x.onclick = () => { period = x.dataset.period; draw(); });
            s.querySelectorAll('[data-go]').forEach(x => x.onclick = () => {
                put(PRINT_KEY, { who, period });
                if (x.dataset.go === 'share') { s.querySelector('.hub-share-note').hidden = false; setTimeout(() => { s.close(); printNow(c, what, who, period); }, 1400); return; }
                s.close(); printNow(c, what, who, period);
            });
        };
        draw();
    }
    const since = period => period === 'month' ? new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10) : '';
    const HOME_TIPS = { language: [['سمّوا الأشياء حولكم في أثناء اللعب والطعام والحمّام.', 'Name the things around you during play, meals and bath time.'], ['اقرؤوا معه كتاباً مصوّراً كل يوم وسمّوا صوره.', 'Read a picture book together every day and name the pictures.'], ['حين يقول كلمة، كرّروها وزيدوا عليها كلمة واحدة.', 'When the child says a word, say it back and add one word.'], ['امدحوا كل محاولة، ولا تطلبوا إعادة الكلمة مرات كثيرة.', 'Praise every try, and do not ask for the word again and again.']],
        other: [['تدرّبوا على ما في هذا التقرير دقائق قليلة كل يوم.', 'Practise what is in this report for a few minutes every day.'], ['امدحوا كل محاولة.', 'Praise every try.']] };
    function printNow(c, what, who, period) {
        const b = B(), W = b.W, parents = who === 'parents', esc = b.esc, from = since(period);
        let title = '', body = '';
        if (what.kind === 'app') {
            const g0 = b.appsOf(c).find(g => g.app.id === what.id), last = lastDayOf(g0);
            const keep = s => period === 'all' ? true : period === 'last' ? day(s.date) === last : day(s.date) >= from;
            const g = { ...g0, sessions: g0.sessions.filter(keep), tests: g0.tests.filter(keep) };
            title = `${W('تقرير', 'Report:')} ${b.appName(g.app)}`;
            const days = daysOf(g), map = wordNames(g.app);
            if (parents) {
                const games = new Map(); for (const d of days) for (const n of d.games) games.set(n, (games.get(n) || 0) + 1);
                const right = new Set(), help = new Set(); for (const s of g.sessions) for (const r of recordsOf(s)) { const k = keyOf(r); if (!k) continue; (missed(r) ? help : right).add(k); }
                const names = set => [...set].map(k => nameOf(map, k)).filter(Boolean);
                const tips = HOME_TIPS[b.areasOf(g.app.id)[0] === 'language' ? 'language' : 'other'];
                body = `<h2>${W(`ماذا تدرّب ${c.name}`, `What ${c.name} practised`)}</h2><p>${days.length} ${W(days.length === 1 ? 'يوم تدريب' : 'أيام تدريب', 'practice days')}: ${esc([...games].map(([n, k]) => `${n} (${k})`).join('، ')) || '—'}</p>
                    ${goalChart(g) || ''}
                    ${names(right).length ? `<h2>${W('كلمات أتقنها', 'Words learned')}</h2><p>${esc(names(right).filter(n => !names(help).includes(n)).join('، ') || '—')}</p>` : ''}
                    ${names(help).length ? `<h2>${W('كلمات نتدرّب عليها في البيت', 'Words to practise at home')}</h2><p>${esc(names(help).join('، '))}</p>` : ''}
                    <h2>${W('في البيت', 'At home')}</h2><ul>${tips.map(t => `<li>${esc(W(...t))}</li>`).join('')}</ul>`;
            } else {
                body = `${goalLines(g)}${b.appReportHtml(c, g)}<h2>${W('سجل الأيام', 'Day log')}</h2><table><tr><th>${W('التاريخ', 'Date')}</th><th>${W('اليوم', 'Day')}</th><th>${W('الألعاب', 'Games')}</th><th>${W('الكلمات', 'Words')}</th><th>${W('الصحيح', 'Correct')}</th></tr>${days.reverse().map(d => `<tr><td>${b.dt(d.day)}</td><td>${d.n}</td><td>${esc(d.games.join(' · '))}</td><td>${wordsText(g, d.keys, 12)}</td><td>${pct(d.score)}</td></tr>`).join('')}</table>`;
            }
        } else if (what.kind === 'form') {
            const all = b.formsOf(c.id).filter(a => a.form === what.id), list = period === 'all' ? all : period === 'last' ? all.slice(0, 1) : all.filter(a => b.dayOf(a) >= from);
            const use = list.length ? list : all.slice(0, 1), asc = all.filter(a => b.dayOf(a) <= b.dayOf(use[0])).reverse();
            title = b.formName(what.id, all[0]);
            if (parents) {
                const results = (use[0].sections || []).find(s => s.title === 'النتائج'), goals = goalsIn(use[0]);
                body = `${visitBars(asc.slice(-2))}${results ? `<h2>${W('النتائج', 'Results')}</h2><dl>${results.items.map(i => `<div><dt>${esc(i.label)}</dt><dd>${esc(i.value)}</dd></div>`).join('')}</dl>` : ''}
                    ${goals.length ? `<h2>${W('ما سنعمل عليه', 'What we will work on')}</h2><ul>${goals.map(x => `<li>${esc(x.value)}</li>`).join('')}</ul>` : ''}`;
            } else {
                body = `${visitBars(asc)}${b.charts(asc.slice().reverse())}${use.map(a => `<article><h2>${esc(a.title || title)} <small>${b.dt(b.dayOf(a))}${a.examiner ? ` · ${esc(a.examiner)}` : ''}</small></h2>${b.sectionsHtml(a)}</article>`).join('')}`;
            }
        } else if (what.kind === 'day') {
            const g = b.appsOf(c).find(x => x.app.id === what.app), info = daysOf(g).find(x => x.day === what.day), map = wordNames(g.app);
            title = `${b.appName(g.app)} · ${W('يوم', 'Day')} ${dmy(what.day)}`;
            const rows = info.sessions.map(s => { const keys = [...new Set(recordsOf(s).map(keyOf).filter(Boolean))], help = [...new Set(recordsOf(s).filter(missed).map(keyOf).filter(Boolean))];
                return `<tr><td>${esc(b.sourceName(g.app, s))}</td><td>${wordsText(g, keys, 12)}</td><td>${help.length ? esc(help.map(k => nameOf(map, k)).filter(Boolean).join('، ')) || help.length : '—'}</td>${parents ? '' : `<td>${pct(b.A.scoreOf(s))}</td>`}</tr>`; }).join('');
            body = parents ? `<h2>${W('ماذا تدرّب اليوم', 'What was practised today')}</h2><table><tr><th>${W('اللعبة', 'Game')}</th><th>${W('الكلمات', 'Words')}</th><th>${W('احتاج مساعدة', 'Needed help')}</th></tr>${rows}</table>${beforeNow(dayGoals(g, what.day))}`
                : dayBody(g, info, dayGoals(g, what.day), rows);
        }
        const meta = [[W('الاسم', 'Name'), esc(c.name)], ...(parents ? [] : [[W('الرقم', 'Number'), `<bdi dir="ltr">${esc(b.code(c))}</bdi>`]]), [W('العمر', 'Age'), esc(b.age(c.birth))], [W('التاريخ', 'Date'), b.dt(new Date().toISOString().slice(0, 10))]].filter(r => r[1]);
        paper(`${c.name} - ${title}`, `<header><img src="../dashboard/assets/logo-128.webp" alt=""><div><h1>${esc(title)}</h1><p>${parents ? W('تقرير للأهل', 'Report for the parents') : W('تقرير للمركز', 'Report for the centre')} · SLP. AhmadGhanem</p></div></header>
            <table class="kv">${meta.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>${body}`);
    }
    function printSummary() {
        const W = B().W, n = counts(), table = (h, list) => `<h2>${h}</h2><table>${list.map(([, label, v]) => `<tr><th>${label}</th><td>${v}</td></tr>`).join('')}</table>`;
        paper(W('ملخص العيادة', 'Clinic summary'), `<header><img src="../dashboard/assets/logo-128.webp" alt=""><div><h1>${W('ملخص العيادة', 'Clinic summary')}</h1><p>${B().dt(new Date().toISOString().slice(0, 10))} · SLP. AhmadGhanem</p></div></header>
            ${table(W('الحالات', 'Cases'), n.totals)}${table(W('حسب العمر', 'By age'), n.ages)}${n.areas.length ? table(W('حسب المجال', 'By area'), n.areas) : ''}${monthChart(n.perMonth, true)}`);
    }
    function paper(docTitle, html) {
        const box = $('#fd-print'); box.innerHTML = `<div class="rp hub-rp" dir="${B().lang === 'ar' ? 'rtl' : 'ltr'}">${html}</div>`;
        box.querySelectorAll('details').forEach(d => { d.open = true; });
        const old = document.title; document.title = docTitle;
        addEventListener('afterprint', () => { document.title = old; }, { once: true });
        const imgs = [...box.querySelectorAll('img')].filter(i => !i.complete);
        Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; }))).then(() => window.print());
    }

    // ---- The case state, saved with the child (the summary counts it) ----
    async function setStatus(c, status) {
        const b = B(), before = c.status; c.status = status; render();
        if (b.demo) return;
        try { const { store, db } = await b.C.load(); await store.setDoc(store.doc(db, 'children', c.id), { status, statusOn: new Date().toISOString().slice(0, 10) }, { merge: true }); }
        catch (e) { c.status = before; render(); alert(b.C.explain?.(e) || b.W('تعذّر الحفظ.', 'Could not save.')); }
    }

    // ---- Updates by itself: the children list live, and everything else quietly every 90 seconds and on return ----
    let live = null, timer = 0;
    function startLive() {
        const b = B(); if (b.demo || !b.C || live) return;
        live = 'starting';
        b.C.load().then(({ store, db }) => {
            let first = true;
            live = store.onSnapshot(store.collection(db, 'children'), () => { if (first) { first = false; return; } clearTimeout(timer); timer = setTimeout(() => B().refresh(true), 1200); }, () => { live = null; });
        }).catch(() => { live = null; });
    }
    setInterval(() => { if (document.visibilityState === 'visible' && B()?.state === 'ready' && !sheet()?.open && !$('#fd-dialog')?.open) B().refresh(true); }, 90000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && B()?.state === 'ready') B().refresh(true); });

    // ---- Language ----
    function applyLang() {
        const b = B(), lang = b.lang, root = document.documentElement;
        if (root.lang === lang && document.body.dataset.drawn) return;
        document.body.dataset.drawn = '1';
        root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
        const btn = $('#hub-lang'); btn.textContent = b.W('EN', 'ع'); btn.setAttribute('aria-label', b.W('English', 'العربية')); btn.title = btn.getAttribute('aria-label');
        document.querySelectorAll('[data-ar]').forEach(el => { el.textContent = el.dataset[lang]; });
        document.querySelectorAll('[data-label-ar]').forEach(el => { const v = el.dataset[lang === 'ar' ? 'labelAr' : 'labelEn']; el.setAttribute('aria-label', v); el.title = v; });
        document.title = b.W('عيادتي | My clinic', 'My clinic | عيادتي');
    }

    // ---- Taps ----
    document.addEventListener('click', event => {
        const t = event.target, b = B(); if (!b) return;
        if (t.closest('[data-signin]')) { b.C?.signIn?.().catch(() => {}); return; }
        if (t.closest('[data-retry]')) return b.refresh();
        if (t.closest('[data-switch]')) return switcher();
        if (t.closest('#hub-sum')) { view = view === 'summary' ? 'child' : 'summary'; history.replaceState(null, '', view === 'summary' ? '#summary' : location.pathname); shown.clear(); render(); return scrollTo(0, 0); }
        if (t.closest('[data-back]')) { view = 'child'; history.replaceState(null, '', location.pathname); return render(); }
        if (t.closest('[data-print-summary]')) return printSummary();
        const c = child();
        if (!c) return;
        const st = t.closest('[data-status]'); if (st) return setStatus(c, st.dataset.status);
        if (t.closest('[data-new]')) return b.newAssessment(c);
        if (t.closest('[data-home]')) { sel = { type: 'home' }; render(); return narrow() && $('.hub-view')?.scrollIntoView({ block: 'start' }); }
        const f = t.closest('[data-form]'); if (f) { sel = { type: 'form', id: f.dataset.form }; render(); return narrow() && $('.hub-view')?.scrollIntoView({ block: 'start' }); }
        const a = t.closest('[data-app]'); if (a) { sel = { type: 'app', id: a.dataset.app }; render(); return narrow() && $('.hub-view')?.scrollIntoView({ block: 'start' }); }
        const d = t.closest('tr[data-day]'); if (d && sel?.type === 'app') return daySheet(c, b.appsOf(c).find(g => g.app.id === sel.id), d.dataset.day);
        const pd = t.closest('[data-print-day]'); if (pd) return printSheet({ kind: 'day', app: sel.id, day: pd.dataset.printDay });
        if (t.closest('[data-print-report]') && sel) return printSheet({ kind: sel.type, id: sel.id });
    });
    document.addEventListener('keydown', event => { const row = event.target.closest?.('tr[data-day]'); if (row && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); row.click(); } });
    const narrow = () => matchMedia('(max-width: 899px)').matches;

    document.addEventListener('DOMContentLoaded', () => {
        $('#hub-lang').onclick = () => { document.body.dataset.drawn = ''; B().setLang(B().lang === 'ar' ? 'en' : 'ar'); };
        $('#hub-cloud').onclick = async () => {
            const b = B();
            if (!b.user) return b.C.signIn().catch(() => {});
            b.openDialog(`<h2 id="fd-dialog-title">${b.W('حساب العيادة', 'Clinic account')}</h2><p>${b.W('متصل:', 'Signed in:')} <bdi dir="ltr">${b.esc(b.user.email || '')}</bdi></p>
                <footer><button type="button" class="fd-soft" data-signout>${b.W('تسجيل الخروج', 'Sign out')}</button><button type="button" class="fd-primary" data-close>${b.W('تم', 'Done')}</button></footer>`);
            b.dialog.querySelector('[data-signout]').onclick = async () => { await b.C.signOut?.(); b.dialog.close(); };
        };
        sheet().addEventListener('click', event => { if (event.target === sheet()) sheet().close(); });
        addEventListener('hashchange', () => { view = location.hash === '#summary' ? 'summary' : 'child'; render(); });
        matchMedia('(max-width: 599px)').addEventListener('change', () => render());
    });

    window.FDHub = {
        childId: () => picked?.id || null,
        render() { if (B()?.state === 'ready') startLive(); render(); }
    };
})();
