/* «الاختصاصيون» on the clinic board (2026-12-31): colleagues who work with their own children on the owner's apps.
   - The owner adds a specialist (name, workplace, period, apps: all of them unless some are taken off, assessments: closed
     unless opened) and sends one private link. The link opens the specialists' portal (hamada013.github.io/apps/pro/).
   - The portal stays closed until the specialist agrees that the owner follows the children they add there.
   - The children of a specialist never mix with the owner's cases: they are listed here only, and a tap opens the same case
     file (assessments, apps, plan and goals, progress).
   - The switch locks the whole portal at once; the bin deletes the specialist with their children, here and in the database.
   Data: specialists/{id} and children with specialist = id (forms/speech-cloud.js). */
window.FDPro = api => {
    'use strict';
    const { W, esc, dt, A, C } = api, PORTAL = 'https://hamada013.github.io/apps/pro/', DAYS = 14;
    // How many children the specialist may add: chosen with the access, changed here at any time. Lowering it deletes nothing.
    const CASES = [5, 10, 15, 20, 30], casesOf = who => who.cases || 10, caseWord = n => W(n > 10 ? 'حالة' : 'حالات', 'cases');
    const FORMS = Object.entries(api.FORMS).filter(([id]) => id !== 'ssi-4'); // SSI-4 runs on the owner's own computer only
    const linkOf = key => `${PORTAL}?s=${key}`, day = v => v ? String(v).slice(0, 10) : '';
    const kids = who => api.children.filter(c => c.specialist === who.id), find = id => api.list.find(x => x.id === id);
    const status = who => who.paused ? 'paused' : Date.parse(who.until) < Date.now() ? 'ended' : !who.agreed ? 'new' : 'ok';
    const TAG = { ok: ['in', 'يعمل', 'Open'], paused: ['need', 'مقفل', 'Locked'], ended: ['need', 'انتهت المدة', 'Ended'], new: ['', 'لم يوافق بعد', 'Not agreed yet'] };
    const tag = who => { const [cls, ar, en] = TAG[status(who)]; return `<i class="fd-tag ${cls}">${W(ar, en)}</i>`; };
    const sessions = c => api.appsOf(c).flatMap(g => g.sessions.map(s => ({ g, s, day: api.dayIso(s.date) }))).sort((a, b) => String(b.s.date).localeCompare(String(a.s.date)));
    const lastDay = who => kids(who).flatMap(c => sessions(c).slice(0, 1).map(x => x.day)).sort().pop() || '';
    function minutes(c) {
        const from = new Date(Date.now() - DAYS * 864e5).toISOString().slice(0, 10);
        return Math.round((api.records(c.id) || []).flatMap(r => Object.entries(r.child?._usage || {})).filter(([d]) => d > from).reduce((n, [, s]) => n + (Number(s) || 0), 0) / 60);
    }
    const toggle = (on, attr, label, id) => `<button type="button" class="sm-switch" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-sm="${esc(id)}" ${attr}><i></i></button>`;
    const chip = (attr, on, name) => `<button type="button" class="fd-app" ${attr} aria-pressed="${on}">${esc(name)}</button>`;
    const nameOfApp = a => W(a.ar, a.en), nameOfForm = f => W(f.name, f.en);

    // ---- The list on the side ----
    const rows = (query, current) => api.list.filter(x => !query || api.norm(x.name).includes(query) || kids(x).some(c => api.norm(c.name).includes(query))).sort((a, b) => a.name.localeCompare(b.name, 'ar'))
        .map(x => `<a class="fd-row" href="#pro/${encodeURIComponent(x.id)}" aria-current="${current === x.id ? 'page' : 'false'}"><span class="fd-row-name"><b>${esc(x.name)}</b><small>${W('الأطفال', 'Children')}: ${kids(x).length}${lastDay(x) ? ` · ${dt(lastDay(x))}` : ''}</small></span><span class="fd-row-tags">${tag(x)}</span></a>`).join('');

    // ---- One specialist ----
    function page(who) {
        const list = kids(who), mins = list.map(c => ({ c, n: minutes(c) })), top = Math.max(30, ...mins.map(x => x.n)), st = status(who), apps = who.apps || [], forms = who.forms || [];
        const say = { ok: W('يفتح بالرابط الخاص', 'Opens with the private link'), paused: W('مقفل: يرى «البوابة مقفلة الآن»، وتبقى حالاته محفوظة', 'Locked: they see “locked for now”; their cases are kept'), ended: W('انتهت المدة. اختر مدة جديدة.', 'The period ended. Choose a new one.'), new: W('ينتظر أن يفتح الرابط ويوافق على المتابعة', 'Waiting for them to open the link and agree') }[st];
        return `<div class="fd-case-head"><div class="fd-case-title"><h2 id="fd-case-name">${esc(who.name)}</h2><p>${[esc(who.place || ''), `${W('حتى', 'until')} ${dt(day(who.until))}`, who.agreed && who.agreedOn ? `${W('وافق على المتابعة', 'agreed')} ${dt(day(who.agreedOn))}` : ''].filter(Boolean).join(' · ')}</p></div>
                <span class="fd-case-tags">${tag(who)}</span><button type="button" class="fd-primary" data-pro-share>${W('مشاركة الرابط', 'Share the link')}</button>
                <button type="button" class="fd-icon fd-soft-icon fd-danger" data-pro-del aria-label="${W('حذف الاختصاصي', 'Delete the specialist')}" title="${W('حذف الاختصاصي', 'Delete the specialist')}">${api.icon(api.I.trash)}</button></div>
            <section class="fd-card"><header class="fd-card-head"><h3>${W('الأطفال', 'Children')} <small>${W(`${list.length} من ${casesOf(who)}`, `${list.length} of ${casesOf(who)}`)}</small></h3></header>
                ${list.length ? `<div class="pro-kids">${list.map(c => { const all = sessions(c), used = [...new Set(all.map(x => api.appName(x.g.app)))], tests = api.formsOf(c.id).length, scored = all.map(x => A.scoreOf(x.s)).find(v => v != null); return `<a class="fd-row" href="#case/${encodeURIComponent(c.id)}"><span class="fd-row-name"><b>${esc(c.name)}</b><small>${[esc(api.age(c.birth)), all[0] ? `${W('آخر جلسة', 'last session')} ${dt(all[0].day)}` : W('لا جلسات بعد', 'no sessions yet'), tests ? `${W('التقييمات', 'assessments')}: ${tests}` : ''].filter(Boolean).join(' · ')}</small>${used.length ? `<small>${esc(used.join(W('، ', ', ')))}</small>` : ''}</span>${scored == null ? '' : `<b class="pro-last"><bdi dir="ltr">${scored}%</bdi></b>`}</a>`; }).join('')}</div>`
                    : `<p class="fd-note">${W('لم يضف أطفالاً بعد.', 'No children added yet.')}</p>`}</section>
            ${mins.some(x => x.n) ? `<section class="fd-card"><header class="fd-card-head"><h3>${W('دقائق العمل في آخر أسبوعين', 'Minutes of work in the last two weeks')}</h3></header><div class="fd-ov-kinds pro-mins">${mins.map(x => `<div style="--cat:#0e7490"><span>${esc(x.c.name)}</span><em><i style="width:${x.n / top * 100}%"></i></em><b>${x.n}</b></div>`).join('')}</div></section>` : ''}
            <section class="fd-card fm-access"><div class="fm-line fm-main"><span><b>${W('البوابة', 'The portal')}</b><small>${say}</small></span>${st === 'ended' ? '' : toggle(!who.paused, 'data-pro-lock', W('البوابة مفتوحة', 'The portal is open'), `pro-${who.id}`)}</div>
                <div class="fm-line"><span id="pro-months"><b>${W('مدة الحساب', 'Account period')}</b></span><div class="fd-seg2" role="group" aria-labelledby="pro-months">${[3, 6, 9, 12].map(m => `<button type="button" data-pro-months="${m}" aria-pressed="${who.months === m}">${api.monthsLabel(m)}</button>`).join('')}</div></div>
                <div class="fm-line"><span id="pro-cases"><b>${W('عدد الحالات المسموح', 'Cases allowed')}</b><small>${list.length > casesOf(who) ? W(`عنده ${list.length}: تبقى كلها، ولا يضيف جديداً`, `They have ${list.length}: all stay, no new ones`) : list.length === casesOf(who) ? W('اكتمل العدد: لا يضيف جديداً', 'Full: no new ones') : W(`أضاف ${list.length}`, `${list.length} added`)}</small></span><div class="fd-seg2 pro-cases" role="group" aria-labelledby="pro-cases">${CASES.map(n => `<button type="button" data-pro-cases="${n}" aria-pressed="${casesOf(who) === n}" aria-label="${n} ${caseWord(n)}">${n}</button>`).join('')}</div></div>
                <h4 class="fd-h4">${W('التطبيقات', 'Apps')} <b>${apps.length}</b></h4><div class="fd-apps">${api.APP_LIST.map(a => chip(`data-pro-app="${a.id}"`, apps.includes(a.id), nameOfApp(a))).join('')}</div>
                <div class="fm-line pro-assess"><span><b>${W('التقييمات', 'Assessments')}</b><small>${who.assess ? W('يفتح ما اخترته هنا فقط، وتصل نتائجه إليك', 'Only the chosen ones open, and you get their results') : W('مغلقة ما لم تفتحها أنت', 'Closed unless you open them')}</small></span>${toggle(!!who.assess, 'data-pro-assess', W('التقييمات', 'Assessments'), `pro-a-${who.id}`)}</div>
                ${who.assess ? `<div class="fd-apps">${FORMS.map(([id, f]) => chip(`data-pro-form="${id}"`, forms.includes(id), nameOfForm(f))).join('')}</div>` : ''}</section>`;
    }
    const overview = () => `<div class="fd-ov-none"><h2>${api.list.length ? W('اختر اختصاصياً من القائمة', 'Choose a specialist from the list') : W('لا يوجد اختصاصيون بعد', 'No specialists yet')}</h2>${api.list.length ? '' : `<p>${W('أضف زميلاً ليعمل على تطبيقاتك مع أطفاله، وتتابع أنت التقدّم من هنا.', 'Add a colleague to use your apps with their own children; you follow the progress here.')}</p>`}<button type="button" class="fd-primary" data-pro-add>${W('إضافة اختصاصي', 'Add a specialist')}</button></div>`;

    // ---- Changes ----
    // Before the new database rules are published the database refuses everything about specialists: say what to do.
    const explain = e => String(e?.code || '').includes('permission') ? W('قاعدة البيانات لا تقبل الاختصاصيين بعد: انشر القواعد الجديدة في Firebase أولاً.', 'The database does not accept specialists yet: publish the new rules in Firebase first.') : C.explain?.(e) || W('تعذّر الحفظ.', 'Could not save.');
    async function change(who, changes) {
        const before = { ...who }; Object.assign(who, changes); api.redraw();
        try { Object.assign(who, await C.saveSpecialist(who, changes)); if (changes.months) api.redraw(); } catch (e) { Object.keys(changes).forEach(k => { who[k] = before[k]; }); api.redraw(); alert(explain(e)); }
    }
    const flip = (list = [], id) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];
    function click(who, t) {
        const at = attr => t.closest(`[${attr}]`)?.getAttribute(attr);
        if (t.closest('[data-pro-share]')) share(who); else if (t.closest('[data-pro-del]')) remove(who);
        else if (t.closest('[data-pro-lock]')) change(who, { paused: !who.paused });
        else if (at('data-pro-months')) change(who, { months: Number(at('data-pro-months')) });
        else if (at('data-pro-cases')) change(who, { cases: Number(at('data-pro-cases')) });
        else if (at('data-pro-app')) change(who, { apps: flip(who.apps, at('data-pro-app')) });
        else if (at('data-pro-form')) change(who, { forms: flip(who.forms, at('data-pro-form')) });
        // Opened for the first time: every assessment, then the owner takes off what is not wanted.
        else if (t.closest('[data-pro-assess]')) change(who, { assess: !who.assess, ...(!who.assess && !(who.forms || []).length ? { forms: FORMS.map(([id]) => id) } : {}) });
        else return false;
        return true;
    }

    // ---- The link: one tap opens the portal, on every device of the specialist ----
    async function share(who) {
        api.openDialog(`<h2 id="fd-dialog-title">${W('رابط', 'Link for')} ${esc(who.name)}</h2><p class="fd-note" role="status">${W('جارٍ التحضير…', 'Preparing…')}</p><footer><button type="button" class="fd-soft" data-close>${W('إغلاق', 'Close')}</button></footer>`);
        const dialog = api.dialog, first = who.name.split(' ')[0];
        try {
            let key = await C.specialistKey(who), qr = await api.qrSvg(linkOf(key)).catch(() => '');
            const draw = () => {
                const text = `أهلاً ${first}،\nهذا رابطك الخاص إلى بوابة الاختصاصي:\n${linkOf(key)}\n\nيفتح وحده، بلا اسم ولا رقم. افتحه على كل جهاز تعمل عليه مع الأطفال.\n\nاختصاصي الكلام واللغة أحمد\u00a0غانم`;
                dialog.innerHTML = `<h2 id="fd-dialog-title">${W('رابط', 'Link for')} ${esc(who.name)}</h2><div class="fd-share">${qr ? `<div class="fd-qr" role="img" aria-label="QR">${qr}</div>` : ''}<div><p>${W('يفتح البوابة مباشرة، بلا اسم ولا رقم، على كل أجهزته.', 'Opens the portal at once, with no name or number, on all their devices.')}</p><code dir="ltr">${esc(linkOf(key))}</code></div></div>
                    <div class="fd-share-actions"><button type="button" class="fd-soft" data-copy>${W('نسخ الرسالة', 'Copy the message')}</button><a class="fd-soft" href="${esc(api.SITE)}apps/pro/?s=${key}" target="_blank" rel="noopener">${W('معاينة', 'Preview')}</a><button type="button" class="fd-soft" data-renew>${W('رابط جديد', 'New link')}</button></div><p class="fd-note" data-say role="status"></p>
                    <footer><a class="fd-primary" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${W('واتساب', 'WhatsApp')}</a><button type="button" class="fd-soft" data-close>${W('تم', 'Done')}</button></footer>`;
                const $ = s => dialog.querySelector(s); $('[data-close]').onclick = () => dialog.close();
                $('[data-copy]').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(text); b.textContent = W('نُسخت', 'Copied'); } catch { $('[data-say]').textContent = W('تعذّر النسخ.', 'Could not copy.'); } };
                $('[data-renew]').onclick = async e => {
                    const b = e.currentTarget;
                    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = W('اضغط مرة ثانية: يتوقف الرابط القديم', 'Tap again: the old link stops'); setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = W('رابط جديد', 'New link'); } }, 4000); return; }
                    b.disabled = true; try { key = await C.specialistKey(who, true); qr = await api.qrSvg(linkOf(key)).catch(() => ''); draw(); } catch (err) { b.disabled = false; $('[data-say]').textContent = explain(err); }
                };
            };
            if (dialog.open) draw();
        } catch (e) { const p = dialog.querySelector('[role=status]'); if (p) p.textContent = explain(e); }
    }

    function add() {
        let months = 6, cases = 10, assess = false; const apps = new Set(api.APP_LIST.map(a => a.id)), forms = new Set(FORMS.map(([id]) => id));
        api.openDialog(`<h2 id="fd-dialog-title">${W('إضافة اختصاصي', 'Add a specialist')}</h2><form class="fd-form" novalidate>
            <label for="pro-name">${W('الاسم', 'Name')}</label><input id="pro-name" autocomplete="off" dir="auto" maxlength="60">
            <label for="pro-place">${W('مكان العمل', 'Workplace')} <small>${W('(اختياري)', '(optional)')}</small></label><input id="pro-place" autocomplete="off" dir="auto" maxlength="80">
            <span class="fd-label" id="pro-m">${W('مدة الحساب', 'Account period')}</span><div class="fd-seg2 pro-seg" role="group" aria-labelledby="pro-m">${[3, 6, 9, 12].map(m => `<button type="button" data-m="${m}" aria-pressed="${m === months}">${api.monthsLabel(m)}</button>`).join('')}</div>
            <span class="fd-label" id="pro-c">${W('عدد الحالات المسموح', 'Cases allowed')} <small>${W('تغيّره من بطاقته متى شئت', 'you can change it on their card')}</small></span><div class="fd-seg2 pro-seg" role="group" aria-labelledby="pro-c">${CASES.map(n => `<button type="button" data-c="${n}" aria-pressed="${n === cases}" aria-label="${n} ${caseWord(n)}">${n}</button>`).join('')}</div>
            <span class="fd-label" id="pro-a">${W('التطبيقات', 'Apps')} <small>${W('كلها مفتوحة: اضغط ما تريد إغلاقه', 'All open: tap the ones to close')}</small></span><div class="fd-apps" role="group" aria-labelledby="pro-a">${api.APP_LIST.map(a => chip(`data-a="${a.id}"`, true, nameOfApp(a))).join('')}</div>
            <div class="fm-line"><span><b>${W('التقييمات', 'Assessments')}</b><small>${W('مغلقة ما لم تفتحها أنت', 'Closed unless you open them')}</small></span>${toggle(false, 'data-as', W('التقييمات', 'Assessments'), 'pro-add')}</div>
            <div class="fd-apps" data-forms hidden>${FORMS.map(([id, f]) => chip(`data-f="${id}"`, true, nameOfForm(f))).join('')}</div>
            <p class="fd-error" role="alert" hidden></p><footer><button type="submit" class="fd-primary">${W('إضافة', 'Add')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        const dialog = api.dialog, form = dialog.querySelector('form'), err = form.querySelector('.fd-error'), fail = text => { err.textContent = text; err.hidden = false; };
        form.querySelector('input').focus();
        form.onclick = event => {
            const t = event.target, m = t.closest('[data-m]'), a = t.closest('[data-a]'), f = t.closest('[data-f]'), s = t.closest('[data-as]');
            if (m) { months = Number(m.dataset.m); form.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b === m))); }
            const n = t.closest('[data-c]'); if (n) { cases = Number(n.dataset.c); form.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', String(b === n))); }
            for (const [b, set, id] of [[a, apps, a?.dataset.a], [f, forms, f?.dataset.f]]) if (b) { set.has(id) ? set.delete(id) : set.add(id); b.setAttribute('aria-pressed', String(set.has(id))); }
            if (s) { assess = !assess; s.setAttribute('aria-checked', String(assess)); form.querySelector('[data-forms]').hidden = !assess; }
        };
        form.onsubmit = async event => {
            event.preventDefault(); err.hidden = true;
            const clean = id => form.querySelector(id).value.normalize('NFKC').replace(/\s+/g, ' ').trim(), name = clean('#pro-name'), submit = form.querySelector('[type=submit]');
            if (!name) return fail(W('اكتب الاسم.', 'Type the name.')); if (!apps.size) return fail(W('اختر تطبيقاً واحداً على الأقل.', 'Choose at least one app.'));
            if (api.list.some(x => api.norm(x.name) === api.norm(name))) return fail(W('يوجد اختصاصي بهذا الاسم.', 'A specialist with this name exists.'));
            submit.disabled = true;
            try { const who = await C.saveSpecialist(null, { name, place: clean('#pro-place'), months, cases, apps: [...apps], assess, forms: assess ? [...forms] : [] }); if (!find(who.id)) api.list.push(who); dialog.close(); location.hash = `#pro/${encodeURIComponent(who.id)}`; api.redraw(); share(who); }
            catch (e) { submit.disabled = false; fail(explain(e)); }
        };
    }
    function remove(who) {
        const n = kids(who).length;
        api.openDialog(`<h2 id="fd-dialog-title">${W('حذف الاختصاصي', 'Delete the specialist')}</h2><form class="fd-form"><div class="fd-merge-sum"><p><b>${esc(who.name)}</b></p><p>${W(`يتوقف رابطه، وتُحذف حالاته (${n}) مع تقدّمها وتقييماتها من اللوحة ومن قاعدة البيانات نهائياً، ولا يمكن استرجاعها.`, `Their link stops, and their cases (${n}) with all progress and assessments are deleted from the board and the database for good.`)}</p></div>
            <p class="fd-error" role="alert" hidden></p><footer><button type="submit" class="fd-primary fd-danger-fill">${W('حذف نهائي', 'Delete for good')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        const dialog = api.dialog, submit = dialog.querySelector('[type=submit]'); setTimeout(() => dialog.querySelector('footer [data-close]')?.focus(), 80);
        dialog.querySelector('form').onsubmit = async event => {
            event.preventDefault(); submit.disabled = true; submit.textContent = W('جارٍ الحذف…', 'Deleting…');
            try { await C.removeSpecialist(who.id); dialog.close(); location.hash = '#pro'; await api.refresh(); }
            catch (e) { submit.disabled = false; submit.textContent = W('حذف نهائي', 'Delete for good'); const p = dialog.querySelector('.fd-error'); p.textContent = explain(e); p.hidden = false; }
        };
    }
    return { rows, page, overview, click, add, find, kids };
};
