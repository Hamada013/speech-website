/* OASES: case → form (S 7–12, T 13–17, A 18+) → the numbers the client circled on the original paper form → impact scores, graphs, PDF,
   and saving under the case in the clinic cloud (form 'oases'). The OASES questions belong to Stuttering Therapy Resources and are not
   in this page. Opened with ?demo (or from a file) it uses sample cases and saves nothing to the cloud. */
(() => {
    'use strict';
    const S = window.OASESScore, $ = s => document.querySelector(s);
    const KEY = { lang: 'ssi4-lang', setup: 'oases-setup', run: 'oases-run', history: 'oases-history', examiner: 'speech-perception-examiner', unlinked: 'speech-forms-unlinked' };
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let lang = get(KEY.lang, 'ar');
    const T = (ar, en) => lang === 'ar' ? ar : en, t = item => item[lang] ?? item.ar, ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
    const icon = d => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const BACK = '<path d="M9 18l6-6-6-6"/>';
    const FORMS = [{ id: 'S', ar: 'طفل 7–12', en: 'Child 7–12' }, { id: 'T', ar: 'يافع 13–17', en: 'Teen 13–17' }, { id: 'A', ar: 'بالغ 18+', en: 'Adult 18+' }];
    const MODES = [{ id: 'items', ar: 'بنداً بنداً', en: 'Item by item' }, { id: 'totals', ar: 'مجاميع الأقسام', en: 'Section totals' }];
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
    let charts = window.OASESCharts({ T, esc });
    const { f2 } = charts, secName = i => T(...charts.SECTIONS[i]), rating = b => b == null ? '—' : T(...charts.RATING[b]);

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
    const setup = { form: 'A', mode: 'items', ...get(KEY.setup, {}) };
    function chooseCase(c) {
        setup.case = c ? { id: c.id, name: c.name, code: c.code || null, birth: c.birth || null, gender: c.gender || null, ...(c.demo ? { demo: true } : {}), ...(c.fresh ? { fresh: true } : {}) } : null;
        const y = c && ageOf(c.birth); if (y != null) setup.form = y < 13 ? 'S' : y < 18 ? 'T' : 'A';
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
        chips('f-form', FORMS, 'form'); chips('f-mode', MODES, 'mode');
        const young = y != null && y < 7; $('#age-warn').hidden = !young; if (young) $('#age-warn').textContent = T('OASES يبدأ من عمر 7 سنوات.', 'OASES starts at age 7.');
        $('#plan-note').innerHTML = `OASES-${setup.form} · ${S.FORMS[setup.form].reduce((a, b) => a + b)} ${T('بنداً', 'items')}`;
        $('#start').disabled = !c || young;
    }

    // ---- Entering the circled numbers ----
    let run = get(KEY.run, null), at = 0, cur = 0;
    const save = () => put(KEY.run, run), total = () => S.total(run);
    const firstEmpty = s => { const i = run.answers[s].indexOf(null); return i < 0 ? 0 : i; };
    const tabs = r => `<nav class="chips sec-tabs" aria-label="${T('الأقسام', 'Sections')}">${r.sections.map((s, i) => `<button type="button" class="chip${i === at ? ' on' : ''}" aria-pressed="${i === at}" data-sec="${i}">${secName(i)} <small>${ltr(run.mode === 'items' ? `${s.size - s.left}/${s.size}` : s.score == null ? '—' : f2(s.score))}</small></button>`).join('')}</nav>`;
    const secNote = s => s.bad ? T('تحقق من الأرقام: النقاط بين عدد البنود وخمسة أضعافه.', 'Check the numbers: points must be between the item count and five times it.') : s.same ? T('كل الإجابات متشابهة: تأكد أن العميل قرأ البنود.', 'All answers are the same: check that the client read the items.') : '';
    function renderEntry() {
        const box = $('[data-view=entry]'), r = total(), s = r.sections[at];
        const row = (v, i) => `<div class="item${i === cur ? ' now' : ''}" data-row="${i}" role="group" aria-label="${T('بند', 'Item')} ${S.label(run.form, at, i)}"><b>${S.label(run.form, at, i)}</b><div>${[1, 2, 3, 4, 5].map(n => `<button type="button" data-a="${n}" data-i="${i}" class="n${v === n ? ' on' : ''}" aria-pressed="${v === n}">${n}</button>`).join('')}<button type="button" data-a="0" data-i="${i}" class="na${v === 0 ? ' on' : ''}" aria-pressed="${v === 0}">${T('لا ينطبق', 'N/A')}</button></div></div>`;
        const body = run.mode === 'items' ? `<div class="items"><div class="cols">${run.answers[at].map(row).join('')}</div></div>`
            : `<div class="items sums">${r.sections.map((x, i) => `<section class="sumrow"><h2>${secName(i)} <small>${x.size} ${T('بنداً', 'items')}</small></h2><label>${T('النقاط', 'Points')}<input type="number" inputmode="numeric" min="0" data-tot="points" data-i="${i}" value="${x.points ?? ''}"></label><label>${T('البنود المجابة', 'Items completed')}<input type="number" inputmode="numeric" min="0" max="${x.size}" data-tot="items" data-i="${i}" value="${x.items ?? ''}"></label><strong>${f2(x.score)}<small>${x.band == null ? '' : rating(x.band)}</small></strong>${x.bad ? `<p class="warn">${secNote(x)}</p>` : ''}</section>`).join('')}</div>`;
        const next = run.mode === 'items' && r.sections.findIndex((x, i) => i !== at && x.left);
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-go="home" aria-label="${T('رجوع', 'Back')}">${icon(BACK)}</button><h1>${esc(run.case.name)}</h1><span class="sum">${f2(run.mode === 'items' ? s.score : r.score)}<small>${run.mode === 'items' ? secName(at) : T('عام', 'Overall')}</small></span></div>
            ${run.mode === 'items' ? tabs(r) : ''}${run.mode === 'items' && secNote(s) ? `<p class="warn inline">${secNote(s)}</p>` : ''}${body}
            <div class="start-row"><span class="muted">${run.mode === 'items' ? s.left ? `${s.left} ${T('بلا إجابة', 'unanswered')}` : T('اكتمل القسم', 'Section complete') : ''}</span>${run.mode === 'items' && !s.left && next >= 0 ? `<button type="button" class="start" data-sec="${next}">${T('القسم التالي', 'Next section')}</button>` : `<button type="button" class="start" data-go="results">${T('النتيجة', 'Results')}</button>`}</div>`;
        box.querySelectorAll('[data-tot]').forEach(input => input.onchange = () => { (run.totals[input.dataset.i] ||= {})[input.dataset.tot] = input.value === '' ? null : Math.max(0, Math.round(+input.value)); save(); const sel = `[data-tot="${document.activeElement?.dataset?.tot}"][data-i="${document.activeElement?.dataset?.i}"]`; renderEntry(); $(sel)?.focus(); });
    }
    function answer(i, v, move) {
        const list = run.answers[at], scroll = $('.items').scrollTop; list[i] = list[i] === v && !move ? null : v; save();
        cur = list[i] == null ? i : Math.min(list.length - 1, i + 1); renderEntry(); $('.items').scrollTop = scroll;
        $(`[data-row="${cur}"]`).scrollIntoView({ block: 'nearest' }); if (!move) $(`[data-i="${i}"][data-a="${v}"]`).focus({ preventScroll: true });
    }

    // ---- Earlier visits with the same form: this device, the clinic cloud, or the preview sample ----
    let past = { id: null, list: [] };
    const DEMO_PAST = { d3: [{ started: 'x1', form: 'S', date: '2026-06-12', score: 3.22, sections: [3.2, 3.55, 3.07, 2.8] }, { started: 'x2', form: 'S', date: '2026-09-15', score: 2.7, sections: [2.8, 2.9, 2.6, 2.3] }], d2: [{ started: 'x3', form: 'A', date: '2026-07-01', score: 3.81, sections: [3.9, 4.1, 3.6, 3.6] }] };
    const num = text => { const m = /^\s*(\d+(?:\.\d+)?)/.exec(text || ''); return m ? +m[1] : null; };
    async function loadPast(id) {
        if (past.id === id || !window.SpeechCloud) return;
        past = { id, list: [] };
        try {
            if (!(await window.SpeechCloud.user())) { past.id = null; return; }
            past.list = (await window.SpeechCloud.assessments(id)).filter(a => a.form === 'oases').map(a => {
                const item = (title, label) => (a.sections || []).find(s => s.title === title)?.items.find(i => i.label === label)?.value;
                return { cloudId: a.id, date: a.date || '', started: '', form: /OASES-([STA])/.exec(item('معلومات التقييم', 'النموذج') || '')?.[1], score: num(item('النتائج', 'التأثير العام')), sections: charts.SECTIONS.map(s => num(item('النتائج', s[0]))) };
            }).filter(v => v.score != null);
            if (location.hash === '#results') renderResults();
        } catch { past.id = null; /* offline: this device's visits still show */ }
    }
    function visitsBefore() {
        const local = (get(KEY.history, {})[caseKey()] || []).filter(v => v.started < run.started), ids = new Set([run.cloudId, ...local.map(v => v.cloudId)].filter(Boolean));
        const other = run.case.demo ? DEMO_PAST[caseKey()] || [] : past.id === run.case.id ? past.list.filter(v => !ids.has(v.cloudId) && v.date <= run.date) : [];
        return [...local, ...other].filter(v => v.form === run.form).sort((a, b) => a.date.localeCompare(b.date) || a.started.localeCompare(b.started));
    }
    const visit = r => ({ started: run.started, cloudId: run.cloudId, form: run.form, date: run.date, score: r.score, sections: r.sections.map(s => s.score) });
    function remember(r) {
        if (!r.done) return; const all = get(KEY.history, {}), list = (all[caseKey()] || []).filter(v => v.started !== run.started);
        all[caseKey()] = [...list, visit(r)]; put(KEY.history, all);
    }

    // ---- Results ----
    const missing = r => r.sections.map((s, i) => s.score == null ? secName(i) : '').filter(Boolean);
    const warnText = r => { const m = missing(r); return m.length ? `${T('لا درجة بعد (يلزم نصف البنود على الأقل)', 'No score yet (at least half the items are needed)')}: ${m.join(T('، ', ', '))}` : r.left ? `${r.left} ${T('بنداً بلا إجابة، ولم تدخل في الحساب.', 'items unanswered and left out of the score.')}` : ''; };
    const high = s => run.mode === 'items' ? run.answers[s].map((v, i) => [v, S.label(run.form, s, i)]).filter(x => x[0] >= 4) : [];
    const counts = () => [1, 2, 3, 4, 5].map(n => run.answers.flat().filter(v => v === n).length);
    function parts(r) {
        const before = visitsBefore(), prev = before[before.length - 1];
        return { scale: charts.scale(r.score, prev?.score), sections: charts.sections(r, prev), spread: run.mode === 'items' ? charts.spread(counts()) : '', trend: r.done ? charts.trend([...before, visit(r)]) : '' };
    }
    function highList() {
        const rows = charts.SECTIONS.map((_, i) => [i, high(i)]).filter(x => x[1].length);
        return rows.length ? `<section class="sw hi"><h2>${T('بنود بتأثير مرتفع (4 و5)', 'High-impact items (4 and 5)')}</h2>${rows.map(([i, list]) => `<div><b>${secName(i)}</b><p dir="ltr">${list.map(([v, name]) => `<span class="v${v}">${name}</span>`).join('')}</p></div>`).join('')}</section>` : '';
    }
    function renderResults() {
        const box = $('[data-view=results]'), r = total(), keep = $('.res-body')?.scrollTop || 0, g = parts(r), warn = warnText(r); remember(r);
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-go="entry" aria-label="${T('رجوع', 'Back')}">${icon(BACK)}</button><h1>${T('النتيجة', 'Results')}</h1><button type="button" class="chip with-icon" data-act="print">${icon('<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>')}<span>PDF</span></button>
                <button type="button" class="save-btn" data-act="save" ${r.done ? '' : 'disabled'} aria-label="${T('حفظ في التقارير', 'Save to reports')}">${icon('<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>')}<span>${run.cloudId ? T('حفظ التعديل', 'Save changes') : T('حفظ في التقارير', 'Save to reports')}</span></button></div>
            <div class="res-body"><p class="info"><span>${esc(run.case.name)}</span><span>${ltr(run.date)}</span><span>${ltr('OASES-' + run.form)}</span><span>${t(FORMS.find(f => f.id === run.form))}</span></p>
                <p class="res-status" id="res-status" role="status">${esc(run.cloudNote || '')}</p>${warn ? `<p class="warn">${warn}</p>` : ''}
                <section class="head-score s${r.band ?? ''}"><div class="big-total"><strong>${f2(r.score)}</strong><span>${T('من 5', 'of 5')}</span></div><div><b>${rating(r.band)}</b><span>${T('التأثير العام', 'Overall impact')}</span></div><div><b>${r.points == null ? '—' : ltr(`${r.points} ÷ ${r.items}`)}</b><span>${T('النقاط ÷ البنود', 'Points ÷ items')}</span></div></section>
                <div class="charts">${g.scale}${g.sections}${g.spread}${g.trend}</div>${highList()}
                <div class="res-notes"><label>${T('الفاحص', 'Examiner')}<input id="r-examiner" value="${esc(run.examiner)}" autocomplete="off"></label><label>${T('ملاحظات', 'Notes')}<textarea id="r-notes" rows="3">${esc(run.notes)}</textarea></label></div></div>`;
        $('.res-body').scrollTop = keep;
        $('#r-examiner').oninput = e => { run.examiner = e.target.value; put(KEY.examiner, run.examiner); save(); };
        $('#r-notes').oninput = e => { run.notes = e.target.value; save(); };
    }

    // ---- PDF: the scoring summary in the order of the paper form, then the graphs and the answers ----
    function print() {
        const r = total(), g = parts(r), area = $('#print-area'), warn = warnText(r), pages = 2;
        const head = (n, sub) => `<header class="fh"><img src="assets/logo.svg" alt=""><div><h1>${T('تأثير التأتأة', 'Impact of stuttering')} · OASES-${run.form}</h1><p>${sub}</p></div><aside>${T('اختصاصي الكلام واللغة أحمد غانم', 'SLP. Ahmad Ghanem')}<small>${esc(run.case.name)} · ${ltr(run.date)} · ${n}/${pages}</small></aside></header>`;
        const line = (a, b) => `<div class="ln"><span>${a}</span><b><bdi>${esc(b || '')}</bdi></b></div>`;
        const box = (a, on) => `<span class="cb${on ? ' on' : ''}"><i>${on ? '<svg viewBox="0 0 12 12"><path d="M2 6.5l3 3 5-7"/></svg>' : ''}</i>${a}</span>`;
        const row = (name, x, cls = '') => `<tr class="${cls}"><th>${name}</th><td>${x.points ?? ''}</td><td>${x.items ?? ''}</td><td class="im">${x.score == null ? '' : f2(x.score)}</td>${charts.RATING.map((q, i) => `<td class="rt${x.band === i ? ' on' : ''}"><span>${T(...q)}</span></td>`).join('')}</tr>`;
        const ranges = S.BANDS.map((b, i) => `<th>${ltr(`${f2(b)}–${i < 4 ? f2(S.BANDS[i + 1] - .01) : '5.00'}`)}</th>`).join('');
        const answers = run.mode !== 'items' ? '' : `<h2>${T('الإجابات حسب رقم البند', 'Answers by item number')}</h2>${run.answers.map((list, s) => `<div class="ans"><b>${secName(s)}</b><p dir="ltr">${list.map((v, i) => `<span class="${v >= 4 ? 'v' + v : ''}"><small>${S.label(run.form, s, i)}</small>${v == null ? '·' : v || 'N/A'}</span>`).join('')}</p></div>`).join('')}`;
        area.innerHTML = `<div class="sf oa" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" lang="${lang}"><section class="pg">${head(1, T('ملخص النتائج', 'Scoring summary'))}
            <h2>${T('المعلومات الشخصية', 'Identifying information')}</h2><div class="id"><div>${line(T('الاسم', 'Name'), run.case.name)}${line(T('الرقم', 'Number'), fmtCode(run.case.code))}${line(T('تاريخ التقييم', 'Date of testing'), run.date)}</div><div>${line(T('تاريخ الميلاد', 'Date of birth'), run.case.birth)}${line(T('العمر', 'Age'), ageText(ageOf(run.case.birth)))}${line(T('الفاحص', 'Examiner'), run.examiner)}</div></div>
            <p class="cbs">${box(T('أنثى', 'Female'), run.case.gender === 'female')}${box(T('ذكر', 'Male'), run.case.gender === 'male')}<s></s>${FORMS.map(f => box(t(f), f.id === run.form)).join('')}</p>
            <h2>${T('درجات التأثير', 'Impact scores')}</h2><table class="oat"><tr><th rowspan="2"></th><th rowspan="2">${T('النقاط', 'Points')}</th><th rowspan="2">${T('البنود', 'Items')}</th><th rowspan="2">${T('الدرجة', 'Score')}</th><th colspan="5">${T('تقدير التأثير', 'Impact rating')}</th></tr><tr class="rg">${ranges}</tr>${r.sections.map((x, i) => row(secName(i), x)).join('')}${row(T('التأثير العام', 'Overall impact'), r, 'all')}</table>
            <p class="how">${T('الدرجة = النقاط ÷ البنود المجابة. من 1 إلى 5، والأعلى تأثير سلبي أكبر.', 'Score = points ÷ items completed, from 1 to 5. Higher means more negative impact.')}</p>${warn ? `<p class="fw">${warn}</p>` : ''}${g.scale}${g.sections}</section>
            <section class="pg">${head(2, T('التقدّم والإجابات', 'Progress and answers'))}${g.trend}${g.spread}${answers}${run.notes ? `<h2>${T('ملاحظات', 'Notes')}</h2><p class="nt">${esc(run.notes)}</p>` : ''}
            <p class="src" dir="ltr">Scored after: Yaruss, J. S., &amp; Quesal, R. W. (2016). Overall Assessment of the Speaker's Experience of Stuttering. Stuttering Therapy Resources. This is the therapist's own report, not the publisher's form.</p></section></div>`;
        const title = document.title; document.title = `${run.case.name} - OASES ${run.date}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = area.querySelector('img'); img.complete ? window.print() : (img.onload = img.onerror = () => window.print());
    }

    // ---- Save under the case (forms dashboard): always in Arabic, as the dashboard reads these labels back ----
    function sections(r) {
        const I = (label, value) => ({ label, value: String(value) }), R = b => charts.RATING[b][0], A = charts.SECTIONS.map(s => s[0]);
        return [{ title: 'معلومات التقييم', items: [I('النموذج', `OASES-${run.form} · ${FORMS.find(f => f.id === run.form).ar}`)] },
            { title: 'النتائج', items: [I('التأثير العام', `${f2(r.score)} من 5`), ...r.sections.map((s, i) => I(A[i], `${f2(s.score)} من 5`))] },
            { title: 'تقدير التأثير', items: [I('التأثير العام', R(r.band)), ...r.sections.map((s, i) => I(A[i], R(s.band)))] },
            { title: 'النقاط ÷ البنود', items: r.sections.map((s, i) => I(A[i], `${s.points} ÷ ${s.items}`)) },
            { title: 'بنود بتأثير مرتفع (4 و5)', items: A.map((name, i) => [name, high(i)]).filter(x => x[1].length).map(([name, list]) => I(name, list.map(x => x[1]).join('، '))) },
            { title: 'الإجابات', items: run.mode === 'items' ? run.answers.map((list, i) => I(A[i], list.map(v => v == null ? '-' : v).join(' '))) : [] },
            { title: 'ملاحظات', items: run.notes ? [I('ملاحظات', run.notes)] : [] }].filter(s => s.items.length);
    }
    async function saveCloud() {
        const me = run, r = total(), say = text => { me.cloudNote = text; if (run === me) save(); const el = $('#res-status'); if (el) el.textContent = text; };
        if (!r.done) return;
        if (DEMO || me.case.demo || !window.SpeechCloud) return say(T('معاينة بحالة تجريبية: لا يُحفظ شيء.', 'Preview with a sample case: nothing is saved.'));
        const button = $('[data-act=save]'); button.disabled = true; say(T('جارٍ الحفظ…', 'Saving…'));
        const details = { form: 'oases', title: `تأثير التأتأة OASES-${me.form}`, date: me.date, examiner: me.examiner, child: { id: me.case.id, name: me.case.name, birth: me.case.birth || undefined }, sections: sections(r) };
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
        let name = location.hash.slice(1) || 'home'; if (!$(`[data-view="${name}"]`) || (['entry', 'results'].includes(name) && !run)) name = 'home';
        if (run?.case.id && !DEMO) loadPast(run.case.id);
        document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== name; });
        if (name === 'new') { loadCases(); renderSetup(); } else if (name === 'entry') { cur = firstEmpty(at); renderEntry(); $('.now')?.scrollIntoView({ block: 'nearest' }); } else if (name === 'results') renderResults();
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
        if (d.go) return d.go === 'resume' ? run && go('entry') : go(d.go);
        if (d.sec) { at = +d.sec; cur = firstEmpty(at); renderEntry(); $('.now').scrollIntoView({ block: 'nearest' }); return $(`.sec-tabs [data-sec="${at}"]`).focus(); }
        if (d.a) return answer(+d.i, +d.a, false);
        if (d.act === 'print') return print();
        if (d.act === 'save') return saveCloud();
    });
    // Keyboard: 1–5 answers the marked item, 0 = does not apply, arrows move.
    addEventListener('keydown', e => {
        if (location.hash !== '#entry' || run?.mode !== 'items' || !$('.item') || e.metaKey || e.ctrlKey || e.altKey) return;
        const n = /^(?:Digit|Numpad)([0-5])$/.exec(e.code);
        if (n) { e.preventDefault(); answer(cur, +n[1], true); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(run.answers[at].length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); document.querySelectorAll('.item').forEach((x, i) => x.classList.toggle('now', i === cur)); $('.now').scrollIntoView({ block: 'nearest' }); }
    });
    document.addEventListener('DOMContentLoaded', () => {
        if (wanted) history.replaceState(null, '', location.pathname + location.search + '#new');
        applyLang(); show(); addEventListener('hashchange', show);
        $('#lang').onclick = () => { if (run) run.cloudNote = ''; lang = lang === 'ar' ? 'en' : 'ar'; put(KEY.lang, lang); applyLang(); show(); };
        $('#case-search').oninput = renderCases;
        $('#start').onclick = () => { run = { started: new Date().toISOString(), date: new Date().toLocaleDateString('en-CA'), case: setup.case, form: setup.form, mode: setup.mode, answers: S.FORMS[setup.form].map(n => Array(n).fill(null)), totals: [{}, {}, {}, {}], notes: '', examiner: get(KEY.examiner, '') }; at = 0; save(); go('entry'); };
        $('#open-dashboard').onclick = () => { location.href = '../../dashboard/index.html'; };
        if (window.SpeechCloud && !DEMO) window.SpeechCloud.onUser(user => $('#open-dashboard').classList.toggle('on', !!user));
    });
})();
