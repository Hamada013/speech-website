/* Forms dashboard: the clinic's cases (children and adults, the same list and 6-digit numbers as the reports page)
   and every assessment form saved for them. Opened from forms.html; therapist only.
   - List: search by name or number, filters by kind of form, plain rows (name, number · last assessment, form badges).
   - Case file: one tab per kind of form, each saved form opens in full (every section and answer), PDF of the whole
     file or one session, «تقييم جديد» opens a syncing form with the case already chosen.
   - + adds a case (decided 2026-12-10: this dashboard and the reports page may add cases; forms and apps never do).
   - «غير مرتبطة»: forms that could not be saved under a case wait on this device until attached with one tap.
   - «دمج حالتين»: moves one case's forms and app progress into the other, after one confirmation.
   Opened from a file or with ?demo, it runs on sample cases kept in memory (nothing is saved). */
(() => {
    'use strict';
    const LOCK_KEY = 'speech-dashboard-therapist', UNLINKED = 'speech-forms-unlinked', PASSWORD = '013';
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
    const $ = s => document.querySelector(s);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const I = {
        chevron: '<path d="m15 6-6 6 6 6"/>', back: '<path d="m9 6 6 6-6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
        print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
        trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
    };

    // ---- Kinds of form ----
    const CATS = {
        history: { name: 'تاريخ الحالة', color: '#6d4fc2' }, hearing: { name: 'السمع', color: '#0e7490' },
        language: { name: 'اللغة', color: '#a14a0a' }, speech: { name: 'الكلام', color: '#b0174f' },
        fluency: { name: 'الطلاقة', color: '#15803d' }, voice: { name: 'الصوت', color: '#4338ca' },
        aphasia: { name: 'الحبسة', color: '#9f1239' }, asd: { name: 'التوحد', color: '#0369a1' }, other: { name: 'أخرى', color: '#5b6472' }
    };
    // Forms that save here. Every other form: remind the user to choose whether it should sync before adding it.
    const FORMS = {
        'speech-perception': { cat: 'hearing', name: 'إدراك الكلام', about: 'تمييز الكلام وفهمه بالسمع', url: '../Hearing/speech-perception/index.html', withCase: true },
        'auditory-checklist': { cat: 'hearing', name: 'المهارات السمعية', about: 'قائمة المهارات السمعية حسب المستوى', url: '../Hearing/auditory-checklist/index.html', withCase: true },
        'case-history': { cat: 'history', name: 'تاريخ الحالة', about: 'معلومات الحالة قبل أي تقييم', url: '../case-history/index.html', withCase: true },
        'ssi-4': { cat: 'fluency', name: 'شدة التأتأة SSI-4', about: 'الشدة من عينة كلام مسجلة', url: '../stuttering/ssi-4/index.html', withCase: true },
        'oases': { cat: 'fluency', name: 'تأثير التأتأة OASES', about: 'أثر التأتأة من النموذج الورقي · من 7 سنوات', url: '../stuttering/oases/index.html', withCase: true },
        'my-speech': { cat: 'fluency', name: 'أنا وكلامي', about: 'استبيان على الشاشة عن أثر التأتأة · من 7 سنوات', url: '../stuttering/my-speech/index.html', withCase: true },
        // VB-MAPP is its own app (repo vb-mapp, same site); it sends every finished assessment here (2026-12-10).
        'vb-mapp': { cat: 'asd', name: 'VB-MAPP', about: 'معالم السلوك اللفظي والعوائق', url: 'https://hamada013.github.io/vb-mapp/', withCase: true },
        // The Arabic language battery (repo ac-ec, same site; was AC/EC until 2026-12-21, same form id); it sends every visit here.
        'ac-ec': { cat: 'language', name: 'بطارية اللغة العربية', about: 'الفهم والتعبير في 8 اختبارات · من الولادة حتى 12:11', url: 'https://hamada013.github.io/ac-ec/', withCase: true }
    };
    function catOf(form) {
        if (FORMS[form]) return FORMS[form].cat;
        const f = String(form || '');
        return /case-history/.test(f) ? 'history' : /hear|ling|auditory|perception/.test(f) ? 'hearing' : /lang|vocab|morph/.test(f) ? 'language'
            : /artic|speech|oral|ddk/.test(f) ? 'speech' : /stutter|ssi|fluen/.test(f) ? 'fluency' : /voice|svhi/.test(f) ? 'voice'
            : /aphasia/.test(f) ? 'aphasia' : /mchat|asd|blaf|autism/.test(f) ? 'asd' : 'other';
    }
    const badge = cat => `<i class="fd-badge" style="--cat:${CATS[cat].color}">${esc(CATS[cat].name)}</i>`;

    // ---- Small helpers ----
    const dayOf = a => a.date || String(a.saved || '').slice(0, 10);
    function age(birth) {
        if (!birth) return '';
        const b = new Date(birth), n = new Date(); let y = n.getFullYear() - b.getFullYear();
        if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) y--;
        if (y < 2) { const m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0); return `${m} شهراً`; }
        return `${y} ${y >= 3 && y <= 10 ? 'سنوات' : 'سنة'}`;
    }
    // Dates stay year-month-day in Arabic lines (without the isolate, an Arabic word before them flips the order).
    const dt = s => s ? `<bdi dir="ltr">${esc(s)}</bdi>` : '';
    const genderName = g => ({ male: 'ذكر', female: 'أنثى' }[g] || '');

    // ---- The database (or sample cases in memory) ----
    let demoUnlinked = [];
    const C = DEMO ? demoCloud() : window.SpeechCloud;
    const norm = s => (C?.normalizeName || (x => String(x).trim().toLowerCase()))(s);
    const code = c => c?.code ? (C?.formatCode ? C.formatCode(c.code) : c.code) : '';
    let cases = [], assess = new Map(), user = null, state = 'idle', error = '', filter = 'all';
    async function refresh() {
        if (!C) { state = 'none'; return route(); }
        state = 'loading'; route();
        try {
            const list = await C.children();
            const all = await Promise.all(list.map(c => C.assessments(c.id).catch(() => [])));
            cases = list; assess = new Map(list.map((c, i) => [c.id, all[i]])); state = 'ready';
        } catch (e) { state = 'error'; error = C.explain?.(e) || 'تعذّر التحميل.'; }
        route();
    }
    // The rehab plan is kept with the assessments (id 'rehab-plan') but is not a form: it has its own tab.
    const PLAN_ID = 'rehab-plan';
    const planOf = id => structuredClone((assess.get(id) || []).find(a => a.form === PLAN_ID)?.plan || { goals: [], sessions: [] });
    let P = null; const plans = () => (P ||= window.FDPlan({ esc, dt, icon, I, lineChart, COLORS, today: () => new Date().toISOString().slice(0, 10), openDialog, get dialog() { return dialog; }, explain: e => C.explain?.(e) || 'تعذّر الحفظ.' }));
    async function savePlan(c, plan) {
        plans().settle(plan);
        const doc = { form: PLAN_ID, title: 'خطة التأهيل', date: new Date().toISOString().slice(0, 10), saved: new Date().toISOString(), plan, sections: plans().sections(plan) };
        if (DEMO) C.savePlan(c.id, doc);
        else { const { store, db } = await C.load(); await store.setDoc(store.doc(db, 'children', c.id, 'assessments', PLAN_ID), doc); }
        const list = (assess.get(c.id) || []).filter(a => a.form !== PLAN_ID); list.push({ ...doc, id: PLAN_ID }); assess.set(c.id, list); route();
    }
    const formsOf = id => (assess.get(id) || []).filter(a => a.form !== PLAN_ID).slice().sort((a, b) => dayOf(b).localeCompare(dayOf(a)) || String(b.saved || '').localeCompare(String(a.saved || '')));
    const catsOf = id => [...new Set(formsOf(id).map(a => catOf(a.form)))];
    const lastDay = id => formsOf(id)[0] ? dayOf(formsOf(id)[0]) : '';
    const unlinked = () => DEMO ? demoUnlinked : get(UNLINKED, []);
    function dropUnlinked(id) { if (DEMO) demoUnlinked = demoUnlinked.filter(x => x.id !== id); else put(UNLINKED, get(UNLINKED, []).filter(x => x.id !== id)); }

    // ---- Screens: gate, list, case file (#case/<id>/<tab>) ----
    const isOpen = () => { try { return localStorage.getItem(LOCK_KEY) === 'on'; } catch { return false; } };
    function setOpen(on) { try { on ? localStorage.setItem(LOCK_KEY, 'on') : localStorage.removeItem(LOCK_KEY); } catch { /* private mode */ } route(); }
    const where = () => { const m = /^#case\/([^/]+)(?:\/(\w+))?/.exec(location.hash); return m ? { id: decodeURIComponent(m[1]), tab: m[2] || 'summary' } : null; };
    function route() {
        const open = isOpen(), at = where();
        $('#fd-gate').hidden = open; $('#fd-lock').hidden = !open; $('#fd-cloud').hidden = !open || !C;
        $('#fd-cloud').classList.toggle('on', !!user);
        const cloudLabel = user ? 'حساب العيادة: متصل' : 'تسجيل الدخول إلى قاعدة بيانات العيادة';
        $('#fd-cloud').setAttribute('aria-label', cloudLabel); $('#fd-cloud').title = cloudLabel;
        const found = at && cases.find(c => c.id === at.id);
        $('#fd-list').hidden = !open || !!found; $('#fd-case').hidden = !open || !found;
        if (!open) { const input = $('#fd-gate input'); input.value = ''; input.focus(); return; }
        if (found) renderCase(found, at.tab); else renderList();
    }

    // ---- List ----
    function renderList() {
        const line = $('#fd-cloud-line');
        const say = text => { line.hidden = !text; line.innerHTML = text || ''; };
        if (state === 'none') say('قاعدة بيانات العيادة غير متاحة الآن.');
        else if (state === 'signed-out') say('سجّل الدخول بحساب العيادة لعرض الحالات. <button type="button" class="fd-link-btn" data-signin>تسجيل الدخول</button>');
        else if (state === 'loading') say('جارٍ التحميل…');
        else if (state === 'error') say(esc(error));
        else say(DEMO ? 'معاينة بحالات تجريبية: لا يُحفظ شيء.' : '');
        $('#fd-count').textContent = state === 'ready' ? `${cases.length}` : '';
        const raw = $('#fd-search').value.trim(), q = norm(raw), digits = raw.replace(/\D/g, '');
        const found = cases.filter(c => !raw || norm(c.name).includes(q) || (digits.length >= 2 && String(c.code || '').includes(digits)));
        const tests = { all: () => true, none: c => !formsOf(c.id).length, ...Object.fromEntries(Object.keys(CATS).map(k => [k, c => catsOf(c.id).includes(k)])) };
        const shown = ['all', ...Object.keys(CATS).filter(k => cases.some(tests[k])), ...(cases.some(tests.none) ? ['none'] : [])];
        if (!shown.includes(filter)) filter = 'all';
        $('#fd-filters').innerHTML = state !== 'ready' ? '' : shown.map(k => `<button type="button" data-filter="${k}" aria-pressed="${filter === k}">${k === 'all' ? 'الكل' : k === 'none' ? 'بدون تقييم' : esc(CATS[k].name)} <b>${found.filter(tests[k]).length}</b></button>`).join('');
        const list = found.filter(tests[filter]).sort((a, b) => lastDay(b.id).localeCompare(lastDay(a.id)) || String(a.name).localeCompare(String(b.name), 'ar'));
        $('#fd-cases').innerHTML = list.map((c, i) => `<a class="fd-row" href="#case/${encodeURIComponent(c.id)}" style="animation-delay:${Math.min(i, 12) * 25}ms">
            <span class="fd-row-name"><b>${esc(c.name)}</b><small><bdi dir="ltr">${esc(code(c))}</bdi>${lastDay(c.id) ? ` · آخر تقييم ${dt(lastDay(c.id))}` : ''}</small></span>
            <span class="fd-badges">${catsOf(c.id).map(badge).join('')}</span>${icon(I.chevron)}</a>`).join('');
        const empty = $('#fd-empty');
        empty.hidden = state !== 'ready' || list.length > 0;
        empty.textContent = raw ? 'لا توجد حالة بهذا الاسم أو الرقم.' : 'لا توجد حالات بعد. أضف حالة بزر +.';
        renderUnlinked();
    }
    function renderUnlinked() {
        const box = $('#fd-unlinked'), list = unlinked();
        box.hidden = !list.length || state !== 'ready';
        if (box.hidden) return;
        box.innerHTML = `<summary>غير مرتبطة <b>${list.length}</b></summary>
            <p class="fd-note">تقييمات حُفظت على هذا الجهاز ولم تُربط بحالة. اربط كل واحد بحالته بضغطة.</p>
            ${list.map(x => `<div class="fd-un-item"><span><b>${esc(x.details.title)}</b><small>${esc(x.details.child?.name || 'بدون اسم')} · ${dt(x.details.date)}</small></span>
                <button type="button" class="fd-soft" data-attach="${esc(x.id)}">${icon(I.link)}<span>ربط بحالة</span></button>
                <button type="button" class="fd-icon fd-danger" data-unlinked-drop="${esc(x.id)}" aria-label="حذف ${esc(x.details.title)}" title="حذف">${icon(I.trash)}</button></div>`).join('')}`;
    }

    // ---- Case file ----
    function renderCase(c, tab) {
        const forms = formsOf(c.id), cats = catsOf(c.id);
        if (tab !== 'summary' && tab !== 'plan' && !cats.includes(tab)) tab = 'summary';
        const plan = planOf(c.id), activeGoals = plan.goals.filter(g => g.status === 'active').length;
        const shown = tab === 'summary' ? forms : forms.filter(a => catOf(a.form) === tab);
        const meta = [code(c) ? `<bdi dir="ltr">${esc(code(c))}</bdi>` : '', esc(age(c.birth)), esc(genderName(c.gender))].filter(Boolean).join(' · ');
        const stats = tab === 'summary' ? `<div class="fd-stats">
                <div><strong>${forms.length}</strong><span>تقييم</span></div>
                <div><strong>${forms.length ? dt(dayOf(forms[forms.length - 1])) : '—'}</strong><span>أول تقييم</span></div>
                <div><strong>${forms.length ? dt(dayOf(forms[0])) : '—'}</strong><span>آخر تقييم</span></div></div>` : '';
        $('#fd-case').innerHTML = `<div class="fd-case-head">
                <a class="fd-icon" href="#" aria-label="كل الحالات" title="كل الحالات">${icon(I.back)}</a>
                <div class="fd-case-title"><h2 id="fd-case-name">${esc(c.name)}</h2><p>${meta}</p></div>
                <button type="button" class="fd-primary" data-new>${icon(I.plus)}<span>تقييم جديد</span></button>
                <button type="button" class="fd-soft" data-print-file ${forms.length ? '' : 'disabled'}>${icon(I.print)}<span>PDF الملف</span></button>
            </div>
            <nav class="fd-tabs" aria-label="أنواع التقييم">${['summary', 'plan', ...cats].map(k => `<a href="#case/${encodeURIComponent(c.id)}/${k}" aria-current="${tab === k ? 'page' : 'false'}"${k === 'summary' ? '' : ` style="--cat:${k === 'plan' ? '#0f766e' : CATS[k].color}"`}>${k === 'summary' ? 'الملخص' : k === 'plan' ? 'خطة التأهيل' : esc(CATS[k].name)} <b>${k === 'summary' ? forms.length : k === 'plan' ? activeGoals : forms.filter(a => catOf(a.form) === k).length}</b></a>`).join('')}</nav>
            ${stats}
            ${tab === 'plan' ? `<div class="pl">${plans().render(c, forms, plan)}</div>` : `
            ${charts(forms, false, tab === 'summary' ? '' : tab)}
            <div class="fd-timeline">${shown.map(entry).join('') || '<p class="fd-empty">لا توجد تقييمات محفوظة لهذه الحالة بعد. ابدأ بزر «تقييم جديد».</p>'}</div>`}`;
    }
    function entry(a) {
        const cat = catOf(a.form);
        return `<details class="fd-entry" style="--cat:${CATS[cat].color}">
            <summary><span class="fd-date">${dt(dayOf(a))}</span><span class="fd-entry-title"><b>${esc(a.title || FORMS[a.form]?.name || a.form)}</b>${a.examiner ? `<small>${esc(a.examiner)}</small>` : ''}</span>${badge(cat)}${icon(I.chevron)}</summary>
            <div class="fd-entry-body">${sectionsHtml(a)}
                <div class="fd-entry-actions"><button type="button" class="fd-soft" data-print-one="${esc(a.id)}">${icon(I.print)}<span>PDF هذه الجلسة</span></button>
                <button type="button" class="fd-soft fd-danger" data-del="${esc(a.id)}">${icon(I.trash)}<span>حذف</span></button></div>
            </div></details>`;
    }
    const sectionsHtml = a => (a.sections || []).filter(s => s.items?.length).map(s => `<section><h3>${esc(s.title)}</h3><dl>${s.items.map(it => `<div><dt>${esc(it.label)}</dt><dd>${esc(it.value)}</dd></div>`).join('')}</dl></section>`).join('');

    // Hearing tab: each speech-perception test's score over the visits (from the saved «النتائج» section).
    const COLORS = ['#0e7490', '#a14a0a', '#6d4fc2', '#15803d', '#b0174f', '#4b5563', '#2563eb', '#9f1239'];
    // Each form with % results gets its own chart: speech-perception (per test), auditory-checklist and VB-MAPP (per level).
    // A tab shows the charts of its own kind of form; the summary and the PDF show them all.
    const CHARTS = [['speech-perception', 'إدراك الكلام عبر الزيارات'], ['auditory-checklist', 'المهارات السمعية حسب المستوى'], ['vb-mapp', 'VB-MAPP: المعالم حسب المستوى'],
        ['ac-ec', 'العمر اللغوي عبر الزيارات'], ['ssi-4', 'شدة التأتأة SSI-4 عبر الزيارات'], ['oases', 'تأثير التأتأة OASES عبر الزيارات'], ['my-speech', 'أنا وكلامي: أثر التأتأة عبر الزيارات']];
    // SSI-4 saves points («24 من 56»), not %, and lower is better: its graph has its own axis and no 80% line.
    const POINTS = { 'ssi-4': { max: 56, ticks: [0, 14, 28, 42, 56], note: 'الدرجة من 56، الأقل أفضل' },
        'oases': { min: 1, max: 5, ticks: [1, 2, 3, 4, 5], note: 'من 1 إلى 5، الأقل أفضل' },
        'my-speech': { max: 100, ticks: [0, 25, 50, 75, 100], note: 'من 0 إلى 100، الأقل أفضل' },
        // The language battery saves ages («5:4 · بالأشهر: 64»): one line for the child's age, one each for the language age, understanding and expression; no 80% line.
        'ac-ec': { max: 156, ticks: [0, 36, 72, 108, 144], note: 'العمر بالأشهر: عمر الطفل والعمر اللغوي والفهم والتعبير', re: /بالأشهر: (\d+)/ } };
    const charts = (forms, paper = false, cat = '') => CHARTS.filter(([form]) => !cat || FORMS[form].cat === cat).map(([form, title]) => chart(forms, paper, form, title)).join('');
    function chart(forms, paper = false, form = 'speech-perception', title = CHARTS[0][1]) {
        const visits = forms.filter(a => a.form === form).slice().reverse();
        if (!visits.length) return '';
        const series = new Map();
        visits.forEach((a, x) => (a.sections || []).find(s => s.title === 'النتائج')?.items.forEach(it => {
            const m = (POINTS[form]?.re || (POINTS[form] ? /^(\d+(?:\.\d+)?) من/ : /(\d+)%/)).exec(it.value); if (!m) return;
            if (!series.has(it.label)) series.set(it.label, []);
            series.get(it.label).push({ x, y: Number(m[1]) });
        }));
        return lineChart(visits.map(dayOf), [...series], title, paper, 'الاختبار', POINTS[form]);
    }
    // One line per series over dates (x = index into dates), y in % with a dashed 80% line (or in points on its own axis), legend with the latest %, and a hidden table.
    function lineChart(dates, series, title, paper = false, rowHead = 'البند', points = null) {
        if (!dates.length || !series.length) return '';
        const small = !paper && innerWidth < 600, W = small ? 380 : 640, H = small ? 240 : 230, L = 40, R = 16, T = 14, B = 34, n = dates.length;
        const px = x => n === 1 ? (L + W - R) / 2 : L + x * (W - L - R) / (n - 1), max = points?.max || 100, min = points?.min || 0, unit = points ? '' : '%', py = y => T + (max - y) * (H - T - B) / (max - min);
        const grid = (points?.ticks || [0, 25, 50, 100]).map(v => `<line x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}" class="g"/><text x="${L - 8}" y="${py(v) + 4}" class="t" text-anchor="end">${v}${unit}</text>`).join('')
            + (points ? '' : `<line x1="${L}" x2="${W - R}" y1="${py(80)}" y2="${py(80)}" class="g80"/><text x="${L - 8}" y="${py(80) + 4}" class="t t80" text-anchor="end">80%</text>`);
        // Date labels: every one when few, otherwise about six spread evenly.
        const every = Math.max(1, Math.ceil(n / (small ? 4 : 7)));
        const xs = dates.map((d, x) => x % every && x !== n - 1 ? '' : `<text x="${px(x)}" y="${H - 10}" class="t" text-anchor="middle">${esc(String(d).slice(5))}</text>`).join('');
        const color = (s, i) => s[2] || COLORS[i % COLORS.length];
        const lines = series.map((s, i) => { const pts = s[1]; return `<g style="--c:${color(s, i)}">${pts.length > 1 ? `<polyline points="${pts.map(p => `${px(p.x)},${py(p.y)}`).join(' ')}"/>` : ''}${pts.map(p => `<circle cx="${px(p.x)}" cy="${py(p.y)}" r="4.5"/>`).join('')}</g>`; }).join('');
        const legend = series.map((s, i) => `<li style="--c:${color(s, i)}"><span aria-hidden="true"></span>${esc(s[0])} <b>${s[1].length ? s[1][s[1].length - 1].y + unit : '—'}</b></li>`).join('');
        const table = `<table class="sr-only"><caption>${esc(title)}</caption><tr><th>${esc(rowHead)}</th>${dates.map(d => `<th>${esc(d)}</th>`).join('')}</tr>${series.map(([name, pts]) => `<tr><th>${esc(name)}</th>${dates.map((_, x) => `<td>${pts.find(p => p.x === x)?.y ?? '—'}</td>`).join('')}</tr>`).join('')}</table>`;
        return `<figure class="fd-chart"><figcaption>${esc(title)} <small>${points ? points.note : 'الخط المتقطع: <bdi dir="ltr">80%</bdi>'}</small></figcaption>
            <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}: ${n} ${n === 1 ? 'نقطة' : 'نقاط'}" dir="ltr">${grid}${xs}${lines}</svg>
            <ul class="fd-legend">${legend}</ul>${table}</figure>`;
    }

    // ---- PDF (print → Save as PDF) ----
    // The hearing chart goes in the PDF too: every visit up to the newest session printed.
    function printChart(c, list) {
        if (!list.some(a => CHARTS.some(([form]) => a.form === form))) return '';
        const last = list.map(dayOf).sort().pop();
        return charts(formsOf(c.id).filter(a => dayOf(a) <= last), true);
    }
    function printPlan(c) {
        $('#fd-print').innerHTML = `<div class="rp"><header><img src="assets/logo-128.webp" alt=""><div><h1>${esc(c.name)}</h1><p>خطة التأهيل · SLP. AhmadGhanem</p></div></header>
            <table class="kv">${[['الاسم', c.name], ['الرقم', code(c)], ['العمر', age(c.birth)], ['التاريخ', new Date().toISOString().slice(0, 10)]].filter(r => r[1]).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
            ${plans().report(c, planOf(c.id))}</div>`;
        const title = document.title; document.title = `${c.name} - خطة التأهيل`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = $('#fd-print img'); img && !img.complete ? (img.onload = img.onerror = () => window.print()) : window.print();
    }
    function print(c, list) {
        const meta = [['الاسم', c.name], ['الرقم', code(c)], ['العمر', age(c.birth)], ['الجنس', genderName(c.gender)]].filter(r => r[1]);
        $('#fd-print').innerHTML = `<div class="rp"><header><img src="assets/logo-128.webp" alt=""><div><h1>${esc(c.name)}</h1><p>ملف الحالة · SLP. AhmadGhanem</p></div></header>
            <table class="kv">${meta.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
            ${printChart(c, list)}
            ${list.map(a => `<article><h2>${esc(a.title || a.form)} <small>${dt(dayOf(a))}${a.examiner ? ` · ${esc(a.examiner)}` : ''}</small></h2>${sectionsHtml(a)}</article>`).join('')}</div>`;
        const title = document.title; document.title = `${c.name} - ${list.length === 1 ? (list[0].title || '') + ' ' + dayOf(list[0]) : 'ملف الحالة'}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = $('#fd-print img'); img && !img.complete ? (img.onload = img.onerror = () => window.print()) : window.print();
    }

    // ---- Dialogs ----
    const dialog = $('#fd-dialog');
    function openDialog(html) { dialog.innerHTML = html; dialog.showModal(); dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close()); }
    // Case history first; then the tests it suggests (decided 2026-12-21), then a search box, group buttons and one list.
    // Suggested: the examiner's «التقييمات المقترحة» in the latest case history, plus signs in its answers (stuttering,
    // hearing loss or a hearing device, hearing not tested, hoarse voice, late first sentence or lost skills), kept to
    // the tests that fit the age (OASES and «أنا وكلامي» from 7, the language battery and VB-MAPP to 12:11).
    const GROUP_KEY = 'speech-dashboard-new-group';
    const PLAN_CAT = { 'السمع': 'hearing', 'اللغة': 'language', 'الطلاقة': 'fluency', 'الصوت': 'voice', 'التواصل الاجتماعي': 'asd', 'النطق': 'speech', 'الإدراك': 'aphasia' };
    const AGES = { 'oases': [84, Infinity], 'my-speech': [84, Infinity], 'ac-ec': [0, 155], 'vb-mapp': [0, 155] };
    const monthsOld = birth => { if (!birth) return null; const b = new Date(birth), n = new Date(); return (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0); };
    function suggested(c, history) {
        const items = (history?.sections || []).flatMap(s => s.items || []), val = label => String(items.find(i => i.label === label)?.value || '');
        const yes = label => val(label).startsWith('نعم'), num = label => parseFloat(val(label).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))) || 0;
        const why = {}, add = (cat, reason) => { if (!why[cat]) why[cat] = reason; };
        val('التقييمات المقترحة').split(/[،,]\s*/).forEach(x => { if (PLAN_CAT[x.trim()]) add(PLAN_CAT[x.trim()], 'اقترحه الفاحص في تاريخ الحالة'); });
        if (yes('تأتأة')) add('fluency', 'تأتأة في تاريخ الحالة');
        if (val('السمع') === 'ضعف سمع') add('hearing', 'ضعف سمع في تاريخ الحالة');
        else if (yes('سماعة أو زرعة')) add('hearing', 'سماعة أو زرعة');
        else if (val('السمع') === 'لم يُفحص') add('hearing', 'السمع لم يُفحص');
        if (yes('بحة صوت')) add('voice', 'بحة صوت في تاريخ الحالة');
        if (num('أول جملة من كلمتين') > 24) add('language', 'أول جملة بعد 24 شهراً');
        if (yes('فقد كلاماً أو مهارات كانت عنده')) add('language', 'فقد كلاماً أو مهارات');
        const m = monthsOld(c.birth), fits = id => { const r = AGES[id]; return !r || m == null || (m >= r[0] && m <= r[1]); };
        return Object.entries(FORMS).filter(([id, f]) => why[f.cat] && f.cat !== 'history' && fits(id)).map(([id, f]) => [id, f, why[f.cat]]);
    }
    function newAssessment(c) {
        const done = formsOf(c.id), last = id => done.find(a => a.form === id), href = (id, f) => `${f.url}${f.withCase ? `?case=${encodeURIComponent(c.id)}` : ''}`;
        const groups = Object.keys(CATS).filter(k => k !== 'history' && Object.values(FORMS).some(f => f.cat === k));
        const here = decodeURIComponent(location.hash.split('/')[2] || ''), saved = localStorage.getItem(GROUP_KEY); let group = groups.includes(here) ? here : groups.includes(saved) ? saved : 'all', query = '';
        const when = id => { const a = last(id); return a ? `آخر مرة: <bdi dir="ltr">${esc(dayOf(a))}</bdi>` : 'لم يُجرَ بعد'; };
        const ch = FORMS['case-history'], history = last('case-history');
        // Not yet done first, then the oldest.
        const sugg = suggested(c, history).sort((x, y) => (last(x[0]) ? dayOf(last(x[0])) : '').localeCompare(last(y[0]) ? dayOf(last(y[0])) : ''));
        const choice = ([id, f], reason) => `<a class="fd-choice" href="${href(id, f)}" style="--cat:${CATS[f.cat].color}"><span class="fd-dot" aria-hidden="true"></span><span class="fd-ch-text"><b>${esc(f.name)}</b><small>${esc(reason || f.about || '')}</small></span><em class="${last(id) ? '' : 'new'}">${when(id)}</em></a>`;
        const suggBox = sugg.length ? `<section class="fd-sugg" aria-labelledby="fd-sugg-t"><h3 id="fd-sugg-t">مقترح من تاريخ الحالة</h3><div class="fd-choices">${sugg.map(([id, f, why]) => choice([id, f], why)).join('')}</div></section>`
            : `<p class="fd-sugg-none">${history ? 'لا اختبارات مقترحة في تاريخ الحالة: اختر من القائمة.' : 'املأ تاريخ الحالة لتظهر هنا الاختبارات المقترحة.'}</p>`;
        openDialog(`<h2 id="fd-dialog-title">تقييم جديد · ${esc(c.name)}</h2>
            <a class="fd-first${history ? ' done' : ''}" href="${href('case-history', ch)}" style="--cat:${CATS.history.color}"><span class="fd-step">1</span><span><b>${esc(ch.name)}</b><small>${history ? `${when('case-history')} · افتحها للتحديث` : 'ابدأ بها قبل أي اختبار'}</small></span>${icon(I.arrow || '<path d="M15 6l-6 6 6 6"/>')}</a>
            <div class="fd-step-row"><span class="fd-step">2</span><b>الاختبارات</b></div>
            ${suggBox}
            <input id="fd-test-search" type="search" autocomplete="off" dir="auto" placeholder="ابحث عن اختبار" aria-label="ابحث عن اختبار">
            <div class="fd-gchips" role="group" aria-label="مجموعات الاختبارات">${['all', ...groups].map(k => `<button type="button" data-group="${k}" aria-pressed="${k === group}">${k === 'all' ? 'الكل' : esc(CATS[k].name)}</button>`).join('')}</div>
            <div class="fd-choices" id="fd-g-panel" aria-live="polite"></div>
            <footer><button type="button" class="fd-soft" data-close>إغلاق</button></footer>`);
        // Open with nothing highlighted: focus the title, not the case history link.
        const title = dialog.querySelector('#fd-dialog-title'); title.tabIndex = -1; title.focus();
        const panel = dialog.querySelector('#fd-g-panel'), chips = [...dialog.querySelectorAll('[data-group]')], norm = s => String(s).replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').toLowerCase();
        const showList = () => {
            chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === group)));
            const q = norm(query.trim()), skip = new Set(group === 'all' && !q ? sugg.map(x => x[0]) : []);
            const rows = Object.entries(FORMS).filter(([id, f]) => f.cat !== 'history' && !skip.has(id) && (group === 'all' || f.cat === group) && (!q || norm(f.name + ' ' + (f.about || '') + ' ' + CATS[f.cat].name).includes(q)))
                .sort((x, y) => groups.indexOf(x[1].cat) - groups.indexOf(y[1].cat));
            panel.innerHTML = rows.map(r => choice(r)).join('') || `<p class="fd-sugg-none">${q ? 'لا يوجد اختبار بهذا الاسم.' : 'كل اختبارات هذه المجموعة في المقترح أعلاه.'}</p>`;
        };
        chips.forEach(b => b.onclick = () => { group = b.dataset.group; try { localStorage.setItem(GROUP_KEY, group); } catch { /* private mode */ } showList(); });
        dialog.querySelector('#fd-test-search').oninput = e => { query = e.target.value; showList(); };
        showList();
    }
    function addCase() {
        openDialog(`<h2 id="fd-dialog-title">إضافة حالة</h2><form class="fd-form">
            <label for="fd-new-name">الاسم الكامل</label><input id="fd-new-name" maxlength="60" autocomplete="off" dir="auto" aria-required="true">
            <span class="fd-label" id="fd-g-label">الجنس</span><div class="fd-seg" role="group" aria-labelledby="fd-g-label">${[['male', 'ذكر'], ['female', 'أنثى']].map(([v, n]) => `<button type="button" data-gender="${v}" aria-pressed="false">${n}</button>`).join('')}</div>
            <label for="fd-new-birth">تاريخ الميلاد <small>(اختياري)</small></label><input id="fd-new-birth" type="date" max="${new Date().toISOString().slice(0, 10)}">
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary">إضافة</button><button type="button" class="fd-soft" data-close>إلغاء</button></footer></form>`);
        const form = dialog.querySelector('form'), err = form.querySelector('.fd-error'); let gender = '';
        const fail = text => { err.textContent = text; err.hidden = false; };
        form.querySelectorAll('[data-gender]').forEach(b => b.onclick = () => { gender = b.dataset.gender; form.querySelectorAll('[data-gender]').forEach(o => o.setAttribute('aria-pressed', String(o === b))); });
        form.querySelector('input').focus();
        form.onsubmit = async event => {
            event.preventDefault();
            const name = form.querySelector('#fd-new-name').value.normalize('NFKC').replace(/\s+/g, ' ').trim(), birth = form.querySelector('#fd-new-birth').value;
            if (!name) return fail('اكتب اسم الحالة.');
            if (!gender) return fail('اختر ذكر أو أنثى.');
            const before = new Set(cases.map(x => x.id)), submit = form.querySelector('[type=submit]'); submit.disabled = true;
            try {
                const made = await C.createChild({ name, gender, birth: birth || undefined });
                if (before.has(made.id)) { submit.disabled = false; return fail(`يوجد حالة بهذا الاسم: ${made.name} (${code(made)}). افتحها من القائمة.`); }
                dialog.close(); await refresh(); location.hash = `#case/${encodeURIComponent(made.id)}`;
            } catch (e) { submit.disabled = false; fail(C.explain?.(e) || 'تعذّرت الإضافة.'); }
        };
    }
    // A searchable case picker used by «ربط بحالة» and «دمج حالتين».
    function picker(id, label, onPick, hint = '') {
        return { html: `<label for="${id}">${label}</label><input id="${id}" type="search" autocomplete="off" placeholder="ابحث بالاسم أو الرقم" value="${esc(hint)}"><div class="fd-pick" id="${id}-list"></div>`,
            wire() {
                const input = dialog.querySelector(`#${id}`), list = dialog.querySelector(`#${id}-list`);
                const draw = () => {
                    const raw = input.value.trim(), q = norm(raw), digits = raw.replace(/\D/g, '');
                    const hits = cases.filter(c => !raw || norm(c.name).includes(q) || (digits.length >= 2 && String(c.code || '').includes(digits))).slice(0, 6);
                    list.innerHTML = hits.map(c => `<button type="button" data-pick="${esc(c.id)}"><b>${esc(c.name)}</b><small><bdi dir="ltr">${esc(code(c))}</bdi> · ${formsOf(c.id).length} تقييم</small></button>`).join('') || '<p class="fd-note">لا توجد نتيجة.</p>';
                    list.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { list.querySelectorAll('[data-pick]').forEach(o => o.classList.toggle('on', o === b)); onPick(cases.find(c => c.id === b.dataset.pick)); });
                };
                input.oninput = draw; draw();
            } };
    }
    function attach(item) {
        let chosen = null;
        const p = picker('fd-attach', 'الحالة', c => { chosen = c; dialog.querySelector('[type=submit]').disabled = false; }, item.details.child?.name || '');
        openDialog(`<h2 id="fd-dialog-title">ربط «${esc(item.details.title)}»</h2><form class="fd-form">
            <p class="fd-note">محفوظ باسم: ${esc(item.details.child?.name || 'بدون اسم')} · ${dt(item.details.date)}</p>${p.html}
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary" disabled>ربط</button><button type="button" class="fd-soft" data-close>إلغاء</button></footer></form>`);
        p.wire();
        dialog.querySelector('form').onsubmit = async event => {
            event.preventDefault(); if (!chosen) return;
            const submit = dialog.querySelector('[type=submit]'); submit.disabled = true;
            try {
                await C.saveAssessment({ ...item.details, child: { id: chosen.id, name: chosen.name } });
                dropUnlinked(item.id); dialog.close(); await refresh();
            } catch (e) { submit.disabled = false; const err = dialog.querySelector('.fd-error'); err.textContent = C.explain?.(e) || 'تعذّر الربط.'; err.hidden = false; }
        };
    }
    function mergeDialog() {
        let keep = null, drop = null;
        const a = picker('fd-keep', 'الحالة التي تبقى', c => { keep = c; summary(); }), b = picker('fd-drop', 'الحالة المكررة (تُدمج ثم تُحذف)', c => { drop = c; summary(); });
        openDialog(`<h2 id="fd-dialog-title">دمج حالتين</h2><form class="fd-form fd-merge">${a.html}${b.html}
            <div class="fd-merge-sum" aria-live="polite"></div><p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary fd-danger-fill" disabled>دمج</button><button type="button" class="fd-soft" data-close>إلغاء</button></footer></form>`);
        a.wire(); b.wire();
        const box = dialog.querySelector('.fd-merge-sum'), submit = dialog.querySelector('[type=submit]');
        async function summary() {
            submit.disabled = true;
            if (!keep || !drop) { box.innerHTML = ''; return; }
            if (keep.id === drop.id) { box.innerHTML = '<p class="fd-error">اختر حالتين مختلفتين.</p>'; return; }
            box.innerHTML = '<p class="fd-note">جارٍ العد…</p>';
            const recs = await (DEMO ? Promise.resolve([]) : C.records(drop.id).catch(() => []));
            box.innerHTML = `<p><b>${esc(drop.name)}</b> <bdi dir="ltr">${esc(code(drop))}</bdi> ← <b>${esc(keep.name)}</b> <bdi dir="ltr">${esc(code(keep))}</bdi></p>
                <ul><li>${formsOf(drop.id).length} تقييم تنتقل إلى ${esc(keep.name)}.</li><li>${recs.length} سجل تقدّم من التطبيقات ينتقل معها، ويبقى رقم ${esc(keep.name)}.</li>
                <li>رقم <bdi dir="ltr">${esc(code(drop))}</bdi> يتوقف، ومعه دخول الأهل به.</li></ul>`;
            submit.disabled = false;
        }
        dialog.querySelector('form').onsubmit = async event => {
            event.preventDefault(); if (!keep || !drop || keep.id === drop.id) return;
            submit.disabled = true; submit.textContent = 'جارٍ الدمج…';
            try { await (DEMO ? demoMerge(keep, drop) : merge(keep, drop)); dialog.close(); await refresh(); location.hash = `#case/${encodeURIComponent(keep.id)}`; }
            catch (e) { submit.disabled = false; submit.textContent = 'دمج'; const err = dialog.querySelector('.fd-error'); err.textContent = C.explain?.(e) || 'تعذّر الدمج.'; err.hidden = false; }
        };
    }
    // Moves the duplicate's assessments and app progress to the case that stays, then deletes the duplicate.
    async function merge(keep, drop) {
        const { store, db } = await C.load(), now = new Date().toISOString();
        for (const a of assess.get(drop.id) || []) {
            const { id, ...data } = a;
            // Two rehab plans become one: the duplicate's goals and sessions join the plan that stays.
            if (id === PLAN_ID) { const mine = planOf(keep.id), theirs = a.plan || { goals: [], sessions: [] }; mine.goals.push(...theirs.goals); mine.sessions.push(...theirs.sessions); data.plan = mine; data.sections = plans().sections(mine); }
            await store.setDoc(store.doc(db, 'children', keep.id, 'assessments', id), data);
        }
        for (const r of (await store.getDocs(store.collection(db, 'children', drop.id, 'records'))).docs) {
            const target = store.doc(db, 'children', keep.id, 'records', r.id), old = await store.getDoc(target), value = r.data();
            // The same app on the same device for both cases: keep the newer progress.
            if (!old.exists() || String(old.data().updated || '') < String(value.updated || '')) await store.setDoc(target, value);
        }
        await C.setApps(keep.id, [...new Set([...(keep.apps || []), ...(drop.apps || [])])]);
        await store.setDoc(store.doc(db, 'children', keep.id), { updated: now, ...(!keep.birth && drop.birth ? { birth: drop.birth } : {}), ...(!keep.gender && drop.gender ? { gender: drop.gender } : {}) }, { merge: true });
        await C.removeChild(drop.id);
    }

    // ---- Taps ----
    document.addEventListener('click', event => {
        const t = event.target;
        if (t.closest('[data-signin]')) { C.signIn().catch(() => {}); return; }
        const f = t.closest('[data-filter]'); if (f) { filter = f.dataset.filter; renderList(); return; }
        const at = where(), c = at && cases.find(x => x.id === at.id);
        if (t.closest('[data-new]') && c) return newAssessment(c);
        if (c && t.closest('.pl, [data-print-plan]')) {
            const plan = planOf(c.id), save = () => savePlan(c, plan), fail = e => alert(C.explain?.(e) || 'تعذّر الحفظ.');
            const goal = attr => { const b = t.closest(`[${attr}]`); return b && plan.goals.find(g => g.id === b.getAttribute(attr)); };
            if (t.closest('[data-print-plan]')) return printPlan(c);
            if (t.closest('[data-session-new]')) return plans().sessionDialog(plan, save);
            if (t.closest('[data-goal-new]')) return plans().goalDialog(plan, save);
            const add = t.closest('[data-goal-add]');
            if (add) { const s = plans().suggestions(formsOf(c.id), plan)[Number(add.dataset.goalAdd)]; if (s) { plan.goals.push({ id: plans().uid(), text: s.text, source: s.source, added: new Date().toISOString().slice(0, 10), status: 'active' }); save().catch(fail); } return; }
            let g;
            if ((g = goal('data-goal-met'))) { g.status = 'met'; g.metOn = new Date().toISOString().slice(0, 10); g.reopened = false; return save().catch(fail); }
            if ((g = goal('data-goal-reopen'))) { g.status = 'active'; g.reopened = true; delete g.metOn; return save().catch(fail); }
            if ((g = goal('data-goal-pause'))) { g.status = g.status === 'paused' ? 'active' : 'paused'; return save().catch(fail); }
            const two = (b, run) => { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.title = 'اضغط مرة ثانية للحذف'; setTimeout(() => b.isConnected && b.classList.remove('armed'), 4000); return; } run(); };
            const gd = t.closest('[data-goal-del]');
            if (gd) return two(gd, () => { plan.goals = plan.goals.filter(x => x.id !== gd.dataset.goalDel); plan.sessions.forEach(s => { delete s.scores?.[gd.dataset.goalDel]; }); save().catch(fail); });
            const sd = t.closest('[data-session-del]');
            if (sd) return two(sd, () => { plan.sessions = plan.sessions.filter(x => x.id !== sd.dataset.sessionDel); save().catch(fail); });
        }
        if (t.closest('[data-print-file]') && c) return print(c, formsOf(c.id).slice().reverse());
        const one = t.closest('[data-print-one]'); if (one && c) return print(c, formsOf(c.id).filter(a => a.id === one.dataset.printOne));
        const del = t.closest('[data-del]');
        if (del && c) {
            // Two taps: the first asks, the second deletes.
            if (!del.classList.contains('armed')) { del.classList.add('armed'); del.querySelector('span').textContent = 'اضغط مرة ثانية للحذف'; setTimeout(() => { if (del.isConnected) { del.classList.remove('armed'); del.querySelector('span').textContent = 'حذف'; } }, 4000); return; }
            del.disabled = true; C.removeAssessment(c.id, del.dataset.del).then(refresh).catch(e => alert(C.explain?.(e) || 'تعذّر الحذف.'));
            return;
        }
        const att = t.closest('[data-attach]'); if (att) return attach(unlinked().find(x => x.id === att.dataset.attach));
        const ud = t.closest('[data-unlinked-drop]');
        if (ud) {
            if (!ud.classList.contains('armed')) { ud.classList.add('armed'); ud.title = 'اضغط مرة ثانية للحذف'; setTimeout(() => ud.classList.remove('armed'), 4000); return; }
            dropUnlinked(ud.dataset.unlinkedDrop); renderUnlinked();
        }
    });
    document.addEventListener('DOMContentLoaded', () => {
        $('#fd-gate form').onsubmit = event => {
            event.preventDefault();
            const input = $('#fd-gate input'), ok = input.value.trim() === PASSWORD;
            $('#fd-gate-error').hidden = ok;
            if (ok) setOpen(true); else { input.value = ''; input.focus(); }
        };
        $('#fd-lock').onclick = () => setOpen(false);
        $('#fd-cloud').onclick = async () => {
            if (!user) return C.signIn().catch(() => {});
            openDialog(`<h2 id="fd-dialog-title">حساب العيادة</h2><p>متصل: <bdi dir="ltr">${esc(user.email || '')}</bdi></p>
                <footer><button type="button" class="fd-soft" data-signout>تسجيل الخروج</button><button type="button" class="fd-primary" data-close>تم</button></footer>`);
            dialog.querySelector('[data-signout]').onclick = async () => { await C.signOut?.(); dialog.close(); };
        };
        $('#fd-add').onclick = addCase;
        $('#fd-merge').onclick = mergeDialog;
        $('#fd-search').oninput = renderList;
        addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
        // The hearing chart is drawn narrower on phones: redraw when the width crosses that size.
        matchMedia('(max-width: 599px)').addEventListener('change', () => { if (where()?.tab === 'hearing') route(); });
        dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
        if (!C) { state = 'none'; route(); return; }
        C.onUser(u => { user = u; if (u) refresh(); else { cases = []; assess = new Map(); state = 'signed-out'; route(); } });
        route();
    });

    // ---- Sample cases for the preview (file or ?demo): kept in memory only ----
    function demoCloud() {
        const today = new Date(), day = n => { const d = new Date(today); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
        const sp = (d, rows) => ({ form: 'speech-perception', title: 'إدراك الكلام (تقييم غير رسمي)', date: d, examiner: 'SLP. AhmadGhanem', saved: d + 'T10:00:00Z',
            sections: [{ title: 'معلومات الجلسة', items: [{ label: 'الجلسة', value: 'شهر 3' }, { label: 'الأذن', value: 'اليمنى' }, { label: 'الجهاز', value: 'زرعة' }] },
                { title: 'النتائج', items: rows.map(([l, p]) => ({ label: l, value: `${p}% · تفاصيل` })) },
                { title: 'الخطوة التالية', items: rows.map(([l, p]) => ({ label: l, value: p >= 80 ? '80% أو أكثر: إذا تكرر في الزيارة القادمة انتقل لاختبار أصعب.' : 'أعد الاختبار نفسه في الزيارة القادمة.' })) }] });
        const hist = d => ({ form: 'case-history', title: 'تاريخ الحالة', date: d, examiner: 'SLP. AhmadGhanem', saved: d + 'T09:00:00Z',
            sections: [{ title: 'معلومات عامة', items: [{ label: 'سبب المراجعة', value: 'تأخر كلام بعد زراعة القوقعة' }, { label: 'اللغة في البيت', value: 'العربية' }] },
                { title: 'الصحة', items: [{ label: 'السمع', value: 'ضعف سمع' }, { label: 'سماعة أو زرعة', value: 'نعم' }] },
                { title: 'خلاصة الفاحص', items: [{ label: 'التقييمات المقترحة', value: 'السمع، اللغة' }] }] });
        let n = 0; const id = () => 'x' + (++n);
        const kids = [
            { id: 'd1', name: 'ليان سليمان', code: '482913', birth: '2020-05-14', gender: 'female', apps: [] },
            { id: 'd2', name: 'عمر بركات', code: '731206', birth: '1991-02-02', gender: 'male', apps: [] },
            { id: 'd3', name: 'كريم عباس', code: '155480', birth: '2022-09-30', gender: 'male', apps: [] },
            { id: 'd4', name: 'جود فارس', code: '318077', birth: '2023-03-11', gender: 'female', apps: [] },
            { id: 'd5', name: 'ليان سلمان', code: '640271', birth: '2020-05-14', gender: 'female', apps: [] }
        ];
        const store = { d1: [hist(day(120)), sp(day(90), [['أصوات لنج', 75], ['كلمات بمقطع واحد (يكرر)', 40], ['جمل بالهدوء', 52]]), sp(day(45), [['أصوات لنج', 92], ['كلمات بمقطع واحد (يكرر)', 64], ['جمل بالهدوء', 78]]), sp(day(3), [['أصوات لنج', 100], ['كلمات بمقطع واحد (يكرر)', 84], ['جمل بالهدوء', 90]])],
            d2: [sp(day(10), [['أصوات لنج', 92], ['كلمات بمقطع واحد (يكرر)', 80], ['جمل بالهدوء', 93], ['أسئلة عن السمع اليومي', 72]])], d3: [hist(day(30))], d4: [], d5: [sp(day(200), [['أصوات لنج', 58], ['نمط المقاطع بالصور', 63]])] };
        const ac = (d, pcts) => ({ form: 'auditory-checklist', title: 'المهارات السمعية', date: d, examiner: 'SLP. AhmadGhanem', saved: d + 'T11:00:00Z',
            sections: [{ title: 'النتائج', items: [['الانتباه للصوت والكشف عنه', pcts[0]], ['مكان الصوت ومسافته', pcts[1]], ['التمييز: نفس الصوت أو مختلف', pcts[2]], ['التعرّف: يختار ما سمعه من بين خيارات', pcts[3]], ['الفهم بالسمع', pcts[4]]].map(([l, p]) => ({ label: l, value: `${p}% · تفاصيل` })) },
                { title: 'الأهداف المقترحة', items: [{ label: 'هدف 1', value: 'يتعرف على كلمات بنفس الطول تختلف في الحروف. (التعرّف: يختار ما سمعه من بين خيارات)' }] }] });
        store.d1.push(ac(day(100), [80, 63, 40, 20, 7]), ac(day(5), [100, 88, 80, 58, 36]));
        // Two VB-MAPP visits for جود, in the same shape the VB-MAPP app sends (assets/cloud-link.js there).
        const vb = (d, n, lv, tot, goals) => ({ form: 'vb-mapp', title: 'VB-MAPP', date: d, examiner: 'SLP. AhmadGhanem', saved: d + 'T12:00:00Z',
            sections: [{ title: 'معلومات التقييم', items: [{ label: 'رقم التقييم', value: String(n) }] },
                { title: 'النتائج', items: [['المستوى 1 (0–18 شهراً)', lv[0], 45], ['المستوى 2 (18–30 شهراً)', lv[1], 55], ['المستوى 3 (30–48 شهراً)', lv[2], 65]].map(([label, sc, max]) => ({ label, value: `${Math.round(sc / max * 100)}% · ${sc}/${max}` })) },
                { title: 'الدرجات الكلية', items: [{ label: 'المعالم', value: `${tot[0]}/170` }, { label: 'العوائق (الأقل أفضل)', value: `${tot[1]}/96` }] },
                { title: 'الأهداف المقترحة', items: goals.map((value, i) => ({ label: `هدف ${i + 1}`, value })) }] });
        store.d4.push(vb(day(150), 1, [24, 6, 0], [30, 31], ['يطلب 5 أشياء مختلفة دون مساعدة.', 'يسمّي 10 أشياء مألوفة.']),
            vb(day(20), 2, [36, 19, 4], [59, 22], ['يطلب 10 أشياء مختلفة دون مساعدة.', 'يقلد 8 حركات في أثناء اللعب.']));
        // Three SSI-4 visits for عمر, in the shape the SSI-4 form sends.
        const ssi = (d, f, du, ph, sev, pc) => ({ form: 'ssi-4', title: 'شدة التأتأة SSI-4', date: d, examiner: 'SLP. AhmadGhanem', saved: d + 'T13:00:00Z',
            sections: [{ title: 'النتائج', items: [['المجموع', `${f + du + ph} من 56`], ['التكرار', `${f} من 18`], ['المدة', `${du} من 18`], ['المظاهر المصاحبة', `${ph} من 20`], ['الشدة', sev], ['المئين', pc]].map(([label, value]) => ({ label, value })) }] });
        store.d2.push(ssi(day(120), 15, 10, 9, 'شديدة', '78–88'), ssi(day(60), 13, 10, 7, 'متوسطة', '61–77'), ssi(day(4), 11, 8, 5, 'خفيفة', '24–40'));
        const oa = (d, all, rows) => ({ form: 'oases', title: 'تأثير التأتأة OASES-A', date: d, examiner: 'SLP. AhmadGhanem', saved: d + 'T13:30:00Z',
            sections: [{ title: 'النتائج', items: [['التأثير العام', all], ['معلومات عامة', rows[0]], ['ردود الفعل', rows[1]], ['التواصل اليومي', rows[2]], ['جودة الحياة', rows[3]]].map(([label, v]) => ({ label, value: `${v.toFixed(2)} من 5` })) }] });
        store.d2.push(oa(day(118), 3.22, [3.2, 3.55, 3.07, 2.8]), oa(day(58), 2.7, [2.8, 2.9, 2.6, 2.3]));
        const me = (d, v) => ({ form: 'my-speech', title: 'أنا وكلامي', date: d, examiner: 'SLP. AhmadGhanem', saved: d + 'T14:00:00Z', sections: [{ title: 'النتائج', items: ['المؤشر العام', 'مشاعري', 'ما أفعله', 'المواقف', 'حياتي وثقتي'].map((label, i) => ({ label, value: `${v[i]} من 100` })) }] });
        store.d2.push(me(day(117), [68, 75, 70, 65, 60]), me(day(57), [56, 60, 60, 55, 50]));
        // Two language battery visits for كريم, in the shape the battery sends (assets/battery-cloud.js in ac-ec).
        const ym = m => `${Math.floor(m / 12)}:${m % 12} · بالأشهر: ${m}`;
        const lang = (d, age, acM, ecM, acRaw, ecRaw) => ({ form: 'ac-ec', title: 'بطارية اللغة العربية', date: d, examiner: '', saved: d + 'T15:00:00Z',
            sections: [{ title: 'النتائج', items: [{ label: 'العمر الزمني', value: ym(age) }, { label: 'العمر اللغوي', value: `${ym(Math.round((acM + ecM) / 2))} · أقل بـ ${age - Math.round((acM + ecM) / 2)} شهراً` }, { label: 'الفهم', value: `${ym(acM)} · أقل بـ ${age - acM} شهراً` }, { label: 'التعبير', value: `${ym(ecM)} · أقل بـ ${age - ecM} شهراً` }] },
                { title: 'الاختبارات', items: [{ label: 'المفردات', value: `${acRaw + 40}% من البنود المتوقعة للعمر · الدرجة الخام ${acRaw} من 60` }, { label: 'الصرف', value: `${ecRaw + 30}% من البنود المتوقعة للعمر · الدرجة الخام ${ecRaw} من 50` }] },
                { title: 'ملاحظات', items: [{ label: 'الصرف', value: 'الأضعف: المفرد والمثنى والجمع 40%' }] }] });
        store.d3.push(lang(day(160), 45, 27, 21, 27, 22), lang(day(12), 50, 39, 33, 34, 29));
        // A sample rehab plan for ليان: three goals, eight weekly sessions.
        const g = ['يميز بين صوتين من البيئة مختلفين جداً.', 'يتعرف على كلمات تختلف في عدد المقاطع من مجموعة صور.', 'ينفذ أمراً بسيطاً مألوفاً بالسمع فقط.'];
        const marks = [[40, 20, null], [60, 20, null], [60, 40, null], [80, 40, 20], [80, 60, 20], [100, 60, 40], [null, 60, 40], [null, 80, 60]];
        store.d1.push({ id: 'rehab-plan', form: 'rehab-plan', title: 'خطة التأهيل', date: day(2), plan: {
            goals: g.map((text, i) => ({ id: 'g' + i, text, source: i === 2 ? 'هدف خاص' : 'المهارات السمعية', added: day(60), status: 'active' })),
            sessions: marks.map((row, w) => ({ id: 's' + w, date: day(58 - w * 7), source: 'clinic', activity: ['طبل وجرس', 'صور الحيوانات', 'أوامر اللعب'][w % 3], scores: Object.fromEntries(row.map((v, i) => ['g' + i, v]).filter(x => x[1] != null)) })) } });
        Object.values(store).forEach(list => list.forEach(a => { a.id = id(); }));
        demoUnlinked = [{ id: 'u1', kept: today.toISOString(), details: sp(day(1), [['أصوات لنج', 83], ['تعرّف الكلمات بالصور', 58]]) }];
        demoUnlinked[0].details.child = { name: 'كريم عباس' };
        const listeners = [];
        return {
            demo: true,
            onUser(fn) { listeners.push(fn); setTimeout(() => fn({ email: 'demo' }), 0); },
            signIn: async () => {}, signOut: async () => {},
            children: async () => kids.map(k => ({ ...k })), assessments: async cid => (store[cid] || []).map(a => ({ ...a })),
            normalizeName: s => String(s || '').normalize('NFKC').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase(),
            formatCode: c => String(c).replace(/^(\d{3})(\d{3})$/, '$1-$2'),
            explain: e => String(e?.message || e),
            async createChild({ name, gender, birth }) {
                const same = kids.find(k => this.normalizeName(k.name) === this.normalizeName(name)); if (same) return same;
                const k = { id: 'n' + Date.now(), name, gender, birth, code: String(100000 + Math.floor(Math.random() * 899999)), apps: [] }; kids.push(k); store[k.id] = []; return k;
            },
            async saveAssessment(d) { const a = { ...d, id: id(), saved: new Date().toISOString() }; delete a.child; (store[d.child.id] ||= []).push(a); return { assessmentId: a.id }; },
            async removeAssessment(cid, aid) { store[cid] = (store[cid] || []).filter(a => a.id !== aid); },
            savePlan(cid, doc) { store[cid] = (store[cid] || []).filter(a => a.form !== 'rehab-plan'); store[cid].push({ ...doc, id: 'rehab-plan' }); },
            merge(keep, drop) { store[keep.id].push(...(store[drop.id] || [])); delete store[drop.id]; kids.splice(kids.findIndex(k => k.id === drop.id), 1); }
        };
    }
    async function demoMerge(keep, drop) { C.merge(keep, drop); }
})();
