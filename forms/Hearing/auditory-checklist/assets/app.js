/* Auditory skills checklist: case → visit details → 8 levels of items rated 0 / 1 / 2 → results.
   Each check is kept on this device while it is filled (it can be continued), then saved under the case in the clinic
   cloud (form 'auditory-checklist'). The last check (this device or the cloud) shows beside every item and level.
   Opened from a file or with ?demo, it uses sample cases and saves nothing. */
(() => {
    'use strict';
    const D = window.AC_DATA, $ = s => document.querySelector(s);
    const FORM = 'auditory-checklist', TITLE = 'المهارات السمعية', MASTERED = 80;
    const KEY = { lang: 'auditory-checklist-lang', setup: 'auditory-checklist-setup', run: 'auditory-checklist-run', history: 'auditory-checklist-history', examiner: 'speech-perception-examiner', unlinked: 'speech-forms-unlinked' };
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let lang = get(KEY.lang, 'ar');
    const T = (ar, en) => lang === 'ar' ? ar : en;
    const t = item => item[lang] ?? item.ar;
    const icon = d => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const I = { back: '<path d="M9 18l6-6-6-6"/>', next: '<path d="M15 18l-6-6 6-6"/>', print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
        cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>' };
    const ITEMS = D.levels.flatMap(level => level.items.map(item => ({ ...item, level })));
    const today = () => new Date().toISOString().slice(0, 10);
    // Hearing age: months from the day the implant or aid was switched on to the day of the check.
    const monthsBetween = (from, to) => { if (!from || !to) return null; const a = new Date(from), b = new Date(to); let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) m--; return m < 0 ? null : m; };
    const ym = m => m == null ? '' : `${Math.floor(m / 12)}${lang === 'ar' ? ':' : ';'}${m % 12}`;
    const rateName = (v, l = lang) => v == null ? (l === 'ar' ? 'لم يُقيَّم' : 'Not rated') : D.ratings[v][l];

    // ---- Scores ----
    function levelScore(level, ratings) {
        const rated = level.items.filter(it => ratings[it.id] != null);
        if (!rated.length) return { pct: null, rated: 0, mastered: 0, of: level.items.length };
        const points = rated.reduce((sum, it) => sum + ratings[it.id], 0);
        return { pct: Math.round(points / (2 * rated.length) * 100), rated: rated.length, mastered: rated.filter(it => ratings[it.id] === 2).length, of: level.items.length };
    }
    const band = pct => pct == null ? 'none' : pct >= MASTERED ? 'high' : pct >= 40 ? 'mid' : 'low';
    // Goals: the first level not yet mastered (emerging items first, then not yet), then emerging items of later levels; at most 6.
    function goals(ratings) {
        const out = [], first = D.levels.findIndex(level => { const s = levelScore(level, ratings); return s.pct == null || s.pct < MASTERED; });
        if (first < 0) return out;
        const open = D.levels[first].items.filter(it => ratings[it.id] !== 2);
        out.push(...open.filter(it => ratings[it.id] === 1), ...open.filter(it => ratings[it.id] !== 1));
        for (const level of D.levels.slice(first + 1)) out.push(...level.items.filter(it => ratings[it.id] === 1));
        return out.slice(0, 6).map(it => ITEMS.find(x => x.id === it.id));
    }

    // ---- Cases (same list as the reports page and the forms dashboard) ----
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
    const SAMPLE = [
        { id: 'd1', name: 'ليان سليمان', code: '482913', birth: '2020-05-14', demo: true },
        { id: 'd3', name: 'كريم عباس', code: '155480', birth: '2022-09-30', demo: true },
        { id: 'd4', name: 'جود فارس', code: '318077', birth: '2023-03-11', demo: true }
    ];
    // A sample earlier check for ليان, so the preview shows the comparison.
    const SAMPLE_PREV = { d1: { date: '2026-09-01', ratings: Object.fromEntries(ITEMS.map((it, i) => [it.id, i < 12 ? 2 : i < 20 ? 1 : i < 26 ? 0 : null])) } };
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

    // ---- Earlier checks: this device, the cloud, or the preview sample ----
    const cloudPrev = new Map();
    function earlier(caseId, beforeStarted = '9999', exceptCloudId = null) {
        const local = (get(KEY.history, {})[caseId] || []).filter(e => e.started < beforeStarted);
        const fromCloud = (cloudPrev.get(caseId) || []).filter(e => e.id !== exceptCloudId);
        const sample = SAMPLE_PREV[caseId] && DEMO ? [SAMPLE_PREV[caseId]] : [];
        return [...local, ...fromCloud, ...sample].sort((a, b) => a.date.localeCompare(b.date));
    }
    const lastBefore = run => earlier(run.case.id, run.started, run.cloudId).filter(e => e.date <= run.date && e.started !== run.started).pop() || null;
    async function loadCloudPrev(caseId) {
        if (DEMO || !window.SpeechCloud || cloudPrev.has(caseId)) return;
        try {
            if (!(await window.SpeechCloud.user())) return;
            const list = await window.SpeechCloud.assessments(caseId);
            cloudPrev.set(caseId, list.filter(a => a.form === FORM).map(a => {
                const ratings = {};
                for (const level of D.levels) {
                    const sec = (a.sections || []).find(s => s.title === level.ar);
                    for (const it of sec?.items || []) {
                        const item = level.items.find(x => x.ar === it.label), m = /\((\d)\)/.exec(it.value);
                        if (item && m) ratings[item.id] = Number(m[1]);
                    }
                }
                const on = (a.sections || []).find(s => s.title === 'معلومات الجلسة')?.items?.find(it => it.label === 'تاريخ تشغيل الجهاز')?.value;
                return { id: a.id, date: a.date || '', started: '', ratings, switchOn: /^\d{4}-\d{2}-\d{2}$/.test(on || '') ? on : '' };
            }));
            render();
        } catch { /* offline: this device's history still shows */ }
    }

    // ---- Setup ----
    const setup = get(KEY.setup, null) || {};
    setup.informant ??= 'both'; setup.device ??= 'ci'; setup.from ??= 'blank'; setup.on ??= {};
    const saveSetup = () => put(KEY.setup, setup);
    function chooseCase(c) {
        setup.case = c ? { id: c.id, name: c.name, code: c.code, birth: c.birth || null, ...(c.demo ? { demo: true } : {}) } : null;
        saveSetup(); if (c) loadCloudPrev(c.id); renderSetup();
    }
    function chips(id, items, key) {
        const box = $('#' + id); if (!box) return;
        box.innerHTML = items.map(item => `<button type="button" class="chip${setup[key] === item.id ? ' on' : ''}" aria-pressed="${setup[key] === item.id}" data-v="${item.id}">${esc(t(item))}</button>`).join('');
        box.querySelectorAll('button').forEach(b => b.onclick = () => { setup[key] = b.dataset.v; saveSetup(); renderSetup(); });
    }
    function renderSetup() {
        if (!$('#f-informant')) return;
        const chosen = $('#case-chosen'), pick = $('#case-pick');
        $('.setup-body').classList.toggle('has-case', !!setup.case);
        if (setup.case) {
            const years = ageOf(setup.case.birth);
            chosen.hidden = false; pick.hidden = true;
            chosen.innerHTML = `<div class="who"><span class="av">${esc(setup.case.name.trim()[0] || '')}</span><div><b>${esc(setup.case.name)}</b><small><bdi dir="ltr">${esc(fmtCode(setup.case.code))}</bdi>${years != null ? ' · ' + ageText(years) : ''}</small></div></div>
                <button type="button" class="chip" id="case-change">${T('تغيير', 'Change')}</button>`;
            $('#case-change').onclick = () => chooseCase(null);
        } else { chosen.hidden = true; pick.hidden = false; renderCases(); }
        chips('f-informant', D.informants, 'informant');
        chips('f-device', D.devices, 'device');
        const onBox = $('#f-on-box'), on = $('#f-on');
        onBox.hidden = !setup.case || setup.device === 'none';
        if (!onBox.hidden) {
            const id = setup.case.id;
            setup.on[id] ||= earlier(id).map(e => e.switchOn).filter(Boolean).pop() || '';
            on.value = setup.on[id]; on.max = today(); if (setup.case.birth) on.min = setup.case.birth;
            const showAge = () => { const m = monthsBetween(on.value, today()); $('#f-on-age').innerHTML = m == null ? T('اختياري: منه يُحسب العمر السمعي.', 'Optional: the hearing age is counted from it.') : `${T('العمر السمعي', 'Hearing age')}: <bdi dir="ltr">${ym(m)}</bdi>`; };
            showAge();
            on.onchange = () => { setup.on[id] = on.value && on.value <= today() ? on.value : ''; if (on.value !== setup.on[id]) on.value = setup.on[id]; saveSetup(); showAge(); };
        }
        const last = setup.case ? earlier(setup.case.id).pop() : null;
        $('#f-last-box').hidden = !last;
        if (last) {
            const n = Object.values(last.ratings).filter(v => v === 2).length;
            $('#f-last').innerHTML = `<bdi dir="ltr">${esc(last.date)}</bdi> · ${n} ${T('بنداً متقناً من 40', 'of 40 items mastered')}`;
            chips('f-start', [{ id: 'blank', ar: 'ابدأ فارغاً', en: 'Start blank' }, { id: 'last', ar: 'ابدأ من التقييم السابق', en: 'Start from the last check' }], 'from');
        }
        $('#start').disabled = !setup.case;
    }

    // ---- The check (kept on this device until saved) ----
    let run = get(KEY.run, null);
    const saveRun = () => { put(KEY.run, run); remember(); };
    function remember() {
        if (!run?.case?.id) return;
        const all = get(KEY.history, {}), list = (all[run.case.id] ||= []), entry = { started: run.started, date: run.date, ratings: run.ratings, switchOn: run.switchOn || '' };
        const i = list.findIndex(e => e.started === run.started); i >= 0 ? (list[i] = entry) : list.push(entry); put(KEY.history, all);
    }
    function start() {
        if (!setup.case) return;
        const last = earlier(setup.case.id).pop();
        run = { started: new Date().toISOString(), date: today(), case: setup.case, informant: setup.informant, device: setup.device, switchOn: setup.device === 'none' ? '' : (setup.on[setup.case.id] || ''), level: 0,
            ratings: setup.from === 'last' && last ? { ...last.ratings } : {}, notes: '', examiner: get(KEY.examiner, '') };
        saveRun(); go('check');
    }

    function renderCheck() {
        const box = $('[data-view=check]'); if (!run) return;
        const level = D.levels[run.level], prev = lastBefore(run), r = run.ratings;
        const tabs = D.levels.map((lv, i) => { const s = levelScore(lv, r);
            return `<button type="button" class="lv band-${band(s.pct)}${i === run.level ? ' on' : ''}" data-level="${i}" aria-current="${i === run.level}" aria-label="${esc(t(lv))}"><b>${i + 1}</b><small>${s.pct == null ? '—' : s.pct + '%'}</small></button>`; }).join('');
        const items = level.items.map(it => {
            const v = r[it.id], p = prev?.ratings[it.id], n = ITEMS.indexOf(ITEMS.find(x => x.id === it.id)) + 1;
            return `<article class="item${v != null ? ' rated' : ''}"><div class="item-text"><span class="num">${n}</span><div><p>${esc(t(it))}</p>${it.ex && lang === 'ar' ? `<small>مثال: ${esc(it.ex)}</small>` : ''}
                ${p != null ? `<em class="was r${p}">${T('المرة السابقة', 'Last time')}: ${esc(rateName(p))}</em>` : ''}</div></div>
                <div class="rate" role="group" aria-label="${esc(t(it))}">${D.ratings.map(x => `<button type="button" class="r${x.v}${v === x.v ? ' on' : ''}" aria-pressed="${v === x.v}" data-item="${it.id}" data-v="${x.v}">${esc(t(x))}</button>`).join('')}
                <button type="button" class="skip${v == null ? ' on' : ''}" aria-pressed="${v == null}" data-item="${it.id}" data-v="">${T('لم يُقيَّم', 'Not rated')}</button></div></article>`;
        }).join('');
        const s = levelScore(level, r), rated = ITEMS.filter(it => r[it.id] != null).length, lastLevel = run.level === D.levels.length - 1;
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-act="home" aria-label="${T('الرئيسية (يبقى محفوظاً)', 'Home (kept)')}" title="${T('الرئيسية (يبقى محفوظاً)', 'Home (kept)')}">${icon(I.back)}</button>
                <h1>${esc(run.case.name)}</h1><span class="muted count">${rated}/40</span></div>
            <nav class="levels" aria-label="${T('المستويات', 'Levels')}">${tabs}</nav>
            <div class="check-body">
                <header class="lv-head"><h2>${run.level + 1}. ${esc(t(level))}</h2><span class="lv-pct band-${band(s.pct)}">${s.pct == null ? '' : s.pct + '%'}</span></header>
                ${items}
                <div class="quick"><button type="button" class="chip" data-act="all2">${T('كل بنود المستوى: متقن', 'Whole level: mastered')}</button><button type="button" class="chip" data-act="rest0">${T('الباقي: لا يظهر', 'The rest: not yet')}</button></div>
            </div>
            <div class="start-row"><button type="button" class="chip nav" data-act="prev" ${run.level ? '' : 'disabled'}>${icon(I.back)}<span>${T('السابق', 'Back')}</span></button>
                <button type="button" class="start" data-act="${lastLevel ? 'results' : 'next'}">${lastLevel ? T('النتائج', 'Results') : T('المستوى التالي', 'Next level')}</button></div>`;
    }

    // ---- Results ----
    function renderResults() {
        const box = $('[data-view=results]'); if (!run) return;
        const prev = lastBefore(run), r = run.ratings;
        const cards = D.levels.map((lv, i) => {
            const s = levelScore(lv, r), ps = prev ? levelScore(lv, prev.ratings) : null, diff = s.pct != null && ps?.pct != null ? s.pct - ps.pct : null;
            return `<article class="res band-${band(s.pct)}"><header><b>${i + 1}. ${esc(t(lv))}</b><span class="pct">${s.pct == null ? '—' : s.pct + '%'}</span></header>
                <div class="meter"><i style="inline-size:${s.pct || 0}%"></i>${ps?.pct != null ? `<em style="inset-inline-start:${ps.pct}%" title="${T('المرة السابقة', 'Last time')}"></em>` : ''}</div>
                <p class="detail">${s.rated ? `${s.mastered}/${s.of} ${T('متقن', 'mastered')}` : T('لم يُقيَّم', 'Not rated')}${ps?.pct != null ? ` · ${T('السابقة', 'last')} ${ps.pct}%` : ''}${diff ? ` · <b class="${diff > 0 ? 'up' : 'down'}"><bdi dir="ltr">${diff > 0 ? '+' : ''}${diff}</bdi></b>` : ''}</p>
                ${s.pct != null && s.pct >= MASTERED ? `<p class="advice"><span class="dot"></span>${T('مستوى متقن', 'Level mastered')}</p>` : ''}</article>`;
        }).join('');
        const g = goals(r);
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-act="back-check" aria-label="${T('رجوع إلى القائمة', 'Back to the checklist')}" title="${T('رجوع إلى القائمة', 'Back to the checklist')}">${icon(I.back)}</button>
                <h1>${T('النتائج', 'Results')}</h1>                <button type="button" class="chip with-icon" data-act="print">${icon(I.print)}<span>PDF</span></button>
                <button type="button" class="save-btn" data-act="save">${icon(I.cloud)}<span>${run.cloudId ? T('حفظ التعديل', 'Save changes') : T('حفظ في التقارير', 'Save to reports')}</span></button></div>
            <div class="results check-body">
                <p class="info"><span>${esc(run.case.name)}</span><span><bdi dir="ltr">${esc(run.date)}</bdi></span><span>${esc(t(D.informants.find(x => x.id === run.informant)))}</span><span>${esc(t(D.devices.find(x => x.id === run.device)))}</span>${prev ? `<span>${T('مقارنة مع', 'Compared with')} <bdi dir="ltr">${esc(prev.date)}</bdi></span>` : ''}</p>
                <div class="res-grid">${cards}</div>
                <section class="goals"><h2>${T('أهداف مقترحة للتأهيل', 'Suggested rehabilitation goals')}</h2>
                    ${g.length ? `<ol>${g.map(it => `<li>${esc(t(it))} <small>(${esc(t(it.level))} · ${esc(rateName(r[it.id]))})</small></li>`).join('')}</ol>` : `<p class="muted">${T('كل المستويات متقنة.', 'Every level is mastered.')}</p>`}
                    <p class="muted">${T('الهدف يتحقق عند 80%. تظهر هذه الأهداف في «خطة التأهيل» بلوحة النماذج.', 'A goal is met at 80%. These goals appear in the rehab plan on the forms dashboard.')}</p></section>
                <div class="res-notes"><label>${T('الفاحص', 'Examiner')}<input id="r-examiner" value="${esc(run.examiner)}" autocomplete="off"></label>
                    <label>${T('ملاحظات', 'Notes')}<textarea id="r-notes" rows="3">${esc(run.notes)}</textarea></label></div>
                <p class="res-status" id="res-status" role="status">${esc(run.cloudNote || '')}</p>
                <p class="fine">${T('قائمة ملاحظة غير رسمية بالسمع فقط. 80% أو أكثر: المستوى متقن.', 'Informal observation by hearing alone. 80% or more: level mastered.')}</p>
            </div>`;
        $('#r-examiner').oninput = e => { run.examiner = e.target.value; put(KEY.examiner, run.examiner); saveRun(); };
        $('#r-notes').oninput = e => { run.notes = e.target.value; saveRun(); };
    }

    // ---- PDF ----
    function report(l) {
        const L = (ar, en) => l === 'ar' ? ar : en, n = x => x[l] ?? x.ar, prev = lastBefore(run), r = run.ratings;
        const rows = [[L('الاسم', 'Name'), run.case.name], [L('الرقم', 'Number'), fmtCode(run.case.code)], [L('التاريخ', 'Date'), run.date],
            [L('مصدر المعلومات', 'Source'), n(D.informants.find(x => x.id === run.informant))], [L('الجهاز', 'Device'), n(D.devices.find(x => x.id === run.device))],
            [L('تاريخ تشغيل الجهاز', 'Switch-on date'), run.switchOn], [L('العمر السمعي', 'Hearing age'), run.switchOn ? `${Math.floor(monthsBetween(run.switchOn, run.date) / 12)}${l === 'ar' ? ':' : ';'}${monthsBetween(run.switchOn, run.date) % 12}` : ''],
            [L('الفاحص', 'Examiner'), run.examiner], [L('مقارنة مع', 'Compared with'), prev?.date]].filter(x => x[1]);
        const bars = D.levels.map((lv, i) => { const s = levelScore(lv, r), ps = prev ? levelScore(lv, prev.ratings) : null; if (s.pct == null) return '';
            return `<div class="rp-bar band-${band(s.pct)}"><span class="rp-bar-name">${i + 1}. ${esc(n(lv))}</span><span class="rp-track"><i style="inline-size:${s.pct}%"></i>${ps?.pct != null ? `<u style="inline-size:${ps.pct}%"></u>` : ''}<s></s></span><b>${s.pct}%</b></div>`; }).join('');
        const g = goals(r);
        const detail = D.levels.map((lv, i) => `<section><h3>${i + 1}. ${esc(n(lv))}</h3><table><tr><th>${L('البند', 'Item')}</th><th>${L('الآن', 'Now')}</th>${prev ? `<th>${L('السابقة', 'Last')}</th>` : ''}</tr>
            ${lv.items.map(it => `<tr><td>${esc(n(it))}</td><td class="n">${esc(rateName(r[it.id], l))}</td>${prev ? `<td class="n">${esc(rateName(prev.ratings[it.id], l))}</td>` : ''}</tr>`).join('')}</table></section>`).join('');
        return `<div class="rp" dir="${l === 'ar' ? 'rtl' : 'ltr'}" lang="${l}">
            <header><img src="../speech-perception/assets/logo.webp" alt=""><div><h1>${L('المهارات السمعية', 'Auditory skills')}</h1><p>${L('قائمة ملاحظة', 'Observation checklist')} · ${L('اختصاصي الكلام واللغة أحمد غانم', 'SLP. Ahmad Ghanem')}</p></div></header>
            <table class="kv">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
            <h2>${L('النتائج حسب المستوى', 'Results by level')}</h2>
            ${bars ? `<figure class="rp-chart">${bars}<figcaption>${L('الخط المتقطع: 80% (متقن)', 'Dashed line: 80% (mastered)')}${prev ? ` · ${L('الشريط الرمادي: التقييم السابق', 'Grey bar: last check')}` : ''}</figcaption></figure>` : ''}
            <h2>${L('أهداف مقترحة للتأهيل', 'Suggested rehabilitation goals')}</h2>
            ${g.length ? `<ol>${g.map(it => `<li>${esc(n(it))}</li>`).join('')}</ol>` : `<p>${L('كل المستويات متقنة.', 'Every level is mastered.')}</p>`}
            <h2>${L('البنود', 'Items')}</h2>${detail}
            ${run.notes ? `<h2>${L('ملاحظات', 'Notes')}</h2><p class="notes">${esc(run.notes)}</p>` : ''}
            <p class="fine">${L('قائمة ملاحظة غير رسمية بالسمع فقط، من بنود كتبها المعالج اعتماداً على Erber (1982) و Estabrooks وآخرين (2016). متقن: دائماً تقريباً في 3 مواقف · ناشئ: أحياناً أو بمساعدة. 80% أو أكثر: المستوى متقن.', 'Informal observation by hearing alone; items written by the therapist after Erber (1982) and Estabrooks et al. (2016). Mastered: almost always in 3 situations · Emerging: sometimes or with help. 80% or more: level mastered.')}</p></div>`;
    }
    function print() {
        const area = $('#print-area'); area.innerHTML = report(lang);
        const title = document.title; document.title = `${run.case.name} - ${T('المهارات السمعية', 'Auditory skills')} ${run.date}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = area.querySelector('img'), goPrint = () => window.print();
        img && !img.complete ? (img.onload = img.onerror = goPrint) : goPrint();
    }

    // ---- Save under the case (forms dashboard) ----
    function sections() {
        const r = run.ratings, out = [];
        out.push({ title: 'معلومات الجلسة', items: [
            { label: 'مصدر المعلومات', value: D.informants.find(x => x.id === run.informant).ar }, { label: 'الجهاز', value: D.devices.find(x => x.id === run.device).ar },
            ...(run.switchOn ? [{ label: 'تاريخ تشغيل الجهاز', value: run.switchOn }, { label: 'العمر السمعي', value: `${Math.floor(monthsBetween(run.switchOn, run.date) / 12)}:${monthsBetween(run.switchOn, run.date) % 12} (${monthsBetween(run.switchOn, run.date)} شهراً)` }] : []),
            { label: 'البنود المقيَّمة', value: `${ITEMS.filter(it => r[it.id] != null).length} من 40` }, { label: 'الطريقة', value: 'بالسمع فقط · قائمة ملاحظة غير رسمية' }] });
        out.push({ title: 'النتائج', items: D.levels.map(lv => ({ lv, s: levelScore(lv, r) })).filter(x => x.s.pct != null).map(({ lv, s }) => ({ label: lv.ar, value: `${s.pct}% · ${s.mastered}/${s.of} متقن` })) });
        const g = goals(r);
        if (g.length) out.push({ title: 'الأهداف المقترحة', items: g.map((it, i) => ({ label: `هدف ${i + 1}`, value: `${it.ar} (${it.level.ar})` })) });
        for (const lv of D.levels) {
            const items = lv.items.filter(it => r[it.id] != null).map(it => ({ label: it.ar, value: `${D.ratings[r[it.id]].ar} (${r[it.id]})` }));
            if (items.length) out.push({ title: lv.ar, items });
        }
        if (run.notes) out.push({ title: 'ملاحظات', items: [{ label: 'ملاحظات', value: run.notes }] });
        return out;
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
            run.cloudId = saved.assessmentId; say(T('حُفظ في ملف الحالة.', 'Saved to the case file.')); renderResults();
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
        if ((name === 'check' || name === 'results') && !run) { go('home'); return; }
        document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== name; });
        document.scrollingElement.scrollTop = 0;
        if (name === 'new') { loadCases(); renderSetup(); }
        if (run && (name === 'check' || name === 'results')) loadCloudPrev(run.case.id);
        render();
    }
    function render() {
        const name = location.hash.slice(1);
        if (name === 'check') renderCheck(); else if (name === 'results') renderResults(); else if (name === 'new') renderSetup();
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

    document.addEventListener('click', event => {
        const rate = event.target.closest('[data-item]');
        if (rate && run) { const v = rate.dataset.v; if (v === '') delete run.ratings[rate.dataset.item]; else run.ratings[rate.dataset.item] = Number(v); saveRun(); return renderCheck(); }
        const lv = event.target.closest('[data-level]');
        if (lv && run) { run.level = Number(lv.dataset.level); saveRun(); renderCheck(); $('.check-body')?.scrollTo(0, 0); return; }
        const act = event.target.closest('[data-act]')?.dataset.act; if (!act || !run) return;
        const level = D.levels[run.level];
        if (act === 'home') go('home');
        if (act === 'next' || act === 'prev') { run.level = Math.max(0, Math.min(D.levels.length - 1, run.level + (act === 'next' ? 1 : -1))); saveRun(); renderCheck(); $('.check-body')?.scrollTo(0, 0); }
        if (act === 'all2') { level.items.forEach(it => { run.ratings[it.id] = 2; }); saveRun(); renderCheck(); }
        if (act === 'rest0') { level.items.forEach(it => { if (run.ratings[it.id] == null) run.ratings[it.id] = 0; }); saveRun(); renderCheck(); }
        if (act === 'results') go('results');
        if (act === 'back-check') go('check');
        if (act === 'lang') $('#lang').click();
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
            if (to === 'resume') { if (run) go('check'); return; }
            go(to);
        }));
        $('#case-search').addEventListener('input', renderCases);
        $('#start').addEventListener('click', start);
        const cloudBtn = $('#open-dashboard');
        if (window.SpeechCloud && !DEMO) window.SpeechCloud.onUser(user => cloudBtn.classList.toggle('on', !!user));
        cloudBtn.addEventListener('click', () => { location.href = '../../dashboard/index.html'; });
    });
})();
