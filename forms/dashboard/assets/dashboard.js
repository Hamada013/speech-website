/* Clinic board (was the forms dashboard; one page for assessments and intervention, decided 2026-12-21).
   The clinic's cases (children and adults, the same list and 6-digit numbers as the reports page) and everything saved
   for them. Opened from forms.html (and the tools page); therapist only. Arabic, or English with the EN button.
   - Side list (folds away with the list button): search by name or number, filters, status tags («يحتاج تقييماً»,
     «ضمن البحث»). On phones it is its own screen.
   - Case file, four tabs: الملخص (quick numbers, progress with an assessments / apps switch, start-to-now rows, goals
     being worked on), التقييمات (charts and every saved form in full, by kind), التدخل (the rehab plan; the app account
     and app progress join it), الأهل (everything from home: time, sessions, messages; assets/family.js). Tapping a start-to-now row opens that form's full report with its PDF.
   - «تقييم جديد» opens a syncing form with the case already chosen.
   - + adds a case (decided 2026-12-10: this dashboard and the reports page may add cases; forms and apps never do).
   - «غير مرتبطة»: forms that could not be saved under a case wait on this device until attached with one tap.
   - «دمج حالتين»: moves one case's forms and app progress into the other, after one confirmation.
   Opened from a file or with ?demo, it runs on sample cases kept in memory (nothing is saved). */
(() => {
    'use strict';
    const UNLINKED = 'speech-forms-unlinked';
    const DEMO = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
    // «عيادتي» (forms/hub, 2026-12-21) loads this file for the same data, reports and dialogs and draws its own screens.
    const HUB = document.body?.hasAttribute('data-hub'), LOGO = HUB ? '../dashboard/assets/logo-128.webp' : 'assets/logo-128.webp';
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
        history: { name: 'تاريخ الحالة', en: 'Case history', color: '#6d4fc2' }, hearing: { name: 'السمع', en: 'Hearing', color: '#0e7490' },
        language: { name: 'اللغة', en: 'Language', color: '#a14a0a' }, speech: { name: 'الكلام', en: 'Speech', color: '#b0174f' },
        fluency: { name: 'الطلاقة', en: 'Fluency', color: '#15803d' }, pragmatics: { name: 'استعمال اللغة في التواصل', en: 'Language use (pragmatics)', color: '#be185d' }, voice: { name: 'الصوت', en: 'Voice', color: '#4338ca' },
        aphasia: { name: 'الحبسة', en: 'Aphasia', color: '#9f1239' }, asd: { name: 'التوحد', en: 'Autism', color: '#0369a1' }, other: { name: 'أخرى', en: 'Other', color: '#5b6472' }
    };
    // Forms that save here. Every other form: remind the user to choose whether it should sync before adding it.
    const FORMS = {
        'speech-perception': { cat: 'hearing', name: 'إدراك الكلام', about: 'تمييز الكلام وفهمه بالسمع', en: 'Speech perception', aboutEn: 'Hearing and understanding speech', url: '../Hearing/speech-perception/index.html', withCase: true },
        'auditory-checklist': { cat: 'hearing', name: 'المهارات السمعية', about: 'قائمة المهارات السمعية حسب المستوى', en: 'Auditory skills', aboutEn: 'Auditory skills checklist by level', url: '../Hearing/auditory-checklist/index.html', withCase: true },
        'case-history': { cat: 'history', name: 'تاريخ الحالة', about: 'معلومات الحالة قبل أي تقييم', en: 'Case history', aboutEn: 'Information about the case before any test', url: '../case-history/index.html', withCase: true },
        // The adult language test (aphasia/langiuage-cognitive/assets/clinic.js, 2026-12-30): each language is a form of its own, so their scores never share a line.
        'aphasia-language': { cat: 'aphasia', name: 'التقييم المعرفي واللغوي', about: 'الفهم والتعبير والقراءة والحساب والذاكرة · للبالغين بعد الجلطة أو إصابة الدماغ', en: 'Language and cognitive assessment', aboutEn: 'Comprehension, expression, reading, arithmetic and memory, for adults after a stroke or brain injury', url: '../aphasia/langiuage-cognitive/index.html', withCase: true },
        'aphasia-language-en': { cat: 'aphasia', name: 'التقييم المعرفي واللغوي بالإنجليزية', about: 'الاختبار نفسه بمهام إنجليزية · لمن يتكلم الإنجليزية', en: 'Language and cognitive assessment in English', aboutEn: 'The same test with English tasks, for English speakers', url: '../aphasia/langiuage-cognitive/index.html', withCase: true, query: '&lang=en' },
        'ssi-4': { cat: 'fluency', name: 'شدة التأتأة SSI-4', about: 'الشدة من عينة كلام مسجلة', en: 'Stuttering severity SSI-4', aboutEn: 'Severity from a recorded speech sample', url: '../stuttering/ssi-4/index.html', withCase: true },
        'oases': { cat: 'fluency', name: 'تأثير التأتأة OASES', about: 'أثر التأتأة من النموذج الورقي · من 7 سنوات', en: 'Stuttering impact OASES', aboutEn: 'Impact of stuttering, paper form, from 7 years', url: '../stuttering/oases/index.html', withCase: true },
        // Voice forms (voice/assessment, its Arabic copy, voice/SVHI) save through voice/voice-cloud.js (2026-12-21).
        'voice-assessment': { cat: 'voice', name: 'تقييم الصوت', about: 'التاريخ والفحص وGRBAS وVHI-10', en: 'Voice assessment', aboutEn: 'History, examination, GRBAS and VHI-10', url: '../voice/assessment%20arabic/index.html', withCase: true },
        'svhi': { cat: 'voice', name: 'إعاقة الصوت في الغناء SVHI', about: 'استبيان للمغنين · 36 سؤالاً', en: 'Singing Voice Handicap Index SVHI', aboutEn: 'Questionnaire for singers, 36 items', url: '../voice/SVHI/svhi.html', withCase: true },
        'my-speech': { cat: 'fluency', name: 'أنا وكلامي', about: 'استبيان على الشاشة عن أثر التأتأة · من 7 سنوات', en: 'Me and my speech', aboutEn: 'On-screen questionnaire on the impact of stuttering, from 7 years', url: '../stuttering/my-speech/index.html', withCase: true },
        // M-CHAT and BLAF (ASD/assessment-shared, one app) save through ASD/assessment-shared/cloud.mjs (2026-12-21).
        'm-chat': { cat: 'asd', name: 'M-CHAT', about: 'تحري التوحد، النسخة الأصلية 23 بنداً · 16–30 شهراً', en: 'M-CHAT', aboutEn: 'Autism screening, original 23 items, 16–30 months', url: '../ASD/M-CHAT/index.html', withCase: true },
        'blaf': { cat: 'asd', name: 'ملاحظة مهارات التواصل BLAF', about: 'نقطة البدء في 12 مجالاً للتواصل', en: 'Communication skills BLAF', aboutEn: 'Starting point in 12 communication domains', url: '../ASD/BALF/index.html', withCase: true },
        // The articulation app's own test (repo articulation, same site), also listed here so it can start from the case; it
    // opens the case from ?case= and sends every test here by itself (2026-12-21).
        'articulation-test': { cat: 'speech', name: 'اختبار النطق', about: 'كل صوت في أول الكلمة ووسطها وآخرها · في تطبيق نطقي', en: 'Articulation test', aboutEn: 'Each sound at the start, middle and end of words, in the articulation app', url: 'https://hamada013.github.io/speech-sound-arctic-/test/', withCase: true },
        // The English articulation app's test (repo English-speech-artic, test/clinic-link.js, 2026-12-26), linked the same way.
        'english-articulation-test': { cat: 'speech', name: 'اختبار النطق بالإنجليزية', about: 'أصوات الإنجليزية في أول الكلمة ووسطها وآخرها · في تطبيق النطق الإنجليزي', en: 'English articulation test', aboutEn: 'English sounds at the start, middle and end of words, in the English articulation app', url: 'https://hamada013.github.io/English-speech-artic/test/', withCase: true },
        // VB-MAPP is its own app (repo vb-mapp, same site); it sends every finished assessment here (2026-12-10).
        'vb-mapp': { cat: 'asd', name: 'VB-MAPP', about: 'معالم السلوك اللفظي والعوائق', en: 'VB-MAPP', aboutEn: 'Verbal behaviour milestones and barriers', url: 'https://hamada013.github.io/vb-mapp/', withCase: true },
        // The Arabic language battery (repo ac-ec, same site; was AC/EC until 2026-12-21, same form id); it sends every visit here.
        'ac-ec': { cat: 'language', name: 'بطارية اللغة العربية', about: 'الفهم والتعبير في 8 اختبارات · من الولادة حتى 12:11', en: 'Arabic language battery', aboutEn: 'Understanding and expression in 8 tests, birth to 12:11', url: 'https://hamada013.github.io/ac-ec/', withCase: true },
        // First words (ac-ec words.html, 2026-12-22): our own picture word list for 8–30 months, parents' list or child test.
        'first-words': { cat: 'language', name: 'الكلمات الأولى', about: 'قائمة كلمات بالصور للأهل أو اختبار للطفل · 8–30 شهراً', en: 'First words', aboutEn: 'Picture word list for parents or a child test, 8–30 months', url: 'https://hamada013.github.io/ac-ec/words.html', withCase: true },
        // The vocabulary test (ac-ec vocab.html, 2026-12-30): ten parts after the first words; every visit is sent here.
        'vocabulary': { cat: 'language', name: 'اختبار المفردات', about: 'عشرة أجزاء: التسمية والفهم والمعاني وكلمات المدرسة · من 2½ إلى 12 سنة', en: 'Vocabulary test', aboutEn: 'Ten parts: naming, understanding, meanings, school Arabic, 2½ to 12 years', url: 'https://hamada013.github.io/ac-ec/vocab.html', withCase: true }
    };
    function catOf(form) {
        if (FORMS[form]) return FORMS[form].cat;
        const f = String(form || '');
        return /case-history/.test(f) ? 'history' : /hear|ling|auditory|perception/.test(f) ? 'hearing' : /lang|vocab|morph/.test(f) ? 'language'
            : /artic|speech|oral|ddk/.test(f) ? 'speech' : /stutter|ssi|fluen/.test(f) ? 'fluency' : /voice|svhi/.test(f) ? 'voice'
            : /aphasia/.test(f) ? 'aphasia' : /mchat|asd|blaf|autism/.test(f) ? 'asd' : 'other';
    }
    // ---- Language: Arabic, or English with the EN button (saved forms keep the words they were saved with) ----
    const LANG_KEY = 'speech-dashboard-lang', SIDE_KEY = 'speech-dashboard-side';
    let lang = get(LANG_KEY, 'ar') === 'en' ? 'en' : 'ar';
    const W = (ar, en) => lang === 'ar' ? ar : en;
    const catName = k => W(CATS[k].name, CATS[k].en);
    const formName = (id, a) => FORMS[id] ? W(FORMS[id].name, FORMS[id].en) : (a?.title || id);
    const badge = cat => `<i class="fd-badge" style="--cat:${CATS[cat].color}">${esc(catName(cat))}</i>`;

    // ---- Small helpers ----
    const dayOf = a => a.date || String(a.saved || '').slice(0, 10);
    function age(birth) {
        if (!birth) return '';
        const b = new Date(birth), n = new Date(); let y = n.getFullYear() - b.getFullYear();
        if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) y--;
        if (y < 2) { const m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0); return W(`${m} شهراً`, `${m} months`); }
        return W(`${y} ${y >= 3 && y <= 10 ? 'سنوات' : 'سنة'}`, `${y} years`);
    }
    // Dates stay year-month-day in Arabic lines (without the isolate, an Arabic word before them flips the order).
    // Day/month/year in numbers (12/12/2026), decided 2026-12-21.
    const dmy = s => { const t = String(s ?? ''), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t) || /^()(\d{2})-(\d{2})$/.exec(t); return m ? `${+m[3]}/${+m[2]}${m[1] ? '/' + m[1] : ''}` : t; };
    const dt = s => s ? `<bdi dir="ltr">${esc(dmy(s))}</bdi>` : '';
    const genderName = g => ({ male: W('ذكر', 'male'), female: W('أنثى', 'female') }[g] || '');

    // ---- The database (or sample cases in memory) ----
    let demoUnlinked = [];
    const C = DEMO ? demoCloud() : window.SpeechCloud;
    const norm = s => (C?.normalizeName || (x => String(x).trim().toLowerCase()))(s);
    const code = c => c?.code ? (C?.formatCode ? C.formatCode(c.code) : c.code) : '';
    // cases: the owner's own. proKids: the children of the specialists (assets/specialists.js); they never mix.
    let pros = [], proKids = [], cases = [], assess = new Map(), recs = new Map(), user = null, state = 'idle', error = '', filter = 'all';
    // Everything is read once when the page opens, then only what changes arrives, by itself (2027-01-02): the board and
    // «عيادتي» used to read every file of every child again and again. Nothing is kept on the computer: it lives in this
    // page's memory only. quiet: the screen keeps the old data until the new arrives.
    async function refresh(quiet = false) {
        if (!C) { state = 'none'; return route(); }
        if (DEMO) return refreshDemo();
        if (live && state === 'ready') return route(); // the change that asked for this is already here
        if (!quiet || state !== 'ready') { state = 'loading'; route(); }
        if (live) return;
        const mine = live = { stops: [], kids: new Map(), waits: new Set(['children', 'devices', 'specialists']), timer: 0, late: 0 };
        mine.late = setTimeout(() => { if (live === mine && state === 'loading') { state = 'error'; error = C.explain?.({ code: 'unavailable' }) || W('تعذّر التحميل.', 'Could not load.'); route(); } }, 15000);
        try {
            const { store, db } = await C.load(); if (live !== mine) return;
            const all = (...path) => store.collection(db, ...path), follow = (ref, name, take, optional) => {
                const first = () => { if (mine.waits.delete(name)) arrived(mine); };
                return store.onSnapshot(ref, { includeMetadataChanges: true }, snap => { if (live !== mine || snap.metadata?.fromCache) return; if (take(snap.docs)) changed(mine, name); first(); },
                    e => { if (live !== mine) return; if (optional) return first(); lost(e); });
            };
            const sorted = (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v, same = (a, b) => JSON.stringify(a, sorted) === JSON.stringify(b, sorted), list = docs => docs.map(d => ({ id: d.id, ...d.data() }));
            // The same object stays for the same child or specialist: open windows and buttons hold on to it.
            const keep = (old, now) => { let news = old.length !== now.length; const out = now.map(x => { const was = old.find(o => o.id === x.id); if (!was) { news = true; return x; } if (same(was, x)) return was; news = true; for (const k of Object.keys(was)) if (!(k in x)) delete was[k]; return Object.assign(was, x); }); return [out, news]; };
            mine.stops.push(follow(all('devices'), 'devices', docs => { const now = list(docs), news = !same(now, devs); devs = now; return news; }, true));
            mine.stops.push(follow(all('specialists'), 'specialists', docs => { const [now, news] = keep(pros, list(docs)); pros = now; return news; }, true));
            mine.stops.push(follow(all('children'), 'children', docs => {
                const before = [...cases, ...proKids], [now, news] = keep(before, list(docs).filter(c => !c.removed)), ids = new Set(now.map(c => c.id));
                for (const [id, stop] of mine.kids) if (!ids.has(id)) { stop(); mine.kids.delete(id); assess.delete(id); recs.delete(id); appCache.delete(id); mine.waits.delete('r' + id); mine.waits.delete('a' + id); }
                for (const { id } of now) {
                    if (mine.kids.has(id)) continue; mine.waits.add('r' + id).add('a' + id);
                    const a = follow(all('children', id, 'assessments'), 'a' + id, docs => { const now = list(docs).sort((x, y) => String(x.date || x.created).localeCompare(String(y.date || y.created))), news = !same(now, assess.get(id)); assess.set(id, now); return news; }, true);
                    const r = follow(all('children', id, 'records'), 'r' + id, docs => { recs.set(id, docs.flatMap(d => { const v = d.data(); try { return [{ id: d.id, ...v, child: JSON.parse(v.data) }]; } catch { return []; } }).filter(x => x.child)); appCache.delete(id); autoSeen.delete(id); return true; }, true);
                    mine.kids.set(id, () => { a(); r(); });
                }
                if (news) now.forEach(c => appCache.delete(c.id));
                cases = now.filter(c => !c.specialist); proKids = now.filter(c => c.specialist); return news;
            }));
        } catch (e) { if (live === mine) lost(e); }
    }
    let live = null;
    function stopLive() { if (!live) return; clearTimeout(live.timer); clearTimeout(live.late); live.stops.forEach(stop => stop()); live.kids.forEach(stop => stop()); live = null; }
    function lost(e) { stopLive(); if (state === 'ready') { setTimeout(() => { if (!live && user) refresh(true); }, 60000); return; } state = 'error'; error = C.explain?.(e) || W('تعذّر التحميل.', 'Could not load.'); route(); }
    function arrived(mine) { if (live !== mine || mine.waits.size || state === 'ready') return; clearTimeout(mine.late); appCache.clear(); autoSeen.clear(); state = 'ready'; setTimeout(() => fam().publish(), 0); route(); } // publish: the parents' boards follow by themselves (assets/family.js)
    // Something new arrived. The screen waits while the therapist is writing, reading a window or pressing a button.
    const busy = () => !!document.querySelector('dialog[open]') || /^(input|textarea|select)$/i.test(document.activeElement?.tagName || '') && !!document.activeElement.closest('#fd-case,.hub-view') || pressing;
    let pressing = false; for (const [type, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) document.addEventListener(type, () => { pressing = on; }, true);
    function changed(mine, name) {
        if (state !== 'ready') return; const at = where(); (mine.names ||= new Set()).add(name);
        clearTimeout(mine.timer); mine.timer = setTimeout(function draw() {
            if (live !== mine) return; if (busy()) { mine.timer = setTimeout(draw, 1500); return; }
            const names = mine.names; mine.names = null; setTimeout(() => fam().publish(), 0);
            // Another child's practice: the open file stays as it is, only the list beside it is drawn again.
            if (!HUB && at && [...names].every(n => /^[ra]/.test(n) && n.slice(1) !== at.id)) return renderList(byId(at.id), proAt());
            const open = [...document.querySelectorAll('#fd-case details')].map(d => d.open), y = scrollY; route();
            const now = [...document.querySelectorAll('#fd-case details')]; if (now.length === open.length) now.forEach((d, i) => { d.open = open[i]; }); if (!HUB) scrollTo(0, y);
        }, 500);
    }
    async function refreshDemo() {
        state = 'loading'; route(); const list = C.everyChild ? await C.everyChild() : await C.children(), all = await Promise.all(list.map(c => C.assessments(c.id).catch(() => []))), got = await Promise.all(list.map(c => C.records ? C.records(c.id).catch(() => []) : []));
        devs = C.devices ? await C.devices().catch(() => []) : []; pros = C.specialists ? await C.specialists().catch(() => []) : [];
        cases = list.filter(c => !c.specialist); proKids = list.filter(c => c.specialist); assess = new Map(list.map((c, i) => [c.id, all[i]])); recs = new Map(list.map((c, i) => [c.id, got[i]])); appCache.clear(); autoSeen.clear(); state = 'ready';
        setTimeout(() => fam().publish(), 0); route();
    }
    // The rehab plan is kept with the assessments (id 'rehab-plan') but is not a form: it has its own tab.
    const PLAN_ID = 'rehab-plan';
    const planOf = id => structuredClone((assess.get(id) || []).find(a => a.form === PLAN_ID)?.plan || { goals: [], sessions: [] });
    let P = null; const plans = () => (P ||= window.FDPlan({ W: (ar, en) => W(ar, en), esc, dt, icon, I, lineChart, COLORS, today: () => new Date().toISOString().slice(0, 10), openDialog, get dialog() { return dialog; }, explain: e => C.explain?.(e) || 'تعذّر الحفظ.' }));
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

    // ---- Screens: gate, then the side list and the case file (#case/<id>/<tab>[/<kind>]) ----
    // No 013 gate since 2026-12-21: only the therapist reaches this page, and the data stays behind the clinic's Google
    // sign-in. The lock button became «عيادتي».
    const isOpen = () => true;
    // Tabs: summary, assess (optionally one kind of form), care. Old addresses still work: a kind of form opens the
    // assessments tab on that kind, 'plan' opens the intervention tab.
    function where() {
        if (HUB) { const id = window.FDHub?.childId?.(); return id ? { id, tab: 'summary', kind: '' } : null; }
        const m = /^#case\/([^/]+)(?:\/(\w+))?(?:\/(\w+))?/.exec(location.hash); if (!m) return null;
        let tab = m[2] || 'summary', kind = m[3] || '';
        if (tab === 'plan') tab = 'care'; else if (CATS[tab]) { kind = tab; tab = 'assess'; } else if (!['summary', 'assess', 'care', 'progress', 'home'].includes(tab)) tab = 'summary';
        return { id: decodeURIComponent(m[1]), tab, kind };
    }
    const byId = id => cases.find(c => c.id === id) || proKids.find(c => c.id === id);
    // «حالاتي / الاختصاصيون»: which list the side shows; the address says it (#pro, #pro/<id>, or a specialist's child).
    const proAt = () => { if (HUB || !C?.specialists) return null; const m = /^#pro(?:\/([^/]+))?/.exec(location.hash); if (m) return m[1] ? decodeURIComponent(m[1]) : ''; const at = where(); return at && proKids.find(c => c.id === at.id)?.specialist || null; };
    const wide = () => matchMedia('(min-width: 900px)').matches;
    let drawer = false, which = 'ass';
    const sideOpen = () => get(SIDE_KEY, true) !== false;
    function toggleSide() { if (wide()) put(SIDE_KEY, !sideOpen()); else drawer = !drawer; route(); }
    function route() {
        if (HUB) return window.FDHub?.render?.();
        const open = isOpen(), at = where();
        $('#fd-cloud').hidden = !open || !C; $('#fd-side-toggle').hidden = !open;
        $('#fd-cloud').classList.toggle('on', !!user);
        const cloudLabel = user ? W('حساب العيادة: متصل', 'Clinic account: signed in') : W('تسجيل الدخول إلى قاعدة بيانات العيادة', 'Sign in to the clinic database');
        $('#fd-cloud').setAttribute('aria-label', cloudLabel); $('#fd-cloud').title = cloudLabel;
        const found = at && byId(at.id), side = proAt(), who = side ? pro().find(side) : null, shell = $('#fd-shell');
        shell.hidden = !open;
        shell.classList.toggle('closed', !sideOpen()); shell.classList.toggle('drawer', drawer); shell.classList.toggle('has-case', !!found || !!who);
        const sideLabel = W('قائمة الحالات', 'Cases list'); $('#fd-side-toggle').setAttribute('aria-label', sideLabel); $('#fd-side-toggle').title = sideLabel;
        $('#fd-side-toggle').setAttribute('aria-expanded', String(wide() ? sideOpen() : drawer));
        renderList(found, side);
        if (found) renderCase(found, at.tab, at.kind); else if (side !== null && state === 'ready') $('#fd-case').innerHTML = who ? pro().page(who) : pro().overview(); else $('#fd-case').innerHTML = overview();
        const door = $('#fd-welcome'), out = state === 'signed-out' || state === 'idle' || state === 'none';
        shell.hidden = !open || out; door.hidden = !out; $('#fd-side-toggle').hidden = !open || out; $('#fd-cloud').hidden = !open || !C || out;
        if (out) door.innerHTML = welcome();
    }

    // ---- Before sign-in: one calm door (2026-12-24) ----
    function welcome() {
        const waiting = state === 'idle', none = state === 'none';
        return `<div class="fd-door"><img src="${LOGO}" width="104" height="104" alt="">
            <h2>${W('أهلاً بك في لوحة العيادة', 'Welcome to the clinic board')}</h2>
            <p>${none ? W('قاعدة بيانات العيادة غير متاحة الآن. تأكد من الإنترنت ثم أعد فتح الصفحة.', 'The clinic database is not available now. Check the internet, then open the page again.') : W('سجّل الدخول بحساب العيادة لتفتح ملفات الحالات.', 'Sign in with the clinic account to open the case files.')}</p>
            ${none ? '' : waiting ? `<span class="fd-door-wait" role="status" aria-label="${W('جارٍ الاتصال', 'Connecting')}"><i></i><i></i><i></i></span>` : `<button type="button" class="fd-door-go" data-signin>${W('تسجيل الدخول', 'Sign in')}</button>`}
        </div>
        <svg class="fd-door-art" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="a" d="M0 210C150 190 230 200 340 160S560 150 680 110 900 110 1010 60 1140 40 1200 24V260H0Z"/><path class="b" d="M0 236C170 222 260 226 380 200S620 190 740 160 960 158 1070 120 1160 104 1200 92V260H0Z"/></svg>`;
    }

    // ---- No case chosen: the clinic at a glance, from the same data as the list (2026-12-24) ----
    function overview() {
        if (state === 'loading' || state === 'idle') return `<div class="fd-ov" role="status" aria-label="${W('جارٍ التحميل', 'Loading')}"><div class="fd-ov-tiles">${'<span class="fd-bone"></span>'.repeat(4)}</div><span class="fd-bone tall"></span></div>`;
        if (state !== 'ready') return '';
        if (!cases.length) return `<div class="fd-ov-none"><h2>${W('لا توجد حالات بعد', 'No cases yet')}</h2><p>${W('أضف أول حالة لتبدأ التقييم.', 'Add the first case to start assessing.')}</p><button type="button" class="fd-primary" data-add-case>${W('إضافة حالة', 'Add a case')}</button></div>`;
        const forms = cases.flatMap(c => formsOf(c.id).map(a => ({ c, a, day: String(dayOf(a)).slice(0, 10) }))), need = cases.filter(c => !tested(c.id));
        let met = 0, active = 0; for (const c of cases) { try { for (const row of mergedPlan(c).rows) { if (row.state === 'done') met++; else if (row.state === 'active') active++; } } catch { /* a plan that cannot be read is not counted */ } }
        const now = new Date(), months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return { name: new Intl.DateTimeFormat(W('ar', 'en'), { month: 'short' }).format(d), n: forms.filter(x => x.day.startsWith(key)).length }; });
        const kinds = Object.keys(CATS).map(k => ({ k, n: forms.filter(x => catOf(x.a.form) === k).length })).filter(x => x.n).sort((a, b) => b.n - a.n), most = Math.max(1, ...kinds.map(x => x.n)), top = Math.max(1, ...months.map(m => m.n));
        const recent = forms.slice().sort((a, b) => b.day.localeCompare(a.day)).slice(0, 4), link = c => `#case/${encodeURIComponent(c.id)}`;
        const tile = (n, text, cls = '') => `<div class="fd-ov-tile ${cls}"><b>${n}</b><span>${text}</span></div>`;
        return `<div class="fd-ov"><h2 id="fd-case-name">${W('نظرة على العيادة', 'The clinic at a glance')}</h2>
            <div class="fd-ov-tiles">${tile(cases.length, W('الحالات', 'Cases'))}${tile(need.length, W('تحتاج تقييماً', 'Need assessment'), need.length ? 'need' : '')}${tile(active, W('أهداف قيد العمل', 'Goals in progress'))}${tile(met, W('أهداف تحققت', 'Goals achieved'), 'good')}</div>
            <div class="fd-ov-two">
                <figure class="fd-ov-box"><figcaption>${W('التقييمات في آخر 6 أشهر', 'Assessments in the last 6 months')}</figcaption><div class="fd-ov-bars">${months.map(m => `<div><b>${m.n || ''}</b><i style="height:${m.n ? Math.max(6, m.n / top * 100) : 0}%"></i><span>${esc(m.name)}</span></div>`).join('')}</div></figure>
                <figure class="fd-ov-box"><figcaption>${W('حسب النوع', 'By kind')}</figcaption>${kinds.length ? `<div class="fd-ov-kinds">${kinds.map(x => `<div style="--cat:${CATS[x.k].color}"><span>${esc(catName(x.k))}</span><em><i style="width:${x.n / most * 100}%"></i></em><b>${x.n}</b></div>`).join('')}</div>` : `<p>${W('لا تقييمات بعد.', 'No assessments yet.')}</p>`}</figure>
            </div>
            <div class="fd-ov-two">
                ${need.length ? `<section class="fd-ov-box"><h3>${W('ابدأ من هنا', 'Start here')}</h3>${need.slice(0, 4).map(c => `<a class="fd-ov-row" href="${link(c)}"><b>${esc(c.name)}</b><small>${W('يحتاج تقييماً', 'Needs assessment')}</small></a>`).join('')}</section>` : ''}
                ${recent.length ? `<section class="fd-ov-box"><h3>${W('آخر التقييمات', 'Latest assessments')}</h3>${recent.map(x => `<a class="fd-ov-row" href="${link(x.c)}/assess"><b>${esc(x.c.name)}</b><small>${esc(formName(x.a.form) || x.a.title || '')} · ${dt(x.day)}</small></a>`).join('')}</section>` : ''}
            </div></div>`;
    }

    // ---- Case status: needs an assessment, in the norms study (from the latest case history) ----
    const latestOf = (id, form) => formsOf(id).find(a => a.form === form);
    const itemOf = (a, title, label) => (a?.sections || []).find(s => s.title === title)?.items?.find(i => i.label === label)?.value;
    const tested = id => formsOf(id).some(a => a.form !== 'case-history');
    function inStudy(id) {
        const ch = latestOf(id, 'case-history');
        return itemOf(ch, 'البحث', 'يوافق الأهل على استخدام نتائج الطفل في البحث بلا اسم') === 'نعم' && itemOf(ch, 'البحث', 'نمو طبيعي للبحث') === 'نعم';
    }
    const tags = c => (tested(c.id) || c.specialist ? '' : `<i class="fd-tag need">${W('يحتاج تقييماً', 'Needs assessment')}</i>`) + (inStudy(c.id) ? `<i class="fd-tag in">${W('ضمن البحث', 'In the study')}</i>` : '') + (fam().unread(c).length ? `<i class="fd-tag in">${W('رسالة من الأهل', 'Message from the parents')}</i>` : '');

    // ---- Side list ----
    function renderList(current, side) {
        const theirs = side !== null && side !== undefined, src = $('#fd-src');
        if (src) { src.hidden = !C?.specialists; src.innerHTML = [['', W('حالاتي', 'My cases')], ['#pro', W('الاختصاصيون', 'Specialists')]].map(([to, name]) => `<a href="${to || '#'}" aria-current="${(to === '#pro') === theirs ? 'page' : 'false'}">${name}</a>`).join(''); }
        $('#fd-merge').hidden = theirs; $('#fd-filters').hidden = theirs; const plus = $('#fd-add'), plusName = theirs ? W('إضافة اختصاصي', 'Add a specialist') : W('إضافة حالة', 'Add a case'); plus.setAttribute('aria-label', plusName); plus.title = plusName;
        const line = $('#fd-cloud-line');
        const say = text => { line.hidden = !text; line.innerHTML = text || ''; };
        if (state === 'none') say(W('قاعدة بيانات العيادة غير متاحة الآن.', 'The clinic database is not available now.'));
        else if (state === 'signed-out') say(`${W('سجّل الدخول بحساب العيادة لعرض الحالات.', 'Sign in with the clinic account to see the cases.')} <button type="button" class="fd-link-btn" data-signin>${W('تسجيل الدخول', 'Sign in')}</button>`);
        else if (state === 'loading') say(W('جارٍ التحميل…', 'Loading…'));
        else if (state === 'error') say(esc(error));
        else say(DEMO ? W('معاينة بحالات تجريبية: لا يُحفظ شيء.', 'Preview with sample cases: nothing is saved.') : '');
        $('#fd-list-title').textContent = W('الحالات', 'Cases');
        $('#fd-count').textContent = state === 'ready' ? `${cases.length}` : '';
        if (theirs) {
            $('#fd-list-title').textContent = W('الاختصاصيون', 'Specialists'); $('#fd-count').textContent = state === 'ready' ? String(pros.length) : '';
            $('#fd-cases').innerHTML = state === 'ready' ? pro().rows(norm($('#fd-search').value.trim()), side) : ''; $('#fd-empty').hidden = true; $('#fd-unlinked').hidden = true;
            $('#fd-search').placeholder = W('ابحث بالاسم', 'Search by name'); $('#fd-search').setAttribute('aria-label', $('#fd-search').placeholder); return;
        }
        const raw = $('#fd-search').value.trim(), q = norm(raw), digits = raw.replace(/\D/g, '');
        const found = cases.filter(c => !raw || norm(c.name).includes(q) || (digits.length >= 2 && String(c.code || '').includes(digits)));
        const tests = { all: () => true, none: c => !tested(c.id), ...Object.fromEntries(Object.keys(CATS).map(k => [k, c => catsOf(c.id).includes(k)])) };
        const shown = ['all', ...(cases.some(tests.none) ? ['none'] : []), ...Object.keys(CATS).filter(k => cases.some(tests[k]))];
        if (!shown.includes(filter)) filter = 'all';
        $('#fd-filters').innerHTML = state !== 'ready' ? '' : shown.map(k => `<button type="button" data-filter="${k}" aria-pressed="${filter === k}">${k === 'all' ? W('الكل', 'All') : k === 'none' ? W('يحتاج تقييماً', 'Needs assessment') : esc(catName(k))} <b>${found.filter(tests[k]).length}</b></button>`).join('');
        const list = found.filter(tests[filter]).sort((a, b) => lastDay(b.id).localeCompare(lastDay(a.id)) || String(a.name).localeCompare(String(b.name), 'ar'));
        $('#fd-cases').innerHTML = list.map(c => `<a class="fd-row" href="#case/${encodeURIComponent(c.id)}" aria-current="${current?.id === c.id ? 'page' : 'false'}">
            <span class="fd-row-name"><b>${esc(c.name)}</b><small><bdi dir="ltr">${esc(code(c))}</bdi>${lastDay(c.id) ? ` · ${dt(lastDay(c.id))}` : ''}</small></span>
            <span class="fd-row-tags">${tags(c)}<span class="fd-dots" aria-label="${esc(catsOf(c.id).map(catName).join('، '))}">${catsOf(c.id).map(k => `<i style="--cat:${CATS[k].color}"></i>`).join('')}</span></span></a>`).join('');
        const empty = $('#fd-empty');
        empty.hidden = state !== 'ready' || list.length > 0;
        empty.textContent = raw ? W('لا توجد حالة بهذا الاسم أو الرقم.', 'No case with this name or number.') : W('لا توجد حالات بعد. أضف حالة بزر +.', 'No cases yet. Add one with +.');
        $('#fd-search').placeholder = W('ابحث بالاسم أو الرقم', 'Search by name or number'); $('#fd-search').setAttribute('aria-label', $('#fd-search').placeholder);
        renderUnlinked();
    }
    function renderUnlinked() {
        const box = $('#fd-unlinked'), list = unlinked();
        box.hidden = !list.length || state !== 'ready';
        if (box.hidden) return;
        box.innerHTML = `<summary>${W('غير مرتبطة', 'Unlinked')} <b>${list.length}</b></summary>
            <p class="fd-note">${W('تقييمات حُفظت على هذا الجهاز ولم تُربط بحالة. اربط كل واحد بحالته بضغطة.', 'Forms kept on this device without a case. Link each one with one tap.')}</p>
            ${list.map(x => `<div class="fd-un-item"><span><b>${esc(x.details.title)}</b><small>${esc(x.details.child?.name || W('بدون اسم', 'No name'))} · ${dt(x.details.date)}</small></span>
                <button type="button" class="fd-soft" data-attach="${esc(x.id)}">${W('ربط بحالة', 'Link to a case')}</button>
                <button type="button" class="fd-icon fd-danger" data-unlinked-drop="${esc(x.id)}" aria-label="${W('حذف', 'Delete')} ${esc(x.details.title)}" title="${W('حذف', 'Delete')}">${icon(I.trash)}</button></div>`).join('')}`;
    }

    // ---- Case file ----
    function renderCase(c, tab, kind) {
        autoPlan(c);
        const forms = formsOf(c.id);
        const meta = [code(c) ? `<bdi dir="ltr">${esc(code(c))}</bdi>` : '', esc(age(c.birth)), esc(genderName(c.gender))].filter(Boolean).join(' · ');
        const until = c.until ? `<i class="fd-tag">${W('الحساب حتى', 'Account until')}&nbsp;${dt(String(c.until).slice(0, 10))}</i>` : '';
        const by = c.specialist ? pro().find(c.specialist) : null;
        const TABS = [['summary', W('الملخص', 'Summary')], ['assess', W('التقييمات', 'Assessments'), forms.length], ['care', W('التدخل', 'Intervention')], ['progress', W('التقدّم', 'Progress')], ['home', W('الأهل', 'Parents'), fam().unread(c).length]].filter(([k]) => !c.specialist || k !== 'home'); if (c.specialist && tab === 'home') tab = 'summary';
        $('#fd-case').innerHTML = `<div class="fd-case-head">
                <div class="fd-case-title"><h2 id="fd-case-name">${esc(c.name)}</h2><p>${meta}</p></div>
                <span class="fd-case-tags">${tags(c)}${until}</span>
                ${c.specialist ? '' : `<button type="button" class="fd-primary" data-new>${W('تقييم جديد', 'New assessment')}</button>`}
                <button type="button" class="fd-icon fd-soft-icon" data-print-file ${forms.length ? '' : 'disabled'} aria-label="${W('PDF الملف كاملاً', 'PDF of the whole file')}" title="${W('PDF الملف كاملاً', 'PDF of the whole file')}">${icon(I.print)}</button>
                <button type="button" class="fd-icon fd-soft-icon fd-danger" data-case-del aria-label="${W('حذف الحالة', 'Delete the case')}" title="${W('حذف الحالة', 'Delete the case')}">${icon(I.trash)}</button>
            </div>
            <nav class="fd-tabs" aria-label="${W('أقسام الملف', 'File sections')}">${TABS.map(([k, name, n]) => `<a href="#case/${encodeURIComponent(c.id)}/${k}" aria-current="${tab === k ? 'page' : 'false'}">${name}${n ? ` <b>${n}</b>` : ''}</a>`).join('')}</nav>
            ${by ? `<p class="pro-of">${W('عند الاختصاصي', 'With the specialist')} <a class="fd-soft" href="#pro/${encodeURIComponent(by.id)}">${esc(by.name)}</a></p>` : ''}
            ${tab === 'summary' ? summaryTab(c, forms) : tab === 'assess' ? assessTab(c, forms, kind) : tab === 'home' ? fam().tab(c) : tab === 'progress' ? prog().view(c) : careTab(c, forms)}`;
    }
    // A form that has not been followed by any test yet: start with the case history, or pick the next test.
    function needBox(c) {
        if (tested(c.id) || c.specialist) return '';
        const ch = latestOf(c.id, 'case-history');
        return `<div class="fd-need"><span><b>${W('لا يوجد تقييم بعد', 'No assessment yet')}</b><small>${ch ? W('تاريخ الحالة موجود: اختر الاختبار المقترح التالي.', 'The case history is done: choose the next suggested test.') : W('ابدأ بتاريخ الحالة لتُقترح الاختبارات وتُبنى الخطة.', 'Start with the case history so tests are suggested and the plan is built.')}</small></span>
            ${ch ? `<button type="button" class="fd-primary" data-new>${W('الاختبار التالي', 'Next test')}</button>` : `<a class="fd-primary" href="${FORMS['case-history'].url}?case=${encodeURIComponent(c.id)}">${W('تاريخ الحالة', 'Case history')}</a>`}</div>`;
    }
    const ym = m => `<bdi dir="ltr">${Math.floor(m / 12)}:${m % 12}</bdi>`;
    function summaryTab(c, forms) {
        const plan = planOf(c.id), lang1 = latestOf(c.id, 'ac-ec'), months = label => Number(/بالأشهر: (\d+)/.exec(itemOf(lang1, 'النتائج', label) || '')?.[1]);
        const la = months('العمر اللغوي'), ca = months('العمر الزمني'), all = mergedPlan(c).rows, met = all.filter(x => x.state === 'done').length, goals = all.filter(x => x.state === 'active' || x.state === 'done').length;
        const last = forms[0];
        const kpi = (label, value, sub) => `<div class="fd-kpi"><span>${label}</span><strong>${value}</strong><small>${sub}</small></div>`;
        return `${needBox(c)}${fam().news(c)}<div class="fd-kpis">
            ${kpi(W('العمر اللغوي', 'Language age'), la ? ym(la) : '—', la ? `${W('العمر الزمني', 'Age')} ${ca ? ym(ca) : '—'}` : W('لا يوجد تقييم لغة', 'No language test'))}
            ${kpi(W('آخر تقييم', 'Last assessment'), last ? dt(dayOf(last).slice(5)) : '—', last ? esc(formName(last.form, last)) : W('لا يوجد', 'None'))}
            ${kpi(W('التقييمات', 'Assessments'), forms.length, forms.length ? `${W('أولها', 'first')} ${dt(dayOf(forms[forms.length - 1]))}` : W('لا يوجد', 'None'))}
            ${kpi(W('أهداف تحققت', 'Goals achieved'), goals ? `${met} ${W('من', 'of')} ${goals}` : '—', W('80% أو أكثر', '80% or more'))}</div>
            ${progressCard(c, forms)}${goalsNow(c, plan)}`;
    }
    // Progress: assessments or apps (never on one graph), then a start-to-now row for each line.
    function progressCard(c, forms) {
        const seg = `<span class="fd-seg2" role="group" aria-label="${W('نوع التقدم', 'Kind of progress')}">${[['ass', W('التقييمات', 'Assessments')], ['app', W('التدخل', 'Intervention')]].map(([k, n]) => `<button type="button" data-which="${k}" aria-pressed="${which === k}">${n}</button>`).join('')}</span>`;
        let body;
        if (which === 'app') body = appProgress(c);
        else {
            const rows = startNow(forms);
            body = forms.some(a => CHARTS.some(([f]) => f === a.form)) ? `${charts(forms)}${rows ? `<h3 class="fd-h3">${W('من البداية إلى الآن', 'From the start to now')} <small>${W('اضغط لفتح التقرير كاملاً', 'Tap to open the full report')}</small></h3>${rows}` : ''}`
                : `<p class="fd-note">${W('لا توجد نتائج تقييم بعد.', 'No assessment results yet.')}</p>`;
        }
        return `<section class="fd-card"><header class="fd-card-head"><h3>${W('التقدّم', 'Progress')}</h3>${seg}</header>${body}</section>`;
    }
    // One row per line of every chart: empty circle = first visit, filled = latest, dashed 80% where it applies.
    function startNow(forms) {
        // Each row has its line's colour in the chart above (the chart colours its lines in order, per form).
        return CHARTS.flatMap(([form, , , key = form]) => {
            let i = 0;
            const visits = forms.filter(a => a.form === form).slice().reverse(); if (!visits.length) return [];
            const pts = POINTS[key], max = pts?.max || 100, min = pts?.min || 0;
            return seriesOf(visits, key).map(([label, list]) => {
                const a = list[0].y, b = list[list.length - 1].y, color = COLORS[i++ % COLORS.length];
                const show = v => form === 'ac-ec' ? ym(v) : `<bdi dir="ltr">${v}${pts ? '' : '%'}</bdi>`;
                const X = v => { const f = (v - min) / (max - min); return lang === 'ar' ? 590 - f * 580 : 10 + f * 580; };
                return `<button type="button" class="fd-dr" data-report="${form}"><span><b>${esc(label)}</b><small>${esc(formName(form))} · ${list.length} ${W(list.length === 1 ? 'زيارة' : 'زيارات', list.length === 1 ? 'visit' : 'visits')}</small></span>
                    <svg viewBox="0 0 600 34" preserveAspectRatio="none" aria-hidden="true"><line x1="10" x2="590" y1="17" y2="17" class="trk"/><line x1="${X(a)}" x2="${X(b)}" y1="17" y2="17" class="span" style="--c:${color}"/>${pts ? '' : `<line x1="${X(80)}" x2="${X(80)}" y1="3" y2="31" class="m80"/>`}<circle cx="${X(a)}" cy="17" r="8" class="from" style="--c:${color}"/><circle cx="${X(b)}" cy="17" r="9" class="now" style="--c:${color}"/></svg>
                    <span class="fd-dr-val"><b>${show(b)}</b><small>${W('من', 'from')} ${show(a)}</small></span>${icon(I.chevron)}</button>`;
            });
        }).join('');
    }
    function goalsNow(c, plan) {
        const active = plan.goals.filter(g => g.status === 'active');
        const fromApps = appsOf(c).flatMap(g => { const st = appGoals(g); return st ? st.working.map(r => ({ ...r, app: g.app, temporary: st.temporary })) : []; });
        if (!active.length && !fromApps.length) return '';
        return `<section class="fd-card"><header class="fd-card-head"><h3>${W('أهداف يُعمل عليها الآن', 'Goals being worked on now')}</h3><a class="fd-link" href="#case/${encodeURIComponent(c.id)}/care">${W('الخطة كاملة', 'Full plan')}</a></header>
            ${active.map(g => goalRow(g.text, g.source, plans().latest(plan, g))).join('')}
            ${fromApps.map(r => goalRow(r.text, appName(r.app) + (r.temporary ? W(' · خطة مؤقتة', ' · temporary plan') : '') + (r.by === 'app' ? W(' · تقدير التطبيق', ' · app estimate') : r.by === 'therapist' ? W(' · تقييم المعالج', ' · therapist rating') : ''), r.percent)).join('')}</section>`;
    }
    function assessTab(c, forms, kind) {
        const cats = catsOf(c.id); if (kind && !cats.includes(kind)) kind = '';
        const shown = kind ? forms.filter(a => catOf(a.form) === kind) : forms;
        const chips = cats.length > 1 ? `<nav class="fd-kinds" aria-label="${W('أنواع التقييم', 'Kinds of assessment')}">${['', ...cats].map(k => `<a href="#case/${encodeURIComponent(c.id)}/assess${k ? '/' + k : ''}" aria-current="${kind === k ? 'page' : 'false'}">${k ? esc(catName(k)) : W('الكل', 'All')} <b>${k ? forms.filter(a => catOf(a.form) === k).length : forms.length}</b></a>`).join('')}</nav>` : '';
        return `${needBox(c)}${chips}${charts(forms, false, kind)}
            <div class="fd-timeline">${shown.map(entry).join('') || `<p class="fd-empty">${c.specialist ? W('لا توجد تقييمات محفوظة لهذه الحالة بعد.', 'No saved assessments for this case yet.') : W('لا توجد تقييمات محفوظة لهذه الحالة بعد. ابدأ بزر «تقييم جديد».', 'No saved assessments for this case yet. Start with «New assessment».')}</p>`}</div>`;
    }
    function careTab(c, forms) {
        return `${c.specialist ? '' : accountCard(c)}${carePlan(c, forms)}`;
    }
    // ---- The apps' progress (step 3, 2026-12-21): read by assets/apps.js from the database and this browser ----
    const A = window.FDApps;
    const appCache = new Map(), bankState = new Map();
    // Apps of the case: those with sessions or a plan, then those only turned on (temporary plan from the level).
    function appsOf(c) {
        if (!A) return [];
        if (!appCache.has(c.id)) {
            const found = A.of(c.name, recs.get(c.id) || [], { local: !c.specialist }), ids = new Set(found.map(g => g.app.id));
            for (const id of [...new Set([...(c.apps || []), ...(c.locked || [])])]) { const app = A.APPS.find(a => a.id === id); if (app && !ids.has(id)) found.push({ app: A.versionFor(app, c), accounts: [], sessions: [], tests: [], plan: null, child: null, level: null }); }
            appCache.set(c.id, found);
        }
        return appCache.get(c.id);
    }
    const appName = app => W(app.ar || app.name, app.en || app.name);
    const skillName = (app, id) => W(app.skills[id] || id, app.skillsEn?.[id] || app.skills[id] || id);
    // The aural app names the lesson of that day, not «محطة».
    const sourceName = (app, s) => (app.id === 'aural' && [...new Set((s.raw?.records || []).map(r => r.l).filter(l => app.skills[l]))].map(l => skillName(app, l)).join(W('، ', ', '))) || W(app.sources?.[s.source], app.sourcesEn?.[s.source] || app.sources?.[s.source]) || (s.kind === 'assessment' ? W('اختبار', 'Test') : W('تدريب', 'Practice'));
    const whoName = (by, c) => c?.specialist ? pro().find(c.specialist)?.name || W('الاختصاصي', 'Specialist') : ({ therapist: W('المعالج', 'Therapist'), parents: W('الأهل', 'Parents'), other: W('معالج آخر', 'Other therapist') }[by] || W('المعالج', 'Therapist'));
    // The goal file loads once per app (from the app's own site); the page draws again when it arrives.
    function bankOf(app) {
        const id = app.goalsId || app.id;
        if (!bankState.has(id)) { bankState.set(id, undefined); A.bank(app).then(b => { bankState.set(id, b); appCache.forEach(list => list.forEach(g => { delete g.goalsCache; })); route(); }); }
        return bankState.get(id);
    }
    function appGoals(g) {
        const b = bankOf(g.app); if (!b) return b;
        return g.goalsCache ||= A.goals(b, g.plan, g.child, g.level);
    }
    const goalRow = (text, sub, p) => `<div class="fd-goal"><span><b dir="auto">${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="fd-bar" role="img" aria-label="${p == null ? W('لم يُقس بعد', 'Not measured yet') : p + '%'}"><i style="width:${p || 0}%"></i><s></s></span><b class="fd-goal-pct"><bdi dir="ltr">${p == null ? '—' : p + '%'}</bdi></b></div>`;
    const dayIso = d => { const t = new Date(d); return Number.isNaN(t.getTime()) ? String(d || '').slice(0, 10) : t.toISOString().slice(0, 10); };
    function appChart(g, paper = false) {
        const { days, lines: ser } = A.series(g); if (!ser.length) return '';
        const title = paper ? `${g.app.name}: نتائج الاختبارات` : W(`${g.app.name}: نتائج الاختبارات`, `${appName(g.app)}: test results`);
        return lineChart(days, ser.map(([id, pts]) => [paper ? (g.app.skills[id] || id) : skillName(g.app, id), pts]), title, paper, paper ? 'المهارة' : W('المهارة', 'Skill'));
    }
    // The app's goals over the days, for apps that keep each goal's history (articulation, Arabic and English): the eight practised last.
    function goalsChart(g, st, paper = false) {
        const rows = [...(st?.working || []), ...(st?.done || [])].filter(r => r.history?.length).sort((a, b) => b.history.at(-1).date.localeCompare(a.history.at(-1).date)).slice(0, 8); if (!rows.length) return '';
        const days = [...new Set(rows.flatMap(r => r.history.map(h => h.date)))].sort();
        return lineChart(days, rows.map(r => [r.name || r.text, r.history.map(h => ({ x: days.indexOf(h.date), y: h.percent }))]), paper ? 'الأهداف عبر الأيام' : W('الأهداف عبر الأيام', 'Goals over the days'), paper, paper ? 'الهدف' : W('الهدف', 'Goal'));
    }
    // A start-to-now row (same look as the assessments'): empty circle = first test, filled = latest, dashed 80%.
    function drRow({ label, sub, a, b, color, attr }) {
        const X = v => lang === 'ar' ? 590 - v * 5.8 : 10 + v * 5.8, show = v => `<bdi dir="ltr">${v}%</bdi>`;
        return `<button type="button" class="fd-dr" ${attr}><span><b>${esc(label)}</b><small>${esc(sub)}</small></span>
            <svg viewBox="0 0 600 34" preserveAspectRatio="none" aria-hidden="true"><line x1="10" x2="590" y1="17" y2="17" class="trk"/><line x1="${X(a)}" x2="${X(b)}" y1="17" y2="17" class="span" style="--c:${color}"/><line x1="${X(80)}" x2="${X(80)}" y1="3" y2="31" class="m80"/><circle cx="${X(a)}" cy="17" r="8" class="from" style="--c:${color}"/><circle cx="${X(b)}" cy="17" r="9" class="now" style="--c:${color}"/></svg>
            <span class="fd-dr-val"><b>${show(b)}</b><small>${W('من', 'from')} ${show(a)}</small></span>${icon(I.chevron)}</button>`;
    }
    function appProgress(c) {
        const list = appsOf(c), tested = list.filter(g => g.tests.length);
        if (!tested.length) return `<p class="fd-note">${list.length ? W('لم تصل نتائج اختبارات من التطبيقات بعد. تظهر هنا بعد أول اختبار في أي تطبيق.', 'No app test results yet. They show here after the first test in any app.') : W('لم يُفتح للطفل أي تطبيق بعد. افتحها من تبويب «التدخل».', 'No apps are turned on for this child yet. Turn them on in the Intervention tab.')}</p>`;
        const rows = tested.flatMap(g => A.series(g).lines.map(([id, pts], i) => drRow({ label: skillName(g.app, id), sub: `${appName(g.app)} · ${pts.length} ${W(pts.length === 1 ? 'اختبار' : 'اختبارات', pts.length === 1 ? 'test' : 'tests')}`, a: pts[0].y, b: pts[pts.length - 1].y, color: COLORS[i % COLORS.length], attr: `data-app-report="${g.app.id}"` }))).join('');
        return `${tested.map(g => appChart(g)).join('')}${rows ? `<h3 class="fd-h3">${W('من البداية إلى الآن', 'From the start to now')} <small>${W('اضغط لفتح تقرير التطبيق كاملاً', 'Tap to open the full app report')}</small></h3>${rows}` : ''}`;
    }
    // «التدخل»: each app's plan, run by the app itself: goals now (with their automatic %), achieved, and next.
    function appGoalsHtml(g, st, paper = false) {
        if (st === undefined) return `<p class="fd-note">${W('جارٍ تحميل أهداف التطبيق…', 'Loading the app’s goals…')}</p>`;
        if (!st) return `<p class="fd-note">${g.app.goals ? W('لا توجد خطة في التطبيق بعد. تُبنى الخطة داخل التطبيق في وضع المعالج.', 'No plan in the app yet. The plan is built inside the app in therapist mode.') : W('هذا التطبيق بلا ملف أهداف.', 'This app has no goal file.')}</p>`;
        const row = r => goalRow(r.text, `${r.long} · ${by(r)}`, r.percent);
        const by = r => r.by === 'app' ? W('تقدير التطبيق من الجلسات', 'App estimate from sessions') : r.by === 'therapist' ? W('تقييم المعالج', 'Therapist rating') : W('لم يُقس بعد', 'Not measured yet');
        return `${st.temporary ? `<p class="fd-temp">${W('خطة مؤقتة من مستوى الطفل حتى تُبنى الخطة في التطبيق.', 'A temporary plan from the child’s level until the plan is built in the app.')}</p>` : ''}
            ${st.working.length ? `<h4 class="fd-h4">${W('نعمل عليها الآن', 'Working on now')} <b>${st.working.length}</b></h4>${st.working.slice(0, paper ? Infinity : 5).map(row).join('')}${!paper && st.working.length > 5 ? `<details class="fd-done"><summary>${W('باقي الأهداف', 'The other goals')} <b>${st.working.length - 5}</b></summary>${st.working.slice(5).map(row).join('')}</details>` : ''}` : ''}
            ${st.done.length ? `<details class="fd-done"${paper ? ' open' : ''}><summary>${W('تحققت', 'Achieved')} <b>${st.done.length}</b></summary>${st.done.map(r => `<p><span>${esc(r.text)}</span><small>${typeof r.achieved === 'string' ? dt(r.achieved.slice(0, 10)) : ''}</small></p>`).join('')}</details>` : ''}
            ${st.next.length ? `<h4 class="fd-h4">${W('الأهداف القادمة', 'Next goals')}</h4><ul class="fd-next">${st.next.map(r => `<li>${esc(r.text)}${r.long ? ` <small>${esc(r.long)}</small>` : ''}</li>`).join('')}</ul>` : ''}`;
    }
    // The full report of one app: numbers, the chart, each skill, the plan and every session, with a PDF.
    function appReportHtml(c, g, paper = false) {
        const t = A.totals(g), st = appGoals(g), T = paper ? (ar => ar) : W;
        const bars = Object.keys(g.app.skills).filter(id => t.skills[id].total).map(id => goalRow(paper ? g.app.skills[id] : skillName(g.app, id), `\u2066${t.skills[id].correct} / ${t.skills[id].total}\u2069`, t.skills[id].percent)).join('');
        const sessions = g.sessions.slice().reverse();
        return `<div class="fd-kpis fd-kpis3"><div class="fd-kpi"><span>${T('جلسات', 'Sessions')}</span><strong>${t.sessions}</strong></div><div class="fd-kpi"><span>${T('اختبارات', 'Tests')}</span><strong>${t.tests}</strong></div><div class="fd-kpi"><span>${T('آخر جلسة', 'Last session')}</span><strong>${t.last ? dt(dayIso(t.last)) : '—'}</strong></div></div>
            ${appChart(g, paper)}
            ${bars ? `<h3 class="fd-h3">${T('كل مهارة في كل الاختبارات', 'Each skill over all tests')}</h3>${bars}` : ''}
            <h3 class="fd-h3">${T('خطة التطبيق', 'App plan')}${st?.percent != null ? ` <small><bdi dir="ltr">${st.percent}%</bdi></small>` : ''}</h3>${goalsChart(g, st, paper)}${appGoalsHtml(g, st, paper)}
            ${sessions.length ? `<h3 class="fd-h3">${T('كل الجلسات', 'Every session')} <small>${sessions.length}</small></h3><table class="fd-table"><thead><tr><th>${T('التاريخ', 'Date')}</th><th>${T('النشاط', 'Activity')}</th><th>${T('من', 'By')}</th><th>${T('النتيجة', 'Result')}</th></tr></thead><tbody>${sessions.map(s => { const v = A.scoreOf(s); return `<tr><td>${dt(dayIso(s.date))}</td><td>${esc(sourceName(g.app, s))}</td><td>${esc(whoName(s.by, c))}</td><td>${v == null ? '—' : `<bdi dir="ltr">${v}%</bdi>`}</td></tr>`; }).join('')}</tbody></table>` : `<p class="fd-note">${T('لا جلسات بعد.', 'No sessions yet.')}</p>`}`;
    }
    function openAppReport(c, id) {
        const g = appsOf(c).find(x => x.app.id === id); if (!g) return;
        const panel = $('#fd-panel');
        const draw = () => {
            panel.innerHTML = `<div class="fd-panel-box"><header><img class="fd-panel-logo" src="${g.app.logo}" alt=""><span><b id="fd-panel-title">${W('تقرير', 'Report:')} ${esc(appName(g.app))}</b><small>${esc(c.name)}${g.level ? ` · ${esc({ easy: W('سهل', 'easy'), moderate: W('متوسط', 'moderate'), advanced: W('متقدم', 'advanced'), kids: W('المستوى 1', 'level 1'), school: W('المستوى 2', 'level 2'), adult: W('المستوى 3', 'level 3') }[g.level] || g.level)}` : ''}</small></span>
                <a class="fd-soft" href="${g.app.url}" target="_blank" rel="noopener">${W('فتح التطبيق', 'Open the app')}</a>
                <button type="button" class="fd-icon" data-panel-pdf aria-label="PDF" title="PDF">${icon(I.print)}</button><button type="button" class="fd-icon" data-panel-close aria-label="${W('إغلاق', 'Close')}" title="${W('إغلاق', 'Close')}">${icon('<path d="M6 6l12 12M18 6 6 18"/>')}</button></header>
                <div class="fd-panel-body">${appReportHtml(c, g)}</div></div>`;
            panel.querySelector('[data-panel-close]').onclick = () => panel.close();
            panel.querySelector('[data-panel-pdf]').onclick = () => printApp(c, g);
        };
        draw(); panel.showModal(); panel.querySelector('[data-panel-close]').focus();
        if (appGoals(g) === undefined) A.bank(g.app).then(() => setTimeout(() => { if (panel.open) draw(); }, 0));
    }
    // A specialist's child: the report names the specialist who works with the child.
    const signed = c => c.specialist ? ` · ${esc(pro().find(c.specialist)?.name || '')}` : ' · اختصاصي الكلام واللغة أحمد غانم';
    function printApp(c, g) {
        $('#fd-print').innerHTML = `<div class="rp"><header><img src="${LOGO}" alt=""><div><h1>${esc(c.name)}</h1><p>تقرير ${esc(g.app.name)}${signed(c)}</p></div></header>
            <table class="kv">${[['الاسم', c.name], ['الرقم', code(c)], ['العمر', age(c.birth)], ['التاريخ', new Date().toISOString().slice(0, 10)]].filter(r => r[1]).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
            ${appReportHtml(c, g, true)}</div>`;
        const title = document.title; document.title = `${c.name} - ${g.app.name}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = $('#fd-print img'); img && !img.complete ? (img.onload = img.onerror = () => window.print()) : window.print();
    }
    // ---- One intervention plan (2026-12-21): assessments and apps together, built by itself ----
    // Goals the latest assessments suggest join the plan on their own (a deleted one does not come back); each app's
    // goals come from the app and are measured there. Goals are grouped by area; an area with assessments but no app
    // turned on offers one. Graphs stay apart: clinic sessions here, apps in their own reports.
    // An app can serve more than one area: قبل الكلمة (attention, joint attention, imitation, turn-taking, gestures) also
    // serves autism, and كلام وطلاقة's breathing and easy start also serve voice. Its goals sit in the first of its areas
    // the child was assessed in.
    const AREAS_OF_APP = { voc: ['language'], senb: ['language'], follow: ['language'], songs: ['language'], naming: ['language'], bw: ['language', 'asd'], taffaha: ['speech'], articulation: ['speech'], 'english-artic': ['speech'], arabicsounds: ['hearing'], 'auditory-rehabilitation': ['hearing'], aural: ['hearing'], fluency: ['fluency', 'voice'] };
    const APP_FOR_AREA = { hearing: 'aural', language: 'voc', speech: 'articulation', fluency: 'fluency', asd: 'bw', voice: 'fluency' };
    // Why the offered app fits, where it is not the obvious one.
    const OFFER_WHY = { asd: ['المقترح «قبل الكلمة»: الانتباه المشترك والتقليد وتبادل الأدوار والإشارات.', 'Suggested: Before Words, for joint attention, imitation, turn-taking and gestures.'],
        voice: ['لا يوجد تطبيق للصوت بعد. الأقرب «كلام وطلاقة» لتمارين التنفس والبداية السهلة فقط.', 'There is no voice app yet. The closest is Speech and Fluency, for its breathing and easy-start practice only.'] };
    const areasOf = id => AREAS_OF_APP[id] || ['other'];
    const areaOfApp = (c, id) => { const own = areasOf(id), tested = new Set(formsOf(c.id).map(a => catOf(a.form))); return own.find(k => tested.has(k)) || own[0]; };
    const autoSeen = new Set();
    function autoPlan(c) {
        if (autoSeen.has(c.id) || state !== 'ready') return; autoSeen.add(c.id);
        const plan = planOf(c.id), gone = new Set(plan.dismissed || []);
        const add = plans().suggestions(formsOf(c.id), plan).filter(x => !gone.has(x.text)); if (!add.length) return;
        const day = new Date().toISOString().slice(0, 10);
        add.forEach(x => plan.goals.push({ id: plans().uid(), text: x.text, source: x.source, form: x.form, added: day, status: 'active', auto: true }));
        savePlan(c, plan).catch(() => {});
    }
    function areaOfGoal(c, g) {
        if (g.form) return catOf(g.form);
        const a = formsOf(c.id).find(x => x.title === g.source) || Object.entries(FORMS).map(([form, f]) => ({ form, title: f.name })).find(x => x.title === g.source);
        return a ? catOf(a.form) : 'other';
    }
    // Everything the plan shows, from both sources.
    function mergedPlan(c) {
        const plan = planOf(c.id); plans().settle(plan);
        const apps = appsOf(c).map(g => ({ g, st: appGoals(g) }));
        const clinic = plan.goals.map(goal => ({ kind: 'clinic', goal, area: areaOfGoal(c, goal), now: plans().latest(plan, goal), state: goal.status === 'met' ? 'done' : goal.status }));
        const fromApps = apps.flatMap(({ g, st }) => st ? [...st.working.map(r => ({ r, state: 'active' })), ...st.done.map(r => ({ r, state: 'done' })), ...st.next.map(r => ({ r, state: 'next' }))]
            .map(({ r, state }) => ({ kind: 'app', g, r, temp: st.temporary, area: CATS[r.area] ? r.area : areaOfApp(c, g.app.id), now: r.percent, state })) : []);
        return { plan, apps, rows: [...clinic, ...fromApps] };
    }
    function carePlan(c, forms) {
        const { plan, apps, rows } = mergedPlan(c), now = rows.filter(x => x.state === 'active'), done = rows.filter(x => x.state === 'done');
        const sessions = plan.sessions.length + apps.reduce((n, x) => n + x.g.sessions.length, 0);
        const last = [plan.sessions.map(x => x.date).sort().pop(), ...apps.map(x => x.g.sessions.length ? dayIso(x.g.sessions.at(-1).date) : '')].filter(Boolean).sort().pop();
        const loading = apps.some(x => x.st === undefined);
        const order = Object.keys(CATS).filter(k => k !== 'history'), signs = caseSigns(latestOf(c.id, 'case-history'));
        const areas = order.filter(k => signs[k] || rows.some(x => x.area === k) || forms.some(a => catOf(a.form) === k) || apps.some(x => areaOfApp(c, x.g.app.id) === k));
        const clinicRow = x => { const g = x.goal, n = plans().scored(plan, g).length, i = plan.goals.indexOf(g) + 1;
            return `<article class="pl-goal pl-${g.status}" style="--c:${plans().colorOf(plan, g)}"><span class="pl-num">${i}</span>
                <div class="pl-goal-text"><b dir="auto">${esc(g.text)}</b><small>${esc(g.source ? (g.source === 'هدف خاص' ? W('هدف خاص', 'Own goal') : g.source) : W('هدف خاص', 'Own goal'))}${g.auto ? W(' · أضيف تلقائياً', ' · added automatically') : ''}${n ? ` · ${n} ${W(n === 1 ? 'جلسة' : 'جلسات', n === 1 ? 'session' : 'sessions')}` : ''}${g.status === 'met' ? ` · ${W('تحقق', 'achieved')} ${dt(g.metOn)}` : ''}</small>
                    <span class="pl-meter"><i style="inline-size:${x.now ?? 0}%"></i><s></s></span></div>
                <strong class="pl-now"><bdi dir="ltr">${x.now == null ? '—' : x.now + '%'}</bdi></strong>
                <div class="pl-goal-acts">${g.status === 'met' ? `<button type="button" class="fd-soft" data-goal-reopen="${g.id}">${W('إعادة فتح', 'Reopen')}</button>`
                    : `<button type="button" class="fd-soft" data-goal-met="${g.id}">${W('تحقق', 'Achieved')}</button><button type="button" class="fd-soft" data-goal-pause="${g.id}">${g.status === 'paused' ? W('استئناف', 'Resume') : W('إيقاف', 'Pause')}</button>`}
                    <button type="button" class="fd-icon fd-danger" data-goal-del="${g.id}" aria-label="${W('حذف الهدف', 'Delete goal')} ${i}" title="${W('حذف', 'Delete')}">${icon(I.trash)}</button></div></article>`; };
        const appRow = x => `<article class="pl-goal pl-app${x.state === 'done' ? ' pl-met' : ''}" style="--c:${x.g.app.color}">
                <div class="pl-goal-text"><b dir="auto">${esc(x.r.text)}</b><small>${x.state === 'done' ? W('تحقق في التطبيق', 'achieved in the app') : x.r.by === 'app' ? W('يقيسه التطبيق', 'measured by the app') : x.r.by === 'therapist' ? W('تقييم المعالج في التطبيق', 'therapist rating in the app') : W('لم يُقس بعد', 'not measured yet')}${x.temp ? W(' · خطة مؤقتة', ' · temporary plan') : ''}</small>
                    <span class="pl-meter"><i style="inline-size:${x.now ?? 0}%"></i><s></s></span></div>
                <strong class="pl-now"><bdi dir="ltr">${x.now == null ? '—' : x.now + '%'}</bdi></strong><span></span></article>`;
        const row = x => x.kind === 'clinic' ? clinicRow(x) : appRow(x);
        // App goals sit under their long-term goal: the app's logo and the long-term goal once, its short-term goals below,
        // and what comes next in that goal at the end (2026-12-21: no logo on every goal).
        const groups = list => { const out = new Map(); for (const x of list) { const key = `${x.g.app.id}|${x.r.longId || x.r.long}`; if (!out.has(key)) out.set(key, []); out.get(key).push(x); } return [...out.values()]; };
        const longBlock = (list, next = []) => { const x = list[0] || next[0], g = x.g.app;
            return `<div class="pl-long" style="--c:${g.color}"><header><img class="pl-logo" src="${g.logo}" alt="" decoding="async"><span><b dir="auto">${esc(x.r.long || appName(g))}</b><small>${esc(appName(g))}</small></span></header>
                ${list.length ? `<div class="pl-goals">${list.map(appRow).join('')}</div>` : ''}${next.length ? `<p class="pl-long-next"><span>${W('التالي', 'Next')}</span> ${next.map(n => `<span dir="auto">${esc(n.r.text)}</span>`).join(' · ')}</p>` : ''}</div>`; };
        const goalsOf = (list, next = []) => { const clinic = list.filter(x => x.kind === 'clinic'), app = groups(list.filter(x => x.kind === 'app')), nexts = groups(next);
            const key = gr => `${gr[0].g.app.id}|${gr[0].r.longId || gr[0].r.long}`, used = new Set(app.map(key));
            return `${clinic.length ? `<div class="pl-goals">${clinic.map(clinicRow).join('')}</div>` : ''}${app.map(gr => longBlock(gr, nexts.find(n => key(n) === key(gr)) || [])).join('')}${nexts.filter(n => !used.has(key(n))).map(n => longBlock([], n)).join('')}`; };
        const area = k => {
            const list = rows.filter(x => x.area === k), act = list.filter(x => x.state === 'active' || x.state === 'paused'), met = list.filter(x => x.state === 'done'), next = list.filter(x => x.state === 'next');
            const tests = [...new Set(forms.filter(a => catOf(a.form) === k && a.form !== 'case-history').map(a => a.form))];
            const on = apps.filter(x => areasOf(x.g.app.id).includes(k));
            const offer = (tests.length || signs[k]) && !on.length && APP_FOR_AREA[k] && A ? A.APPS.find(a => a.id === APP_FOR_AREA[k]) : null;
            const from = [...(signs[k] && !tests.length ? [`<span class="pl-sign">${esc(W(signs[k], WHY_EN[signs[k]] || signs[k]))}</span>`] : []), ...tests.map(f => `<button type="button" class="fd-chip" data-report="${f}">${esc(formName(f))}</button>`), ...on.map(x => `<button type="button" class="fd-chip fd-chip-app" style="--app:${x.g.app.color}" data-app-report="${x.g.app.id}">${esc(appName(x.g.app))}</button>`)].join('');
            return `<section class="pl-area" style="--cat:${CATS[k].color}"><header><h3>${esc(catName(k))}</h3><span class="pl-from">${from}</span></header>
                ${offer && !c.specialist ? `<div class="pl-offer"><span>${OFFER_WHY[k] ? W(...OFFER_WHY[k]) : W(`لا يوجد تطبيق لهذا المجال بعد. المقترح: «${offer.name}».`, `No app for this area yet. Suggested: ${offer.en}.`)}</span><button type="button" class="fd-soft" data-app-on="${offer.id}">${W('فتح التطبيق للطفل', 'Turn the app on')}</button></div>` : ''}
                ${act.length || next.length ? goalsOf(act, next) : `<p class="fd-note">${W('لا أهداف حالية في هذا المجال.', 'No current goals in this area.')}</p>`}
                ${met.length ? `<details class="fd-done"><summary>${W('تحققت', 'Achieved')} <b>${met.length}</b></summary>${goalsOf(met)}</details>` : ''}</section>`;
        };
        const kpi = (n, label) => `<div><strong>${n}</strong><span>${label}</span></div>`;
        return `<div class="pl"><header class="pl-head"><h2>${W('خطة التدخل', 'Intervention plan')}</h2><small>${W('تُبنى تلقائياً من التقييمات والتطبيقات · يتحقق الهدف عند 80%', 'Built by itself from the assessments and the apps · a goal is achieved at 80%')}</small></header>
            ${tested(c.id) ? '' : `<p class="fd-temp">${W('يحتاج تقييماً: الأهداف الآن من التطبيقات فقط، وهي مؤقتة حتى أول تقييم.', 'Needs assessment: the goals now come from the apps only and are temporary until the first assessment.')}</p>`}
            <div class="fd-stats pl-stats">${kpi(now.length, W('أهداف حالية', 'Current goals'))}${kpi(done.length, W('تحققت', 'Achieved'))}${kpi(sessions, W('جلسات', 'Sessions'))}${kpi(last ? dt(last) : '—', W('آخر جلسة', 'Last session'))}</div>
            <div class="pl-actions"><button type="button" class="fd-primary" data-session-new ${plan.goals.some(g => g.status === 'active') ? '' : 'disabled'}>${W('تسجيل جلسة عيادة', 'Log a clinic session')}</button>
                <button type="button" class="fd-soft" data-goal-new>${W('هدف خاص', 'Own goal')}</button>
                <button type="button" class="fd-soft" data-print-plan ${rows.length ? '' : 'disabled'}>${W('PDF الخطة', 'Plan PDF')}</button></div>
            ${loading ? `<p class="fd-note">${W('جارٍ تحميل أهداف التطبيقات…', 'Loading the apps’ goals…')}</p>` : ''}
            ${areas.map(area).join('') || `<p class="fd-empty">${W('لا أهداف بعد. تظهر وحدها بعد أول تقييم أو أول تطبيق.', 'No goals yet. They appear by themselves after the first assessment or app.')}</p>`}
            ${plan.sessions.length ? `<h3 class="fd-h3">${W('جلسات العيادة', 'Clinic sessions')}</h3>${plans().progressChart(plan)}${plans().goalBars(plan)}` : ''}
            ${plans().log(plan)}</div>`;
    }
    // The plan's PDF: one table of every goal by area (source, now, state), the clinic graphs and the session log.
    function planReport(c) {
        const { plan, rows, apps } = mergedPlan(c), state = x => ({ active: 'قيد العمل', paused: 'موقوف', done: 'تحقق', next: 'قادم' }[x.state]);
        const order = Object.keys(CATS).filter(k => rows.some(x => x.area === k));
        return `<h2>خطة التدخل <small>تُبنى تلقائياً من التقييمات والتطبيقات · يتحقق الهدف عند 80%</small></h2>
            <table><tr><th>المجال</th><th>الهدف</th><th>المصدر</th><th>الآن</th><th>الحالة</th></tr>
            ${order.flatMap(k => rows.filter(x => x.area === k).sort((a, b) => ['active', 'paused', 'done', 'next'].indexOf(a.state) - ['active', 'paused', 'done', 'next'].indexOf(b.state)).map(x => `<tr><td>${esc(CATS[k].name)}</td><td>${esc(x.kind === 'clinic' ? x.goal.text : x.r.text)}</td><td>${esc(x.kind === 'clinic' ? (x.goal.source || 'هدف خاص') : x.g.app.name)}</td><td>${x.now == null ? '—' : x.now + '%'}</td><td>${state(x)}</td></tr>`)).join('')}</table>
            ${plan.sessions.length ? `<h2>جلسات العيادة</h2>${plans().progressChart(plan, true)}${plans().goalBars(plan, true)}<table><tr><th>التاريخ</th><th>النشاط</th><th>النسب</th></tr>
            ${plan.sessions.slice().sort((a, b) => a.date.localeCompare(b.date)).map(x => `<tr><td>${dt(x.date)}</td><td>${esc(x.activity || '')}${x.note ? ` · ${esc(x.note)}` : ''}</td><td>${Object.entries(x.scores || {}).map(([id, v]) => `${plan.goals.findIndex(g => g.id === id) + 1}: ${v}%`).join(' · ')}</td></tr>`).join('')}</table>` : ''}
            ${apps.some(x => x.g.tests.length) ? `<h2>التطبيقات <small>كل تطبيق في رسم وحده</small></h2>${apps.filter(x => x.g.tests.length).map(x => appChart(x.g, true)).join('')}` : ''}`;
    }
    // ---- The child's app account (moved from the tools reports page, 2026-12-21): the child's number, how long the
    // account lasts, which apps the child appears in, the parents' link and the devices linked to this child. ----
    const SITE = 'https://hamada013.github.io/';
    const APP_LIST = [
        ['voc', 'كلمة', 'Vocabulary Builder', 'vocabulary-builder/', 'icons/icon-192.png', '#0284c7'],
        ['senb', 'جملة', 'Sentence Builder', 'sentences-builder/', 'assets/icons/icon-192.png', '#7c3aed'],
        ['taffaha', 'مقطع', 'Sound Train', 'syllables-builder/', 'assets/icons/icon-192.png', '#059669'],
        ['follow', 'اتبع التعليمات', 'Follow Directions', 'follow-direction/', 'assets/icon-192.png', '#16a34a'],
        ['arabicsounds', 'أصواتي العربية', 'My Sounds', 'arabic-sounds/', 'icons/icon-192.png', '#be185d'],
        ['auditory-rehabilitation', 'أصوات من حولي', 'Sounds Around Me', 'non-speech-sounds-rehab/', 'icons/icon-192.png', '#0891b2'],
        ['articulation', 'نطقي', 'Arabic Articulation', 'speech-sound-arctic-/', 'icons/icon-192.png', '#e11d48'],
        ['english-artic', 'My Artic', 'My Artic', 'English-speech-artic/', 'icons/icon-192.png', '#0284c7'],
        ['bw', 'قبل الكلمة', 'Before Words', 'before-the-word/', 'icons/icon-192.png', '#2f7d8c'],
        ['fluency', 'كلام وطلاقة', 'Fluency Flow', 'fluency-flow/', 'assets/icons/icon-192.png', '#3d7a6a'],
        ['aural', 'روتيني', 'My Routine', 'aural-rehabilitation-/', 'icons/icon-192.png', '#0369a1'],
        ['songs', 'يلا نغني', 'Yalla Sing', 'songs-builder/', 'assets/icons/icon-192.png', '#c026d3'],
        ['naming', 'ما اسمي؟', "What's My Name?", 'whats-my-name/', 'assets/icons/icon-192.png', '#6745ab'],
        ['board', 'لوحتي', 'My Board', 'my-board/', 'assets/icons/icon-192.png', '#0f766e']
    ].map(([id, ar, en, url, logo, color]) => ({ id, ar, en, color, url: SITE + url, logo: SITE + url.replace(/[^/]*$/, '') + logo }));
    const monthsLabel = (m, ar = false) => { const text = m === 12 ? '12 شهراً' : `${m} أشهر`; return ar ? text : W(text, `${m} months`); };
    let devs = [];
    function accountCard(c) {
        const on = APP_LIST.filter(a => (c.apps || []).includes(a.id) || (c.locked || []).includes(a.id)), until = c.until ? String(c.until).slice(0, 10) : '';
        const st = !until ? 'none' : Date.parse(c.until) < Date.now() ? 'ended' : 'ok';
        return `<section class="fd-card fd-acct" aria-labelledby="fd-acct-h">
            <header class="fd-card-head"><h3 id="fd-acct-h">${W('حساب الطفل في التطبيقات', 'App account')}</h3><a class="fd-soft" href="#case/${encodeURIComponent(c.id)}/home">${W('دخول الأهل', 'Parents’ access')}</a></header>
            <div class="fd-acct-top">
                <div class="fd-acct-num"><small>${W('رقم الطفل', 'Child number')}</small><b><bdi dir="ltr">${esc(code(c) || '—')}</bdi></b></div>
                <div class="fd-acct-time"><small id="fd-months-h">${W('مدة الحساب', 'Account period')}</small>
                    <div class="fd-seg2" role="group" aria-labelledby="fd-months-h">${[3, 6, 9, 12].map(m => `<button type="button" data-months="${m}" aria-pressed="${st !== 'none' && c.months === m}">${monthsLabel(m)}</button>`).join('')}</div>
                    <small class="fd-until" data-state="${st}">${st === 'none' ? W('اختر المدة ليفتح الأهل التطبيقات.', 'Choose a period so the parents can open the apps.') : st === 'ended' ? W(`انتهى في ${dt(until)} · مقفل حتى التجديد`, `Ended on ${dt(until)} · locked until renewed`) : W(`صالح حتى ${dt(until)}`, `Valid until ${dt(until)}`)}</small></div>
            </div>
            <div class="fd-acct-row fd-acct-who">
                <div><small id="fd-gender-h">${W('صبي أو بنت', 'Boy or girl')}</small><div class="fd-seg2" role="group" aria-labelledby="fd-gender-h">${[['male', W('صبي', 'Boy')], ['female', W('بنت', 'Girl')]].map(([v, n]) => `<button type="button" data-gender="${v}" aria-pressed="${c.gender === v}">${n}</button>`).join('')}</div></div>
                <div><small id="fd-birth-h">${W('تاريخ الميلاد', 'Date of birth')}${age(c.birth) ? ` · <b>${esc(age(c.birth))}</b>` : ''}</small><input type="date" class="fd-birth" aria-labelledby="fd-birth-h" data-birth value="${esc(c.birth || '')}" min="1920-01-01" max="${new Date().toISOString().slice(0, 10)}"></div>
                <div><small id="fd-group-h">${W('نسخة التطبيقات', 'Version of the apps')}</small><div class="fd-seg2" role="group" aria-labelledby="fd-group-h">${[['child', W('طفل', 'Child')], ['teen', W('يافع', 'Teen')], ['adult', W('بالغ', 'Adult')]].map(([v, n]) => `<button type="button" data-group="${v}" aria-pressed="${ageGroup(c) === v}">${n}</button>`).join('')}</div></div>
                <p>${W('تصل وحدها إلى كل التطبيقات: كلمات المدح للصبي أو البنت، والنسخة المناسبة للعمر.', 'Sent to every app by itself: praise for a boy or a girl, and the version for the age.')}</p>
            </div>
            <div class="fd-acct-row"><small id="fd-apps-h">${W('التطبيقات التي يظهر فيها الطفل', 'Apps the child appears in')} <b>${on.length}</b></small>
                <div class="fd-apps" role="group" aria-labelledby="fd-apps-h">${APP_LIST.map(a => `<button type="button" class="fd-app" style="--app:${a.color}" data-app-toggle="${a.id}" aria-pressed="${on.includes(a)}">${esc(appName(a))}</button>`).join('')}</div>
                ${on.length ? '' : `<p class="fd-apps-on">${W('لم يُفتح له أي تطبيق بعد.', 'No apps turned on yet.')}</p>`}</div>
        </section>`;
    }
    // Child up to 12, teen 13 to 17, adult from 18: the case history's three versions. The therapist can choose another one.
    const byAge = birth => { const m = monthsOld(birth); return m == null || m < 0 ? '' : m < 156 ? 'child' : m < 216 ? 'teen' : 'adult'; };
    const ageGroup = c => c.group || byAge(c.birth);
    async function saveProfile(c, change) {
        const before = Object.fromEntries(Object.keys(change).map(key => [key, c[key]]));
        Object.assign(c, change); appCache.delete(c.id); route();
        try { await C.setProfile(c.id, change); } catch (e) { Object.assign(c, before); appCache.delete(c.id); route(); alert(C.explain?.(e) || W('تعذّر الحفظ.', 'Could not save.')); }
    }
    document.addEventListener('change', event => {
        const field = event.target.closest?.('[data-birth]'), at = field && where(), c = at && byId(at.id); if (!c || !field.checkValidity()) return;
        if (field.value !== (c.birth || '')) saveProfile(c, { birth: field.value });
    });
    async function accountClick(c, t) {
        const fail = e => alert(C.explain?.(e) || W('تعذّر الحفظ.', 'Could not save.'));
        const ap = t.closest('[data-app-toggle]');
        if (ap) {
            // Chosen or not. Locking a chosen app for the parents for a while is in «الأهل» (assets/family.js).
            const before = c.apps || [], old = c.locked || [], id = ap.dataset.appToggle, had = before.includes(id) || old.includes(id), apps = had ? before.filter(x => x !== id) : [...before, id], locked = old.filter(x => x !== id);
            Object.assign(c, { apps, locked }); appCache.delete(c.id); route();
            try { await C.setApps(c.id, apps, locked); } catch (e) { Object.assign(c, { apps: before, locked: old }); appCache.delete(c.id); route(); fail(e); }
            return true;
        }
        const mo = t.closest('[data-months]');
        if (mo) {
            mo.disabled = true;
            try { const until = await C.setUntil(c, Number(mo.dataset.months)); c.until = until; c.months = Number(mo.dataset.months); route(); } catch (e) { mo.disabled = false; fail(e); }
            return true;
        }
        const ge = t.closest('[data-gender]'), gr = t.closest('[data-group]');
        if (ge) { await saveProfile(c, { gender: ge.dataset.gender }); return true; }
        // A group that is the age's own is not kept, so it moves on with the next birthday.
        if (gr) { await saveProfile(c, { group: gr.dataset.group === byAge(c.birth) ? '' : gr.dataset.group }); return true; }
        return false;
    }
    // The parents' board, their messages and «مشاركة مع الأهل» live in assets/family.js.
    let qrLib, family;
    const loadQR = () => qrLib ||= new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = (HUB ? '../dashboard/' : '') + 'vendor/qrcode.js'; s.onload = () => resolve(window.qrcode); s.onerror = reject; document.head.append(s); });
    async function qrSvg(text) { const q = (await loadQR())(0, 'M'); q.addData(unescape(encodeURIComponent(text))); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
    const fam = () => family ||= window.FDFamily({ W, esc, dt, dmy, A, C, SITE, demo: DEMO, qrSvg, mergedPlan, appsOf, bankOf, dayIso, openDialog, appName, sourceName, lineChart, printReport, records: id => recs.get(id), redraw: () => route(), forget: id => appCache.delete(id), APP_LIST, monthsLabel,
        get devs() { return devs; }, set devs(list) { devs = list; },
        get cases() { return cases; }, get dialog() { return dialog; }, get lang() { return lang; } });
    let proView;
    const pro = () => proView ||= window.FDPro({ W, esc, dt, A, C, SITE, FORMS, APP_LIST, I, icon, norm, age, appsOf, appName, formsOf, dayIso, monthsLabel, qrSvg, openDialog, refresh, records: id => recs.get(id), redraw: () => route(),
        get list() { return pros; }, get children() { return proKids; }, get dialog() { return dialog; } });
    // «التقدّم» over 3, 6, 9 or 12 months lives in assets/progress.js.
    let progress;
    const prog = () => progress ||= window.FDProgress({ W, esc, dt, dmy, A, COLORS, mergedPlan, appsOf, appGoals, bankOf, dayIso, dayOf, formsOf, formName, charts, lineChart, appName, monthsLabel, MONTHS, printReport, records: id => recs.get(id), redraw: () => route(), get family() { return fam(); } });
    // The full report of one form: its chart and every visit in full, with a PDF of all of it.
    function openReport(c, form) {
        const list = formsOf(c.id).filter(a => a.form === form); if (!list.length) return;
        const panel = $('#fd-panel');
        panel.innerHTML = `<div class="fd-panel-box"><header><span><b id="fd-panel-title">${esc(formName(form, list[0]))}</b><small>${esc(c.name)} · ${list.length} ${W(list.length === 1 ? 'زيارة' : 'زيارات', list.length === 1 ? 'visit' : 'visits')}</small></span>
            <button type="button" class="fd-icon" data-panel-pdf aria-label="PDF" title="PDF">${icon(I.print)}</button><button type="button" class="fd-icon" data-panel-close aria-label="${W('إغلاق', 'Close')}" title="${W('إغلاق', 'Close')}">${icon('<path d="M6 6l12 12M18 6 6 18"/>')}</button></header>
            <div class="fd-panel-body">${charts(list)}${list.map((a, i) => `<article class="fd-visit"><h3>${dt(dayOf(a))}${a.examiner ? ` <small>${esc(a.examiner)}</small>` : ''}</h3>${sectionsHtml(a)}</article>`).join('')}</div></div>`;
        panel.querySelector('[data-panel-close]').onclick = () => panel.close();
        panel.querySelector('[data-panel-pdf]').onclick = () => print(c, list.slice().reverse());
        panel.showModal(); panel.querySelector('[data-panel-close]').focus();
    }
    function entry(a) {
        const cat = catOf(a.form);
        return `<details class="fd-entry" style="--cat:${CATS[cat].color}">
            <summary><span class="fd-date">${dt(dayOf(a))}</span><span class="fd-entry-title"><b>${esc(a.title || FORMS[a.form]?.name || a.form)}</b>${a.examiner ? `<small>${esc(a.examiner)}</small>` : ''}</span>${badge(cat)}${icon(I.chevron)}</summary>
            <div class="fd-entry-body">${sectionsHtml(a)}
                <div class="fd-entry-actions"><button type="button" class="fd-soft" data-print-one="${esc(a.id)}">${W('PDF هذه الزيارة', 'PDF of this visit')}</button>
                <button type="button" class="fd-soft fd-danger" data-del="${esc(a.id)}">${W('حذف', 'Delete')}</button></div>
            </div></details>`;
    }
    const sectionsHtml = a => (a.sections || []).filter(s => s.items?.length).map(s => `<section><h3>${esc(s.title)}</h3><dl>${s.items.map(it => `<div><dt>${esc(it.label)}</dt><dd>${esc(it.value)}</dd></div>`).join('')}</dl></section>`).join('');

    // Hearing tab: each speech-perception test's score over the visits (from the saved «النتائج» section).
    const COLORS = ['#0e7490', '#a14a0a', '#6d4fc2', '#15803d', '#b0174f', '#4b5563', '#2563eb', '#9f1239'];
    // Each form with % results gets its own chart: speech-perception (per test), auditory-checklist and VB-MAPP (per level).
    // A tab shows the charts of its own kind of form; the summary and the PDF show them all.
    const CHARTS = [['speech-perception', 'إدراك الكلام عبر الزيارات', 'Speech perception over visits'], ['auditory-checklist', 'المهارات السمعية حسب المستوى', 'Auditory skills by level'], ['vb-mapp', 'VB-MAPP: المعالم حسب المستوى', 'VB-MAPP milestones by level'],
        ['ac-ec', 'العمر اللغوي عبر الزيارات', 'Language age over visits'], ['first-words', 'الكلمات الأولى عبر الزيارات', 'First words over visits'], ['vocabulary', 'اختبار المفردات عبر الزيارات', 'Vocabulary test over visits'], ['aphasia-language', 'التقييم المعرفي واللغوي عبر الزيارات', 'Language and cognitive assessment over visits'], ['aphasia-language-en', 'التقييم المعرفي واللغوي بالإنجليزية عبر الزيارات', 'Language and cognitive assessment in English over visits'], ['ssi-4', 'شدة التأتأة SSI-4 عبر الزيارات', 'Stuttering severity SSI-4 over visits'], ['oases', 'تأثير التأتأة OASES عبر الزيارات', 'Stuttering impact OASES over visits'], ['my-speech', 'أنا وكلامي: أثر التأتأة عبر الزيارات', 'Me and my speech over visits'],
        // One form can have more than one chart: the 4th item names its POINTS (VHI-10 and GRBAS have different scales, never one axis).
        ['voice-assessment', 'VHI-10 عبر الزيارات', 'VHI-10 over visits', 'vhi-10'], ['voice-assessment', 'GRBAS عبر الزيارات', 'GRBAS over visits', 'grbas'], ['svhi', 'SVHI عبر الزيارات', 'SVHI over visits'],
        ['m-chat', 'M-CHAT عبر الزيارات', 'M-CHAT over visits'], ['blaf', 'BLAF: مجموع المجالات عبر الزيارات', 'BLAF total over visits'],
        // The articulation test (test/assets/clinic-link.js in the articulation repo): % correct overall and per position.
        ['articulation-test', 'اختبار النطق: الصحيح عبر الزيارات', 'Articulation test: correct over visits'],
        ['english-articulation-test', 'اختبار النطق بالإنجليزية: الصحيح عبر الزيارات', 'English articulation test: correct over visits']];
    // SSI-4 saves points («24 من 56»), not %, and lower is better: its graph has its own axis and no 80% line.
    const POINTS = { 'ssi-4': { max: 56, ticks: [0, 14, 28, 42, 56], note: 'الدرجة من 56، الأقل أفضل', noteEn: 'Score out of 56, lower is better' },
        'oases': { min: 1, max: 5, ticks: [1, 2, 3, 4, 5], note: 'من 1 إلى 5، الأقل أفضل', noteEn: '1 to 5, lower is better' },
        'my-speech': { max: 100, ticks: [0, 25, 50, 75, 100], note: 'من 0 إلى 100، الأقل أفضل', noteEn: '0 to 100, lower is better' },
        // The language battery saves ages («5:4 · بالأشهر: 64»): one line for the child's age, one each for the language age, understanding and expression; no 80% line.
        // Voice: VHI-10 total of 40 (above 11 is outside normal, Arffa et al. 2012), each GRBAS score 0–3, SVHI total of 144.
        'vhi-10': { max: 40, ticks: [0, 10, 20, 30, 40], note: 'الدرجة من 40، الأقل أفضل', noteEn: 'Score out of 40, lower is better', re: /^(\d+) من 40/ },
        'grbas': { max: 3, ticks: [0, 1, 2, 3], note: 'من 0 إلى 3، الأقل أفضل', noteEn: '0 to 3, lower is better', re: /^(\d) من 3$/ },
        'svhi': { max: 144, ticks: [0, 36, 72, 108, 144], note: 'الدرجة من 144، الأقل أفضل', noteEn: 'Score out of 144, lower is better', re: /^(\d+) من 144/ },
        // M-CHAT: responses needing clarification of 23 (lower is better); BLAF: 12 domains rated 1–5, total of 60 (higher is better).
        'm-chat': { max: 23, ticks: [0, 3, 8, 23], note: 'من 23، الأقل أفضل · 3 و8 حدّا الفئات', noteEn: 'Out of 23, lower is better · 3 and 8 are the band limits', re: /^(\d+) من 23/ },
        'blaf': { min: 12, max: 60, ticks: [12, 24, 36, 48, 60], note: 'المجموع من 60، الأعلى أفضل', noteEn: 'Total out of 60, higher is better', re: /^(\d+) من 60/ },
        'ac-ec': { max: 156, ticks: [0, 36, 72, 108, 144], note: 'العمر بالأشهر: عمر الطفل والعمر اللغوي والفهم والتعبير', noteEn: 'Age in months: the child\'s age, language age, understanding and expression', re: /بالأشهر: (\d+)/ } };
    const charts = (forms, paper = false, cat = '') => CHARTS.filter(([form]) => !cat || FORMS[form].cat === cat).map(([form, title, en, key]) => chart(forms, paper, form, paper ? title : W(title, en), key)).join('');
    function chart(forms, paper = false, form = 'speech-perception', title = CHARTS[0][1], key = form) {
        const visits = forms.filter(a => a.form === form).slice().reverse();
        if (!visits.length) return '';
        return lineChart(visits.map(dayOf), seriesOf(visits, key), title, paper, W('الاختبار', 'Test'), POINTS[key]);
    }
    // Each «النتائج» line of a form over its visits (oldest first): [[label, [{x, y}]]].
    function seriesOf(visits, form) {
        const series = new Map();
        visits.forEach((a, x) => (a.sections || []).find(s => s.title === 'النتائج')?.items.forEach(it => {
            const m = (POINTS[form]?.re || (POINTS[form] ? /^(\d+(?:\.\d+)?) من/ : /(\d+)%/)).exec(it.value); if (!m) return;
            if (!series.has(it.label)) series.set(it.label, []);
            series.get(it.label).push({ x, y: Number(m[1]) });
        }));
        return [...series];
    }
    // One line per series over dates (x = index into dates), y in % with a dashed 80% line (or in points on its own axis), legend with the latest %, and a hidden table.
    const MONTHS = [['ك2', 'Jan'], ['شباط', 'Feb'], ['آذار', 'Mar'], ['نيسان', 'Apr'], ['أيار', 'May'], ['حزيران', 'Jun'], ['تموز', 'Jul'], ['آب', 'Aug'], ['أيلول', 'Sep'], ['ت1', 'Oct'], ['ت2', 'Nov'], ['ك1', 'Dec']];
    function lineChart(dates, series, title, paper = false, rowHead = 'البند', points = null, narrow = false) {
        if (!dates.length || !series.length) return '';
        const small = !paper && (narrow || innerWidth < 600), W = small ? 380 : 640, H = small ? 240 : 230, L = 40, R = 16, T = 14, B = 34, n = dates.length;
        const px = x => n === 1 ? (L + W - R) / 2 : L + x * (W - L - R) / (n - 1), max = points?.max || 100, min = points?.min || 0, unit = points ? '' : '%', py = y => T + (max - y) * (H - T - B) / (max - min);
        const grid = (points?.ticks || [0, 25, 50, 100]).map(v => `<line x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}" class="g"/><text x="${L - 8}" y="${py(v) + 4}" class="t" text-anchor="end">${v}${unit}</text>`).join('')
            + (points ? '' : `<line x1="${L}" x2="${W - R}" y1="${py(80)}" y2="${py(80)}" class="g80"/><text x="${L - 8}" y="${py(80) + 4}" class="t t80" text-anchor="end">80%</text>`);
        // Date labels: every one when few, otherwise about six spread evenly.
        const every = Math.max(1, Math.ceil(n / (small ? 4 : 7)));
        const xs = dates.map((d, x) => x % every && x !== n - 1 ? '' : `<text x="${px(x)}" y="${H - 10}" class="t" text-anchor="middle">${esc(/^\d{4}-\d\d$/.test(d) ? MONTHS[Number(d.slice(5)) - 1][!paper && lang === 'en' ? 1 : 0] : dmy(String(d).slice(5)))}</text>`).join('');
        const color = (s, i) => s[2] || COLORS[i % COLORS.length];
        const lines = series.map((s, i) => { const pts = s[1]; return `<g style="--c:${color(s, i)}">${pts.length > 1 ? `<polyline points="${pts.map(p => `${px(p.x)},${py(p.y)}`).join(' ')}"/>` : ''}${pts.map(p => `<circle cx="${px(p.x)}" cy="${py(p.y)}" r="4.5"/>`).join('')}</g>`; }).join('');
        const legend = series.map((s, i) => `<li style="--c:${color(s, i)}"><span aria-hidden="true"></span>${esc(s[0])} <b>${s[1].length ? s[1][s[1].length - 1].y + unit : '—'}</b></li>`).join('');
        const table = `<table class="sr-only"><caption>${esc(title)}</caption><tr><th>${esc(rowHead)}</th>${dates.map(d => `<th>${esc(d)}</th>`).join('')}</tr>${series.map(([name, pts]) => `<tr><th>${esc(name)}</th>${dates.map((_, x) => `<td>${pts.find(p => p.x === x)?.y ?? '—'}</td>`).join('')}</tr>`).join('')}</table>`;
        return `<figure class="fd-chart"><figcaption>${esc(title)} <small>${points ? (paper ? points.note : (lang === 'ar' ? points.note : points.noteEn || points.note)) : `${paper ? 'الخط المتقطع:' : (lang === 'ar' ? 'الخط المتقطع:' : 'Dashed line:')} <bdi dir="ltr">80%</bdi>`}</small></figcaption>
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
    const printPlan = c => printReport(c, 'خطة التدخل', planReport(c));
    function printReport(c, name, html) {
        $('#fd-print').innerHTML = `<div class="rp"><header><img src="${LOGO}" alt=""><div><h1>${esc(c.name)}</h1><p>${esc(name)}${signed(c)}</p></div></header>
            <table class="kv">${[['الاسم', c.name], ['الرقم', code(c)], ['العمر', age(c.birth)], ['التاريخ', dmy(new Date().toISOString().slice(0, 10))]].filter(r => r[1]).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
            ${html}</div>`;
        const title = document.title; document.title = `${c.name} - ${name}`;
        addEventListener('afterprint', () => { document.title = title; }, { once: true });
        const img = $('#fd-print img'); img && !img.complete ? (img.onload = img.onerror = () => window.print()) : window.print();
    }
    function print(c, list) {
        const meta = [['الاسم', c.name], ['الرقم', code(c)], ['العمر', age(c.birth)], ['الجنس', genderName(c.gender)]].filter(r => r[1]);
        $('#fd-print').innerHTML = `<div class="rp"><header><img src="${LOGO}" alt=""><div><h1>${esc(c.name)}</h1><p>ملف الحالة${signed(c)}</p></div></header>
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
    const WHY_EN = { 'اقترحه الفاحص في تاريخ الحالة': 'Suggested by the examiner in the case history', 'تأتأة في تاريخ الحالة': 'Stuttering in the case history', 'ضعف سمع في تاريخ الحالة': 'Hearing loss in the case history', 'سماعة أو زرعة': 'Hearing aid or implant', 'السمع لم يُفحص': 'Hearing not tested', 'بحة صوت في تاريخ الحالة': 'Hoarse voice in the case history', 'أول جملة بعد 24 شهراً': 'First sentence after 24 months', 'فقد كلاماً أو مهارات': 'Lost speech or skills' };
    const PLAN_CAT = { 'السمع': 'hearing', 'اللغة': 'language', 'الطلاقة': 'fluency', 'الصوت': 'voice', 'التواصل الاجتماعي': 'asd', 'النطق': 'speech', 'الإدراك': 'aphasia' };
    // SVHI was built and checked with adult singers (Cohen et al. 2007): suggested from 18 years.
    const AGES = { 'aphasia-language': [216, Infinity], 'aphasia-language-en': [216, Infinity], 'm-chat': [16, 30], 'svhi': [216, Infinity], 'oases': [84, Infinity], 'my-speech': [84, Infinity], 'ac-ec': [0, 155], 'vb-mapp': [0, 155], 'first-words': [8, 30], 'vocabulary': [30, 155] };
    const monthsOld = birth => { if (!birth) return null; const b = new Date(birth), n = new Date(); return (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0); };
    // Areas the latest case history points to (examiner's suggestions and signs in the answers): { area: reason }.
    function caseSigns(history) {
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
        return why;
    }
    function suggested(c, history) {
        const why = caseSigns(history), m = monthsOld(c.birth), fits = id => { const r = AGES[id]; return !r || m == null || (m >= r[0] && m <= r[1]); };
        return Object.entries(FORMS).filter(([id, f]) => why[f.cat] && f.cat !== 'history' && fits(id)).map(([id, f]) => [id, f, why[f.cat]]);
    }
    function newAssessment(c) {
        const done = formsOf(c.id), last = id => done.find(a => a.form === id), href = (id, f) => `${f.url}${f.withCase ? `?case=${encodeURIComponent(c.id)}${f.query || ''}` : ''}`;
        const groups = Object.keys(CATS).filter(k => k !== 'history' && Object.values(FORMS).some(f => f.cat === k));
        const here = decodeURIComponent(location.hash.split('/')[2] || ''), saved = localStorage.getItem(GROUP_KEY); let group = groups.includes(here) ? here : groups.includes(saved) ? saved : 'all', query = '';
        const when = id => { const a = last(id); return a ? `${W('آخر مرة:', 'Last time:')} <bdi dir="ltr">${esc(dayOf(a))}</bdi>` : W('لم يُجرَ بعد', 'Not done yet'); };
        const ch = FORMS['case-history'], history = last('case-history');
        // Not yet done first, then the oldest.
        const sugg = suggested(c, history).sort((x, y) => (last(x[0]) ? dayOf(last(x[0])) : '').localeCompare(last(y[0]) ? dayOf(last(y[0])) : ''));
        const choice = ([id, f], reason) => `<a class="fd-choice" href="${href(id, f)}" style="--cat:${CATS[f.cat].color}"><span class="fd-dot" aria-hidden="true"></span><span class="fd-ch-text"><b>${esc(W(f.name, f.en))}</b><small>${esc(reason ? W(reason, WHY_EN[reason] || reason) : W(f.about || '', f.aboutEn || f.about || ''))}</small></span><em class="${last(id) ? '' : 'new'}">${when(id)}</em></a>`;
        const suggBox = sugg.length ? `<section class="fd-sugg" aria-labelledby="fd-sugg-t"><h3 id="fd-sugg-t">${W('مقترح من تاريخ الحالة', 'Suggested by the case history')}</h3><div class="fd-choices">${sugg.map(([id, f, why]) => choice([id, f], why)).join('')}</div></section>`
            : `<p class="fd-sugg-none">${history ? W('لا اختبارات مقترحة في تاريخ الحالة: اختر من القائمة.', 'The case history suggests no tests: choose from the list.') : W('املأ تاريخ الحالة لتظهر هنا الاختبارات المقترحة.', 'Fill in the case history to see suggested tests here.')}</p>`;
        openDialog(`<h2 id="fd-dialog-title">${W('تقييم جديد', 'New assessment')} · ${esc(c.name)}</h2>
            <a class="fd-first${history ? ' done' : ''}" href="${href('case-history', ch)}" style="--cat:${CATS.history.color}"><span class="fd-step">1</span><span><b>${esc(W(ch.name, ch.en))}</b><small>${history ? `${when('case-history')} · ${W('افتحها للتحديث', 'open it to update')}` : W('ابدأ بها قبل أي اختبار', 'Start with it before any test')}</small></span>${icon(I.arrow || '<path d="M15 6l-6 6 6 6"/>')}</a>
            <div class="fd-step-row"><span class="fd-step">2</span><b>${W('الاختبارات', 'Tests')}</b></div>
            ${suggBox}
            <input id="fd-test-search" type="search" autocomplete="off" dir="auto" placeholder="${W('ابحث عن اختبار', 'Search for a test')}" aria-label="${W('ابحث عن اختبار', 'Search for a test')}">
            <div class="fd-gchips" role="group" aria-label="${W('مجموعات الاختبارات', 'Test groups')}">${['all', ...groups].map(k => `<button type="button" data-group="${k}" aria-pressed="${k === group}">${k === 'all' ? W('الكل', 'All') : esc(catName(k))}</button>`).join('')}</div>
            <div class="fd-choices" id="fd-g-panel" aria-live="polite"></div>
            <footer><button type="button" class="fd-soft" data-close>${W('إغلاق', 'Close')}</button></footer>`);
        // Open with nothing highlighted: focus the title, not the case history link.
        const title = dialog.querySelector('#fd-dialog-title'); title.tabIndex = -1; title.focus();
        const panel = dialog.querySelector('#fd-g-panel'), chips = [...dialog.querySelectorAll('[data-group]')], norm = s => String(s).replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').toLowerCase();
        const showList = () => {
            chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === group)));
            const q = norm(query.trim()), skip = new Set(group === 'all' && !q ? sugg.map(x => x[0]) : []);
            const rows = Object.entries(FORMS).filter(([id, f]) => f.cat !== 'history' && !skip.has(id) && (group === 'all' || f.cat === group) && (!q || norm(f.name + ' ' + (f.about || '') + ' ' + CATS[f.cat].name + ' ' + (f.en || '') + ' ' + (f.aboutEn || '') + ' ' + (CATS[f.cat].en || '')).includes(q)))
                .sort((x, y) => groups.indexOf(x[1].cat) - groups.indexOf(y[1].cat));
            panel.innerHTML = rows.map(r => choice(r)).join('') || `<p class="fd-sugg-none">${q ? W('لا يوجد اختبار بهذا الاسم.', 'No test with this name.') : W('كل اختبارات هذه المجموعة في المقترح أعلاه.', 'Every test of this group is in the suggestions above.')}</p>`;
        };
        chips.forEach(b => b.onclick = () => { group = b.dataset.group; try { localStorage.setItem(GROUP_KEY, group); } catch { /* private mode */ } showList(); });
        dialog.querySelector('#fd-test-search').oninput = e => { query = e.target.value; showList(); };
        showList();
    }
    function addCase() {
        openDialog(`<h2 id="fd-dialog-title">${W('إضافة حالة', 'Add a case')}</h2><form class="fd-form">
            <label for="fd-new-name">${W('الاسم الكامل', 'Full name')}</label><input id="fd-new-name" maxlength="60" autocomplete="off" dir="auto" aria-required="true">
            <span class="fd-label" id="fd-g-label">${W('الجنس', 'Gender')}</span><div class="fd-seg" role="group" aria-labelledby="fd-g-label">${[['male', W('ذكر', 'Male')], ['female', W('أنثى', 'Female')]].map(([v, n]) => `<button type="button" data-gender="${v}" aria-pressed="false">${n}</button>`).join('')}</div>
            <label for="fd-new-birth">${W('تاريخ الميلاد', 'Date of birth')} <small>(${W('اختياري', 'optional')})</small></label><input id="fd-new-birth" type="date" max="${new Date().toISOString().slice(0, 10)}">
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary">${W('إضافة', 'Add')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        const form = dialog.querySelector('form'), err = form.querySelector('.fd-error'); let gender = '';
        const fail = text => { err.textContent = text; err.hidden = false; };
        form.querySelectorAll('[data-gender]').forEach(b => b.onclick = () => { gender = b.dataset.gender; form.querySelectorAll('[data-gender]').forEach(o => o.setAttribute('aria-pressed', String(o === b))); });
        form.querySelector('input').focus();
        form.onsubmit = async event => {
            event.preventDefault();
            const name = form.querySelector('#fd-new-name').value.normalize('NFKC').replace(/\s+/g, ' ').trim(), birth = form.querySelector('#fd-new-birth').value;
            if (!name) return fail(W('اكتب اسم الحالة.', 'Type the name.'));
            if (!gender) return fail(W('اختر ذكر أو أنثى.', 'Choose male or female.'));
            const before = new Set(cases.map(x => x.id)), submit = form.querySelector('[type=submit]'); submit.disabled = true;
            try {
                const made = await C.createChild({ name, gender, birth: birth || undefined });
                if (before.has(made.id)) { submit.disabled = false; return fail(W(`يوجد حالة بهذا الاسم: ${made.name} (${code(made)}). افتحها من القائمة.`, `A case with this name exists: ${made.name} (${code(made)}). Open it from the list.`)); }
                dialog.close(); await refresh(); location.hash = `#case/${encodeURIComponent(made.id)}`;
            } catch (e) { submit.disabled = false; fail(C.explain?.(e) || W('تعذّرت الإضافة.', 'Could not add.')); }
        };
    }
    // A searchable case picker used by «ربط بحالة» and «دمج حالتين».
    function picker(id, label, onPick, hint = '') {
        return { html: `<label for="${id}">${label}</label><input id="${id}" type="search" autocomplete="off" placeholder="${W('ابحث بالاسم أو الرقم', 'Search by name or number')}" value="${esc(hint)}"><div class="fd-pick" id="${id}-list"></div>`,
            wire() {
                const input = dialog.querySelector(`#${id}`), list = dialog.querySelector(`#${id}-list`);
                const draw = () => {
                    const raw = input.value.trim(), q = norm(raw), digits = raw.replace(/\D/g, '');
                    const hits = cases.filter(c => !raw || norm(c.name).includes(q) || (digits.length >= 2 && String(c.code || '').includes(digits))).slice(0, 6);
                    list.innerHTML = hits.map(c => `<button type="button" data-pick="${esc(c.id)}"><b>${esc(c.name)}</b><small><bdi dir="ltr">${esc(code(c))}</bdi> · ${formsOf(c.id).length} ${W('تقييم', 'assessments')}</small></button>`).join('') || `<p class="fd-note">${W('لا توجد نتيجة.', 'No result.')}</p>`;
                    list.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { list.querySelectorAll('[data-pick]').forEach(o => o.classList.toggle('on', o === b)); onPick(cases.find(c => c.id === b.dataset.pick)); });
                };
                input.oninput = draw; draw();
            } };
    }
    function attach(item) {
        let chosen = null;
        const p = picker('fd-attach', W('الحالة', 'Case'), c => { chosen = c; dialog.querySelector('[type=submit]').disabled = false; }, item.details.child?.name || '');
        openDialog(`<h2 id="fd-dialog-title">${W('ربط', 'Link')} «${esc(item.details.title)}»</h2><form class="fd-form">
            <p class="fd-note">${W('محفوظ باسم:', 'Saved under the name:')} ${esc(item.details.child?.name || W('بدون اسم', 'No name'))} · ${dt(item.details.date)}</p>${p.html}
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary" disabled>${W('ربط', 'Link')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        p.wire();
        dialog.querySelector('form').onsubmit = async event => {
            event.preventDefault(); if (!chosen) return;
            const submit = dialog.querySelector('[type=submit]'); submit.disabled = true;
            try {
                await C.saveAssessment({ ...item.details, child: { id: chosen.id, name: chosen.name } });
                dropUnlinked(item.id); dialog.close(); await refresh();
            } catch (e) { submit.disabled = false; const err = dialog.querySelector('.fd-error'); err.textContent = C.explain?.(e) || W('تعذّر الربط.', 'Could not link.'); err.hidden = false; }
        };
    }
    function mergeDialog() {
        let keep = null, drop = null;
        const a = picker('fd-keep', W('الحالة التي تبقى', 'The case that stays'), c => { keep = c; summary(); }), b = picker('fd-drop', W('الحالة المكررة (تُدمج ثم تُحذف)', 'The duplicate (merged, then deleted)'), c => { drop = c; summary(); });
        openDialog(`<h2 id="fd-dialog-title">${W('دمج حالتين', 'Merge two cases')}</h2><form class="fd-form fd-merge">${a.html}${b.html}
            <div class="fd-merge-sum" aria-live="polite"></div><p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary fd-danger-fill" disabled>${W('دمج', 'Merge')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        a.wire(); b.wire();
        const box = dialog.querySelector('.fd-merge-sum'), submit = dialog.querySelector('[type=submit]');
        async function summary() {
            submit.disabled = true;
            if (!keep || !drop) { box.innerHTML = ''; return; }
            if (keep.id === drop.id) { box.innerHTML = `<p class="fd-error">${W('اختر حالتين مختلفتين.', 'Choose two different cases.')}</p>`; return; }
            box.innerHTML = `<p class="fd-note">${W('جارٍ العد…', 'Counting…')}</p>`;
            const recs = await (DEMO ? Promise.resolve([]) : C.records(drop.id).catch(() => []));
            box.innerHTML = `<p><b>${esc(drop.name)}</b> <bdi dir="ltr">${esc(code(drop))}</bdi> ← <b>${esc(keep.name)}</b> <bdi dir="ltr">${esc(code(keep))}</bdi></p>
                <ul><li>${W(`${formsOf(drop.id).length} تقييم تنتقل إلى ${esc(keep.name)}.`, `${formsOf(drop.id).length} assessments move to ${esc(keep.name)}.`)}</li><li>${W(`${recs.length} سجل تقدّم من التطبيقات ينتقل معها، ويبقى رقم ${esc(keep.name)}.`, `${recs.length} app progress records move with them; ${esc(keep.name)} keeps their number.`)}</li>
                <li>${W('رقم', 'Number')} <bdi dir="ltr">${esc(code(drop))}</bdi> ${W('يتوقف، ومعه دخول الأهل به.', 'stops, and the parents’ sign-in with it.')}</li></ul>`;
            submit.disabled = false;
        }
        dialog.querySelector('form').onsubmit = async event => {
            event.preventDefault(); if (!keep || !drop || keep.id === drop.id) return;
            submit.disabled = true; submit.textContent = W('جارٍ الدمج…', 'Merging…');
            try { await (DEMO ? demoMerge(keep, drop) : merge(keep, drop)); dialog.close(); await refresh(); location.hash = `#case/${encodeURIComponent(keep.id)}`; }
            catch (e) { submit.disabled = false; submit.textContent = W('دمج', 'Merge'); const err = dialog.querySelector('.fd-error'); err.textContent = C.explain?.(e) || W('تعذّر الدمج.', 'Could not merge.'); err.hidden = false; }
        };
    }
    // Deletes a case from the board and the database, after one confirmation that counts what goes with it (2026-12-31).
    function deleteDialog(c) {
        const forms = formsOf(c.id).length, apps = new Set((recs.get(c.id) || []).map(r => r.app)).size;
        openDialog(`<h2 id="fd-dialog-title">${W('حذف الحالة', 'Delete the case')}</h2><form class="fd-form">
            <div class="fd-merge-sum"><p><b>${esc(c.name)}</b> <bdi dir="ltr">${esc(code(c))}</bdi></p>
                <ul><li>${W('التقييمات', 'Assessments')}: ${forms}</li><li>${W('تطبيقات فيها تقدّم محفوظ', 'Apps with saved progress')}: ${apps}</li><li>${W('خطة التدخل ورابط الأهل', 'The intervention plan and the parents’ link')}</li></ul>
                <p>${W('يُحذف كل هذا من اللوحة ومن قاعدة البيانات نهائياً، ولا يمكن استرجاعه.', 'All of this is deleted from the board and the database for good. It cannot be brought back.')}</p></div>
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary fd-danger-fill">${W('حذف نهائي', 'Delete for good')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        const submit = dialog.querySelector('[type=submit]');
        setTimeout(() => dialog.querySelector('footer [data-close]')?.focus(), 80);
        dialog.querySelector('form').onsubmit = async event => {
            event.preventDefault(); submit.disabled = true; submit.textContent = W('جارٍ الحذف…', 'Deleting…');
            try {
                await C.removeChild(c.id);
                // This computer's own apps forget the child too; the other devices do it by themselves (speech-sync.js in each app).
                try { if (!DEMO) { await import('/apps/assets/forget.js'); await window.SpeechForget.kids([{ id: c.id }]); } } catch { /* opened from a file */ }
                dialog.close(); location.hash = c.specialist ? `#pro/${encodeURIComponent(c.specialist)}` : ''; await refresh();
            } catch (e) { submit.disabled = false; submit.textContent = W('حذف نهائي', 'Delete for good'); const err = dialog.querySelector('.fd-error'); err.textContent = C.explain?.(e) || W('تعذّر الحذف.', 'Could not delete.'); err.hidden = false; }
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
        const apps = [...new Set([...(keep.apps || []), ...(drop.apps || [])])];
        await C.setApps(keep.id, apps, [...new Set([...(keep.locked || []), ...(drop.locked || [])])].filter(id => !apps.includes(id)));
        await store.setDoc(store.doc(db, 'children', keep.id), { updated: now, ...(!keep.birth && drop.birth ? { birth: drop.birth } : {}), ...(!keep.gender && drop.gender ? { gender: drop.gender } : {}) }, { merge: true });
        await C.removeChild(drop.id, { gone: false });
    }

    // ---- Taps ----
    document.addEventListener('click', event => {
        const t = event.target;
        if (t.closest('[data-signin]')) { C.signIn().catch(() => {}); return; }
        const f = t.closest('[data-filter]'); if (f) { filter = f.dataset.filter; renderList(); return; }
        const at = where(), c = at && byId(at.id);
        if (t.closest('[data-pro-add]')) return pro().add();
        const who = !c && proAt(); if (who && t.closest('#fd-case')) { const one = pro().find(who); if (one && pro().click(one, t)) return; }
        const sw = t.closest('[data-which]'); if (sw && c) { which = sw.dataset.which; return route(); }
        const rp = t.closest('[data-report]'); if (rp && c) return openReport(c, rp.dataset.report);
        const ar = t.closest('[data-app-report]'); if (ar && c) return openAppReport(c, ar.dataset.appReport);
        const ao = t.closest('[data-app-on]');
        if (ao && c) { const before = c.apps || []; c.apps = [...new Set([...before, ao.dataset.appOn])]; c.locked = (c.locked || []).filter(x => x !== ao.dataset.appOn); appCache.delete(c.id); route(); C.setApps(c.id, c.apps, c.locked).catch(e => { c.apps = before; appCache.delete(c.id); route(); alert(C.explain?.(e) || W('تعذّر الحفظ.', 'Could not save.')); }); return; }
        if (drawer && t.closest('.fd-row')) { drawer = false; }
        if (t.closest('[data-new]') && c) return newAssessment(c);
        if (c && t.closest('.pg') && prog().click(c, t)) return;
        if (c && t.closest('.fm-card') && t.closest('button')) { fam().click(c, t); return; }
        if (c && t.closest('.fd-acct')) { accountClick(c, t); return; }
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
            if (gd) return two(gd, () => { const gone = plan.goals.find(x => x.id === gd.dataset.goalDel); if (gone) plan.dismissed = [...new Set([...(plan.dismissed || []), gone.text])]; plan.goals = plan.goals.filter(x => x.id !== gd.dataset.goalDel); plan.sessions.forEach(s => { delete s.scores?.[gd.dataset.goalDel]; }); save().catch(fail); });
            const sd = t.closest('[data-session-del]');
            if (sd) return two(sd, () => { plan.sessions = plan.sessions.filter(x => x.id !== sd.dataset.sessionDel); save().catch(fail); });
        }
        if (t.closest('[data-case-del]') && c) return deleteDialog(c);
        if (t.closest('[data-print-file]') && c) return print(c, formsOf(c.id).slice().reverse());
        const one = t.closest('[data-print-one]'); if (one && c) return print(c, formsOf(c.id).filter(a => a.id === one.dataset.printOne));
        const del = t.closest('[data-del]');
        if (del && c) {
            // Two taps: the first asks, the second deletes.
            if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = W('اضغط مرة ثانية للحذف', 'Tap again to delete'); setTimeout(() => { if (del.isConnected) { del.classList.remove('armed'); del.textContent = W('حذف', 'Delete'); } }, 4000); return; }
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
        if (HUB) {
            $('#fd-panel').addEventListener('click', event => { if (event.target === $('#fd-panel')) $('#fd-panel').close(); });
            dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
            if (!C) { state = 'none'; return route(); }
            C.onUser(u => { user = u; if (u) refresh(true); else { stopLive(); cases = []; proKids = []; pros = []; assess = new Map(); state = 'signed-out'; route(); } });
            return route();
        }
        $('#fd-cloud').onclick = async () => {
            if (!user) return C.signIn().catch(() => {});
            openDialog(`<h2 id="fd-dialog-title">حساب العيادة</h2><p>متصل: <bdi dir="ltr">${esc(user.email || '')}</bdi></p>
                <footer><button type="button" class="fd-soft" data-signout>تسجيل الخروج</button><button type="button" class="fd-primary" data-close>تم</button></footer>`);
            dialog.querySelector('[data-signout]').onclick = async () => { await C.signOut?.(); dialog.close(); };
        };
        $('#fd-add').onclick = () => proAt() === null ? addCase() : pro().add();
        $('#fd-case').addEventListener('click', event => { if (event.target.closest('[data-add-case]')) addCase(); });
        $('#fd-merge').onclick = mergeDialog;
        $('#fd-search').oninput = renderList;
        addEventListener('hashchange', () => { drawer = false; route(); scrollTo(0, 0); });
        // Charts are drawn narrower on phones, and the side list changes form at 900px: redraw when the width crosses.
        matchMedia('(max-width: 599px)').addEventListener('change', () => route());
        matchMedia('(min-width: 900px)').addEventListener('change', () => { drawer = false; route(); });
        $('#fd-side-toggle').onclick = toggleSide;
        const langBtn = $('#fd-lang'), applyLang = () => {
            const root = document.documentElement; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
            langBtn.textContent = W('EN', 'ع'); langBtn.setAttribute('aria-label', W('English', 'العربية')); langBtn.title = langBtn.getAttribute('aria-label');
            document.querySelectorAll('[data-ar]').forEach(el => { el.textContent = el.dataset[lang]; });
            document.querySelectorAll('[data-label-ar]').forEach(el => { const v = el.dataset[lang === 'ar' ? 'labelAr' : 'labelEn']; el.setAttribute('aria-label', v); el.title = v; });
            document.title = W('لوحة العيادة | Clinic board', 'Clinic board | لوحة العيادة');
        };
        langBtn.onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; put(LANG_KEY, lang); applyLang(); route(); };
        applyLang();
        $('#fd-panel').addEventListener('click', event => { if (event.target === $('#fd-panel')) $('#fd-panel').close(); });
        dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
        if (!C) { state = 'none'; route(); return; }
        C.onUser(u => { user = u; if (u) refresh(true); else { stopLive(); cases = []; proKids = []; pros = []; assess = new Map(); state = 'signed-out'; route(); } });
        route();
    });

    // ---- Sample cases for the preview (file or ?demo): kept in memory only ----
    function demoCloud() {
        const today = new Date(), day = n => { const d = new Date(today); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
        const sp = (d, rows) => ({ form: 'speech-perception', title: 'إدراك الكلام (تقييم غير رسمي)', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T10:00:00Z',
            sections: [{ title: 'معلومات الجلسة', items: [{ label: 'الجلسة', value: 'شهر 3' }, { label: 'الأذن', value: 'اليمنى' }, { label: 'الجهاز', value: 'زرعة' }] },
                { title: 'النتائج', items: rows.map(([l, p]) => ({ label: l, value: `${p}% · تفاصيل` })) },
                { title: 'الخطوة التالية', items: rows.map(([l, p]) => ({ label: l, value: p >= 80 ? '80% أو أكثر: إذا تكرر في الزيارة القادمة انتقل لاختبار أصعب.' : 'أعد الاختبار نفسه في الزيارة القادمة.' })) }] });
        const hist = d => ({ form: 'case-history', title: 'تاريخ الحالة', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T09:00:00Z',
            sections: [{ title: 'معلومات عامة', items: [{ label: 'سبب المراجعة', value: 'تأخر كلام بعد زراعة القوقعة' }, { label: 'اللغة في البيت', value: 'العربية' }] },
                { title: 'الصحة', items: [{ label: 'السمع', value: 'ضعف سمع' }, { label: 'سماعة أو زرعة', value: 'نعم' }, { label: 'بحة صوت', value: 'نعم' }] },
                { title: 'خلاصة الفاحص', items: [{ label: 'التقييمات المقترحة', value: 'السمع، اللغة' }] }] });
        let n = 0; const id = () => 'x' + (++n);
        const kids = [
            { id: 'd1', name: 'ليان سليمان', code: '482913', birth: '2020-05-14', gender: 'female', apps: ['aural', 'auditory-rehabilitation'], months: 6, until: new Date(Date.now() + 150 * 864e5).toISOString() },
            { id: 'd2', name: 'عمر بركات', code: '731206', birth: '1991-02-02', gender: 'male', apps: [] },
            { id: 'd3', name: 'كريم عباس', code: '155480', birth: '2022-09-30', gender: 'male', apps: [] },
            { id: 'd4', name: 'جود فارس', code: '318077', birth: '2023-03-11', gender: '', apps: ['bw'] },
            { id: 'd5', name: 'ليان سلمان', code: '640271', birth: '2020-05-14', gender: 'female', apps: [] },
            { id: 'd6', name: 'سارة يوسف', code: '927364', birth: '2021-08-02', gender: 'female', apps: ['voc', 'senb'], months: 3, until: new Date(Date.now() + 60 * 864e5).toISOString() }
        ];
        const store = { d1: [hist(day(120)), sp(day(90), [['أصوات لنج', 75], ['كلمات بمقطع واحد (يكرر)', 40], ['جمل بالهدوء', 52]]), sp(day(45), [['أصوات لنج', 92], ['كلمات بمقطع واحد (يكرر)', 64], ['جمل بالهدوء', 78]]), sp(day(3), [['أصوات لنج', 100], ['كلمات بمقطع واحد (يكرر)', 84], ['جمل بالهدوء', 90]])],
            d2: [sp(day(10), [['أصوات لنج', 92], ['كلمات بمقطع واحد (يكرر)', 80], ['جمل بالهدوء', 93], ['أسئلة عن السمع اليومي', 72]])], d3: [hist(day(30))], d4: [], d5: [sp(day(200), [['أصوات لنج', 58], ['نمط المقاطع بالصور', 63]])] };
        const ac = (d, pcts) => ({ form: 'auditory-checklist', title: 'المهارات السمعية', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T11:00:00Z',
            sections: [{ title: 'النتائج', items: [['الانتباه للصوت والكشف عنه', pcts[0]], ['مكان الصوت ومسافته', pcts[1]], ['التمييز: نفس الصوت أو مختلف', pcts[2]], ['التعرّف: يختار ما سمعه من بين خيارات', pcts[3]], ['الفهم بالسمع', pcts[4]]].map(([l, p]) => ({ label: l, value: `${p}% · تفاصيل` })) },
                { title: 'الأهداف المقترحة', items: [{ label: 'هدف 1', value: 'يتعرف على كلمات بنفس الطول تختلف في الحروف. (التعرّف: يختار ما سمعه من بين خيارات)' }] }] });
        store.d1.push(ac(day(100), [80, 63, 40, 20, 7]), ac(day(5), [100, 88, 80, 58, 36]));
        // Two VB-MAPP visits for جود, in the same shape the VB-MAPP app sends (assets/cloud-link.js there).
        const vb = (d, n, lv, tot, goals) => ({ form: 'vb-mapp', title: 'VB-MAPP', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T12:00:00Z',
            sections: [{ title: 'معلومات التقييم', items: [{ label: 'رقم التقييم', value: String(n) }] },
                { title: 'النتائج', items: [['المستوى 1 (0–18 شهراً)', lv[0], 45], ['المستوى 2 (18–30 شهراً)', lv[1], 55], ['المستوى 3 (30–48 شهراً)', lv[2], 65]].map(([label, sc, max]) => ({ label, value: `${Math.round(sc / max * 100)}% · ${sc}/${max}` })) },
                { title: 'الدرجات الكلية', items: [{ label: 'المعالم', value: `${tot[0]}/170` }, { label: 'العوائق (الأقل أفضل)', value: `${tot[1]}/96` }] },
                { title: 'الأهداف المقترحة', items: goals.map((value, i) => ({ label: `هدف ${i + 1}`, value })) }] });
        store.d4.push(vb(day(150), 1, [24, 6, 0], [30, 31], ['يطلب 5 أشياء مختلفة دون مساعدة.', 'يسمّي 10 أشياء مألوفة.']),
            vb(day(20), 2, [36, 19, 4], [59, 22], ['يطلب 10 أشياء مختلفة دون مساعدة.', 'يقلد 8 حركات في أثناء اللعب.']));
        // Three SSI-4 visits for عمر, in the shape the SSI-4 form sends.
        const ssi = (d, f, du, ph, sev, pc) => ({ form: 'ssi-4', title: 'شدة التأتأة SSI-4', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T13:00:00Z',
            sections: [{ title: 'النتائج', items: [['المجموع', `${f + du + ph} من 56`], ['التكرار', `${f} من 18`], ['المدة', `${du} من 18`], ['المظاهر المصاحبة', `${ph} من 20`], ['الشدة', sev], ['المئين', pc]].map(([label, value]) => ({ label, value })) }] });
        store.d2.push(ssi(day(120), 15, 10, 9, 'شديدة', '78–88'), ssi(day(60), 13, 10, 7, 'متوسطة', '61–77'), ssi(day(4), 11, 8, 5, 'خفيفة', '24–40'));
        const oa = (d, all, rows) => ({ form: 'oases', title: 'تأثير التأتأة OASES-A', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T13:30:00Z',
            sections: [{ title: 'النتائج', items: [['التأثير العام', all], ['معلومات عامة', rows[0]], ['ردود الفعل', rows[1]], ['التواصل اليومي', rows[2]], ['جودة الحياة', rows[3]]].map(([label, v]) => ({ label, value: `${v.toFixed(2)} من 5` })) }] });
        store.d2.push(oa(day(118), 3.22, [3.2, 3.55, 3.07, 2.8]), oa(day(58), 2.7, [2.8, 2.9, 2.6, 2.3]));
        const me = (d, v) => ({ form: 'my-speech', title: 'أنا وكلامي', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T14:00:00Z', sections: [{ title: 'النتائج', items: ['المؤشر العام', 'مشاعري', 'ما أفعله', 'المواقف', 'حياتي وثقتي'].map((label, i) => ({ label, value: `${v[i]} من 100` })) }] });
        store.d2.push(me(day(117), [68, 75, 70, 65, 60]), me(day(57), [56, 60, 60, 55, 50]));
        // Two language battery visits for كريم, in the shape the battery sends (assets/battery-cloud.js in ac-ec).
        const ym = m => `${Math.floor(m / 12)}:${m % 12} · بالأشهر: ${m}`;
        const lang = (d, age, acM, ecM, acRaw, ecRaw) => ({ form: 'ac-ec', title: 'بطارية اللغة العربية', date: d, examiner: '', saved: d + 'T15:00:00Z',
            sections: [{ title: 'النتائج', items: [{ label: 'العمر الزمني', value: ym(age) }, { label: 'العمر اللغوي', value: `${ym(Math.round((acM + ecM) / 2))} · أقل بـ ${age - Math.round((acM + ecM) / 2)} شهراً` }, { label: 'الفهم', value: `${ym(acM)} · أقل بـ ${age - acM} شهراً` }, { label: 'التعبير', value: `${ym(ecM)} · أقل بـ ${age - ecM} شهراً` }] },
                { title: 'الاختبارات', items: [{ label: 'المفردات', value: `${acRaw + 40}% من البنود المتوقعة للعمر · الدرجة الخام ${acRaw} من 60` }, { label: 'الصرف', value: `${ecRaw + 30}% من البنود المتوقعة للعمر · الدرجة الخام ${ecRaw} من 50` }] },
                { title: 'ملاحظات', items: [{ label: 'الصرف', value: 'الأضعف: المفرد والمثنى والجمع 40%' }] }] });
        store.d3.push(lang(day(160), 45, 27, 21, 27, 22), lang(day(12), 50, 39, 33, 34, 29));
        // Two first-words visits for كريم, in the shape ac-ec/assets/words-cloud.js sends.
        const fw = (d, u, sy) => ({ form: 'first-words', title: 'الكلمات الأولى', date: d, examiner: '', saved: d + 'T15:30:00Z',
            sections: [{ title: 'النتائج', items: [{ label: 'يقول (قائمة الأهل)', value: `${u}% · ${u} من 100 كلمة` }, { label: 'سمّى في الاختبار', value: `${sy}% · ${Math.round(sy / 10)} من 10 كلمة` }] },
                { title: 'الأهداف المقترحة', items: [{ label: '1', value: 'يقول كلمة «طابة» بنفسه في اللعب والروتين اليومي.' }, { label: '2', value: 'يجمع كلمتين معاً (مثل «كمان مي») في اللعب.' }] },
                { title: 'معلومات الاختبار', items: [{ label: 'المستوى', value: 'المستوى الثاني (16–30 شهراً)' }, { label: 'لغة القائمة', value: 'العربية' }] }] });
        store.d3.push(fw(day(150), 31, 30), fw(day(11), 48, 60));
        // Two vocabulary-test visits for كريم, in the shape ac-ec/assets/vocab-report.js sends.
        const vt = (d, n) => ({ form: 'vocabulary', title: 'اختبار المفردات', date: d, examiner: '', saved: d + 'T16:00:00Z',
            sections: [{ title: 'النتائج', items: ['سمِّ الصورة', 'وين الصورة؟', 'مين الغريب؟', 'العكس'].map((label, i) => ({ label, value: `${n[i]}% · ${Math.round(n[i] / 5)} نقطة، المتوقع 20` })) },
                { title: 'ماذا يعني؟', items: [{ label: '1', value: 'يفهم كلمات أكثر مما يسمّي: قد يصعب عليه إيجاد الكلمة أو قولها.' }] },
                { title: 'الأهداف المقترحة', items: [{ label: '1', value: 'يسمّي بنفسه: شمعة، مخدّة، زرافة.' }] }] });
        store.d3.push(vt(day(120), [35, 60, 30, 20]), vt(day(9), [55, 80, 45, 40]));
        // Three adult language visits for عمر, in the shape aphasia/langiuage-cognitive/assets/clinic.js sends.
        const al = (d, n) => ({ form: 'aphasia-language', title: 'التقييم المعرفي واللغوي', date: d, examiner: '', saved: d + 'T10:00:00Z',
            sections: [{ title: 'النتائج', items: ['المجموع', 'الفهم', 'التعبير والتكرار', 'القراءة والكتابة والحساب', 'التوجه والتفكير والذاكرة'].map((label, i) => ({ label, value: `${n[i]}% · ${Math.round(n[i] / 2)} من 50` })) },
                { title: 'الأهداف المقترحة', items: [{ label: '1', value: 'يسمّي أشياء وأفعالاً يومية في الصور.' }, { label: '2', value: 'يكرر كلمات ثم جملاً قصيرة.' }] }] });
        (store.d2 ||= []).push(al(day(150), [45, 58, 30, 42, 50]), al(day(80), [57, 70, 41, 55, 62]), al(day(6), [70, 84, 56, 64, 76]));
        // Two voice assessments for ليان (hoarse voice in her case history), in the shape voice/voice-cloud.js sends.
        const vo = (d, vhi, band, gr) => ({ form: 'voice-assessment', title: 'تقييم الصوت', date: d, examiner: 'SLP. Ahmad Ghanem', saved: d + 'T11:00:00Z',
            sections: [{ title: 'النتائج', items: [{ label: 'VHI-10: المجموع', value: `${vhi} من 40 · ${band}` }, ...['G: الدرجة العامة', 'R: الخشونة', 'B: النفَسية', 'A: الوهن', 'S: الإجهاد'].map((label, i) => ({ label, value: `${gr[i]} من 3` }))] },
                { title: 'Breathing & Phonation Assessment', items: [{ label: 'Breathing Pattern', value: 'Clavicular' }, { label: 'Pitch', value: 'Low' }] }] });
        store.d1.push(vo(day(90), 24, 'إعاقة متوسطة', [2, 2, 1, 0, 2]), vo(day(10), 13, 'إعاقة خفيفة', [1, 1, 1, 0, 1]));
        // A sample rehab plan for ليان: three goals, eight weekly sessions.
        const g = ['يميز بين صوتين من البيئة مختلفين جداً.', 'يتعرف على كلمات تختلف في عدد المقاطع من مجموعة صور.', 'ينفذ أمراً بسيطاً مألوفاً بالسمع فقط.'];
        const marks = [[40, 20, null], [60, 20, null], [60, 40, null], [80, 40, 20], [80, 60, 20], [100, 60, 40], [null, 60, 40], [null, 80, 60]];
        store.d1.push({ id: 'rehab-plan', form: 'rehab-plan', title: 'خطة التأهيل', date: day(2), plan: {
            goals: g.map((text, i) => ({ id: 'g' + i, text, source: i === 2 ? 'هدف خاص' : 'المهارات السمعية', added: day(60), status: 'active' })),
            sessions: marks.map((row, w) => ({ id: 's' + w, date: day(58 - w * 7), source: 'clinic', activity: ['طبل وجرس', 'صور الحيوانات', 'أوامر اللعب'][w % 3], scores: Object.fromEntries(row.map((v, i) => ['g' + i, v]).filter(x => x[1] != null)) })) } });
        Object.values(store).forEach(list => list.forEach(a => { a.id = id(); }));
        kids.forEach((k, i) => { k.created ||= day([200, 150, 95, 60, 30, 4][i] ?? 10) + 'T09:00:00Z'; });
        demoUnlinked = [{ id: 'u1', kept: today.toISOString(), details: sp(day(1), [['أصوات لنج', 83], ['تعرّف الكلمات بالصور', 58]]) }];
        demoUnlinked[0].details.child = { name: 'كريم عباس' };
        const devices = [{ id: 'dev1', label: 'iPad الأهل', role: 'parents', children: ['d1'], joined: day(40) }, { id: 'dev2', label: 'هاتف الأم', role: 'parents', children: ['d1'], joined: day(12) }];
        // App progress as the apps send it (records/{app}_{device}, the app's own saved child).
        const ans = (n, right) => Array.from({ length: n }, (_, i) => ({ correct: i < right }));
        const rec = (app, child, role = 'therapist') => ({ id: `${app}_demo`, app, device: 'demo', role, label: role === 'parents' ? 'جهاز الأهل' : 'iPad العيادة', updated: day(1), child });
        const sound = (pairs, goals) => ({ id: 'a1', name: 'ليان سليمان', level: 'easy', soundApps: { 'auditory-rehabilitation': { sessions: pairs.map(([d, skill, n, r], i) => ({ id: 'q' + i, date: day(d) + 'T10:00:00Z', kind: 'assessment', skill, records: ans(n, r) })).concat([{ id: 'p1', date: day(9) + 'T10:00:00Z', kind: 'practice', skill: 'detection', records: [] }]), intervention: { goals } } } });
        const vocChild = { id: 'v1', name: 'سارة يوسف', level: 'moderate', intervention: { goals: [{ id: 'food.c4' }, { id: 'food.name' }, { id: 'animals.c4' }, { id: 'food.c2', rating: 100, achieved: day(20) }] },
            sessions: [[40, 'test', 'receptive', 8, 4], [33, 'rapid', 'expressive', 8, 2], [25, 'test', 'receptive', 8, 5], [18, 'rapid', 'expressive', 8, 3], [10, 'test', 'receptive', 8, 6], [4, 'rapid', 'expressive', 8, 5], [2, 'test', 'receptive', 8, 7]]
                .map(([d, source, domain, n, r], i) => ({ id: 's' + i, date: day(d) + 'T11:00:00Z', kind: 'assessment', source, domain, difficulty: 'moderate', records: ans(n, r).map((x, k) => ({ key: k % 2 ? `15_${k + 1}` : `5_${k + 1}`, domain, correct: x.correct ? 1 : 0, total: 1 })) }))
                .concat([{ id: 'w1', date: day(6) + 'T11:00:00Z', kind: 'practice', source: 'workplace', records: [] }]) };
        const senbChild = { id: 'b1', name: 'سارة يوسف', level: 'easy', senb: { level: 'easy', sessions: [[30, 3, 1], [16, 3, 2], [3, 3, 2]].map(([d, n, r], i) => ({ id: 'j' + i, date: day(d) + 'T12:00:00Z', kind: 'assessment', source: 'comprehension', records: ans(n, r).map(x => ({ domain: 'receptive', correct: x.correct ? 1 : 0, total: 1 })) })) } };
        const recStore = {
            d1: [rec('auditory-rehabilitation', sound([[50, 'detection', 10, 6], [50, 'discrimination', 10, 3], [30, 'detection', 10, 8], [30, 'discrimination', 10, 5], [7, 'detection', 10, 10], [7, 'discrimination', 10, 7]], [{ id: 'S1.1', rating: 100, achieved: day(7) }, { id: 'S2.1', rating: 60, history: [{ date: day(6) }] }, { id: 'S3.1' }]), 'parents')],
            d6: [rec('voc', vocChild), rec('senb', senbChild, 'parents')]
        };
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
            async removeChild(cid) { const i = kids.findIndex(k => k.id === cid); if (i >= 0) kids.splice(i, 1); delete store[cid]; },
            async setApps(cid, apps, locked = []) { Object.assign(kids.find(k => k.id === cid), { apps: [...apps], locked: [...locked] }); },
            async setAccess(child, on) { kids.find(k => k.id === child.id).paused = !on; },
            async setGender(cid, gender) { kids.find(k => k.id === cid).gender = gender; },
            async setProfile(cid, profile) { Object.assign(kids.find(k => k.id === cid), profile); },
            async setUntil(child, months) { const u = new Date(); u.setMonth(u.getMonth() + months); Object.assign(kids.find(k => k.id === child.id), { until: u.toISOString(), months }); return u.toISOString(); },
            async ticket(child, renew) { const k = kids.find(x => x.id === child.id); if (!k.link || renew) k.link = 'DEMQ' + Math.random().toString(36).slice(2, 10).toUpperCase().replace(/[01ILO]/g, 'X').padEnd(8, 'Z'); return k.link; },
            async records(cid) { return (recStore[cid] || []).map(r => ({ ...r })); },
            async devices() { return devices.map(d => ({ ...d })); },
            async removeDevice(uid) { devices.splice(devices.findIndex(d => d.id === uid), 1); },
            savePlan(cid, doc) { store[cid] = (store[cid] || []).filter(a => a.form !== 'rehab-plan'); store[cid].push({ ...doc, id: 'rehab-plan' }); },
            merge(keep, drop) { store[keep.id].push(...(store[drop.id] || [])); delete store[drop.id]; kids.splice(kids.findIndex(k => k.id === drop.id), 1); }
        };
    }
    async function demoMerge(keep, drop) { C.merge(keep, drop); }

    // What «عيادتي» uses (forms/hub/hub.js): the same cases, reports, charts, dialogs and saving.
    window.FDBoard = {
        get cases() { return cases; }, get pros() { return pros; }, get proKids() { return proKids; }, get state() { return state; }, get error() { return error; }, get user() { return user; }, get lang() { return lang; },
        get demo() { return DEMO; }, dmy, get dialog() { return dialog; }, C, A, CATS, FORMS, CHARTS, POINTS, COLORS, PLAN_ID, I, icon, esc, dt, W, age, code, catOf, catName, formName, dayOf, dayIso,
        refresh, formsOf, catsOf, appsOf, appGoals, bankOf, appName, skillName, sourceName, appGoalsHtml, appChart, appReportHtml,
        charts, chart, lineChart, seriesOf, sectionsHtml, newAssessment, openDialog, openReport, print, printApp, areasOf, monthsOld,
        get family() { return fam(); }, get progress() { return prog(); }, printReport, mergedPlan, redraw: () => route(),
        setLang(value) { lang = value === 'en' ? 'en' : 'ar'; put(LANG_KEY, lang); route(); },
        forget(id) { appCache.delete(id); }
    };
})();
