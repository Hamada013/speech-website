/* Speech perception test: screens, language switch and the new-test setup.
   Static texts live in data-ar / data-en; screens are sections with data-view, opened by #hash.
   Cases come from the clinic database (forms/speech-cloud.js). Opened from a file or with ?demo, it shows sample cases. */
(() => {
    'use strict';
    const D = window.SP_DATA, $ = s => document.querySelector(s);
    const store = {
        get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
        set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } }
    };
    let lang = store.get('speech-perception-lang', 'ar');
    const t = item => item[lang] ?? item.ar;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // ---- Language ----
    function applyLang() {
        const root = document.documentElement;
        root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.querySelectorAll('[data-ar]').forEach(el => { el.textContent = el.dataset[lang]; });
        document.querySelectorAll('[data-label-ar]').forEach(el => { el.setAttribute('aria-label', el.dataset[lang === 'ar' ? 'labelAr' : 'labelEn']); el.title = el.getAttribute('aria-label'); });
        document.querySelectorAll('[data-ph-ar]').forEach(el => { el.placeholder = el.dataset[lang === 'ar' ? 'phAr' : 'phEn']; });
        const button = $('#lang');
        window.SPRun?.refresh();
        if (button) { button.textContent = lang === 'ar' ? 'EN' : 'ع'; button.setAttribute('aria-label', lang === 'ar' ? 'English' : 'العربية'); }
        renderSetup();
        resumeNote?.();
    }

    // ---- Screens ----
    function show() {
        const view = (location.hash.slice(1) || 'home');
        const known = [...document.querySelectorAll('[data-view]')].map(el => el.dataset.view);
        const name = known.includes(view) ? view : 'home';
        if (name === 'run' && !window.SPRun?.active()) { go('home'); return; }
        document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== name; });
        // The page itself never scrolls; a tap near the bottom must not leave it shifted on the next screen.
        document.scrollingElement.scrollTop = 0;
        if (name === 'new') { loadCases(); renderSetup(); }
        if (name === 'run') window.SPRun.refresh();
    }
    function go(view) { location.hash = view === 'home' ? '' : view; }

    // ---- Launch animation: plays on a direct open or reload, not when coming back. ----
    function splash() {
        const el = $('#splash'); if (!el) return;
        const nav = performance.getEntriesByType?.('navigation')[0];
        if ((nav && nav.type === 'back_forward') || location.hash) { el.classList.add('skip'); return; }
        el.addEventListener('animationend', event => { if (event.animationName === 'splash-out') el.classList.add('skip'); });
        el.addEventListener('click', () => el.classList.add('skip'));
    }

    // ---- Cases ----
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
    const SAMPLE = [
        { id: 'd1', name: 'ليان سليمان', code: '482913', birth: '2020-05-14', demo: true },
        { id: 'd2', name: 'عمر بركات', code: '731206', birth: '1991-02-02', demo: true },
        { id: 'd3', name: 'كريم عباس', code: '155480', birth: '2022-09-30', demo: true },
        { id: 'd4', name: 'جود فارس', code: '318077', birth: '2023-03-11', demo: true },
        { id: 'd5', name: 'منى حداد', code: '902614', birth: '1968-07-21', demo: true }
    ];
    const cloud = { state: 'idle', list: [] };
    // Opened from a case file on the forms dashboard (?case=<id>): that case is chosen as soon as the list arrives.
    let wanted = new URLSearchParams(location.search).get('case');
    function pickWanted() {
        if (!wanted) return;
        const found = cloud.list.find(c => c.id === wanted);
        wanted = null; history.replaceState(null, '', location.pathname + location.hash);
        if (found) chooseCase(found);
    }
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
    const ageOf = birth => { if (!birth) return null; const b = new Date(birth), n = new Date(); let y = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) y--; return y; };
    const ageText = years => years == null ? '' : lang === 'ar' ? `${years} ${years >= 3 && years <= 10 ? 'سنوات' : 'سنة'}` : `${years} y`;
    const fmtCode = code => String(code || '').replace(/\D/g, '').replace(/^(\d{3})(\d{3})$/, '$1-$2');
    const norm = s => (window.SpeechCloud?.normalizeName || (x => String(x).trim().toLowerCase()))(s);

    function renderCases() {
        const note = $('#cloud-note'), list = $('#case-list'); if (!list) return;
        note.hidden = true;
        if (cloud.state === 'loading') { list.innerHTML = `<p class="muted pad">${lang === 'ar' ? 'جارٍ التحميل…' : 'Loading…'}</p>`; return; }
        if (cloud.state === 'signed-out') {
            note.hidden = false;
            note.innerHTML = `${lang === 'ar' ? 'سجّل الدخول بحساب العيادة لعرض الحالات.' : 'Sign in with the clinic account to see the cases.'} <button type="button" class="chip" id="sign-in">${lang === 'ar' ? 'تسجيل الدخول' : 'Sign in'}</button>`;
            $('#sign-in').onclick = () => window.SpeechCloud.signIn().catch(() => {});
            list.innerHTML = ''; return;
        }
        if (cloud.state === 'error') { note.hidden = false; note.textContent = cloud.error; list.innerHTML = ''; return; }
        if (cloud.demo) { note.hidden = false; note.textContent = lang === 'ar' ? 'معاينة: حالات تجريبية.' : 'Preview: sample cases.'; }
        const q = norm($('#case-search').value || ''), digits = q.replace(/\D/g, '');
        const rows = cloud.list.filter(c => !q || norm(c.name).includes(q) || (digits && String(c.code || '').includes(digits)))
            .sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
        list.innerHTML = rows.map(c => `<button type="button" class="case-row" role="option" data-id="${esc(c.id)}">
            <b>${esc(c.name)}</b><small><bdi dir="ltr">${esc(fmtCode(c.code))}</bdi>${c.birth ? ' · ' + ageText(ageOf(c.birth)) : ''}</small></button>`).join('')
            || `<p class="muted pad">${lang === 'ar' ? 'لا توجد حالة بهذا الاسم. أضفها من لوحة النماذج (+).' : 'No case with this name. Add it on the forms dashboard (+).'}</p>`;
        list.querySelectorAll('.case-row').forEach(row => row.onclick = () => chooseCase(cloud.list.find(c => c.id === row.dataset.id)));
    }

    // ---- The new-test setup ----
    const setup = store.get('speech-perception-setup', null) || {};
    setup.session ??= 'm1'; setup.ear ??= 'right'; setup.device ??= 'ci'; setup.lang ??= 'ar'; setup.errors ??= [];
    function groupFor(years) { return (D.groups.find(g => years != null && years >= g.from && years < g.to) || D.groups[2]).id; }
    function chooseCase(c) {
        setup.case = c ? { id: c.id, name: c.name, code: c.code, birth: c.birth || null, ...(c.demo ? { demo: true } : {}) } : null;
        if (c) { setup.group = groupFor(ageOf(c.birth)); setup.tests = null; }
        save(); renderSetup();
    }
    const save = () => store.set('speech-perception-setup', setup);

    function chips(id, items, key) {
        const box = $('#' + id); if (!box) return;
        box.innerHTML = items.map(item => `<button type="button" class="chip${setup[key] === item.id ? ' on' : ''}" aria-pressed="${setup[key] === item.id}" data-v="${item.id}">${esc(t(item))}</button>`).join('');
        box.querySelectorAll('button').forEach(b => b.onclick = () => { setup[key] = b.dataset.v; if (key === 'group') setup.tests = null; save(); renderSetup(); });
    }
    function renderSetup() {
        if (!$('#f-session')) return;
        const chosen = $('#case-chosen'), pick = $('#case-pick');
        $('.setup-body').classList.toggle('has-case', !!setup.case);
        if (setup.case) {
            const years = ageOf(setup.case.birth);
            chosen.hidden = false; pick.hidden = true;
            chosen.innerHTML = `<div class="who"><span class="av">${esc(setup.case.name.trim()[0] || '')}</span><div><b>${esc(setup.case.name)}</b><small><bdi dir="ltr">${esc(fmtCode(setup.case.code))}</bdi>${years != null ? ' · ' + ageText(years) : ''}</small></div></div>
                <button type="button" class="chip" id="case-change">${lang === 'ar' ? 'تغيير' : 'Change'}</button>`;
            $('#case-change').onclick = () => chooseCase(null);
        } else { chosen.hidden = true; pick.hidden = false; renderCases(); }

        chips('f-session', D.sessions, 'session');
        chips('f-ear', D.ears, 'ear');
        chips('f-device', D.devices, 'device');
        chips('f-lang', [{ id: 'ar', ar: 'عربي', en: 'Arabic' }, { id: 'en', ar: 'English', en: 'English' }], 'lang');
        setup.group ??= 'a5';
        chips('f-group', D.groups, 'group');

        const group = D.groups.find(g => g.id === setup.group);
        // The home «Ling» and «Questions» cards open this screen with only those tests ticked.
        setup.tests ??= setup.preset === 'ling' ? ['ling']
            : setup.preset === 'questions' ? group.tests.map(([id]) => id).filter(id => D.tests[id].mode === 'questions')
            : group.tests.filter(([, on]) => on).map(([id]) => id);
        const box = $('#f-tests');
        box.innerHTML = group.tests.map(([id]) => { const test = D.tests[id], on = setup.tests.includes(id);
            return `<button type="button" class="test${on ? ' on' : ''}" aria-pressed="${on}" data-id="${id}"><span class="tick" aria-hidden="true"></span><span class="name">${esc(t(test))}</span><span class="muted">${test.min} ${lang === 'ar' ? 'د' : 'min'}</span></button>`; }).join('');
        box.querySelectorAll('.test').forEach(b => b.onclick = () => {
            const id = b.dataset.id; setup.tests = setup.tests.includes(id) ? setup.tests.filter(x => x !== id) : [...setup.tests, id]; save(); renderSetup();
        });

        const errors = $('#f-errors');
        errors.innerHTML = setup.errors.map((e, i) => `<button type="button" class="chip on err" data-i="${i}" aria-label="${lang === 'ar' ? 'حذف' : 'Remove'} ${esc(e.from)} ← ${esc(e.to)}">${esc(e.from)} ← ${esc(e.to)}<span aria-hidden="true">&nbsp;×</span></button>`).join('')
            || `<span class="muted">${lang === 'ar' ? 'لا يوجد' : 'None'}</span>`;
        errors.querySelectorAll('.err').forEach(b => b.onclick = () => { setup.errors.splice(Number(b.dataset.i), 1); save(); renderSetup(); });

        const minutes = setup.tests.reduce((sum, id) => sum + (D.tests[id]?.min || 0), 0);
        $('#total').textContent = setup.tests.length ? (lang === 'ar' ? `${setup.tests.length} اختبارات · حوالي ${minutes} دقيقة` : `${setup.tests.length} tests · about ${minutes} min`) : '';
        $('#start').disabled = !setup.case || !setup.tests.length;
        $('#start').title = !setup.case ? (lang === 'ar' ? 'اختر الحالة أولاً' : 'Choose the case first') : '';
    }

    // «Continue a test»: names the unfinished case, or shows there is none.
    function resumeNote() {
        const note = $('#resume-note'), card = $('[data-go="resume"]'); if (!note) return;
        const saved = store.get('speech-perception-run', null);
        card.classList.toggle('dim', !saved);
        note.textContent = saved ? (saved.case?.name || '') : (lang === 'ar' ? 'لا يوجد' : 'None');
    }
    // The cloud button: green once signed in to the clinic account; it opens the forms dashboard.
    function cloudButton() {
        const button = $('#open-dashboard'); if (!button) return;
        if (window.SpeechCloud && !DEMO) window.SpeechCloud.onUser(user => button.classList.toggle('on', !!user));
        // Opens the forms dashboard (every case's assessments in one file).
        button.addEventListener('click', () => { location.href = '../../dashboard/index.html'; });
    }

    document.addEventListener('DOMContentLoaded', () => {
        if (wanted && !location.hash) { setup.preset = null; setup.tests = null; history.replaceState(null, '', location.pathname + location.search + '#new'); }
        splash();
        applyLang(); show();
        addEventListener('hashchange', show);
        $('#lang')?.addEventListener('click', () => { lang = lang === 'ar' ? 'en' : 'ar'; store.set('speech-perception-lang', lang); applyLang(); });
        document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
            const to = b.dataset.go;
            if (to === 'resume') return window.SPRun?.resume();
            if (['new', 'ling', 'questions'].includes(to) && b.closest('.actions')) {
                setup.preset = to === 'new' ? null : to; setup.tests = null; save(); return go('new');
            }
            go(to);
        }));
        resumeNote();
        addEventListener('hashchange', resumeNote);
        cloudButton();
        $('#case-search')?.addEventListener('input', renderCases);
        $('#err-add')?.addEventListener('click', () => {
            const from = $('#err-from').value.trim(), to = $('#err-to').value.trim();
            if (!from || !to) return;
            setup.errors.push({ from, to }); $('#err-from').value = $('#err-to').value = ''; save(); renderSetup();
        });
        $('#start')?.addEventListener('click', () => { if (setup.case && setup.tests.length) window.SPRun?.start(setup); });

    });
})();
