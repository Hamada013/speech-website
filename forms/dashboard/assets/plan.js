/* «خطة التأهيل» tab of a case file on the forms dashboard.
   - Goals: suggested from the case's latest assessments (auditory checklist goals; speech-perception tests under 80%)
     or written by the therapist. A goal is met at 80% in two sessions in a row (marked automatically, can be undone).
   - Sessions: the therapist logs the date, the activity and each worked goal's % that day.
   - Graphs: every goal's % across sessions (lines, dashed 80%), and a bar per goal with its first and latest %.
   Saved with the case in the clinic cloud as children/{id}/assessments/rehab-plan (form 'rehab-plan'), so the reports
   page lists it too. Results from the aural kids' app will join the sessions once that app sends them. */
window.FDPlan = api => {
    'use strict';
    const { esc, dt, icon, I, lineChart, COLORS, today } = api;
    const MET = 80, SCORES = [0, 20, 40, 60, 80, 100];
    const blank = () => ({ goals: [], sessions: [] });
    const uid = () => Math.random().toString(36).slice(2, 10);

    // ---- Scores per goal ----
    const scored = (plan, goal) => plan.sessions.filter(s => s.scores?.[goal.id] != null).sort((a, b) => a.date.localeCompare(b.date));
    const latest = (plan, goal) => { const list = scored(plan, goal); return list.length ? list[list.length - 1].scores[goal.id] : null; };
    const first = (plan, goal) => { const list = scored(plan, goal); return list.length ? list[0].scores[goal.id] : null; };
    // Met automatically after two sessions in a row at 80% or more (unless the therapist reopened it).
    function settle(plan) {
        for (const goal of plan.goals) {
            if (goal.status !== 'active' || goal.reopened) continue;
            const list = scored(plan, goal).slice(-2);
            if (list.length === 2 && list.every(s => s.scores[goal.id] >= MET)) { goal.status = 'met'; goal.metOn = list[1].date; }
        }
        return plan;
    }
    const colorOf = (plan, goal) => COLORS[plan.goals.indexOf(goal) % COLORS.length];

    // ---- Suggestions from the latest assessments ----
    function suggestions(forms, plan) {
        const have = new Set(plan.goals.map(g => g.text)), out = [];
        // Every form that lists «الأهداف المقترحة» (auditory checklist, VB-MAPP, …): the newest visit of each form.
        for (const form of new Set(forms.map(a => a.form))) {
            const latest = forms.find(a => a.form === form);
            for (const it of (latest.sections || []).find(s => s.title === 'الأهداف المقترحة')?.items || []) {
                const text = String(it.value).replace(/\s*\([^()]*\)\s*$/, '').trim();
                if (text && !have.has(text)) { have.add(text); out.push({ text, source: latest.title || form, date: latest.date }); }
            }
        }
        const perception = forms.find(a => a.form === 'speech-perception');
        for (const it of (perception?.sections || []).find(s => s.title === 'النتائج')?.items || []) {
            const m = /(\d+)%/.exec(it.value);
            const text = `يصل في «${it.label}» إلى 80% أو أكثر`;
            if (m && Number(m[1]) < MET && !have.has(text)) out.push({ text, source: 'إدراك الكلام', date: perception.date, now: Number(m[1]) });
        }
        return out;
    }

    // ---- Graphs ----
    function progressChart(plan, paper = false) {
        const dates = [...new Set(plan.sessions.filter(s => Object.keys(s.scores || {}).length).map(s => s.date))].sort();
        const series = plan.goals.filter(g => g.status !== 'paused').map(g => [`${plan.goals.indexOf(g) + 1}. ${g.text.length > 38 ? g.text.slice(0, 37) + '…' : g.text}`,
            scored(plan, g).map(s => ({ x: dates.indexOf(s.date), y: s.scores[g.id] })), colorOf(plan, g)]).filter(s => s[1].length);
        return lineChart(dates, series, 'تقدم الأهداف عبر الجلسات', paper, 'الهدف');
    }
    // A bar per goal: latest % (goal colour), first % as a thin grey bar, dashed 80% line.
    function goalBars(plan, paper = false) {
        const rows = plan.goals.filter(g => g.status !== 'paused' && latest(plan, g) != null);
        if (!rows.length) return '';
        return `<figure class="fd-chart pl-bars"><figcaption>آخر نسبة لكل هدف <small>الرمادي: أول جلسة · المتقطع: <bdi dir="ltr">80%</bdi></small></figcaption>
            ${rows.map(g => { const now = latest(plan, g), was = first(plan, g);
                return `<div class="pl-bar" style="--c:${colorOf(plan, g)}"><span>${plan.goals.indexOf(g) + 1}. ${esc(g.text)}</span>
                    <span class="pl-track" role="img" aria-label="${now}%"><i style="inline-size:${now}%"></i>${was != null ? `<u style="inline-size:${was}%"></u>` : ''}<s></s></span><b>${now}%</b></div>`; }).join('')}</figure>`;
    }

    // ---- The tab ----
    function render(c, forms, plan) {
        settle(plan);
        const active = plan.goals.filter(g => g.status === 'active'), met = plan.goals.filter(g => g.status === 'met');
        const lastSession = plan.sessions.map(s => s.date).sort().pop();
        const sug = suggestions(forms, plan);
        const goalCard = g => { const now = latest(plan, g), n = scored(plan, g).length, i = plan.goals.indexOf(g) + 1;
            return `<article class="pl-goal pl-${g.status}" style="--c:${colorOf(plan, g)}">
                <span class="pl-num">${i}</span>
                <div class="pl-goal-text"><b>${esc(g.text)}</b><small>${esc(g.source || 'هدف خاص')}${n ? ` · ${n} جلسة` : ''}${g.status === 'met' ? ` · تحقق ${dt(g.metOn)}` : ''}</small>
                    <span class="pl-meter"><i style="inline-size:${now ?? 0}%"></i><s></s></span></div>
                <strong class="pl-now">${now == null ? '—' : now + '%'}</strong>
                <div class="pl-goal-acts">
                    ${g.status === 'met' ? `<button type="button" class="fd-soft" data-goal-reopen="${g.id}">إعادة فتح</button>`
                    : `<button type="button" class="fd-soft" data-goal-met="${g.id}">${icon(I.check)}<span>تحقق</span></button>
                       <button type="button" class="fd-soft" data-goal-pause="${g.id}">${g.status === 'paused' ? 'استئناف' : 'إيقاف'}</button>`}
                    <button type="button" class="fd-icon fd-danger" data-goal-del="${g.id}" aria-label="حذف الهدف ${i}" title="حذف">${icon(I.trash)}</button></div></article>`; };
        const sessions = plan.sessions.slice().sort((a, b) => b.date.localeCompare(a.date));
        return `<div class="fd-stats pl-stats">
                <div><strong>${active.length}</strong><span>أهداف حالية</span></div>
                <div><strong>${met.length}</strong><span>تحققت</span></div>
                <div><strong>${plan.sessions.length}</strong><span>جلسة</span></div>
                <div><strong>${lastSession ? dt(lastSession) : '—'}</strong><span>آخر جلسة</span></div></div>
            <div class="pl-actions"><button type="button" class="fd-primary" data-session-new ${active.length ? '' : 'disabled'}>${icon(I.plus)}<span>تسجيل جلسة</span></button>
                <button type="button" class="fd-soft" data-goal-new>${icon(I.plus)}<span>هدف خاص</span></button>
                <button type="button" class="fd-soft" data-print-plan ${plan.goals.length ? '' : 'disabled'}>${icon(I.print)}<span>PDF الخطة</span></button></div>
            ${progressChart(plan)}${goalBars(plan)}
            ${sug.length ? `<section class="pl-sug"><h3>أهداف مقترحة من آخر التقييمات</h3>${sug.map((s, i) => `<div class="pl-sug-row"><span><b>${esc(s.text)}</b><small>${esc(s.source)} · ${dt(s.date)}${s.now != null ? ` · الآن ${s.now}%` : ''}</small></span>
                <button type="button" class="fd-soft" data-goal-add="${i}">${icon(I.plus)}<span>إضافة</span></button></div>`).join('')}</section>` : ''}
            <section class="pl-goals"><h3>الأهداف <small>يتحقق الهدف عند 80% في جلستين متتاليتين</small></h3>
                ${plan.goals.length ? plan.goals.map(goalCard).join('') : '<p class="fd-empty">لا توجد أهداف بعد. أضف من المقترحات أو «هدف خاص».</p>'}</section>
            ${sessions.length ? `<section class="pl-log"><h3>سجل الجلسات</h3>${sessions.map(s => `<details class="fd-entry" style="--cat:#0e7490"><summary><span class="fd-date">${dt(s.date)}</span>
                    <span class="fd-entry-title"><b>${esc(s.activity || 'جلسة')}</b><small>${Object.keys(s.scores || {}).length} هدف${s.source === 'app' ? ' · من التطبيق' : ''}</small></span>${icon(I.chevron)}</summary>
                    <div class="fd-entry-body"><dl>${Object.entries(s.scores || {}).map(([id, v]) => { const g = plan.goals.find(x => x.id === id); return g ? `<div><dt>${plan.goals.indexOf(g) + 1}. ${esc(g.text)}</dt><dd>${v}%</dd></div>` : ''; }).join('')}
                    ${s.note ? `<div><dt>ملاحظات</dt><dd>${esc(s.note)}</dd></div>` : ''}</dl>
                    <div class="fd-entry-actions"><button type="button" class="fd-soft fd-danger" data-session-del="${s.id}">${icon(I.trash)}<span>حذف</span></button></div></div></details>`).join('')}</section>` : ''}`;
    }

    // ---- Dialogs ----
    function sessionDialog(plan, onSave) {
        const active = plan.goals.filter(g => g.status === 'active'), picked = {};
        api.openDialog(`<h2 id="fd-dialog-title">تسجيل جلسة</h2><form class="fd-form pl-form">
            <label for="pl-date">التاريخ</label><input id="pl-date" type="date" value="${today()}" max="${today()}">
            <label for="pl-act">النشاط</label><input id="pl-act" maxlength="80" autocomplete="off" placeholder="مثال: لعبة الحيوانات المخبأة">
            <span class="fd-label">نسبة كل هدف اليوم <small>(اتركه فارغاً إذا لم يُعمل عليه)</small></span>
            ${active.map(g => `<div class="pl-score" role="group" aria-label="${esc(g.text)}"><span style="--c:${colorOf(plan, g)}"><i>${plan.goals.indexOf(g) + 1}</i>${esc(g.text)}</span>
                <div class="fd-seg">${SCORES.map(v => `<button type="button" data-score="${g.id}" data-v="${v}" aria-pressed="false">${v}%</button>`).join('')}</div></div>`).join('')}
            <label for="pl-note">ملاحظات <small>(اختياري)</small></label><input id="pl-note" maxlength="200" autocomplete="off">
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary">حفظ الجلسة</button><button type="button" class="fd-soft" data-close>إلغاء</button></footer></form>`);
        const form = api.dialog.querySelector('form');
        form.querySelectorAll('[data-score]').forEach(b => b.onclick = () => {
            const id = b.dataset.score, v = Number(b.dataset.v), same = picked[id] === v;
            if (same) delete picked[id]; else picked[id] = v;
            form.querySelectorAll(`[data-score="${id}"]`).forEach(o => o.setAttribute('aria-pressed', String(!same && Number(o.dataset.v) === v)));
        });
        form.onsubmit = async event => {
            event.preventDefault();
            const err = form.querySelector('.fd-error');
            if (!Object.keys(picked).length) { err.textContent = 'اختر نسبة هدف واحد على الأقل.'; err.hidden = false; return; }
            const date = form.querySelector('#pl-date').value || today();
            plan.sessions.push({ id: uid(), date, source: 'clinic', activity: form.querySelector('#pl-act').value.trim(), note: form.querySelector('#pl-note').value.trim(), scores: { ...picked } });
            form.querySelector('[type=submit]').disabled = true;
            try { await onSave(); api.dialog.close(); } catch (e) { err.textContent = api.explain(e); err.hidden = false; form.querySelector('[type=submit]').disabled = false; }
        };
    }
    function goalDialog(plan, onSave) {
        api.openDialog(`<h2 id="fd-dialog-title">هدف خاص</h2><form class="fd-form">
            <label for="pl-goal">الهدف <small>(قصير وواضح، يُقاس بالنسبة)</small></label><input id="pl-goal" maxlength="120" autocomplete="off" placeholder="مثال: يميز بين «بابا» و«ماما» بالسمع فقط">
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary">إضافة</button><button type="button" class="fd-soft" data-close>إلغاء</button></footer></form>`);
        const form = api.dialog.querySelector('form'); form.querySelector('input').focus();
        form.onsubmit = async event => {
            event.preventDefault();
            const text = form.querySelector('#pl-goal').value.replace(/\s+/g, ' ').trim(), err = form.querySelector('.fd-error');
            if (!text) { err.textContent = 'اكتب الهدف.'; err.hidden = false; return; }
            plan.goals.push({ id: uid(), text, source: 'هدف خاص', added: today(), status: 'active' });
            try { await onSave(); api.dialog.close(); } catch (e) { err.textContent = api.explain(e); err.hidden = false; }
        };
    }

    // ---- PDF ----
    function report(c, plan) {
        settle(plan);
        const status = g => ({ active: 'قيد العمل', met: `تحقق ${g.metOn || ''}`, paused: 'موقوف' }[g.status]);
        return `${progressChart(plan, true)}${goalBars(plan, true)}
            <h2>الأهداف <small>يتحقق الهدف عند 80% في جلستين متتاليتين</small></h2>
            <table><tr><th>#</th><th>الهدف</th><th>المصدر</th><th>أول</th><th>آخر</th><th>الحالة</th></tr>
            ${plan.goals.map((g, i) => `<tr><td>${i + 1}</td><td>${esc(g.text)}</td><td>${esc(g.source || '')}</td><td>${first(plan, g) ?? '—'}%</td><td>${latest(plan, g) ?? '—'}%</td><td>${esc(status(g))}</td></tr>`).join('')}</table>
            ${plan.sessions.length ? `<h2>سجل الجلسات</h2><table><tr><th>التاريخ</th><th>النشاط</th><th>النسب</th></tr>
            ${plan.sessions.slice().sort((a, b) => a.date.localeCompare(b.date)).map(s => `<tr><td>${dt(s.date)}</td><td>${esc(s.activity || '')}${s.note ? ` · ${esc(s.note)}` : ''}</td><td>${Object.entries(s.scores || {}).map(([id, v]) => `${plan.goals.findIndex(g => g.id === id) + 1}: ${v}%`).join(' · ')}</td></tr>`).join('')}</table>` : ''}`;
    }
    // A readable summary for the reports page and the plan's own entry.
    function sections(plan) {
        settle(plan);
        return [{ title: 'الأهداف', items: plan.goals.map((g, i) => ({ label: `هدف ${i + 1}`, value: `${g.text} · ${latest(plan, g) ?? '—'}% · ${{ active: 'قيد العمل', met: 'تحقق', paused: 'موقوف' }[g.status]}` })) },
            { title: 'الجلسات', items: [{ label: 'عدد الجلسات', value: String(plan.sessions.length) }] }];
    }
    return { blank, render, suggestions, settle, sessionDialog, goalDialog, report, sections, uid };
};
