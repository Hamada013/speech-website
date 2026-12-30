/* Case history: case → version (by age) and who answers → the parts, one at a time → review, PDF and cloud save.
   The interview is kept on this device while it is filled (it can be continued), then saved under the case in the
   clinic cloud (form 'case-history'); saving again updates the same record. Children are never created here.
   Opened from a file or with ?demo, it uses sample cases and saves nothing. */
(() => {
    'use strict';
    const D = window.CH_DATA, $ = s => document.querySelector(s);
    const FORM = 'case-history', TITLE = 'تاريخ الحالة';
    const KEY = { lang: 'case-history-lang', run: 'case-history-run', setup: 'case-history-setup', examiner: 'speech-perception-examiner', unlinked: 'speech-forms-unlinked' };
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let lang = get(KEY.lang, 'ar');
    const T = (ar, en) => lang === 'ar' ? ar : en;
    const t = (x, l = lang) => x?.[l] ?? x?.ar ?? '';
    const icon = d => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const I = { back: '<path d="M9 18l6-6-6-6"/>', print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
        cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>' };
    const today = () => new Date().toISOString().slice(0, 10);
    const version = id => D.versions.find(v => v.id === id) || D.versions[0];

    // ---- Cases (same list as the reports page and the forms dashboard) ----
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
    const SAMPLE = [
        { id: 'd1', name: 'ليان سليمان', code: '482913', birth: '2020-05-14', demo: true },
        { id: 'd2', name: 'عمر بركات', code: '731206', birth: '1991-02-02', demo: true },
        { id: 'd6', name: 'رامي ديب', code: '264518', birth: '2010-08-20', demo: true }
    ];
    const cloud = { state: 'idle', list: [] };
    let wanted = new URLSearchParams(location.search).get('case');
    async function loadCases() {
        if (cloud.state !== 'idle') return;
        if (DEMO || !window.SpeechCloud) { cloud.state = 'ready'; cloud.list = SAMPLE; cloud.demo = true; pickWanted(); renderCases(); return; }
        cloud.state = 'loading'; renderCases();
        window.SpeechCloud.onUser(async user => {
            if (!user) { cloud.state = 'signed-out'; renderCases(); return; }
            try { cloud.list = await window.SpeechCloud.children(); cloud.state = 'ready'; pickWanted(); }
            catch (error) { cloud.state = 'error'; cloud.error = window.SpeechCloud.explain?.(error) || String(error); }
            renderCases();
        });
    }
    function pickWanted() {
        if (!wanted) return;
        const found = cloud.list.find(c => c.id === wanted);
        wanted = null; history.replaceState(null, '', location.pathname + location.hash);
        if (found) chooseCase(found);
    }
    const ageOf = birth => { if (!birth) return null; const b = new Date(birth), n = new Date(); let y = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) y--; return y; };
    const ageText = y => y == null ? '' : lang === 'ar' ? `${y} ${y >= 3 && y <= 10 ? 'سنوات' : 'سنة'}` : `${y} y`;
    const fmtCode = code => String(code || '').replace(/\D/g, '').replace(/^(\d{3})(\d{3})$/, '$1-$2');
    const norm = s => (window.SpeechCloud?.normalizeName || (x => String(x).trim().toLowerCase()))(s);
    function renderCases() {
        const note = $('#cloud-note'), list = $('#case-list'); if (!list) return;
        note.hidden = true;
        if (cloud.state === 'loading') { list.innerHTML = `<p class="muted pad">${T('جارٍ التحميل…', 'Loading…')}</p>`; return; }
        if (cloud.state === 'signed-out') {
            note.hidden = false;
            note.innerHTML = `${T('سجّل الدخول بحساب العيادة لعرض الحالات.', 'Sign in with the clinic account to see the cases.')} <button type="button" class="chip" id="sign-in">${T('تسجيل الدخول', 'Sign in')}</button>`;
            $('#sign-in').onclick = () => window.SpeechCloud.signIn().catch(() => {});
            list.innerHTML = ''; return;
        }
        if (cloud.state === 'error') { note.hidden = false; note.textContent = cloud.error; list.innerHTML = ''; return; }
        if (cloud.demo) { note.hidden = false; note.textContent = T('معاينة: حالات تجريبية، لا يُحفظ شيء في السحابة.', 'Preview: sample cases; nothing is saved to the cloud.'); }
        const q = norm($('#case-search').value || ''), digits = q.replace(/\D/g, '');
        const rows = cloud.list.filter(c => !q || norm(c.name).includes(q) || (digits && String(c.code || '').includes(digits))).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
        list.innerHTML = rows.map(c => `<button type="button" class="case-row" role="option" data-id="${esc(c.id)}"><b>${esc(c.name)}</b><small><bdi dir="ltr">${esc(fmtCode(c.code))}</bdi>${c.birth ? ' · ' + ageText(ageOf(c.birth)) : ''}</small></button>`).join('')
            || `<p class="muted pad">${T('لا توجد حالة بهذا الاسم. أضفها من لوحة النماذج (+).', 'No case with this name. Add it on the forms dashboard (+).')}</p>`;
        list.querySelectorAll('.case-row').forEach(row => row.onclick = () => chooseCase(cloud.list.find(c => c.id === row.dataset.id)));
    }

    // ---- Setup ----
    const setup = get(KEY.setup, null) || {};
    setup.informant ??= D.informants[0].ar;
    const saveSetup = () => put(KEY.setup, setup);
    function chooseCase(c) {
        setup.case = c ? { id: c.id, name: c.name, code: c.code, birth: c.birth || null, gender: c.gender || null, ...(c.demo ? { demo: true } : {}) } : null;
        // The version follows the age; the therapist can still change it.
        if (c) { const y = ageOf(c.birth); setup.version = D.versionFor(y); if (y != null && y >= 13) setup.informant = D.informants[3].ar; }
        saveSetup(); renderSetup();
    }
    function renderSetup() {
        if (!$('#f-version')) return;
        const chosen = $('#case-chosen'), pick = $('#case-pick');
        $('.setup-body').classList.toggle('has-case', !!setup.case);
        if (setup.case) {
            const years = ageOf(setup.case.birth);
            chosen.hidden = false; pick.hidden = true;
            chosen.innerHTML = `<div class="who"><span class="av">${esc(setup.case.name.trim()[0] || '')}</span><div><b>${esc(setup.case.name)}</b><small><bdi dir="ltr">${esc(fmtCode(setup.case.code))}</bdi>${years != null ? ' · ' + ageText(years) : ''}</small></div></div>
                <button type="button" class="chip" id="case-change">${T('تغيير', 'Change')}</button>`;
            $('#case-change').onclick = () => chooseCase(null);
        } else { chosen.hidden = true; pick.hidden = false; renderCases(); }
        setup.version ??= 'child';
        $('#f-version').innerHTML = D.versions.map(v => `<button type="button" class="chip${setup.version === v.id ? ' on' : ''}" aria-pressed="${setup.version === v.id}" data-version="${v.id}">${esc(t(v))} <bdi dir="ltr" class="ages">${v.ages}</bdi></button>`).join('');
        const n = version(setup.version).sections.reduce((sum, s) => sum + s.q.length, 0);
        $('#f-version-note').textContent = `${n} ${T('سؤالاً', 'questions')}${setup.case?.birth ? '' : setup.case ? ' · ' + T('لا يوجد تاريخ ميلاد: اختر النسخة.', 'No birth date: choose the version.') : ''}`;
        $('#f-informant').innerHTML = D.informants.map(x => `<button type="button" class="chip${setup.informant === x.ar ? ' on' : ''}" aria-pressed="${setup.informant === x.ar}" data-informant="${esc(x.ar)}">${esc(t(x))}</button>`).join('');
        $('#start').disabled = !setup.case;
    }

    // ---- The interview (kept on this device until saved) ----
    let run = get(KEY.run, null);
    const saveRun = () => put(KEY.run, run);
    function start() {
        if (!setup.case) return;
        run = { started: new Date().toISOString(), date: today(), case: setup.case, version: setup.version, informant: setup.informant, part: 0, answers: {}, examiner: get(KEY.examiner, '') };
        saveRun(); go('form');
    }
    const answered = (q, a = run.answers) => { const v = a[q.id]; return Array.isArray(v) ? v.length > 0 : v != null && v !== ''; };
    const optLabel = (q, ar, l = lang) => t((q.type === 'yn' ? D.yesNo : q.opts).find(o => o.ar === ar) || { ar, en: ar }, l);
    // The answer in words, for the review, the PDF and the cloud.
    function valueText(q, l = lang, a = run.answers) {
        const v = a[q.id]; if (!answered(q, a)) return '';
        const detail = a[q.id + ':d'] ? `: ${a[q.id + ':d']}` : '';
        if (q.type === 'many') return v.map(x => optLabel(q, x, l)).join(l === 'ar' ? '، ' : ', ');
        if (q.type === 'one') return optLabel(q, v, l);
        if (q.type === 'yn') return optLabel(q, v, l) + (v === 'نعم' ? detail : '');
        if (q.type === 'num') return `${v} ${t(q.unit, l)}`;
        return String(v);
    }
    function field(q) {
        const v = run.answers[q.id], id = 'q-' + q.id, label = esc(t(q));
        if (q.type === 'text' || q.type === 'long' || q.type === 'date' || q.type === 'num') {
            const input = q.type === 'long' ? `<textarea id="${id}" rows="2" data-q="${q.id}">${esc(v || '')}</textarea>`
                : `<input id="${id}" data-q="${q.id}" value="${esc(v || '')}" autocomplete="off" ${q.type === 'date' ? 'type="date"' : q.type === 'num' ? 'type="text" inputmode="decimal" class="num-in"' : 'type="text"'}>`;
            return `<div class="q q-${q.type}"><label for="${id}">${label}</label><div class="q-in">${input}${q.type === 'num' ? `<span class="unit">${esc(t(q.unit))}</span>` : ''}</div></div>`;
        }
        const opts = q.type === 'yn' ? D.yesNo : q.opts, on = x => q.type === 'many' ? (v || []).includes(x.ar) : v === x.ar;
        const chips = opts.map(x => `<button type="button" class="chip${on(x) ? ' on' : ''}" aria-pressed="${on(x)}" data-pick="${q.id}" data-v="${esc(x.ar)}">${esc(t(x))}</button>`).join('');
        const detail = q.type === 'yn' && v === 'نعم' ? `<input class="detail" data-q="${q.id}:d" value="${esc(run.answers[q.id + ':d'] || '')}" aria-label="${label}: ${T('التفاصيل', 'details')}" placeholder="${T('التفاصيل (اختياري)', 'Details (optional)')}" autocomplete="off">` : '';
        return `<div class="q q-${q.type}" role="group" aria-labelledby="${id}"><span class="q-label" id="${id}">${label}</span><div class="chips">${chips}</div>${detail}</div>`;
    }
    // Research part: the automatic decision, shown under the consent question, in the review, the PDF and the cloud.
    const RLABEL = { ar: 'نمو طبيعي للبحث', en: 'Typical development, for research' };
    function researchValue(l = lang, a = run.answers) {
        const r = D.typical(a);
        return r.typical ? (l === 'ar' ? 'نعم' : 'Yes') : `${l === 'ar' ? 'لا' : 'No'}: ${r.why.map(x => x[l] || x.ar).join(l === 'ar' ? '، ' : ', ')}`;
    }
    function researchBox() {
        const r = D.typical(run.answers);
        const text = r.include ? T('يُضم هذا الطفل إلى بحث المعايير: تُرسل نتائج بطارية اللغة بلا اسم.', 'This child joins the norms study: language battery results are sent without the name.')
            : !r.typical ? T('لا يُضم إلى البحث: ', 'Not in the study: ') + r.why.map(x => t(x)).join(lang === 'ar' ? '، ' : ', ')
            : r.consent ? '' : T('لا يُضم إلى البحث دون موافقة الأهل.', 'Not in the study without the parents\' agreement.');
        return `<p class="research-note${r.include ? ' in' : ''}" role="status">${esc(text)}</p>`;
    }
    const extraRows = (s, l = lang) => s.research ? [[t(RLABEL, l), researchValue(l)]] : [];
    function renderForm() {
        const box = $('[data-view=form]'); if (!run) return;
        const v = version(run.version), part = v.sections[run.part], last = run.part === v.sections.length - 1;
        const tabs = v.sections.map((s, i) => { const n = s.q.filter(q => answered(q)).length;
            return `<button type="button" class="pt${i === run.part ? ' on' : ''}${n ? ' some' : ''}" data-part="${i}" aria-current="${i === run.part}"><b>${i + 1}</b><span>${esc(t(s))}</span></button>`; }).join('');
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-act="home" aria-label="${T('الرئيسية (يبقى محفوظاً)', 'Home (kept)')}" title="${T('الرئيسية (يبقى محفوظاً)', 'Home (kept)')}">${icon(I.back)}</button>
                <h1>${esc(run.case.name)}</h1><span class="muted count">${esc(t(v))}</span></div>
            <nav class="parts-nav" aria-label="${T('الأقسام', 'Parts')}">${tabs}</nav>
            <div class="check-body"><section class="part-box"><h2>${run.part + 1}. ${esc(t(part))}${part.note ? ` <small>(${esc(t(part.note))})</small>` : ''}</h2>
                <div class="qs${part.id === 'development' ? ' grid' : ''}">${part.q.map(field).join('')}</div>${part.research ? researchBox() : ''}</section></div>
            <div class="start-row"><button type="button" class="chip nav" data-act="prev" ${run.part ? '' : 'disabled'}>${icon(I.back)}<span>${T('السابق', 'Back')}</span></button>
                <button type="button" class="start" data-act="${last ? 'review' : 'next'}">${last ? T('مراجعة وحفظ', 'Review and save') : T('التالي', 'Next')}</button></div>`;
        box.querySelector('.pt.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    // ---- Review ----
    function renderReview() {
        const box = $('[data-view=review]'); if (!run) return;
        const v = version(run.version);
        const parts = v.sections.map(s => { const rows = [...s.q.filter(q => answered(q)).map(q => [t(q), valueText(q)]), ...extraRows(s)];
            return `<section class="rv"><header><h2>${esc(t(s))}</h2><button type="button" class="chip" data-part="${v.sections.indexOf(s)}" data-edit>${T('تعديل', 'Edit')}</button></header>
                ${rows.length ? `<dl>${rows.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>` : `<p class="muted">${T('لا إجابات', 'No answers')}</p>`}</section>`; }).join('');
        const total = v.sections.reduce((n, s) => n + s.q.length, 0), done = v.sections.reduce((n, s) => n + s.q.filter(q => answered(q)).length, 0);
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-act="back-form" aria-label="${T('رجوع إلى الأسئلة', 'Back to the questions')}" title="${T('رجوع إلى الأسئلة', 'Back to the questions')}">${icon(I.back)}</button>
                <h1>${T('مراجعة', 'Review')}</h1><button type="button" class="chip with-icon" data-act="print">${icon(I.print)}<span>PDF</span></button>
                <button type="button" class="save-btn" data-act="save">${icon(I.cloud)}<span>${run.cloudId ? T('حفظ التعديل', 'Save changes') : T('حفظ في التقارير', 'Save to reports')}</span></button></div>
            <div class="check-body review">
                <p class="info"><span>${esc(run.case.name)}</span><span>${esc(t(v))}</span><span><bdi dir="ltr">${esc(run.date)}</bdi></span><span>${esc(optLabelInformant(run.informant))}</span><span>${done}/${total} ${T('مُجاب', 'answered')}</span></p>
                <div class="res-notes"><label>${T('الفاحص', 'Examiner')}<input id="r-examiner" value="${esc(run.examiner)}" autocomplete="off"></label></div>
                ${parts}
                <p class="res-status" id="res-status" role="status">${esc(run.cloudNote || '')}</p>
            </div>`;
        $('#r-examiner').oninput = e => { run.examiner = e.target.value; put(KEY.examiner, run.examiner); saveRun(); };
    }
    const optLabelInformant = (ar, l = lang) => t(D.informants.find(x => x.ar === ar) || { ar, en: ar }, l);

    // ---- PDF: the answered questions only ----
    function report(l) {
        const L = (ar, en) => l === 'ar' ? ar : en, v = version(run.version), y = ageOf(run.case.birth);
        const rows = [[L('الاسم', 'Name'), run.case.name], [L('الرقم', 'Number'), fmtCode(run.case.code)], [L('تاريخ الميلاد', 'Birth date'), run.case.birth], [L('العمر', 'Age'), y == null ? '' : l === 'ar' ? `${y} ${y >= 3 && y <= 10 ? 'سنوات' : 'سنة'}` : `${y} y`],
            [L('تاريخ المقابلة', 'Date'), run.date], [L('من أجاب', 'Informant'), optLabelInformant(run.informant, l)], [L('الفاحص', 'Examiner'), run.examiner]].filter(x => x[1]);
        const parts = v.sections.map(s => { const qs = [...s.q.filter(q => answered(q)).map(q => [t(q, l), valueText(q, l)]), ...extraRows(s, l)]; if (!qs.length) return '';
            return `<section><h2>${esc(t(s, l))}</h2><table>${qs.map(([k, val]) => `<tr><th>${esc(k)}</th><td>${esc(val)}</td></tr>`).join('')}</table></section>`; }).join('');
        return `<div class="rp" dir="${l === 'ar' ? 'rtl' : 'ltr'}" lang="${l}">
            <header><img src="../Hearing/speech-perception/assets/logo.webp" alt=""><div><h1>${L('تاريخ الحالة', 'Case history')} · ${esc(t(v, l))}</h1><p>${L('اختصاصي الكلام واللغة أحمد غانم', 'SLP. Ahmad Ghanem')}</p></div></header>
            <table class="kv">${rows.map(([k, val]) => `<tr><th>${esc(k)}</th><td>${esc(val)}</td></tr>`).join('')}</table>${parts}</div>`;
    }
    function print() {
        const area = $('#print-area'); area.innerHTML = report(lang);
        const title = document.title; document.title = `${run.case.name} - ${T('تاريخ الحالة', 'Case history')} ${run.date}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = area.querySelector('img'), goPrint = () => window.print();
        img && !img.complete ? (img.onload = img.onerror = goPrint) : goPrint();
    }

    // ---- Save under the case (forms dashboard) ----
    function sections() {
        const v = version(run.version);
        return [{ title: 'معلومات المقابلة', items: [{ label: 'النسخة', value: v.ar }, { label: 'من أجاب', value: run.informant }] },
            ...v.sections.map(s => ({ title: s.ar, items: [...s.q.filter(q => answered(q)).map(q => ({ label: q.ar, value: valueText(q, 'ar') })), ...extraRows(s, 'ar').map(([label, value]) => ({ label, value }))] })).filter(s => s.items.length)];
    }
    async function saveCloud() {
        const say = text => { run.cloudNote = text; saveRun(); const s = $('#res-status'); if (s) s.textContent = text; };
        if (run.case.demo || !window.SpeechCloud) return say(T('معاينة بحالة تجريبية: لا يُحفظ شيء.', 'Preview with a sample case: nothing is saved.'));
        const button = $('[data-act=save]'); if (button) button.disabled = true;
        say(T('جارٍ الحفظ…', 'Saving…'));
        const details = { form: FORM, title: TITLE, date: run.date, examiner: run.examiner, child: { id: run.case.id, name: run.case.name, birth: run.case.birth || undefined }, sections: sections() };
        try {
            if (!(await window.SpeechCloud.user())) await window.SpeechCloud.signIn();
            const saved = await window.SpeechCloud.saveAssessment({ ...details, assessmentId: run.cloudId || undefined });
            run.cloudId = saved.assessmentId; say(T('حُفظ في ملف الحالة.', 'Saved to the case file.')); renderReview();
        } catch (error) {
            // Kept on this device in the forms dashboard's «غير مرتبطة» box, to attach later.
            const list = get(KEY.unlinked, []).filter(x => x.id !== run.started);
            list.push({ id: run.started, kept: new Date().toISOString(), details: { ...details, child: { name: run.case.name, birth: run.case.birth || undefined } } }); put(KEY.unlinked, list);
            say(`${window.SpeechCloud.explain?.(error) || T('تعذّر الحفظ.', 'Could not save.')} ${T('حُفظ على هذا الجهاز في «غير مرتبطة» بلوحة النماذج.', 'Kept on this device under «Unlinked» on the forms dashboard.')}`);
        } finally { const b = $('[data-act=save]'); if (b) b.disabled = false; }
    }

    // ---- Screens and language ----
    function show() {
        const known = [...document.querySelectorAll('[data-view]')].map(el => el.dataset.view);
        let name = location.hash.slice(1) || 'home'; if (!known.includes(name)) name = 'home';
        if ((name === 'form' || name === 'review') && !run) { go('home'); return; }
        document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== name; });
        document.scrollingElement.scrollTop = 0;
        if (name === 'new') { loadCases(); renderSetup(); }
        render();
    }
    function render() {
        const name = location.hash.slice(1);
        if (name === 'form') renderForm(); else if (name === 'review') renderReview(); else if (name === 'new') renderSetup();
        resumeNote();
    }
    const go = view => { location.hash = view === 'home' ? '' : view; };
    function applyLang() {
        const root = document.documentElement; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.querySelectorAll('[data-ar]').forEach(el => { el.textContent = el.dataset[lang]; });
        document.querySelectorAll('[data-label-ar]').forEach(el => { el.setAttribute('aria-label', el.dataset[lang === 'ar' ? 'labelAr' : 'labelEn']); el.title = el.getAttribute('aria-label'); });
        document.querySelectorAll('[data-ph-ar]').forEach(el => { el.placeholder = el.dataset[lang === 'ar' ? 'phAr' : 'phEn']; el.setAttribute('aria-label', el.placeholder); });
        const b = $('#lang'); b.textContent = lang === 'ar' ? 'EN' : 'ع'; b.setAttribute('aria-label', lang === 'ar' ? 'English' : 'العربية');
        render();
    }
    function resumeNote() {
        const note = $('#resume-note'), card = $('[data-go="resume"]'); if (!note) return;
        card.classList.toggle('dim', !run); note.textContent = run ? run.case.name : T('لا يوجد', 'None');
    }
    const focusAfter = sel => { const el = document.querySelector(sel); el?.focus({ preventScroll: true }); };

    document.addEventListener('input', event => {
        const key = event.target.dataset?.q; if (!key || !run) return;
        run.answers[key] = event.target.value.trim() ? event.target.value : ''; saveRun();
    });
    document.addEventListener('click', event => {
        const ver = event.target.closest('[data-version]');
        if (ver) { setup.version = ver.dataset.version; saveSetup(); renderSetup(); return focusAfter(`[data-version="${setup.version}"]`); }
        const inf = event.target.closest('[data-informant]');
        if (inf) { setup.informant = inf.dataset.informant; saveSetup(); renderSetup(); return focusAfter(`[data-informant="${CSS.escape(setup.informant)}"]`); }
        const pick = event.target.closest('[data-pick]');
        if (pick && run) {
            const id = pick.dataset.pick, val = pick.dataset.v, q = version(run.version).sections.flatMap(s => s.q).find(x => x.id === id);
            if (q.type === 'many') {
                const list = new Set(run.answers[id] || []), none = ['لا شيء', 'لا أثر'];
                if (list.has(val)) list.delete(val); else { if (none.includes(val)) list.clear(); else none.forEach(n => list.delete(n)); list.add(val); }
                run.answers[id] = [...list];
            } else run.answers[id] = run.answers[id] === val ? '' : val;
            saveRun(); renderForm(); return focusAfter(`[data-pick="${id}"][data-v="${CSS.escape(val)}"]`);
        }
        const part = event.target.closest('[data-part]');
        if (part && run) { run.part = Number(part.dataset.part); saveRun(); if (part.dataset.edit != null) go('form'); else { renderForm(); $('.check-body')?.scrollTo(0, 0); } return; }
        const act = event.target.closest('[data-act]')?.dataset.act; if (!act || !run) return;
        const parts = version(run.version).sections.length;
        if (act === 'home') go('home');
        if (act === 'next' || act === 'prev') { run.part = Math.max(0, Math.min(parts - 1, run.part + (act === 'next' ? 1 : -1))); saveRun(); renderForm(); $('.check-body')?.scrollTo(0, 0); }
        if (act === 'review') go('review');
        if (act === 'back-form') go('form');
        if (act === 'print') print();
        if (act === 'save') saveCloud();
    });
    document.addEventListener('DOMContentLoaded', () => {
        if (wanted && !location.hash) history.replaceState(null, '', location.pathname + location.search + '#new');
        applyLang(); show();
        addEventListener('hashchange', show);
        $('#lang').addEventListener('click', () => { lang = lang === 'ar' ? 'en' : 'ar'; put(KEY.lang, lang); applyLang(); });
        document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
            const to = b.dataset.go;
            if (to === 'resume') { if (run) go('form'); return; }
            go(to);
        }));
        $('#case-search').addEventListener('input', renderCases);
        $('#start').addEventListener('click', start);
        const cloudBtn = $('#open-dashboard');
        if (window.SpeechCloud && !DEMO) window.SpeechCloud.onUser(user => cloudBtn.classList.toggle('on', !!user));
        cloudBtn.addEventListener('click', () => { location.href = '../dashboard/index.html'; });
    });
})();
