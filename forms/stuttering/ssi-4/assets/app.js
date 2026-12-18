/* SSI-4: case → age group and reader → samples. Each sample is recorded, filled in by the helper on this Mac (words, times,
   possible stutters), then corrected by the therapist word by word. Everything is kept on this device while it is filled.
   Then physical signs, results (score.js, charts.js), PDF, and saving under the case in the clinic cloud (form 'ssi-4').
   Opened with ?demo (or from a file) it uses sample cases and saves nothing to the cloud. */
(() => {
    'use strict';
    const P = window.SSI_PASSAGES, A = window.SSIAudio, $ = s => document.querySelector(s);
    const KEY = { lang: 'ssi4-lang', setup: 'ssi4-setup', run: 'ssi4-run', history: 'ssi4-history', marks: 'ssi4-marks', examiner: 'speech-perception-examiner', unlinked: 'speech-forms-unlinked' };
    const get = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const put = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let lang = get(KEY.lang, 'ar');
    const T = (ar, en) => lang === 'ar' ? ar : en, t = item => item[lang] ?? item.ar;
    const ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
    const icon = d => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const I = { back: '<path d="M9 18l6-6-6-6"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', pause: '<path d="M9 6v12M15 6v12"/>', play: '<path d="M8 5v14l11-7z"/>',
        stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>', file: '<path d="M12 16V5M8 9l4-4 4 4M5 15v4h14v-4"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', no: '<path d="M7 7l10 10M17 7L7 17"/>',
        trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>', auto: '<path d="M5 19L15 9M14 4v3M19 9h-3M18 5l-1.5 1.5M9 4v2M20 14h-2"/>' };
    const GROUPS = [{ id: 'pre', ar: 'قبل المدرسة', en: 'Preschool' }, { id: 'school', ar: 'عمر المدرسة', en: 'School age' }, { id: 'adult', ar: 'بالغ', en: 'Adult' }];
    const SPEECH = [{ id: 'ar', ar: 'العربية', en: 'Arabic' }, { id: 'en', ar: 'الإنجليزية', en: 'English' }];
    const READER = [{ id: 'yes', ar: 'يقرأ', en: 'Reader' }, { id: 'no', ar: 'لا يقرأ', en: 'Nonreader' }];
    const TOPICS = { pre: [['ألعابك المفضلة', 'Favourite toys'], ['ماذا تفعل في الحديقة؟', 'At the park'], ['احكِ عن عائلتك', 'Your family']],
        school: [['مدرستك وأصدقاؤك', 'School and friends'], ['فيلم أو لعبة تحبها', 'A film or game you like'], ['احكِ عن رحلة', 'A trip']],
        adult: [['عملك أو دراستك', 'Work or studies'], ['يومك المعتاد', 'A usual day'], ['مكان تحب زيارته', 'A place you like']] };
    const KINDS = { rep: ['تكرار', 'Repetition'], pro: ['إطالة', 'Prolongation'], block: ['توقف', 'Block'], hand: ['تأتأة', 'Stutter'] };
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');

    // ---- Syllables of a written word without vowel marks: an estimate; the therapist can change it ----
    function syllables(word) {
        const w = word.normalize('NFC').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[^\u0621-\u064Aa-zA-Z]/g, '');
        if (!w) return /\d/.test(word) ? 2 : 1;
        if (/^[a-z]/i.test(w)) return window.SSI_ENGLISH_SYLLABLES(word);
        const c = [...w], long = i => /[اآىة]/.test(c[i]) || (/[وي]/.test(c[i]) && i > 0 && !/[اآوىية]/.test(c[i + 1] || '') && !/[اآى]/.test(c[i - 1]));
        let n = 0, k = 0, seen = false;
        c.forEach((_, i) => { if (!long(i)) { k++; return; } n += 1 + (seen ? (k <= 2 ? 0 : Math.floor(k / 2)) : Math.round(Math.max(0, k - 1) * .7)); k = 0; seen = true; });
        n += seen ? (k <= 1 ? 0 : Math.floor(k / 2)) : Math.ceil(k / 2);
        return Math.max(1, n);
    }

    // ---- Cases (same list as the forms dashboard) ----
    const SAMPLE = [{ id: 'd1', name: 'كريم عباس', code: '155480', birth: '2022-03-30', demo: true }, { id: 'd2', name: 'ليان سليمان', code: '482913', birth: '2017-05-14', demo: true }, { id: 'd3', name: 'عمر بركات', code: '731206', birth: '1991-02-02', demo: true }];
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
    function renderCases() {
        const note = $('#cloud-note'), list = $('#case-list'); note.hidden = true; list.innerHTML = '';
        if (cloud.state === 'loading') { list.innerHTML = `<p class="muted pad">${T('جارٍ التحميل…', 'Loading…')}</p>`; return; }
        if (cloud.state === 'signed-out') {
            note.hidden = false;
            note.innerHTML = `${T('سجّل الدخول بحساب العيادة لعرض الحالات.', 'Sign in with the clinic account to see the cases.')} <button type="button" class="chip" id="sign-in">${T('تسجيل الدخول', 'Sign in')}</button>`;
            $('#sign-in').onclick = () => window.SpeechCloud.signIn().catch(() => {}); return;
        }
        if (cloud.state === 'error') { note.hidden = false; note.textContent = cloud.error; return; }
        if (cloud.demo) { note.hidden = false; note.textContent = T('معاينة بحالات تجريبية.', 'Preview with sample cases.'); }
        const q = norm($('#case-search').value || ''), digits = q.replace(/\D/g, '');
        const rows = cloud.list.filter(c => !q || norm(c.name).includes(q) || (digits && String(c.code || '').includes(digits))).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
        list.innerHTML = rows.map(c => `<button type="button" class="case-row" data-id="${esc(c.id)}"><b>${esc(c.name)}</b><small>${ltr(fmtCode(c.code))}${c.birth ? ' · ' + ageText(ageOf(c.birth)) : ''}</small></button>`).join('')
            || `<p class="muted pad">${T('لا توجد حالة بهذا الاسم. أضفها من لوحة النماذج (+).', 'No case with this name. Add it on the forms dashboard (+).')}</p>`;
        list.querySelectorAll('.case-row').forEach(row => row.onclick = () => chooseCase(cloud.list.find(c => c.id === row.dataset.id)));
    }

    // ---- Setup ----
    const setup = { group: 'school', reader: 'yes', speech: 'ar', band: 1, text: 'a1', ...get(KEY.setup, {}) };
    function chooseCase(c) {
        setup.case = c ? { id: c.id, name: c.name, code: c.code, birth: c.birth || null, gender: c.gender || null, ...(c.demo ? { demo: true } : {}) } : null;
        const y = c && ageOf(c.birth);
        // First guess from the age; the therapist can change all three.
        if (y != null) { setup.group = y < 6 ? 'pre' : y < 17 ? 'school' : 'adult'; setup.reader = y < 8 ? 'no' : 'yes'; setup.band = y < 9 ? 1 : y < 12 ? 2 : y < 18 ? 3 : 4; }
        put(KEY.setup, setup); renderSetup();
    }
    function chips(id, items, key) {
        const box = $('#' + id);
        box.innerHTML = items.map(x => `<button type="button" class="chip${setup[key] === x.id ? ' on' : ''}" aria-pressed="${setup[key] === x.id}" data-v="${x.id}">${esc(t(x))}</button>`).join('');
        box.querySelectorAll('button').forEach(b => b.onclick = () => { setup[key] = key === 'band' ? +b.dataset.v : b.dataset.v; put(KEY.setup, setup); renderSetup(); $(`#${id} [data-v="${b.dataset.v}"]`).focus(); });
    }
    // A text this case has not read before, so a repeated visit is not helped by memory.
    const freshText = texts => { const used = (get(KEY.history, {})[setup.case?.id] || []).map(v => v.passage); return (texts.find(p => !used.includes(p.id)) || texts[0]).id; };
    function renderSetup() {
        const chosen = $('#case-chosen'), c = setup.case;
        $('.setup-body').classList.toggle('has-case', !!c); chosen.hidden = !c; $('#case-pick').hidden = !!c;
        if (c) {
            const y = ageOf(c.birth);
            chosen.innerHTML = `<div class="who"><span class="av">${esc(c.name.trim()[0] || '')}</span><div><b>${esc(c.name)}</b><small>${ltr(fmtCode(c.code))}${y != null ? ' · ' + ageText(y) : ''}</small></div></div><button type="button" class="chip" id="case-change">${T('تغيير', 'Change')}</button>`;
            $('#case-change').onclick = () => chooseCase(null);
        } else renderCases();
        chips('f-group', GROUPS, 'group'); chips('f-speech', SPEECH, 'speech'); chips('f-reader', READER, 'reader');
        const texts = P.filter(p => p.lang === setup.speech && p.band === setup.band); if (!texts.some(p => p.id === setup.text)) setup.text = freshText(texts);
        chips('f-band', window.SSI_BANDS, 'band'); chips('f-passage', texts.map(p => ({ id: p.id, ar: p.title, en: p.title })), 'text');
        $('#f-passage-box').hidden = setup.reader !== 'yes';
        $('#plan-note').textContent = setup.reader === 'yes' ? T('عينة قراءة وعينة كلام', 'One reading and one speaking sample') : T('عينتا كلام', 'Two speaking samples');
        $('#start').disabled = !c;
    }

    // ---- The assessment ----
    let run = get(KEY.run, null), at = null, picked = null;
    const save = () => put(KEY.run, run);
    // The language the client speaks in the samples, whatever the language of the screens.
    const spoken = () => run.speech === 'en' ? 'lang="en" dir="ltr"' : 'lang="ar" dir="rtl"';
    const OLD_TEXTS = { p1: 'a1', p2: 'b1', p3: 'd1', e1: 'ea1', e2: 'eb1', e3: 'ed1' };
    const passage = () => P.find(p => p.id === (OLD_TEXTS[run.passage] || run.passage));
    // Vowel marks on or off (Arabic). Readers of unmarked text mostly drop the word endings, so the count follows: s.endings.
    let marks = get(KEY.marks, true);
    const shown = text => marks ? text : window.SSI_PLAIN(text), marked = () => run.speech !== 'en';
    const marksBtn = () => `<button type="button" class="marks-btn${marks ? ' on' : ''}" data-act="marks" aria-pressed="${marks}">${T('التشكيل', 'Vowel marks')}</button>`;
    const readWords = endings => passage().words.map(w => ({ w: w.w, n: endings ? w.n : w.m }));
    const sampleDefs = () => [run.reader === 'yes' ? { id: 's1', read: true, ar: 'القراءة', en: 'Reading' } : { id: 's1', ar: 'كلام 1', en: 'Speaking 1' },
        { id: 's2', ar: run.reader === 'yes' ? 'الكلام' : 'كلام 2', en: run.reader === 'yes' ? 'Speaking' : 'Speaking 2' }, { id: 's3', optional: true, ar: 'خارج العيادة', en: 'Beyond the clinic' }];
    const def = id => sampleDefs().find(d => d.id === id), audioId = id => `${run.started}/${id}`;
    const counted = s => (s.events || []).filter(e => e.ok !== false);
    const pending = s => (s.events || []).filter(e => e.ok == null);
    const inside = (s, i) => s.last == null || i <= s.last;
    const score = window.SSIScore.sample;
    const pctText = v => v == null ? '—' : v.toFixed(1) + '%';
    function stats(s) {
        const r = score(s), soft = pending(s).length;
        return `<div class="stats"><div><strong>${r.syl}</strong><span>${T('مقطع', 'syllables')}</span></div><div><strong>${r.st}</strong><span>${T('تأتأة', 'stutters')}</span></div>
            <div class="main"><strong>${ltr(pctText(r.pct))}</strong><span>${soft ? T('نسبة مبدئية', 'before review') : T('من المقاطع', 'of syllables')}</span></div>
            <div><strong>${r.mean == null ? '—' : ltr(r.mean.toFixed(1))}</strong><span>${T('ثانية، أطول 3', 's, longest 3')}</span></div></div>`;
    }
    function renderSamples() {
        const box = $('[data-view=samples]');
        const cards = sampleDefs().map(d => {
            const s = run.samples[d.id], ready = s && (s.words || s.syl), left = s && pending(s).length;
            return `<article class="sample${ready ? ' ready' : ''}"><header><h2>${esc(t(d))}</h2>${d.optional ? `<small>${T('اختياري', 'optional')}</small>` : ''}</header>
                ${ready ? stats(s) : `<p class="muted">${s?.audio ? T('مسجّلة ولم تُعبّأ بعد.', 'Recorded, not filled in yet.') : d.read ? `${esc(passage().title)} · ${marks || !marked() ? passage().syllables : passage().short} ${T('مقطعاً', 'syllables')}` : T('حديث من 150 مقطعاً أو أكثر', 'Conversation, 150 syllables or more')}</p>`}
                ${ready && score(s).syl < 150 ? `<p class="warn">${T('أقل من 150 مقطعاً: العينة قصيرة.', 'Under 150 syllables: the sample is short.')}</p>` : ''}
                <div class="sample-foot">${ready && s.words ? `<button type="button" class="big" data-open-words="${d.id}">${left ? `${T('راجع', 'Review')} ${left}` : T('عرض وتعديل', 'View and edit')}</button>` : s?.audio && !ready ? `<button type="button" class="big" data-fill="${d.id}">${T('تعبئة تلقائية', 'Fill in')}</button>` : ''}
                <button type="button" class="${ready || s?.audio ? 'chip' : 'big'}" data-record="${d.id}">${ready || s?.audio ? T('تسجيل جديد', 'Record again') : T('سجّل', 'Record')}</button></div></article>`;
        }).join('');
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-go="home" aria-label="${T('الرئيسية (يبقى محفوظاً)', 'Home (kept)')}">${icon(I.back)}</button><h1>${esc(run.case.name)}</h1><span class="muted">${ltr(run.date)}</span></div>
            <div class="samples">${cards}${physicalCard()}</div>
            <div class="start-row"><span class="muted">${missingText(window.SSIScore.total(run))}</span><button type="button" class="start" data-go="results">${T('النتيجة', 'Results')}</button></div>`;
    }

    // ---- Recording ----
    let live = null, auto = false;
    const clock = () => live ? live.before + (live.since ? performance.now() - live.since : 0) : 0;
    const mmss = ms => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    async function openRecord(id) {
        at = id; live = { state: 'ready', before: 0, since: 0, presses: [], syl: 0 };
        go('record'); renderRecord(); auto = await A.helper(); if (live?.state === 'ready') renderRecord();
    }
    function renderRecord(message = '') {
        const box = $('[data-view=record]'), d = def(at); if (!live) return;
        const s = live.state, fluent = !auto && !d.read, again = run.samples[at];
        if (s === 'filling') {
            box.innerHTML = `<div class="center"><span class="spin" aria-hidden="true"></span><p class="end-line">${T('جارٍ التعبئة…', 'Filling in…')}</p><p class="muted">${T('يكتب الكلام ويبحث عن التأتأة على هذا الجهاز.', 'Writing the words and looking for stutters on this Mac.')}</p></div>`; return;
        }
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-act="leave" aria-label="${T('رجوع', 'Back')}">${icon(I.back)}</button><h1>${esc(t(d))}</h1>${d.read && marked() ? marksBtn() : ''}
                <button type="button" class="mode${auto ? ' on' : ''}" data-act="helper">${icon(auto ? I.auto : I.no)}<span>${auto ? T('تعبئة تلقائية', 'Automatic') : T('عد يدوي', 'By hand')}</span></button><span class="time" id="time">${mmss(clock())}</span></div>
            ${message ? `<p class="warn inline" role="alert">${esc(message)}</p>` : ''}
            ${!auto && s === 'ready' ? `<p class="note inline">${T('برنامج التعبئة غير مشغّل على هذا الجهاز. شغّله ثم اضغط «عد يدوي» لإعادة المحاولة، أو تابع العد بنفسك.', 'The helper is not running on this device. Start it and press «By hand» to try again, or count yourself.')}</p>` : ''}
            <div class="stage-text" tabindex="0">${d.read ? `<p class="passage" ${spoken()}>${esc(shown(passage().text))}</p>` : `<div class="topics"><h2>${T('أفكار للحديث', 'Things to talk about')}</h2>${TOPICS[run.group].map(x => `<span ${spoken()}>${esc(x[run.speech === 'en' ? 1 : 0])}</span>`).join('')}</div>`}</div>
            <div class="level" aria-hidden="true"><i id="level"></i></div>
            <div class="pads${fluent ? ' two' : ''}" dir="rtl">${fluent ? `<button type="button" class="pad fluent" data-pad="f" ${s === 'on' ? '' : 'disabled'}><b>${T('مقطع طليق', 'Fluent syllable')}</b><small id="n-f">${live.syl}</small></button>` : ''}
                <button type="button" class="pad stut" data-pad="s" ${s === 'on' ? '' : 'disabled'}><b>${T('تأتأة', 'Stutter')}</b><small id="n-s">${live.presses.length}</small><em>${auto ? T('اختياري: اضغط طوال التأتأة', 'Optional: hold while it lasts') : T('اضغط طوال التأتأة لقياس مدتها', 'Hold while it lasts to time it')}</em></button></div>
            <div class="start-row">${s === 'ready' ? `<label class="chip filepick">${icon(I.file)}<span>${T('ملف صوتي', 'Audio file')}</span><input type="file" id="pick-file" accept="audio/*,video/*" class="sr"></label><button type="button" class="start" data-act="rec">${icon(I.mic)}<span>${again ? T('سجّل بدل السابق', 'Record over the last one') : T('ابدأ التسجيل', 'Start recording')}</span></button>`
                : `<button type="button" class="chip nav" data-act="pause">${icon(s === 'on' ? I.pause : I.play)}<span>${s === 'on' ? T('إيقاف مؤقت', 'Pause') : T('متابعة', 'Continue')}</span></button><button type="button" class="start" data-act="finish">${icon(I.stop)}<span>${T('إنهاء', 'Finish')}</span></button>`}</div>`;
        $('#pick-file')?.addEventListener('change', e => e.target.files[0] && finish(e.target.files[0]));
    }
    async function record() {
        try { live.rec = await A.start(v => { const el = $('#level'); if (el) el.style.inlineSize = v * 100 + '%'; }); }
        catch { return renderRecord(T('لا يوجد إذن للميكروفون. اسمح به من إعدادات المتصفح، أو اختر ملفاً صوتياً.', 'The microphone is not allowed. Allow it in the browser settings, or choose an audio file.')); }
        if (!live || location.hash !== '#record') return;
        live.state = 'on'; live.since = performance.now(); renderRecord();
        live.tick = setInterval(() => { const el = $('#time'); if (el) el.textContent = mmss(clock()); }, 250);
    }
    function pause() {
        if (live.state === 'on') { live.before = clock(); live.since = 0; live.state = 'paused'; live.rec.pause(); }
        else { live.since = performance.now(); live.state = 'on'; live.rec.resume(); }
        renderRecord();
    }
    function drop() { if (!live) return; clearInterval(live.tick); live.rec?.stop(); live = null; }
    async function finish(file) {
        const me = live; release(); clearInterval(me.tick); me.before = clock(); me.since = 0;
        const blob = file || await me.rec.stop(), id = at;
        run.samples[id] = { audio: true, seconds: Math.round(me.before / 1000), presses: me.presses, ...(me.syl ? { syl: me.syl + me.presses.length } : {}) };
        const s = run.samples[id]; s.events = me.presses.map((p, n) => ({ id: 'h' + n, kind: 'hand', ms: p.ms, s: p.t / 1000, e: (p.t + (p.ms || 300)) / 1000, ok: true, i: null }));
        if (def(id).read) { s.endings = marks || !marked(); s.words = readWords(s.endings); s.last = null; }
        save(); buffer = null;
        try { await A.keep(audioId(id), blob); } catch { s.audio = false; save(); }
        auto = await A.helper();
        if (auto) return fill(id, blob);
        live = null; picked = null; go(s.words ? 'words' : 'samples');
    }
    async function fill(id, blob) {
        at = id; live = { state: 'filling', presses: [] }; go('record'); renderRecord();
        const d = def(id), s = run.samples[id];
        try {
            blob ||= await A.get(audioId(id)); if (!blob) throw new Error('no audio');
            const r = await A.transcribe(blob, d.read ? passage().text : '', run.speech === 'en' ? 'en' : 'ar');
            if (!r.words.length) throw new Error('empty');
            const own = d.read ? readWords(s.endings !== false) : []; s.words = r.words.map((w, i) => ({ ...w, n: d.read ? own[i].n : syllables(w.w) })); s.last = d.read && r.last != null && r.last < r.words.length - 1 ? r.last : null; s.seconds = r.seconds; s.odd = r.match != null && r.match < .4; delete s.syl;
            const near = time => s.words.reduce((b, w, i) => w.s != null && Math.abs(w.s - time) < Math.abs((s.words[b]?.s ?? 1e9) - time) ? i : b, 0);
            s.events = r.found.map((f, n) => ({ id: 'f' + n, kind: f.kind, s: f.s, e: f.e, ms: Math.round((f.e - f.s) * 1000), i: f.i, ok: null }));
            // A press while recording confirms the suggestion it falls on (the hand comes a little late); otherwise it stands alone.
            for (const [n, p] of (s.presses || []).entries()) {
                const time = p.t / 1000, hit = s.events.find(e => e.ok == null && time > e.s - .3 && time < e.e + 1.2);
                if (hit) hit.ok = true; else s.events.push({ id: 'h' + n, kind: 'hand', s: time, e: time + (p.ms || 300) / 1000, ms: p.ms, i: near(time - .4), ok: true });
            }
            s.events.sort((a, b) => a.s - b.s); save(); live = null; picked = null; go('words');
        } catch {
            save(); live = null; go('samples');
            $('.samples')?.insertAdjacentHTML('afterbegin', `<p class="warn" role="alert">${T('لم تكتمل التعبئة. التسجيل محفوظ: تأكد أن برنامج التعبئة مشغّل ثم أعد المحاولة.', 'Filling in did not finish. The recording is kept: check that the helper is running, then try again.')}</p>`);
        }
    }

    // Pads: a short press is a brief stutter; a held press (over 0.25 s) is timed.
    let held = null;
    function press(kind, el) {
        if (live?.state !== 'on') return;
        if (kind === 'f') { live.syl++; $('#n-f').textContent = live.syl; el?.classList.add('hit'); setTimeout(() => el?.classList.remove('hit'), 90); return; }
        if (!held) { held = { t: clock(), el }; el?.classList.add('hit'); }
    }
    function release() {
        if (!held || !live) return;
        const ms = clock() - held.t; live.presses.push({ t: Math.round(held.t), ms: ms >= 250 ? Math.round(ms) : null });
        held.el?.classList.remove('hit'); held = null; const n = $('#n-s'); if (n) n.textContent = live.presses.length;
    }

    // ---- Words: listen, confirm, correct ----
    let buffer = null, ctx = null, source = null;
    async function sound() {
        if (buffer?.id === audioId(at)) return buffer.data;
        const blob = await A.get(audioId(at)); if (!blob) return null;
        ctx ||= new AudioContext({ sampleRate: 24000 }); buffer = { id: audioId(at), data: await ctx.decodeAudioData(await blob.arrayBuffer()) }; return buffer.data;
    }
    function quiet() { if (source) { source.onended = null; try { source.stop(); } catch { /* ended */ } source = null; } document.querySelectorAll('.w.now').forEach(x => x.classList.remove('now')); const b = $('[data-act=play-all]'); if (b) b.innerHTML = playAll(false); }
    const playAll = on => `${icon(on ? I.pause : I.play)}<span>${on ? T('إيقاف', 'Stop') : T('استمع للكل', 'Play all')}</span>`;
    async function listen(from, to) {
        quiet(); const data = await sound().catch(() => null); if (!data) return;
        await ctx.resume(); const me = source = ctx.createBufferSource(), t0 = ctx.currentTime, start = Math.max(0, from), words = run.samples[at].words;
        me.buffer = data; me.connect(ctx.destination); me.start(0, start, to == null ? undefined : to - start); me.onended = () => source === me && quiet();
        if (to == null) { const b = $('[data-act=play-all]'); if (b) b.innerHTML = playAll(true); }
        (function follow() {
            if (source !== me) return; const now = start + ctx.currentTime - t0, i = words.findIndex(w => w.s <= now && w.e > now);
            document.querySelectorAll('.w.now').forEach(x => x.classList.remove('now')); document.querySelector(`.w[data-w="${i}"]`)?.classList.add('now'); requestAnimationFrame(follow);
        })();
    }
    const hear = e => listen(e.s - .5, e.e + .7);
    function wordsHtml(s) {
        return s.words.map((w, i) => {
            const ev = counted(s).filter(e => e.i === i), soft = ev.some(e => e.ok == null);
            return `<button type="button" class="w${ev.length ? soft ? ' soft' : ' st' : ''}${inside(s, i) ? '' : ' out'}${picked === i ? ' on' : ''}" data-w="${i}" aria-pressed="${picked === i}">${esc(shown(w.w))}${ev.length ? `<i aria-label="${T('تأتأة', 'stutters')}">${ev.length}</i>` : ''}</button>`;
        }).join(' ');
    }
    function renderWords() {
        const box = $('[data-view=words]'), s = run.samples[at], d = def(at); if (!s?.words) return go('samples');
        const left = pending(s), e = left[0], keep = $('.words')?.scrollTop || 0, total = s.events.filter(x => x.kind !== 'hand').length;
        const review = e ? `<section class="review"><div><b>${esc(T(...KINDS[e.kind]))}</b> ${T('عند', 'at')} «${esc(s.words[e.i].w.replace(/[.،:؟!]/g, ''))}» <small>${ltr((e.ms / 1000).toFixed(1))} ${T('ث', 's')} · ${total - left.length + 1} ${T('من', 'of')} ${total}</small></div>
                <div class="review-acts"><button type="button" class="chip" data-hear="${e.id}">${icon(I.play)}<span>${T('استمع', 'Listen')}</span></button><button type="button" class="yes" data-ok="${e.id}">${icon(I.check)}<span>${T('تأتأة', 'Stutter')}</span></button><button type="button" class="nope" data-no="${e.id}">${icon(I.no)}<span>${T('ليست تأتأة', 'Not a stutter')}</span></button></div></section>` : '';
        const w = picked != null ? s.words[picked] : null, mine = w ? counted(s).filter(x => x.i === picked) : [], long = mine.slice().sort((a, b) => (b.ms || 0) - (a.ms || 0))[0];
        const step = (key, label, n) => `<div class="step"><span>${label}</span><button type="button" data-step="${key}" data-by="-1" aria-label="${label} −1">−</button><b>${n}</b><button type="button" data-step="${key}" data-by="1" aria-label="${label} +1">+</button></div>`;
        const edit = w ? `<section class="edit" aria-label="${T('تعديل الكلمة', 'Edit the word')}">
                ${d.read ? `<strong class="edit-w">${esc(shown(w.w))}</strong>` : `<input id="e-text" value="${esc(w.w)}" aria-label="${T('الكلمة', 'Word')}" dir="auto" autocomplete="off">`}
                ${step('st', T('تأتأة', 'Stutters'), mine.length)}${step('n', T('مقاطع', 'Syllables'), w.n)}
                ${mine.length ? `<label class="dur">${T('المدة (ث)', 'Length (s)')}<input id="e-ms" type="number" inputmode="decimal" min="0" max="120" step="0.1" value="${long.ms ? (long.ms / 1000).toFixed(1) : ''}"></label>` : ''}
                ${w.s != null && s.audio ? `<button type="button" class="chip" data-act="hear-word">${icon(I.play)}<span>${T('استمع', 'Listen')}</span></button>` : ''}
                ${d.read ? `<button type="button" class="chip" data-act="last">${icon(I.flag)}<span>${s.last === picked ? T('إلغاء التوقف', 'Clear the stop') : T('توقف هنا', 'Stopped here')}</span></button>` : `<button type="button" class="chip" data-act="del-word">${icon(I.trash)}<span>${T('حذف الكلمة', 'Delete word')}</span></button>`}
                <button type="button" class="tool" data-act="close-edit" aria-label="${T('إغلاق', 'Close')}">${icon(I.no)}</button></section>` : '';
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-act="to-samples" aria-label="${T('رجوع', 'Back')}">${icon(I.back)}</button><h1>${esc(t(d))}</h1>${d.read && marked() ? marksBtn() : ''}${s.audio ? `<button type="button" class="chip with-icon" data-act="play-all">${playAll(false)}</button>` : ''}</div>
            ${d.read && marked() ? `<div class="endings"><span>${T('قرأ أواخر الكلمات؟', 'Were the word endings read?')}</span>${[[true, 'نعم', 'Yes'], [false, 'لا', 'No']].map(([v, ar, en]) => `<button type="button" class="chip${(s.endings !== false) === v ? ' on' : ''}" aria-pressed="${(s.endings !== false) === v}" data-endings="${v}">${T(ar, en)}</button>`).join('')}</div>` : ''}${s.odd ? `<p class="warn inline">${T('ما سُمع لا يشبه نص القراءة المختار. تأكد من النص أو أعد التسجيل.', 'What was heard does not match the chosen passage. Check the passage or record again.')}</p>` : ''}${stats(s)}${review}
            <div class="words" ${spoken()}>${wordsHtml(s)}</div>
            ${edit || `<p class="muted hintline">${T('اضغط أي كلمة لتعديلها.', 'Tap any word to change it.')}</p>`}
            <div class="start-row"><span class="muted">${left.length ? `${left.length} ${T('للمراجعة', 'to review')}` : T('تمت المراجعة', 'Reviewed')}</span><button type="button" class="start" data-act="to-samples">${T('تم', 'Done')}</button></div>`;
        $('.words').scrollTop = keep; box.querySelector('.review') && document.querySelector(`.w[data-w="${e.i}"]`)?.classList.add('asked');
        $('#e-text')?.addEventListener('change', ev => { const v = ev.target.value.trim(); if (v) { w.w = v; w.n = syllables(v); save(); renderWords(); } });
        $('#e-ms')?.addEventListener('change', ev => { const v = parseFloat(ev.target.value); long.ms = v > 0 ? Math.round(v * 1000) : null; save(); renderWords(); });
    }
    function decide(id, ok) {
        const s = run.samples[at]; s.events.find(e => e.id === id).ok = ok; save(); renderWords();
        const next = pending(s)[0]; if (next) { document.querySelector(`.w[data-w="${next.i}"]`)?.scrollIntoView({ block: 'center' }); hear(next); } else quiet();
    }
    function step(key, by) {
        const s = run.samples[at], w = s.words[picked];
        if (key === 'n') { w.n = Math.max(1, Math.min(12, w.n + by)); w.fixed = true; }
        else if (by > 0) s.events.push({ id: 'm' + Date.now(), kind: 'hand', i: picked, s: w.s ?? null, e: w.e ?? null, ms: null, ok: true });
        else { const mine = counted(s).filter(e => e.i === picked), e = mine[mine.length - 1]; if (e) e.ok = false; }
        save(); renderWords(); $(`[data-step="${key}"][data-by="${by}"]`)?.focus();
    }
    function deleteWord() {
        const s = run.samples[at]; s.words.splice(picked, 1); s.events = s.events.filter(e => e.i !== picked).map(e => e.i > picked ? { ...e, i: e.i - 1 } : e); picked = null; save(); renderWords();
    }

    // ---- Physical signs ----
    const PHYS = [
        { id: 'sounds', ar: 'أصوات ملفتة', en: 'Distracting sounds', exAr: 'تنفس مسموع، صفير، نفخ، طقطقة', exEn: 'Audible breathing, whistling, blowing, clicks' },
        { id: 'face', ar: 'حركات الوجه', en: 'Facial movements', exAr: 'شد الفك أو الشفتين، خروج اللسان', exEn: 'Tense jaw or lips, tongue pushing out' },
        { id: 'head', ar: 'حركات الرأس', en: 'Head movements', exAr: 'للأمام أو للخلف، إبعاد النظر', exEn: 'Forward or back, looking away' },
        { id: 'limbs', ar: 'حركات الجسم والأطراف', en: 'Body and limb movements', exAr: 'اليدان، الساقان، الجذع، نقر القدم', exEn: 'Hands, legs, trunk, foot tapping' }];
    const SCALE = [['لا يوجد', 'None'], ['لا يُلاحظ إلا بالبحث عنه', 'Seen only if you look for it'], ['بالكاد يُلاحظ', 'Barely noticeable'], ['ملفت', 'Distracting'], ['ملفت جداً', 'Very distracting'], ['شديد ويبدو مؤلماً', 'Severe, looks painful']];
    const physSum = () => PHYS.every(p => run.phys?.[p.id] != null) ? PHYS.reduce((n, p) => n + run.phys[p.id], 0) : null;
    const physicalCard = () => { const v = physSum(); return `<article class="sample${v != null ? ' ready' : ''}"><header><h2>${T('المظاهر المصاحبة', 'Physical signs')}</h2></header>${v != null ? `<div class="stats one"><div class="main"><strong>${v}</strong><span>${T('من 20', 'of 20')}</span></div></div>` : `<p class="muted">${T('4 بنود من 0 إلى 5', '4 items, 0 to 5')}</p>`}<div class="sample-foot"><button type="button" class="big" data-go="physical">${v != null ? T('عرض وتعديل', 'View and edit') : T('قيّم', 'Rate')}</button></div></article>`; };
    function renderPhysical() {
        const box = $('[data-view=physical]'), v = physSum(), keep = $('.phys')?.scrollTop || 0;
        const row = (id, from, to, value) => `<div class="scale n${to - from + 1}">${Array.from({ length: to - from + 1 }, (_, i) => i + from).map(n => `<button type="button" data-phys="${id}" data-v="${n}" class="${value === n ? 'on' : ''}" aria-pressed="${value === n}" aria-label="${n}${to === 5 ? ` · ${T(...SCALE[n])}` : ''}">${n}</button>`).join('')}</div>`;
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-go="samples" aria-label="${T('رجوع', 'Back')}">${icon(I.back)}</button><h1>${T('المظاهر المصاحبة', 'Physical signs')}</h1><span class="sum">${v ?? '—'}<small>${T('من 20', 'of 20')}</small></span></div>
            <div class="phys">${PHYS.map(p => { const x = run.phys?.[p.id]; return `<section class="ph" aria-label="${esc(t(p))}"><div><h2>${esc(t(p))}</h2><p class="muted">${esc(T(p.exAr, p.exEn))}</p></div><div>${row(p.id, 0, 5, x)}<p class="said">${x != null ? T(...SCALE[x]) : '&nbsp;'}</p></div></section>`; }).join('')}
                <section class="ph" aria-label="${T('طبيعية الكلام', 'Speech naturalness')}"><div><h2>${T('طبيعية الكلام', 'Speech naturalness')} <small>${T('اختياري', 'optional')}</small></h2><p class="muted">${T('لا تدخل في المجموع', 'Not part of the total')}</p></div><div>${row('natural', 1, 9, run.phys?.natural)}<p class="said ends"><span>${T('1 طبيعي جداً', '1 very natural')}</span><span>${T('9 غير طبيعي أبداً', '9 very unnatural')}</span></p></div></section></div>
            <div class="start-row"><span class="muted">${v == null ? T('قيّم البنود الأربعة', 'Rate all four items') : ''}</span><button type="button" class="start" data-go="${v == null ? 'samples' : 'results'}">${v == null ? T('تم', 'Done') : T('النتيجة', 'Results')}</button></div>`;
        $('.phys').scrollTop = keep;
    }

    // ---- Earlier visits: this device, the clinic cloud, or the preview sample ----
    let charts = window.SSICharts({ T, esc }), past = { id: null, list: [] };
    const DEMO_PAST = [{ started: 'x1', date: '2026-06-10', group: 'school', total: 33, freq: 15, dur: 10, phys: 8, pcts: { s1: 14.2, s2: 17.5 } }, { started: 'x2', date: '2026-09-14', group: 'school', total: 27, freq: 13, dur: 8, phys: 6, pcts: { s1: 9.8, s2: 11.6 } }];
    const num = text => { const m = /^\s*(\d+(?:\.\d+)?)/.exec(text || ''); return m ? +m[1] : null; };
    async function loadPast(id) {
        if (past.id === id || !window.SpeechCloud) return;
        past = { id, list: [] };
        try {
            if (!(await window.SpeechCloud.user())) return;
            past.list = (await window.SpeechCloud.assessments(id)).filter(a => a.form === 'ssi-4').map(a => {
                const item = (title, label) => (a.sections || []).find(s => s.title === title)?.items.find(i => i.label === label)?.value, res = l => num(item('النتائج', l));
                return { cloudId: a.id, date: a.date || '', started: '', total: res('المجموع'), freq: res('التكرار'), dur: res('المدة'), phys: res('المظاهر المصاحبة'), pcts: Object.fromEntries(['s1', 's2', 's3'].map(s => [s, num(item('نسب التأتأة', `عينة ${s[1]}`))]).filter(x => x[1] != null)) };
            }).filter(v => v.total != null);
            if (location.hash === '#results') renderResults();
        } catch { past.id = null; /* offline: this device's visits still show */ }
    }
    function visitsBefore() {
        const local = (get(KEY.history, {})[run.case.id] || []).filter(v => v.started < run.started), ids = new Set([run.cloudId, ...local.map(v => v.cloudId)].filter(Boolean));
        const other = run.case.demo ? (run.case.id === 'd2' ? DEMO_PAST : []) : past.id === run.case.id ? past.list.filter(v => !ids.has(v.cloudId) && v.date <= run.date) : [];
        return [...local, ...other].sort((a, b) => a.date.localeCompare(b.date) || a.started.localeCompare(b.started));
    }
    function remember(r) {
        if (!r.done) return; const all = get(KEY.history, {}), list = (all[run.case.id] ||= []).filter(v => v.started !== run.started);
        list.push({ started: run.started, passage: run.reader === 'yes' ? passage().id : null, cloudId: run.cloudId, date: run.date, total: r.total, freq: r.freq, dur: r.dur, phys: r.phys, pcts: Object.fromEntries(Object.entries(r.samples).map(([k, v]) => [k, Math.round(v.pct * 10) / 10])) });
        all[run.case.id] = list; put(KEY.history, all);
    }

    // ---- Results ----
    const missingText = r => r.missing.length ? `${T('ينقص', 'Missing')}: ${r.missing.map(k => k === 'phys' ? T('المظاهر المصاحبة', 'Physical signs') : t(def(k))).join(T('، ', ', '))}` : r.pending ? `${r.pending} ${T('اقتراح لم يُراجع', 'suggestions not reviewed')}` : '';
    const KIND = ['rep', 'pro', 'block', 'hand'], KIND_COLOR = { rep: '#b04a34', pro: '#8a5a0c', block: '#6d4fc2', hand: '#5c7285' };
    function graphParts(r) {
        const before = visitsBefore(), prev = before[before.length - 1], C = charts.COLOR, M = window.SSIScore.MAX;
        const now = { date: run.date, total: r.total, freq: r.freq, dur: r.dur, phys: r.phys };
        const pcts = sampleDefs().filter(d => r.samples[d.id]).map(d => [t(d), r.samples[d.id].pct, 0, prev?.pcts?.[d.id], pctText(r.samples[d.id].pct), '#3e8174']), top = Math.max(10, ...pcts.map(p => Math.max(p[1], p[3] || 0)));
        pcts.forEach(p => { p[2] = top; });
        const most = Math.max(1, ...Object.values(r.kinds));
        return { sev: r.done ? charts.severity(r.total, prev?.total, window.SSI_TABLES?.norms[run.group]) : '',
            parts: charts.bars(T('أجزاء الدرجة', 'Parts of the score'), [['freq', T('التكرار', 'Frequency')], ['dur', T('المدة', 'Duration')], ['phys', T('المظاهر المصاحبة', 'Physical signs')]].map(([k, name]) => [name, r[k], M[k], prev?.[k], r[k] == null ? '—' : `${r[k]}/${M[k]}`, C[k]]), !!prev),
            pcts: pcts.length ? charts.bars(T('نسبة المقاطع المتأتأ بها', 'Syllables stuttered'), pcts, pcts.some(p => p[3] != null)) : '',
            kinds: r.events ? charts.bars(T('أنواع التأتأة', 'Types of stuttering'), KIND.filter(k => r.kinds[k]).map(k => [k === 'hand' ? T('بلا نوع محدد', 'Type not set') : T(...KINDS[k]), r.kinds[k], most, null, String(r.kinds[k]), KIND_COLOR[k]]), false) : '',
            trend: r.done ? charts.trend([...before, now]) : '' };
    }
    const graphs = r => { const g = graphParts(r); return g.sev + g.parts + g.pcts + g.kinds + g.trend; };
    const sevName = r => r.severity != null ? T(...charts.SEV[r.severity]) : r.below ? T('أقل من الجدول', 'Below the table') : '—';
    function headline(r) {
        return `<section class="head-score s${r.severity ?? ''}"><div class="big-total"><strong>${r.total ?? '—'}</strong><span>${T('من 56', 'of 56')}</span></div><div><b>${sevName(r)}</b><span>${T('المئين', 'Percentile')} ${r.percentile ? ltr(r.percentile) : '—'}</span></div><div><b>${r.mean == null ? '—' : ltr(r.mean.toFixed(1)) + ' ' + T('ث', 's')}</b><span>${T('متوسط أطول 3', 'Mean of 3 longest')}</span></div></section>`;
    }
    function stutteredWords(r) {
        const list = new Map();
        for (const d of sampleDefs()) { const s = run.samples[d.id]; if (s?.words) window.SSIScore.counted(s).forEach(e => { const w = window.SSI_PLAIN((s.words[e.i]?.w || '').replace(/[.,،:;؟?!]/g, '')); if (w) list.set(w, (list.get(w) || 0) + 1); }); }
        return [...list].sort((a, b) => b[1] - a[1]).slice(0, 24);
    }
    function wordsList(r) { const list = stutteredWords(r); return list.length ? `<section class="sw"><h2>${T('كلمات فيها تأتأة', 'Stuttered words')}</h2><p ${spoken()}>${list.map(([w, n]) => `<span>${esc(w)}${n > 1 ? ` <b>×${n}</b>` : ''}</span>`).join('')}</p></section>` : ''; }
    function renderResults() {
        const box = $('[data-view=results]'), r = window.SSIScore.total(run), keep = $('.res-body')?.scrollTop || 0; remember(r);
        const field = (id, name, max) => `<label>${name}<input type="number" inputmode="numeric" min="0" max="${max}" data-hand-n="${id}" value="${run.hand[id] ?? ''}"></label>`;
        const hand = r.hand ? `<section class="manual-scores"><h2>${T('من دليل الاختبار', 'From the test manual')}</h2><p class="muted">${T('جداول الدرجات غير موجودة في هذه النسخة. اكتب الدرجات من دليلك.', 'This copy has no score tables. Type the scores from your manual.')}</p><div class="ms-row">${field('freq', T('درجة التكرار', 'Frequency score'), 18)}${field('dur', T('درجة المدة', 'Duration score'), 18)}<label>${T('المئين', 'Percentile')}<input data-hand-t="percentile" value="${esc(run.hand.percentile || '')}" dir="ltr" autocomplete="off"></label></div><div class="chips">${charts.SEV.map((s, i) => `<button type="button" class="chip${run.hand.severity === i ? ' on' : ''}" aria-pressed="${run.hand.severity === i}" data-hand="${i}">${T(...s)}</button>`).join('')}</div></section>` : '';
        box.innerHTML = `<div class="bar"><button class="tool back" type="button" data-go="samples" aria-label="${T('رجوع', 'Back')}">${icon(I.back)}</button><h1>${T('النتيجة', 'Results')}</h1><button type="button" class="chip with-icon" data-act="print">${icon('<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>')}<span>PDF</span></button>
                <button type="button" class="save-btn" data-act="save" ${r.done ? '' : 'disabled'} aria-label="${T('حفظ في التقارير', 'Save to reports')}">${icon('<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>')}<span>${run.cloudId ? T('حفظ التعديل', 'Save changes') : T('حفظ في التقارير', 'Save to reports')}</span></button></div>
            <div class="res-body"><p class="info"><span>${esc(run.case.name)}</span><span>${ltr(run.date)}</span><span>${t(GROUPS.find(g => g.id === run.group))}</span><span>${t(READER.find(g => g.id === run.reader))}</span><span>${t(SPEECH.find(g => g.id === run.speech))}</span></p>
                <p class="res-status" id="res-status" role="status">${esc(run.cloudNote || '')}</p>
                ${missingText(r) ? `<p class="warn">${missingText(r)}</p>` : ''}${headline(r)}${hand}<div class="charts">${graphs(r)}</div>${wordsList(r)}
                <div class="res-notes"><label>${T('الفاحص', 'Examiner')}<input id="r-examiner" value="${esc(run.examiner)}" autocomplete="off"></label><label>${T('ملاحظات', 'Notes')}<textarea id="r-notes" rows="3">${esc(run.notes)}</textarea></label></div></div>`;
        $('.res-body').scrollTop = keep;
        $('#r-examiner').oninput = e => { run.examiner = e.target.value; put(KEY.examiner, run.examiner); save(); };
        $('#r-notes').oninput = e => { run.notes = e.target.value; save(); };
        box.querySelectorAll('[data-hand-n]').forEach(i => i.onchange = () => { const v = i.value === '' ? null : Math.round(+i.value); run.hand[i.dataset.handN] = v == null ? null : Math.max(0, Math.min(18, v)); save(); renderResults(); });
        box.querySelectorAll('[data-hand-t]').forEach(i => i.onchange = () => { run.hand[i.dataset.handT] = i.value.trim(); save(); renderResults(); });
    }

    // ---- PDF: form-pdf.js lays it out like a record form, with the same graphs ----
    function print() {
        const r = window.SSIScore.total(run), area = $('#print-area');
        area.innerHTML = window.SSIForm({ T, lang, esc, run, r, defs: sampleDefs(), charts, groups: GROUPS, phys: PHYS, scale: SCALE, age: ageText(ageOf(run.case.birth)), code: fmtCode(run.case.code), severity: sevName(r), warn: missingText(r), words: wordsList(r), ...graphParts(r) });
        const title = document.title; document.title = `${run.case.name} - SSI-4 ${run.date}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = area.querySelector('img'); img.complete ? window.print() : (img.onload = img.onerror = () => window.print());
    }

    // ---- Save under the case (forms dashboard): always in Arabic, as the dashboard reads these labels back ----
    function sections(r) {
        const I2 = (label, value) => ({ label, value: String(value) }), arabic = id => sampleDefs().find(d => d.id === id).ar;
        const kinds = KIND.filter(k => r.kinds[k]).map(k => I2(k === 'hand' ? 'بلا نوع محدد' : KINDS[k][0], r.kinds[k])), words = stutteredWords(r);
        return [{ title: 'معلومات التقييم', items: [I2('الفئة', GROUPS.find(g => g.id === run.group).ar), I2('القراءة', READER.find(g => g.id === run.reader).ar), I2('لغة العينة', SPEECH.find(g => g.id === run.speech).ar)] },
            { title: 'النتائج', items: [I2('المجموع', `${r.total} من 56`), I2('التكرار', `${r.freq} من 18`), I2('المدة', `${r.dur} من 18`), I2('المظاهر المصاحبة', `${r.phys} من 20`), I2('الشدة', r.severity != null ? charts.SEV[r.severity][0] : r.below ? 'أقل من الجدول' : 'غير محددة'), I2('المئين', r.percentile || '—')] },
            { title: 'نسب التأتأة', items: Object.entries(r.samples).map(([id, s]) => I2(`عينة ${id[1]}`, `${s.pct.toFixed(1)}% · ${arabic(id)} · ${s.st} تأتأة من ${s.syl} مقطعاً`)) },
            { title: 'المدة', items: [I2('متوسط أطول 3', r.mean == null ? '—' : `${r.mean.toFixed(1)} ثانية`)] },
            { title: 'أنواع التأتأة', items: kinds }, { title: 'تفاصيل المظاهر المصاحبة', items: [...PHYS.map(p => I2(p.ar, `${run.phys[p.id]} · ${SCALE[run.phys[p.id]][0]}`)), ...(run.phys.natural ? [I2('طبيعية الكلام (1–9)', run.phys.natural)] : [])] },
            { title: 'كلمات فيها تأتأة', items: words.length ? [I2('الكلمات', words.map(([w, n]) => n > 1 ? `${w} ×${n}` : w).join('، '))] : [] },
            { title: 'ملاحظات', items: run.notes ? [I2('ملاحظات', run.notes)] : [] }].filter(s => s.items.length);
    }
    async function saveCloud() {
        const me = run, r = window.SSIScore.total(run), say = text => { me.cloudNote = text; if (run === me) save(); const el = $('#res-status'); if (el) el.textContent = text; };
        if (!r.done) return;
        if (r.pending) return say(T('راجع كل الاقتراحات قبل الحفظ.', 'Review every suggestion before saving.'));
        if (DEMO || me.case.demo || !window.SpeechCloud) return say(T('معاينة بحالة تجريبية: لا يُحفظ شيء.', 'Preview with a sample case: nothing is saved.'));
        const button = $('[data-act=save]'); button.disabled = true; say(T('جارٍ الحفظ…', 'Saving…'));
        const details = { form: 'ssi-4', title: 'شدة التأتأة SSI-4', date: me.date, examiner: me.examiner, child: { id: me.case.id, name: me.case.name, birth: me.case.birth || undefined }, sections: sections(r) };
        try {
            if (!(await window.SpeechCloud.user())) await window.SpeechCloud.signIn();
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
        let name = location.hash.slice(1) || 'home'; if (!$(`[data-view="${name}"]`)) name = 'home';
        if (['samples', 'physical', 'results'].includes(name) && !run) name = 'home';
        if (run && !DEMO) loadPast(run.case.id);
        if ((name === 'record' && !live) || (name === 'words' && !(run && run.samples[at]?.words))) name = run ? 'samples' : 'home';
        if (name !== 'record' && live && live.state !== 'filling') drop();
        quiet();
        document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== name; });
        if (name === 'new') { loadCases(); renderSetup(); } else if (name === 'samples') renderSamples(); else if (name === 'words') renderWords(); else if (name === 'record') renderRecord(); else if (name === 'physical') renderPhysical(); else if (name === 'results') renderResults();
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
        if (d.go) return d.go === 'resume' ? run && go('samples') : go(d.go);
        if (d.record) return openRecord(d.record);
        if (d.openWords) { at = d.openWords; picked = null; return go('words'); }
        if (d.fill) return fill(d.fill);
        if (d.w) { picked = picked === +d.w ? null : +d.w; return renderWords(); }
        if (d.hear) return hear(run.samples[at].events.find(e => e.id === d.hear));
        if (d.ok) return decide(d.ok, true);
        if (d.no) return decide(d.no, false);
        if (d.step) return step(d.step, +d.by);
        if (d.pad && event.detail === 0) { press(d.pad, el); return d.pad === 's' && release(); }   // keyboard or screen reader
        if (d.phys) { const k = d.phys, v = +d.v; (run.phys ||= {})[k] = run.phys[k] === v ? null : v; save(); renderPhysical(); return $(`[data-phys="${k}"][data-v="${v}"]`).focus(); }
        if (d.act === 'marks') { marks = !marks; put(KEY.marks, marks); return location.hash === '#record' ? (live.state === 'on' ? ($('.passage').textContent = shown(passage().text), $('.marks-btn').outerHTML = marksBtn()) : renderRecord()) : renderWords(); }
        if (d.endings) { const s = run.samples[at], own = readWords(d.endings === 'true'); s.endings = d.endings === 'true'; s.words.forEach((w, i) => { if (!w.fixed) w.n = own[i].n; }); save(); return renderWords(); }
        if (d.hand) { run.hand.severity = run.hand.severity === +d.hand ? null : +d.hand; save(); return renderResults(); }
        if (d.act === 'print') return print();
        if (d.act === 'save') return saveCloud();
        if (d.act === 'rec') return record();
        if (d.act === 'pause') return pause();
        if (d.act === 'finish') { el.disabled = true; return finish(); }
        if (d.act === 'leave' || d.act === 'to-samples') return go('samples');
        if (d.act === 'helper') return live?.state === 'ready' && A.helper().then(ok => { auto = ok; renderRecord(); });
        if (d.act === 'play-all') return source ? quiet() : listen(0);
        if (d.act === 'hear-word') { const w = run.samples[at].words[picked]; return listen(w.s - .4, w.e + .4); }
        if (d.act === 'last') { const s = run.samples[at]; s.last = s.last === picked ? null : picked; save(); return renderWords(); }
        if (d.act === 'del-word') return deleteWord();
        if (d.act === 'close-edit') { picked = null; return renderWords(); }
    });
    document.addEventListener('pointerdown', e => { const el = e.target.closest?.('[data-pad]'); if (el && !el.disabled) { e.preventDefault(); press(el.dataset.pad, el); } });
    // A reload or closed tab during a recording would lose it: ask first.
    addEventListener('beforeunload', e => { if (live && live.state !== 'ready') e.preventDefault(); });
    addEventListener('pointerup', release); addEventListener('pointercancel', release);
    // Keyboard: J = fluent syllable, F = stutter (hold to time it).
    const typing = e => /INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey;
    addEventListener('keydown', e => { if (e.repeat || typing(e)) return; if (e.code === 'KeyF') press('s', $('.pad.stut')); if (e.code === 'KeyJ' && $('.pad.fluent')) press('f', $('.pad.fluent')); });
    addEventListener('keyup', e => e.code === 'KeyF' && release());
    document.addEventListener('DOMContentLoaded', () => {
        if (run) { run.phys ||= {}; run.hand ||= {}; run.speech ||= 'ar'; }
        if (wanted) history.replaceState(null, '', location.pathname + location.search + '#new');
        applyLang(); show(); addEventListener('hashchange', show);
        $('#lang').onclick = () => { if (live) return; if (run) run.cloudNote = ""; lang = lang === 'ar' ? 'en' : 'ar'; put(KEY.lang, lang); charts = window.SSICharts({ T, esc }); applyLang(); show(); };
        $('#case-search').oninput = renderCases;
        $('#start').onclick = () => { run = { started: new Date().toISOString(), date: new Date().toLocaleDateString('en-CA'), case: setup.case, group: setup.group, reader: setup.reader, speech: setup.speech, passage: setup.text, samples: {}, phys: {}, hand: {}, notes: '', examiner: get(KEY.examiner, '') }; save(); go('samples'); };
        $('#open-dashboard').onclick = () => { location.href = '../../dashboard/index.html'; };
        if (window.SpeechCloud && !DEMO) window.SpeechCloud.onUser(user => $('#open-dashboard').classList.toggle('on', !!user));
    });
    window.SSI_TEST = { syllables };
})();
