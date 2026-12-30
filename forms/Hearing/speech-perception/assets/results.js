/* Speech perception test: the results page, the PDF report and saving to the reports page (clinic database).
   Each test shows its score, the last visit's score for the same case, and what to do next:
     25% or less: try an easier test.  26–79%: repeat the same test next visit.
     80% or more: if it was also 80% or more last visit, move to a harder test.
   Picture tests also show the chance level. Questionnaires show their total only (no decision).
   Saved: on this device (history per case, for «last time») and, when signed in, under the case on the reports page. */
(() => {
    'use strict';
    const D = window.SP_DATA, HISTORY = 'speech-perception-history', EXAMINER = 'speech-perception-examiner';
    const $ = s => document.querySelector(s);
    const api = () => window.SPRun;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const ui = () => document.documentElement.lang === 'en' ? 'en' : 'ar';
    const L = (lang, ar, en) => lang === 'ar' ? ar : en;
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const label = (list, id, lang) => { const x = D[list].find(e => e.id === id); return x ? x[lang] : ''; };
    const testName = (test, lang) => D.tests[test][lang];
    // Easier and harder neighbours, only where the order is clear.
    const HARDER = { pattern: 'wordPics', wordPics: 'soundAlike', longWords: 'easyWords', easyWords: 'cnc', kidSentences: 'kidNoise', adultSentences: 'adultNoise' };
    const EASIER = Object.fromEntries(Object.entries(HARDER).map(([a, b]) => [b, a]));
    const NO_ANSWER = id => D.noAnswer.find(n => n.id === id);
    let cloudPrev = null, cloudFor = null;

    const dateOf = run => { const d = new Date(run.started); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    function ageAt(birth, when) {
        if (!birth) return null;
        const b = new Date(birth), n = new Date(when); let y = n.getFullYear() - b.getFullYear();
        if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) y--;
        return y;
    }

    // ---- What each score means ----
    function detail(test, s, run, lang) {
        const k = api().kind(test), r = run.results[test], parts = [];
        if (s.ling) parts.push(`${L(lang, 'سمع', 'Heard')} ${s.heardPct}%`, `${L(lang, 'ميّز', 'Knew')} ${s.pct}%`);
        else if (s.questions) parts.push(`${s.sum} / ${s.max}`);
        else if (k === 'sentence') parts.push(`${s.right} / ${s.of} ${/adult/.test(test) ? L(lang, 'كلمة', 'words') : L(lang, 'كلمة مهمة', 'key words')}`);
        else parts.push(`${s.right} / ${s.of}`);
        if (s.partsPct != null) parts.push(`${L(lang, 'الأصوات', 'Sounds')} ${s.partsPct}%`);
        if (s.chance) parts.push(`${L(lang, 'الصدفة', 'Chance')} ${s.chance}%`);
        if (['word', 'sounds', 'sentence'].includes(k)) parts.push(`${L(lang, 'قائمة', 'List')} ${r.list + 1}`);
        if (s.ling && s.falseTaps) parts.push(`${L(lang, 'لمس بدون صوت', 'Tapped with no sound')}: ${s.falseTaps}`);
        if (s.notScored) parts.push(`${L(lang, 'غير محسوبة', 'Not scored')}: ${s.notScored}`);
        return parts.join(' · ');
    }
    function advice(test, s, prev, lang) {
        if (s.pct == null) return { band: 'none', text: L(lang, 'لم يُطبّق', 'Not given') };
        if (s.questions) return { band: 'none', text: L(lang, 'صورة عن الحياة اليومية: قارنها بالمرة القادمة.', 'A picture of everyday life: compare it next time.') };
        if (s.ling) {
            const missed = lingMissed(test, lang);
            return s.heardPct < 100
                ? { band: 'mid', text: `${L(lang, 'لم يسمع', 'Not heard')}: ${missed.join('، ')}. ${L(lang, 'افحص الجهاز وأعد الأصوات.', 'Check the device and repeat the sounds.')}` }
                : { band: 'high', text: L(lang, 'سمع كل الأصوات.', 'Heard every sound.') };
        }
        const near = s.chance && s.pct <= s.chance + 10 ? L(lang, '، والنتيجة قريبة من الصدفة', '; the score is close to chance') : '';
        if (s.pct <= 25) {
            const e = EASIER[test];
            return { band: 'low', text: `${L(lang, 'منخفضة: جرّب اختباراً أسهل', 'Low: try an easier test')}${e ? ` (${testName(e, lang)})` : ''}${near}.` };
        }
        if (s.pct < 80) return { band: 'mid', text: `${L(lang, 'أعد الاختبار نفسه في الزيارة القادمة', 'Repeat the same test next visit')}${near}.` };
        const h = HARDER[test];
        if (prev != null && prev >= 80) return { band: 'high', text: `${L(lang, '80% أو أكثر مرتين: انتقل لاختبار أصعب', '80% or more twice: move to a harder test')}${h ? ` (${testName(h, lang)})` : ''}.` };
        return { band: 'high', text: L(lang, '80% أو أكثر: إذا تكرر في الزيارة القادمة انتقل لاختبار أصعب.', '80% or more: if it happens again next visit, move to a harder test.') };
    }
    function lingRows(test, run, lang) {
        const trials = run.results[test].trials.filter(t => !t.silent);
        return api().lingCards(run.lang).map(c => {
            const mine = trials.filter(t => t.id === c.id && t.res);
            const heard = mine.filter(t => t.res !== 'no').length, knew = mine.filter(t => t.res === 'id' || t.res === 'rep').length;
            return { c, heard, knew, of: mine.length };
        });
    }
    function lingMissed(test, lang) { const run = api().run; return lingRows(test, run, lang).filter(x => x.of && x.heard < x.of).map(x => x.c.word); }
    function missed(test, run, lang) {
        const k = api().kind(test), trials = run.results[test]?.trials || [], out = [];
        for (const t of trials) {
            if (t.code) continue;
            // The target, then what the child chose (the arrow follows the reading direction).
            if (k === 'pictures' && t.ok === false) out.push(`${t.target} ${L(lang, '←', '→')} ${t.choice}`);
            if (k === 'word' && t.ok === false) out.push(t.target);
            if (k === 'sounds' && t.wrong?.length && 'ok' in t) out.push(`${t.target} (${t.wrong.map(n => t.sounds[n]).join(' ')})`);
            if (k === 'sentence' && t.wrong?.length && 'ok' in t) out.push(...t.wrong.map(n => t.words[n].w));
        }
        return out;
    }
    // Tries marked «no answer» (not attending, refused, device): listed apart, never as errors.
    const skipped = (test, run, lang) => (run.results[test]?.trials || []).filter(t => t.code).map(t => `${t.target || ''} (${NO_ANSWER(t.code)?.[lang] || ''})`);

    // ---- Last visit: this device's history, and the reports page when signed in ----
    function record(run) {
        if (!run.case?.id) return;
        const all = get(HISTORY, {}), list = (all[run.case.id] ||= []);
        const scores = {}; run.tests.forEach(t => { const s = api().score(t); if (s.pct != null) scores[t] = s.pct; });
        const entry = { started: run.started, date: dateOf(run), scores };
        const i = list.findIndex(e => e.started === run.started);
        if (i >= 0) list[i] = entry; else list.push(entry);
        put(HISTORY, all);
    }
    function previous(test, run) {
        const local = (get(HISTORY, {})[run.case?.id] || []).filter(e => e.started < run.started && e.scores[test] != null)
            .map(e => ({ date: e.date, pct: e.scores[test] }));
        const cloud = (cloudPrev || []).filter(e => e.date < dateOf(run) && e.scores[test] != null).map(e => ({ date: e.date, pct: e.scores[test] }));
        return [...local, ...cloud].sort((a, b) => a.date.localeCompare(b.date)).pop() || null;
    }
    async function loadCloudPrev(run) {
        if (!run.case?.id || run.case.demo || !window.SpeechCloud || cloudFor === run.case.id) return;
        cloudFor = run.case.id;
        try {
            if (!(await window.SpeechCloud.user())) return;
            const list = await window.SpeechCloud.assessments(run.case.id);
            cloudPrev = list.filter(a => a.form === 'speech-perception' && a.id !== run.cloudId).map(a => {
                const scores = {}, results = (a.sections || []).find(sec => sec.title === 'النتائج');
                for (const it of results?.items || []) {
                    const test = Object.keys(D.tests).find(t => D.tests[t].ar === it.label && run.tests.includes(t)) || Object.keys(D.tests).find(t => D.tests[t].ar === it.label);
                    const m = /(\d+)%/.exec(it.value); if (test && m) scores[test] = Number(m[1]);
                }
                return { date: a.date || '', scores };
            });
            render($('.run'));
        } catch { /* offline or no access: the device history still shows */ }
    }

    // ---- The page ----
    const icon = d => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const ICONS = {
        close: '<path d="M6 6l12 12M18 6L6 18"/>',
        print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
        cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>'
    };
    function render(box) {
        const run = api().run; if (!box || !run) return;
        const lang = ui(), T = (ar, en) => L(lang, ar, en);
        if (!run.recorded) { record(run); run.recorded = true; api().save(); }
        loadCloudPrev(run);
        const years = ageAt(run.case?.birth, run.started);
        const info = [dateOf(run), label('sessions', run.session, lang), `${T('الأذن', 'Ear')}: ${label('ears', run.ear, lang)}`, label('devices', run.device, lang),
            run.lang === 'ar' ? T('بالعربي', 'In Arabic') : T('بالإنجليزي', 'In English'), years != null ? (lang === 'ar' ? `${years} ${years >= 3 && years <= 10 ? 'سنوات' : 'سنة'}` : `${years} y`) : ''].filter(Boolean);
        const cards = run.tests.map(test => {
            const s = api().score(test), prev = previous(test, run), a = advice(test, s, prev?.pct, lang);
            const miss = s.ling ? [] : missed(test, run, lang);
            const bar = s.pct == null ? '' : `<div class="meter"><i style="inline-size:${s.pct}%"></i>${s.chance ? `<em style="inset-inline-start:${s.chance}%" title="${T('الصدفة', 'Chance')}"></em>` : ''}</div>`;
            const ling = s.ling ? `<div class="ling-row">${lingRows(test, run, lang).map(x => `<span class="ls${x.of && x.heard < x.of ? ' miss' : ''}"><img src="pictures/${x.c.img}.webp" alt=""><b>${esc(x.c.word)}</b><small>${T('سمع', 'Heard')} ${x.heard}/${x.of} · ${T('ميّز', 'Knew')} ${x.knew}/${x.of}</small></span>`).join('')}</div>` : '';
            return `<article class="res band-${a.band}">
                <header><b>${esc(testName(test, lang))}</b><span class="pct">${s.pct == null ? '—' : s.pct + '%'}</span></header>
                ${bar}
                ${s.pct == null ? '' : `<p class="detail">${esc(detail(test, s, run, lang))}</p>`}
                ${prev ? `<p class="prev">${T('المرة السابقة', 'Last time')} (${prev.date}): ${prev.pct}%</p>` : ''}
                <p class="advice"><span class="dot" aria-hidden="true"></span>${esc(a.text)}</p>
                ${ling}
                ${miss.length ? `<p class="miss"><b>${T('أخطأ في', 'Missed')}:</b> ${esc(miss.join('، '))}</p>` : ''}
                ${skipped(test, run, lang).length ? `<p class="miss"><b>${T('غير محسوبة', 'Not scored')}:</b> ${esc(skipped(test, run, lang).join('، '))}</p>` : ''}
            </article>`;
        }).join('');
        const examiner = run.examiner ?? get(EXAMINER, '');
        box.innerHTML = `<div class="strip">
                <button type="button" class="tool" data-act="home" aria-label="${T('الرئيسية', 'Home')}" title="${T('الرئيسية', 'Home')}">${icon(ICONS.close)}</button>
                <span class="what"><b>${T('النتائج', 'Results')}</b><small>${esc(run.case?.name || '')}</small></span>
                <button type="button" class="lang" data-res="lang" aria-label="${lang === 'ar' ? 'English' : 'العربية'}">${lang === 'ar' ? 'EN' : 'ع'}</button>
                <button type="button" class="chip with-icon" data-res="print">${icon(ICONS.print)}<span>PDF</span></button>
                <button type="button" class="save-btn" data-res="save">${icon(ICONS.cloud)}<span>${run.cloudId ? T('تحديث في التقارير', 'Update in reports') : T('حفظ في التقارير', 'Save to reports')}</span></button>
            </div>
            <div class="results">
                <p class="info">${info.map(x => `<span>${esc(x)}</span>`).join('')}</p>
                ${run.errors?.length ? `<p class="errs">${T('أخطاء نطق معروفة حُسبت صحيحة', 'Known speech errors counted right')}: ${run.errors.map(e => `<bdi>${esc(e.from)} ← ${esc(e.to)}</bdi>`).join(' · ')}</p>` : ''}
                <div class="res-grid">${cards}</div>
                <div class="res-notes">
                    <label>${T('الفاحص', 'Examiner')}<input id="res-examiner" value="${esc(examiner)}" autocomplete="name"></label>
                    <label>${T('ملاحظات', 'Notes')}<textarea id="res-notes" rows="3">${esc(run.notes || '')}</textarea></label>
                </div>
                <p class="res-status" id="res-status" role="status">${esc(run.cloudNote || '')}</p>
                <p class="fine">${T('تقييم غير رسمي بصوت المعالج المباشر: يعطي صورة عن سماع الكلام ولا يحل محل تخطيط السمع. قارن النتائج بنفس الفاحص والغرفة.', 'Informal check with the therapist\'s live voice: a picture of how speech is heard, not a replacement for audiometry. Compare results with the same examiner and room.')}</p>
            </div>`;
        box.querySelector('#res-examiner').oninput = e => { run.examiner = e.target.value; put(EXAMINER, e.target.value); api().save(); };
        box.querySelector('#res-notes').oninput = e => { run.notes = e.target.value; api().save(); };
    }

    // ---- PDF (the browser's print → Save as PDF) ----
    function report(run, lang) {
        const T = (ar, en) => L(lang, ar, en), years = ageAt(run.case?.birth, run.started);
        const rows = [
            [T('الاسم', 'Name'), run.case?.name], [T('الرقم', 'Number'), (run.case?.code || '').replace(/^(\d{3})(\d{3})$/, '$1-$2')],
            [T('العمر', 'Age'), years != null ? `${years}` : ''], [T('التاريخ', 'Date'), dateOf(run)],
            [T('الجلسة', 'Session'), label('sessions', run.session, lang)], [T('الأذن', 'Ear'), label('ears', run.ear, lang)],
            [T('الجهاز', 'Device'), label('devices', run.device, lang)], [T('لغة الاختبار', 'Test language'), run.lang === 'ar' ? T('العربية', 'Arabic') : T('الإنجليزية', 'English')],
            [T('الفاحص', 'Examiner'), run.examiner ?? get(EXAMINER, '')]
        ].filter(r => r[1]);
        const results = run.tests.map(test => {
            const s = api().score(test), prev = previous(test, run), a = advice(test, s, prev?.pct, lang);
            return `<tr><td>${esc(testName(test, lang))}</td><td class="n">${s.pct == null ? '—' : s.pct + '%'}</td><td>${s.pct == null ? '' : esc(detail(test, s, run, lang))}</td><td class="n">${prev ? prev.pct + '%' : ''}</td><td>${esc(a.text)}</td></tr>`;
        }).join('');
        // Bar chart for the PDF: this visit's % (band colour), the last visit (thin grey bar), chance and the 80% line.
        const bars = run.tests.map(test => {
            const s = api().score(test); if (s.pct == null || s.questions) return '';
            const prev = previous(test, run), a = advice(test, s, prev?.pct, lang);
            return `<div class="rp-bar band-${a.band}"><span class="rp-bar-name">${esc(testName(test, lang))}</span>
                <span class="rp-track"><i style="inline-size:${s.pct}%"></i>${prev ? `<u style="inline-size:${prev.pct}%"></u>` : ''}${s.chance ? `<em style="inset-inline-start:${s.chance}%"></em>` : ''}<s></s></span>
                <b>${s.pct}%</b></div>`;
        }).join('');
        const chart = bars ? `<figure class="rp-chart">${bars}<figcaption>${T('الخط المتقطع: 80%', 'Dashed line: 80%')} · ${T('الشريط الرمادي: الزيارة السابقة', 'Grey bar: last visit')} · ${T('العلامة السوداء: الصدفة', 'Black mark: chance')}</figcaption></figure>` : '';
        const details = run.tests.map(test => {
            const s = api().score(test); if (s.pct == null) return '';
            let body = '';
            if (s.ling) body = `<table><tr><th>${T('الصوت', 'Sound')}</th><th>${T('سمع', 'Heard')}</th><th>${T('ميّز', 'Knew')}</th></tr>${lingRows(test, run, lang).map(x => `<tr><td>${esc(x.c.word)}</td><td class="n">${x.heard}/${x.of}</td><td class="n">${x.knew}/${x.of}</td></tr>`).join('')}</table>`;
            else if (s.questions) { const scale = D.questions[test].scale[run.lang]; body = `<table>${run.results[test].trials.map((q, i) => `<tr><td class="n">${i + 1}</td><td>${esc(q.target)}</td><td>${q.a == null ? '' : `${q.a} · ${esc(scale[q.a])}`}</td></tr>`).join('')}</table>`; }
            else { const m = missed(test, run, lang), k = skipped(test, run, lang); body = `<p>${m.length ? `<b>${T('أخطأ في', 'Missed')}:</b> ${esc(m.join('، '))}` : T('لا أخطاء.', 'No errors.')}</p>${k.length ? `<p><b>${T('غير محسوبة', 'Not scored')}:</b> ${esc(k.join('، '))}</p>` : ''}`; }
            return `<section><h3>${esc(testName(test, lang))}</h3>${body}</section>`;
        }).join('');
        return `<div class="rp" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" lang="${lang}">
            <header><img src="assets/logo.webp" alt=""><div><h1>${T('إدراك الكلام', 'Speech perception')}</h1><p>${T('تقييم غير رسمي', 'Informal check')} · ${T('اختصاصي الكلام واللغة أحمد غانم', 'SLP. Ahmad Ghanem')}</p></div></header>
            <table class="kv">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
            ${run.errors?.length ? `<p>${T('أخطاء نطق معروفة حُسبت صحيحة', 'Known speech errors counted right')}: ${run.errors.map(e => `${esc(e.from)} ← ${esc(e.to)}`).join(' · ')}</p>` : ''}
            <h2>${T('النتائج', 'Results')}</h2>
            <table class="res-table"><tr><th>${T('الاختبار', 'Test')}</th><th>%</th><th>${T('التفاصيل', 'Details')}</th><th>${T('السابقة', 'Last')}</th><th>${T('الخطوة التالية', 'Next step')}</th></tr>${results}</table>
            ${chart}
            <h2>${T('التفاصيل', 'Details')}</h2>${details}
            ${run.notes ? `<h2>${T('ملاحظات', 'Notes')}</h2><p class="notes">${esc(run.notes)}</p>` : ''}
            <p class="fine">${T('تقييم غير رسمي بصوت المعالج المباشر: يعطي صورة عن سماع الكلام ولا يحل محل تخطيط السمع. 25% أو أقل: اختبار أسهل · 26–79%: أعد الاختبار · 80% أو أكثر مرتين: اختبار أصعب.', 'Informal check with the therapist\'s live voice; not a replacement for audiometry. 25% or less: easier test · 26–79%: repeat · 80% or more twice: harder test.')}</p>
        </div>`;
    }
    function print() {
        const run = api().run, area = $('#print-area');
        area.innerHTML = report(run, ui());
        const title = document.title;
        document.title = `${run.case?.name || 'Speech perception'} - ${ui() === 'ar' ? 'إدراك الكلام' : 'Speech perception'} ${dateOf(run)}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        // Let the logo load before printing.
        const img = area.querySelector('img');
        const go = () => window.print();
        img && !img.complete ? (img.onload = img.onerror = go) : go();
    }

    // ---- Save under the case on the reports page ----
    function sections(run) {
        const lang = 'ar', out = [];
        out.push({ title: 'معلومات الجلسة', items: [
            { label: 'الجلسة', value: label('sessions', run.session, lang) }, { label: 'الأذن', value: label('ears', run.ear, lang) },
            { label: 'الجهاز', value: label('devices', run.device, lang) }, { label: 'لغة الاختبار', value: run.lang === 'ar' ? 'العربية' : 'الإنجليزية' },
            { label: 'الفئة العمرية', value: label('groups', run.group, lang) },
            ...(run.errors?.length ? [{ label: 'أخطاء نطق معروفة (حُسبت صحيحة)', value: run.errors.map(e => `${e.from} ← ${e.to}`).join(' · ') }] : []),
            { label: 'الطريقة', value: 'صوت المعالج المباشر · تقييم غير رسمي' }
        ] });
        const done = run.tests.filter(t => api().score(t).pct != null);
        out.push({ title: 'النتائج', items: done.map(t => { const s = api().score(t); return { label: testName(t, lang), value: `${s.pct}% · ${detail(t, s, run, lang)}` }; }) });
        out.push({ title: 'الخطوة التالية', items: done.map(t => { const s = api().score(t); return { label: testName(t, lang), value: advice(t, s, previous(t, run)?.pct, lang).text }; }) });
        for (const t of done) {
            const s = api().score(t);
            if (s.ling) out.push({ title: testName(t, lang), items: lingRows(t, run, lang).map(x => ({ label: x.c.word, value: `سمع ${x.heard}/${x.of} · ميّز ${x.knew}/${x.of}` })) });
            else if (s.questions) { const scale = D.questions[t].scale[run.lang]; out.push({ title: testName(t, lang), items: run.results[t].trials.filter(q => q.a != null).map(q => ({ label: q.target, value: `${q.a} · ${scale[q.a]}` })) }); }
            else {
                const m = missed(t, run, lang), k = skipped(t, run, lang);
                if (m.length || k.length) out.push({ title: `${testName(t, lang)}: الأخطاء`, items: [...(m.length ? [{ label: 'أخطأ في', value: m.join('، ') }] : []), ...(k.length ? [{ label: 'غير محسوبة', value: k.join('، ') }] : [])] });
            }
        }
        if (run.notes) out.push({ title: 'ملاحظات', items: [{ label: 'ملاحظات', value: run.notes }] });
        return out;
    }
    // Shared with the forms dashboard (same site): assessments waiting to be attached to a case.
    const UNLINKED = 'speech-forms-unlinked';
    function keepUnlinked(run) {
        const list = get(UNLINKED, []).filter(x => x.id !== run.started);
        list.push({ id: run.started, kept: new Date().toISOString(), details: {
            form: 'speech-perception', title: 'إدراك الكلام (تقييم غير رسمي)', date: dateOf(run), examiner: run.examiner ?? get(EXAMINER, ''),
            child: { name: run.case?.name || '', birth: run.case?.birth || undefined }, sections: sections(run) } });
        put(UNLINKED, list);
    }
    async function saveCloud() {
        const run = api().run, status = $('#res-status'), T = (ar, en) => L(ui(), ar, en);
        const say = text => { run.cloudNote = text; api().save(); if (status) status.textContent = text; };
        if (run.case?.demo || !window.SpeechCloud) return say(T('معاينة بحالة تجريبية: لا يُحفظ شيء.', 'Preview with a sample case: nothing is saved.'));
        const button = $('[data-res="save"]'); if (button) button.disabled = true;
        say(T('جارٍ الحفظ…', 'Saving…'));
        try {
            if (!(await window.SpeechCloud.user())) await window.SpeechCloud.signIn();
            const saved = await window.SpeechCloud.saveAssessment({
                form: 'speech-perception', title: 'إدراك الكلام (تقييم غير رسمي)', date: dateOf(run), examiner: run.examiner ?? get(EXAMINER, ''),
                child: { id: run.case.id, name: run.case.name, birth: run.case.birth || undefined },
                sections: sections(run), assessmentId: run.cloudId || undefined
            });
            run.cloudId = saved.assessmentId;
            say(T('حُفظ في صفحة التقارير.', 'Saved to the reports page.'));
            render($('.run'));
        } catch (error) {
            // Not saved (no such case any more, or offline): kept on this device in the forms dashboard's «غير مرتبطة» box.
            keepUnlinked(run);
            say(`${window.SpeechCloud.explain?.(error) || T('تعذّر الحفظ.', 'Could not save.')} ${T('حُفظ على هذا الجهاز في «غير مرتبطة» بلوحة النماذج.', 'Kept on this device under «Unlinked» on the forms dashboard.')}`);
        } finally { const b = $('[data-res="save"]'); if (b) b.disabled = false; }
    }

    document.addEventListener('click', event => {
        const act = event.target.closest('[data-res]')?.dataset.res;
        if (act === 'print') print();
        if (act === 'save') saveCloud();
        // The report (and its PDF) follows the page language.
        if (act === 'lang') document.getElementById('lang')?.click();
    });
    window.SPResults = { render, report, sections };
})();
