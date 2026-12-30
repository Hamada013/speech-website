/* «أنا وكلامي»: our own questionnaire about living with stuttering (questions.js). Case → age version → the client answers one statement
   per screen → a closing screen → the therapist opens the results with 013: graphs, what to work on, strengths, PDF, and saving
   under the case in the clinic cloud (form 'my-speech'). With ?demo (or from a file) it uses sample cases and saves nothing. */
(() => {
    'use strict';
    const Q = window.MY_SPEECH, S = window.MySpeechScore, $ = s => document.querySelector(s);
    const KEY = { lang: 'ssi4-lang', setup: 'my-speech-setup', run: 'my-speech-run', history: 'my-speech-history', examiner: 'speech-perception-examiner', unlinked: 'speech-forms-unlinked' };
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let lang = get(KEY.lang, 'ar');
    const T = (ar, en) => lang === 'ar' ? ar : en, t = item => item[lang] ?? item.ar, ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
    const icon = d => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const BACK = '<path d="M9 18l6-6-6-6"/>';
    const FORMS = Object.entries(Q.forms).map(([id, f]) => ({ id, ar: f.ar, en: f.en }));
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
    let charts = window.MySpeechCharts({ T, esc });
    const area = i => T(...Q.areas[i]), form = () => Q.forms[run.form], said = v => v == null ? '—' : v < 0 ? T('لا ينطبق', 'N/A') : T(...Q.scale[form().scale][v]);

    // ---- Cases (same list as the forms dashboard) ----
    const SAMPLE = [{ id: 'd1', name: 'كريم عباس', code: '155480', birth: '2022-03-30', demo: true }, { id: 'd2', name: 'عمر بركات', code: '731206', birth: '1991-02-02', demo: true }, { id: 'd3', name: 'ليان سليمان', code: '482913', birth: '2017-05-14', demo: true }];
    const cloud = { state: 'idle', list: [] };
    let wanted = new URLSearchParams(location.search).get('case');
    function loadCases() {
        if (cloud.state !== 'idle') return;
        if (DEMO || !window.SpeechCloud) { Object.assign(cloud, { state: 'ready', list: SAMPLE, demo: true }); pickWanted(); return renderCases(); }
        cloud.state = 'loading';
        window.SpeechCloud.onUser(async user => {
            if (!user) { cloud.state = 'signed-out'; return renderCases(); }
            try { cloud.list = await window.SpeechCloud.children(); cloud.state = 'ready'; pickWanted(); }
            catch (error) { cloud.state = 'error'; cloud.error = window.SpeechCloud.explain?.(error) || String(error); }
            renderCases();
        });
    }
    function pickWanted() {
        const found = wanted && cloud.list.find(c => c.id === wanted); wanted = null;
        history.replaceState(null, '', location.pathname + (DEMO ? '?demo' : '') + location.hash);
        if (found) chooseCase(found);
    }
    const ageOf = birth => { if (!birth) return null; const b = new Date(birth), n = new Date(); return n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0); };
    const ageText = y => y == null ? '' : lang === 'ar' ? `${y} ${y >= 3 && y <= 10 ? 'سنوات' : 'سنة'}` : `${y} y`;
    const fmtCode = code => String(code || '').replace(/\D/g, '').replace(/^(\d{3})(\d{3})$/, '$1-$2');
    const norm = s => (window.SpeechCloud?.normalizeName || (x => String(x).trim().toLowerCase()))(s);
    // A case that is not on the reports page yet: it is added there when the result is first saved (decided 2026-12-18).
    const caseKey = () => run.case.id || 'new:' + run.case.name;
    function newCaseForm(name) {
        const list = $('#case-list'); $('#cloud-note').hidden = true; let gender = '';
        list.innerHTML = `<form class="new-case" id="new-case"><label for="nc-name">${T('اسم الحالة', 'Name')}</label><input id="nc-name" value="${esc(name)}" maxlength="60" autocomplete="off" dir="auto" required>
            <label for="nc-birth">${T('تاريخ الميلاد', 'Date of birth')} <small>${T('(اختياري)', '(optional)')}</small></label><input id="nc-birth" type="date" max="${new Date().toISOString().slice(0, 10)}">
            <div class="chips" role="group" aria-label="${T('الجنس (اختياري)', 'Gender (optional)')}">${[['male', 'ذكر', 'Male'], ['female', 'أنثى', 'Female']].map(([v, ar, en]) => `<button type="button" class="chip" data-g="${v}" aria-pressed="false">${T(ar, en)}</button>`).join('')}</div>
            <p class="muted">${T('تُضاف الحالة إلى التقارير عند حفظ النتيجة. إن كان الاسم مكتوباً بشكل مختلف عن حالة قديمة، ادمجهما لاحقاً من لوحة النماذج.', 'The case is added to the reports when the result is saved. If the name is spelled differently from an older case, merge them later on the forms dashboard.')}</p>
            <div class="nc-acts"><button type="submit" class="start">${T('متابعة', 'Continue')}</button><button type="button" class="chip" id="nc-cancel">${T('إلغاء', 'Cancel')}</button></div></form>`;
        list.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { gender = gender === b.dataset.g ? '' : b.dataset.g; list.querySelectorAll('[data-g]').forEach(o => { o.classList.toggle('on', o.dataset.g === gender); o.setAttribute('aria-pressed', String(o.dataset.g === gender)); }); });
        $('#nc-cancel').onclick = renderCases; $('#nc-name').focus();
        $('#new-case').onsubmit = e => { e.preventDefault(); const n = $('#nc-name').value.normalize('NFKC').replace(/\s+/g, ' ').trim(); if (!n) return; chooseCase({ id: null, name: n, birth: $('#nc-birth').value || null, gender: gender || null, fresh: true }); };
    }
    function renderCases() {
        const note = $('#cloud-note'), list = $('#case-list'); note.hidden = true; list.innerHTML = '';
        const fresh = () => { const q = ($('#case-search').value || '').trim(); list.insertAdjacentHTML('beforeend', `<button type="button" class="case-row new" id="case-new"><b>+ ${T('حالة جديدة', 'New case')}</b><small>${q ? `${T('باسم', 'named')} «${esc(q)}»` : T('بلا تاريخ حالة بعد', 'No case history yet')}</small></button>`); $('#case-new').onclick = () => newCaseForm(q); };
        if (cloud.state === 'loading') { list.innerHTML = `<p class="muted pad">${T('جارٍ التحميل…', 'Loading…')}</p>`; return; }
        if (cloud.state === 'signed-out') {
            note.hidden = false;
            note.innerHTML = `${T('سجّل الدخول بحساب العيادة لعرض الحالات.', 'Sign in with the clinic account to see the cases.')} <button type="button" class="chip" id="sign-in">${T('تسجيل الدخول', 'Sign in')}</button>`;
            $('#sign-in').onclick = () => window.SpeechCloud.signIn().catch(() => {}); return fresh();
        }
        if (cloud.state === 'error') { note.hidden = false; note.textContent = cloud.error; return; }
        if (cloud.demo) { note.hidden = false; note.textContent = T('معاينة بحالات تجريبية.', 'Preview with sample cases.'); }
        const q = norm($('#case-search').value || ''), digits = q.replace(/\D/g, '');
        const rows = cloud.list.filter(c => !q || norm(c.name).includes(q) || (digits && String(c.code || '').includes(digits))).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
        list.innerHTML = rows.map(c => `<button type="button" class="case-row" data-id="${esc(c.id)}"><b>${esc(c.name)}</b><small>${ltr(fmtCode(c.code))}${c.birth ? ' · ' + ageText(ageOf(c.birth)) : ''}</small></button>`).join('')
            || `<p class="muted pad">${T('لا توجد حالة بهذا الاسم. أضفها من لوحة النماذج (+).', 'No case with this name. Add it on the forms dashboard (+).')}</p>`;
        list.querySelectorAll('.case-row').forEach(row => row.onclick = () => chooseCase(cloud.list.find(c => c.id === row.dataset.id)));
        fresh();
    }

    // ---- Setup ----
    const setup = { form: 'adult', ...get(KEY.setup, {}) };
    function chooseCase(c) {
        setup.case = c ? { id: c.id, name: c.name, code: c.code || null, birth: c.birth || null, gender: c.gender || null, ...(c.demo ? { demo: true } : {}), ...(c.fresh ? { fresh: true } : {}) } : null;
        const y = c && ageOf(c.birth); if (y != null) setup.form = y < 13 ? 'child' : y < 18 ? 'teen' : 'adult';
        put(KEY.setup, setup); renderSetup();
    }
    function chips(id, items, key) {
        const box = $('#' + id);
        box.innerHTML = items.map(x => `<button type="button" class="chip${setup[key] === x.id ? ' on' : ''}" aria-pressed="${setup[key] === x.id}" data-v="${x.id}">${esc(t(x))}</button>`).join('');
        box.querySelectorAll('button').forEach(b => b.onclick = () => { setup[key] = b.dataset.v; put(KEY.setup, setup); renderSetup(); $(`#${id} [data-v="${b.dataset.v}"]`).focus(); });
    }
    function renderSetup() {
        const chosen = $('#case-chosen'), c = setup.case, y = c && ageOf(c.birth);
        $('.setup-body').classList.toggle('has-case', !!c); chosen.hidden = !c; $('#case-pick').hidden = !!c;
        if (c) {
            chosen.innerHTML = `<div class="who"><span class="av">${esc(c.name.trim()[0] || '')}</span><div><b>${esc(c.name)}</b><small>${c.fresh ? T('حالة جديدة · تُضاف عند الحفظ', 'New case · added when saved') : ltr(fmtCode(c.code))}${y != null ? ' · ' + ageText(y) : ''}</small></div></div><button type="button" class="chip" id="case-change">${T('تغيير', 'Change')}</button>`;
            $('#case-change').onclick = () => chooseCase(null);
        } else renderCases();
        chips('f-form', FORMS, 'form');
        const young = y != null && y < 7; $('#age-warn').hidden = !young; if (young) $('#age-warn').textContent = T('الاستبيان من عمر 7 سنوات.', 'The questionnaire starts at age 7.');
        $('#plan-note').textContent = `${Q.forms[setup.form].items.flat().length} ${T('سؤالاً، نحو 5 دقائق', 'questions, about 5 minutes')}`;
        $('#start').disabled = !c || young;
    }

    // ---- The client answers, one statement per screen ----
    let run = get(KEY.run, null), cur = 0, open = false;
    const save = () => put(KEY.run, run), total = () => S.total(run);
    const places = () => form().items.flatMap((list, a) => list.map((_, i) => [a, i]));
    const firstEmpty = () => { const i = places().findIndex(([a, n]) => run.answers[a][n] == null); return i; };
    // Filled bars grow with the answer, so a child who reads slowly can still tell the choices apart.
    const meter = (n, of) => `<svg viewBox="0 0 62 56" aria-hidden="true">${Array.from({ length: of - 1 }, (_, i) => { const w = 62 / (of - 1) - 5, h = 16 + 40 * i / Math.max(1, of - 2); return `<rect class="${i < n ? 'f' : ''}" x="${(lang === 'ar' ? of - 2 - i : i) * (w + 5) + 2.5}" y="${56 - h}" width="${w}" height="${h}" rx="5"/>`; }).join('')}</svg>`;
    function renderAsk(focus) {
        const all = places(), [a, i] = all[cur], q = form().items[a][i], v = run.answers[a][i], scale = Q.scale[form().scale];
        $('[data-view=ask]').innerHTML = `<div class="ask-bar"><button class="tool" type="button" data-go="home" aria-label="${T('خروج', 'Leave')}">${icon('<path d="M7 7l10 10M17 7L7 17"/>')}</button><div class="line" role="progressbar" aria-label="${T('التقدم', 'Progress')}" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${cur}"><i style="inline-size:${cur / all.length * 100}%"></i></div><b>${ltr(`${cur + 1}/${all.length}`)}</b></div>
            <div class="ask"><div><p class="when">${T(...form().when)}</p><h1 tabindex="-1">${esc(T(q[0], q[1]))}</h1></div>
            <div class="opts" style="--n:${scale.length}">${scale.map((s, n) => `<button type="button" data-a="${n}" class="${v === n ? 'on' : ''}" aria-pressed="${v === n}">${meter(n, scale.length)}<span>${T(...s)}</span></button>`).join('')}</div></div>
            <div class="ask-foot">${cur ? `<button type="button" class="chip" data-act="prev">${T('السؤال السابق', 'Previous question')}</button>` : ''}<button type="button" class="chip${v === -1 ? ' on' : ''}" aria-pressed="${v === -1}" data-a="-1">${T('لا ينطبق عليّ', 'Does not apply to me')}</button></div>`;
        if (focus) $('.ask h1').focus({ preventScroll: true });
    }
    let moving = 0;
    function answer(v) {
        if (moving) return;   // a second quick tap must not answer the next question
        const [a, i] = places()[cur]; run.answers[a][i] = v; save(); renderAsk();
        moving = setTimeout(() => { moving = 0; if (location.hash !== '#ask') return; if (cur < places().length - 1) { cur++; return renderAsk(true); } const left = firstEmpty(); if (left >= 0) { cur = left; return renderAsk(true); } go('thanks'); }, 320);
    }
    function renderThanks() {
        $('[data-view=thanks]').innerHTML = `<div class="thanks"><img src="assets/logo.svg" alt=""><h1 tabindex="-1">${T('شكراً لك!', 'Thank you!')}</h1><p>${T('انتهت الأسئلة. أعد الجهاز إلى المعالج.', 'That was the last question. Please give the device back.')}</p><form><input id="pin" type="password" inputmode="numeric" autocomplete="off" placeholder="${T('رمز المعالج', 'Therapist code')}" aria-label="${T('رمز المعالج', 'Therapist code')}"><button type="submit" class="start">${T('النتيجة', 'Results')}</button></form><p class="err" role="alert"></p></div>`;
        $('.thanks form').onsubmit = e => { e.preventDefault(); if ($('#pin').value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)) === '013') { open = true; go('results'); } else { $('.err').textContent = T('الرمز غير صحيح.', 'Wrong code.'); $('#pin').select(); } };
        $('.thanks h1').focus();
    }

    // ---- Earlier visits with the same form: this device, the clinic cloud, or the preview sample ----
    let past = { id: null, list: [] };
    const DEMO_PAST = { d2: [{ started: 'x1', form: 'adult', date: '2026-06-12', score: 68, areas: [75, 70, 65, 60] }, { started: 'x2', form: 'adult', date: '2026-09-15', score: 56, areas: [60, 60, 55, 50] }], d3: [{ started: 'x3', form: 'child', date: '2026-08-20', score: 59, areas: [63, 50, 75, 50] }] };
    const num = text => { const m = /^\s*(\d+(?:\.\d+)?)/.exec(text || ''); return m ? +m[1] : null; };
    async function loadPast(id) {
        if (past.id === id || !window.SpeechCloud) return;
        past = { id, list: [] };
        try {
            if (!(await window.SpeechCloud.user())) { past.id = null; return; }
            past.list = (await window.SpeechCloud.assessments(id)).filter(a => a.form === 'my-speech').map(a => {
                const item = (title, label) => (a.sections || []).find(s => s.title === title)?.items.find(i => i.label === label)?.value;
                return { cloudId: a.id, date: a.date || '', started: '', form: FORMS.find(f => f.ar === item('معلومات التقييم', 'النسخة'))?.id, score: num(item('النتائج', 'المؤشر العام')), areas: Q.areas.map(s => num(item('النتائج', s[0]))) };
            }).filter(v => v.score != null);
            if (location.hash === '#results') renderResults();
        } catch { past.id = null; /* offline: this device's visits still show */ }
    }
    function visitsBefore() {
        const local = (get(KEY.history, {})[caseKey()] || []).filter(v => v.started < run.started), ids = new Set([run.cloudId, ...local.map(v => v.cloudId)].filter(Boolean));
        const other = run.case.demo ? DEMO_PAST[caseKey()] || [] : past.id === run.case.id ? past.list.filter(v => !ids.has(v.cloudId) && v.date <= run.date) : [];
        return [...local, ...other].filter(v => v.form === run.form).sort((a, b) => a.date.localeCompare(b.date) || a.started.localeCompare(b.started));
    }
    const visit = r => ({ started: run.started, cloudId: run.cloudId, form: run.form, date: run.date, score: r.score, areas: r.areas.map(s => s.score) });
    function remember(r) {
        if (!r.done) return; const all = get(KEY.history, {}), list = (all[caseKey()] || []).filter(v => v.started !== run.started);
        all[caseKey()] = [...list, visit(r)]; put(KEY.history, all);
    }

    // ---- Results (therapist) ----
    const warnText = r => { const m = r.areas.map((a, i) => a.score == null ? area(i) : '').filter(Boolean); return m.length ? `${T('لا نتيجة بعد، يلزم نصف الأسئلة على الأقل في', 'No result yet, at least half the questions are needed in')}: ${m.join(T('، ', ', '))}` : r.n < r.of ? `${r.of - r.n} ${T('لم تدخل في الحساب (لا تنطبق أو بلا إجابة).', 'left out of the index (not applicable or unanswered).')}` : ''; };
    const NONORM = () => T('المؤشر يتابع تغيّر الشخص نفسه عبر الوقت. ليس اختباراً معيارياً، ولا يحدد شدة التأتأة.', 'The index follows this person over time. It is not a normed test and does not rate stuttering severity.');
    // Items with the most impact (3–4 of 4) to work on, and the strengths (0–1) to build on.
    const pick = (r, test) => form().items.flatMap((list, a) => list.map((q, i) => ({ q, v: run.answers[a][i], p: r.points[a][i] }))).filter(x => x.p != null && test(x));
    function lists(r) {
        const work = pick(r, x => x.p >= 3).sort((a, b) => b.p - a.p), good = pick(r, x => x.p <= 1).sort((a, b) => (b.q[2] === 'r') - (a.q[2] === 'r') || a.p - b.p).slice(0, 8);
        const box = (title, list, none, cls = '') => `<section class="qs ${cls}"><h2>${title}</h2>${list.length ? `<ul>${list.map(x => `<li><span>${esc(T(x.q[0], x.q[1]))}</span><b>${said(x.v)}</b></li>`).join('')}</ul>` : `<p>${none}</p>`}</section>`;
        return `<div class="lists">${box(T('للعمل عليها', 'To work on'), work, T('لا إجابات بأثر مرتفع.', 'No high-impact answers.'))}${box(T('نقاط قوة', 'Strengths'), good, T('لا شيء بعد.', 'None yet.'), 'good')}</div>`;
    }
    function parts(r) { const before = visitsBefore(), prev = before[before.length - 1]; return { prev, areas: charts.areas(r, prev), trend: r.done ? charts.trend([...before, visit(r)]) : '' }; }
    const change = (r, prev) => r.score == null || !prev ? '—' : r.score === prev.score ? T('بلا تغيير', 'No change') : `${Math.abs(r.score - prev.score)} ${r.score < prev.score ? T('أقل', 'lower') : T('أعلى', 'higher')}`;
    function renderResults() {
        const box = $('[data-view=results]'), r = total(), keep = $('.res-body')?.scrollTop || 0, g = parts(r), warn = warnText(r); remember(r);
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-go="home" aria-label="${T('رجوع', 'Back')}">${icon(BACK)}</button><h1>${T('النتيجة', 'Results')}</h1><button type="button" class="chip with-icon" data-act="print">${icon('<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>')}<span>PDF</span></button>
                <button type="button" class="save-btn" data-act="save" ${r.done ? '' : 'disabled'} aria-label="${T('حفظ في التقارير', 'Save to reports')}">${icon('<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>')}<span>${run.cloudId ? T('حفظ التعديل', 'Save changes') : T('حفظ في التقارير', 'Save to reports')}</span></button></div>
            <div class="res-body"><p class="info"><span>${esc(run.case.name)}</span><span>${ltr(run.date)}</span><span>${t(FORMS.find(f => f.id === run.form))}</span></p>
                <p class="res-status" id="res-status" role="status">${esc(run.cloudNote || '')}</p>${warn ? `<p class="warn">${warn}</p>` : ''}
                <section class="head-score"><div class="big-total"><strong>${r.score ?? '—'}</strong><span>${T('من 100', 'of 100')}</span></div><div><b>${T('المؤشر العام', 'Overall index')}</b><span>${T('الأقل أفضل', 'Lower is better')}</span></div><div><b>${change(r, g.prev)}</b><span>${T('عن الزيارة السابقة', 'than last visit')}</span></div></section><p class="nonorm">${NONORM()}</p>
                <div class="charts">${g.areas}${g.trend}</div>${lists(r)}
                <div class="res-notes"><label>${T('الفاحص', 'Examiner')}<input id="r-examiner" value="${esc(run.examiner)}" autocomplete="off"></label><label>${T('ملاحظات', 'Notes')}<textarea id="r-notes" rows="3">${esc(run.notes)}</textarea></label></div></div>`;
        $('.res-body').scrollTop = keep;
        $('#r-examiner').oninput = e => { run.examiner = e.target.value; put(KEY.examiner, run.examiner); save(); };
        $('#r-notes').oninput = e => { run.notes = e.target.value; save(); };
    }

    // ---- PDF: result and graphs, then every answer ----
    function print() {
        const r = total(), g = parts(r), sheet = $('#print-area'), warn = warnText(r), pages = 2;
        const head = (n, sub) => `<header class="fh"><img src="assets/logo.svg" alt=""><div><h1>${T('أنا وكلامي', 'Me and my speech')}</h1><p>${sub}</p></div><aside>${T('اختصاصي الكلام واللغة أحمد غانم', 'SLP. Ahmad Ghanem')}<small>${esc(run.case.name)} · ${ltr(run.date)} · ${n}/${pages}</small></aside></header>`;
        const line = (a, b) => `<div class="ln"><span>${a}</span><b><bdi>${esc(b || '')}</bdi></b></div>`;
        const box = (a, on) => `<span class="cb${on ? ' on' : ''}"><i>${on ? '<svg viewBox="0 0 12 12"><path d="M2 6.5l3 3 5-7"/></svg>' : ''}</i>${a}</span>`;
        const answers = form().items.map((list, a) => `<tr class="ar"><th colspan="2">${area(a)}</th></tr>${list.map((q, i) => `<tr class="${r.points[a][i] >= 3 ? 'p3' : r.points[a][i] != null && r.points[a][i] <= 1 ? 'p0' : ''}"><td>${esc(T(q[0], q[1]))}</td><td>${said(run.answers[a][i])}</td></tr>`).join('')}`).join('');
        sheet.innerHTML = `<div class="sf me" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" lang="${lang}"><section class="pg">${head(1, T('أثر التأتأة كما يراه الشخص نفسه', 'Living with stuttering, in the person\'s own view'))}
            <h2>${T('المعلومات الشخصية', 'Identifying information')}</h2><div class="id"><div>${line(T('الاسم', 'Name'), run.case.name)}${line(T('الرقم', 'Number'), fmtCode(run.case.code))}${line(T('تاريخ التقييم', 'Date'), run.date)}</div><div>${line(T('تاريخ الميلاد', 'Date of birth'), run.case.birth)}${line(T('العمر', 'Age'), ageText(ageOf(run.case.birth)))}${line(T('الفاحص', 'Examiner'), run.examiner)}</div></div>
            <p class="cbs">${box(T('أنثى', 'Female'), run.case.gender === 'female')}${box(T('ذكر', 'Male'), run.case.gender === 'male')}<s></s>${FORMS.map(f => box(t(f), f.id === run.form)).join('')}</p>
            <div class="big"><strong>${r.score ?? '—'}</strong><span><b>${T('المؤشر العام من 100', 'Overall index of 100')}</b><br>${T('الأقل أفضل', 'Lower is better')}${g.prev ? ` · ${T('عن الزيارة السابقة', 'Since last visit')}: ${change(r, g.prev)}` : ''}</span></div>${warn ? `<p class="fw">${warn}</p>` : ''}
            ${g.areas}${g.trend}<p class="nonorm">${NONORM()}</p></section>
            <section class="pg">${head(2, T('الإجابات', 'Answers'))}<table class="qa">${answers}</table>${run.notes ? `<h2>${T('ملاحظات', 'Notes')}</h2><p class="nt">${esc(run.notes)}</p>` : ''}<p class="src">${T('أحمر: أثر مرتفع. أخضر: نقطة قوة.', 'Red: high impact. Green: a strength.')} ${T(...form().when)}.</p></section></div>`;
        const title = document.title; document.title = `${run.case.name} - أنا وكلامي ${run.date}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = sheet.querySelector('img'); img.complete ? window.print() : (img.onload = img.onerror = () => window.print());
    }

    // ---- Save under the case (forms dashboard): always in Arabic, as the dashboard reads these labels back ----
    function sections(r) {
        const I = (label, value) => ({ label, value: String(value) }), f = form(), ar = v => v == null ? '—' : v < 0 ? 'لا ينطبق' : Q.scale[f.scale][v][0];
        const some = test => pick(r, test).map(x => I(x.q[0], ar(x.v)));
        return [{ title: 'معلومات التقييم', items: [I('النسخة', f.ar), I('الأسئلة المحسوبة', `${r.n} من ${r.of}`)] },
            { title: 'النتائج', items: [I('المؤشر العام', `${r.score} من 100`), ...r.areas.map((a, i) => I(Q.areas[i][0], `${a.score} من 100`))] },
            { title: 'للعمل عليها', items: some(x => x.p >= 3) }, { title: 'نقاط قوة', items: some(x => x.p <= 1) },
            ...f.items.map((list, a) => ({ title: `الإجابات: ${Q.areas[a][0]}`, items: list.map((q, i) => I(q[0], ar(run.answers[a][i]))) })),
            { title: 'ملاحظات', items: run.notes ? [I('ملاحظات', run.notes)] : [] }].filter(s => s.items.length);
    }
    async function saveCloud() {
        const me = run, r = total(), say = text => { me.cloudNote = text; if (run === me) save(); const el = $('#res-status'); if (el) el.textContent = text; };
        if (!r.done) return;
        if (DEMO || me.case.demo || !window.SpeechCloud) return say(T('معاينة بحالة تجريبية: لا يُحفظ شيء.', 'Preview with a sample case: nothing is saved.'));
        const button = $('[data-act=save]'); button.disabled = true; say(T('جارٍ الحفظ…', 'Saving…'));
        const details = { form: 'my-speech', title: 'أنا وكلامي', date: me.date, examiner: me.examiner, child: { id: me.case.id, name: me.case.name, birth: me.case.birth || undefined }, sections: sections(r) };
        try {
            if (!(await window.SpeechCloud.user())) await window.SpeechCloud.signIn();
            if (!me.case.id) { const made = await window.SpeechCloud.createChild({ name: me.case.name, birth: me.case.birth || undefined, gender: me.case.gender || undefined }), old = 'new:' + me.case.name, all = get(KEY.history, {}); Object.assign(me.case, { id: made.id, code: made.code }); delete me.case.fresh; if (all[old]) { all[made.id] = [...(all[made.id] || []), ...all[old]]; delete all[old]; put(KEY.history, all); } details.child.id = made.id; if (run === me) save(); }
            me.cloudId = (await window.SpeechCloud.saveAssessment({ ...details, assessmentId: me.cloudId || undefined })).assessmentId;
            say(T('حُفظ في ملف الحالة.', 'Saved to the case file.')); if (location.hash === '#results') renderResults();
        } catch (error) {
            // Kept in the forms dashboard's «غير مرتبطة» box on this device, to attach later.
            const list = get(KEY.unlinked, []).filter(x => x.id !== me.started); list.push({ id: me.started, kept: new Date().toISOString(), details: { ...details, child: { name: me.case.name, birth: me.case.birth || undefined } } }); put(KEY.unlinked, list);
            say(`${window.SpeechCloud.explain?.(error) || T('تعذّر الحفظ.', 'Could not save.')} ${T('حُفظ على هذا الجهاز في «غير مرتبطة» بلوحة النماذج.', 'Kept on this device under «غير مرتبطة» on the forms dashboard.')}`);
        } finally { const b = $('[data-act=save]'); if (b) b.disabled = false; }
    }

    // ---- Screens ----
    const go = view => { const h = view === 'home' ? '' : view; if (location.hash.slice(1) === h) show(); else location.hash = h; };
    function show() {
        let name = location.hash.slice(1) || 'home'; if (!$(`[data-view="${name}"]`) || (['ask', 'thanks', 'results'].includes(name) && !run)) name = 'home';
        if (name === 'results' && !open) name = 'thanks';
        if (run?.case.id && !DEMO) loadPast(run.case.id);
        document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== name; });
        if (name === 'new') { loadCases(); renderSetup(); } else if (name === 'ask') { cur = Math.max(0, firstEmpty()); renderAsk(true); } else if (name === 'thanks') renderThanks(); else if (name === 'results') renderResults();
        $('[data-go="resume"]').classList.toggle('dim', !run); $('#resume-note').textContent = run ? run.case.name : T('لا يوجد', 'None');
    }
    function applyLang() {
        const root = document.documentElement; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.querySelectorAll('[data-ar]').forEach(el => { el.textContent = el.dataset[lang]; });
        document.querySelectorAll('[data-label-ar]').forEach(el => { el.setAttribute('aria-label', el.dataset[lang === 'ar' ? 'labelAr' : 'labelEn']); el.title = el.getAttribute('aria-label'); });
        document.querySelectorAll('[data-ph-ar]').forEach(el => { el.placeholder = el.dataset[lang === 'ar' ? 'phAr' : 'phEn']; el.setAttribute('aria-label', el.placeholder); });
        $('#lang').textContent = lang === 'ar' ? 'EN' : 'ع'; $('#lang').setAttribute('aria-label', lang === 'ar' ? 'English' : 'العربية');
    }
    document.addEventListener('click', event => {
        const el = event.target.closest('button'); if (!el) return; const d = el.dataset;
        if (d.go) return d.go === 'resume' ? run && go(firstEmpty() < 0 ? 'thanks' : 'ask') : go(d.go);
        if (d.a) return answer(+d.a);
        if (d.act === 'prev') { if (moving) return; cur--; return renderAsk(true); }
        if (d.act === 'print') return print();
        if (d.act === 'save') return saveCloud();
    });
    document.addEventListener('DOMContentLoaded', () => {
        if (wanted) history.replaceState(null, '', location.pathname + location.search + '#new');
        applyLang(); show(); addEventListener('hashchange', show);
        $('#lang').onclick = () => { if (run) run.cloudNote = ''; lang = lang === 'ar' ? 'en' : 'ar'; put(KEY.lang, lang); applyLang(); show(); };
        $('#case-search').oninput = renderCases;
        $('#start').onclick = () => { run = { started: new Date().toISOString(), date: new Date().toLocaleDateString('en-CA'), case: setup.case, form: setup.form, answers: Q.forms[setup.form].items.map(l => Array(l.length).fill(null)), notes: '', examiner: get(KEY.examiner, '') }; open = false; save(); go('ask'); };
        $('#open-dashboard').onclick = () => { location.href = '../../dashboard/index.html'; };
        if (window.SpeechCloud && !DEMO) window.SpeechCloud.onUser(user => $('#open-dashboard').classList.toggle('on', !!user));
    });
})();
