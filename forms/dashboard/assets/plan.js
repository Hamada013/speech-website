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
    // Screen words follow the page's language; the PDF and the saved sections stay Arabic (paper).
    const W = (ar, en) => (api.W ? api.W(ar, en) : ar), P = (paper, ar, en) => paper ? ar : W(ar, en);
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
                if (text && !have.has(text)) { have.add(text); out.push({ text, source: latest.title || form, form, date: latest.date }); }
            }
        }
        const perception = forms.find(a => a.form === 'speech-perception');
        for (const it of (perception?.sections || []).find(s => s.title === 'النتائج')?.items || []) {
            const m = /(\d+)%/.exec(it.value);
            const text = `يصل في «${it.label}» إلى 80% أو أكثر`;
            if (m && Number(m[1]) < MET && !have.has(text)) out.push({ text, source: 'إدراك الكلام', form: 'speech-perception', date: perception.date, now: Number(m[1]) });
        }
        return out;
    }

    // ---- Graphs ----
    function progressChart(plan, paper = false) {
        const dates = [...new Set(plan.sessions.filter(s => Object.keys(s.scores || {}).length).map(s => s.date))].sort();
        const series = plan.goals.filter(g => g.status !== 'paused').map(g => [`${plan.goals.indexOf(g) + 1}. ${g.text.length > 38 ? g.text.slice(0, 37) + '…' : g.text}`,
            scored(plan, g).map(s => ({ x: dates.indexOf(s.date), y: s.scores[g.id] })), colorOf(plan, g)]).filter(s => s[1].length);
        return lineChart(dates, series, P(paper, 'تقدم الأهداف عبر الجلسات', 'Goals over the sessions'), paper, P(paper, 'الهدف', 'Goal'));
    }
    // A bar per goal: latest % (goal colour), first % as a thin grey bar, dashed 80% line.
    function goalBars(plan, paper = false) {
        const rows = plan.goals.filter(g => g.status !== 'paused' && latest(plan, g) != null);
        if (!rows.length) return '';
        return `<figure class="fd-chart pl-bars"><figcaption>${P(paper, 'آخر نسبة لكل هدف', 'Latest % for each goal')} <small>${P(paper, 'الرمادي: أول جلسة · المتقطع:', 'Grey: first session · dashed:')} <bdi dir="ltr">80%</bdi></small></figcaption>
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
                <div class="pl-goal-text"><b>${esc(g.text)}</b><small>${esc(g.source || W('هدف خاص', 'Own goal'))}${n ? ` · ${n} ${W('جلسة', 'sessions')}` : ''}${g.status === 'met' ? ` · ${W('تحقق', 'achieved')} ${dt(g.metOn)}` : ''}</small>
                    <span class="pl-meter"><i style="inline-size:${now ?? 0}%"></i><s></s></span></div>
                <strong class="pl-now">${now == null ? '—' : now + '%'}</strong>
                <div class="pl-goal-acts">
                    ${g.status === 'met' ? `<button type="button" class="fd-soft" data-goal-reopen="${g.id}">${W('إعادة فتح', 'Reopen')}</button>`
                    : `<button type="button" class="fd-soft" data-goal-met="${g.id}">${W('تحقق', 'Achieved')}</button>
                       <button type="button" class="fd-soft" data-goal-pause="${g.id}">${g.status === 'paused' ? W('استئناف', 'Resume') : W('إيقاف', 'Pause')}</button>`}
                    <button type="button" class="fd-icon fd-danger" data-goal-del="${g.id}" aria-label="${W('حذف الهدف', 'Delete goal')} ${i}" title="${W('حذف', 'Delete')}">${icon(I.trash)}</button></div></article>`; };
        const sessions = plan.sessions.slice().sort((a, b) => b.date.localeCompare(a.date));
        return `<div class="fd-stats pl-stats">
                <div><strong>${active.length}</strong><span>${W('أهداف حالية', 'Current goals')}</span></div>
                <div><strong>${met.length}</strong><span>${W('تحققت', 'Achieved')}</span></div>
                <div><strong>${plan.sessions.length}</strong><span>${W('جلسة', 'Sessions')}</span></div>
                <div><strong>${lastSession ? dt(lastSession) : '—'}</strong><span>${W('آخر جلسة', 'Last session')}</span></div></div>
            <div class="pl-actions"><button type="button" class="fd-primary" data-session-new ${active.length ? '' : 'disabled'}>${W('تسجيل جلسة', 'Log a session')}</button>
                <button type="button" class="fd-soft" data-goal-new>${W('هدف خاص', 'Own goal')}</button>
                <button type="button" class="fd-soft" data-print-plan ${plan.goals.length ? '' : 'disabled'}>${W('PDF الخطة', 'Plan PDF')}</button></div>
            ${progressChart(plan)}${goalBars(plan)}
            ${sug.length ? `<section class="pl-sug"><h3>${W('أهداف مقترحة من آخر التقييمات', 'Goals suggested by the latest assessments')}</h3>${sug.map((s, i) => `<div class="pl-sug-row"><span><b>${esc(s.text)}</b><small>${esc(s.source)} · ${dt(s.date)}${s.now != null ? ` · ${W('الآن', 'now')} ${s.now}%` : ''}</small></span>
                <button type="button" class="fd-soft" data-goal-add="${i}">${W('إضافة', 'Add')}</button></div>`).join('')}</section>` : ''}
            <section class="pl-goals"><h3>${W('الأهداف', 'Goals')} <small>${W('يتحقق الهدف عند 80% في جلستين متتاليتين', 'A goal is achieved at 80% in two sessions in a row')}</small></h3>
                ${plan.goals.length ? plan.goals.map(goalCard).join('') : `<p class="fd-empty">${W('لا توجد أهداف بعد. أضف من المقترحات أو «هدف خاص».', 'No goals yet. Add from the suggestions or «Own goal».')}</p>`}</section>
            ${log(plan)}`;
    }

    // The clinic's session log (newest first).
    function log(plan) {
        const sessions = plan.sessions.slice().sort((a, b) => b.date.localeCompare(a.date));
        return `${sessions.length ? `<section class="pl-log"><h3>${W('سجل الجلسات', 'Session log')}</h3>${sessions.map(s => `<details class="fd-entry" style="--cat:#0e7490"><summary><span class="fd-date">${dt(s.date)}</span>
                    <span class="fd-entry-title"><b>${esc(s.activity || W('جلسة', 'Session'))}</b><small>${Object.keys(s.scores || {}).length} ${W('هدف', 'goals')}${s.source === 'app' ? W(' · من التطبيق', ' · from the app') : ''}</small></span>${icon(I.chevron)}</summary>
                    <div class="fd-entry-body"><dl>${Object.entries(s.scores || {}).map(([id, v]) => { const g = plan.goals.find(x => x.id === id); return g ? `<div><dt>${plan.goals.indexOf(g) + 1}. ${esc(g.text)}</dt><dd>${v}%</dd></div>` : ''; }).join('')}
                    ${s.note ? `<div><dt>${W('ملاحظات', 'Notes')}</dt><dd>${esc(s.note)}</dd></div>` : ''}</dl>
                    <div class="fd-entry-actions"><button type="button" class="fd-soft fd-danger" data-session-del="${s.id}" aria-label="${W('حذف', 'Delete')}" title="${W('حذف', 'Delete')}">${icon(I.trash)}</button></div></div></details>`).join('')}</section>` : ''}`;
    }

    // ---- Dialogs ----
    function sessionDialog(plan, onSave) {
        const active = plan.goals.filter(g => g.status === 'active'), picked = {};
        api.openDialog(`<h2 id="fd-dialog-title">${W('تسجيل جلسة', 'Log a session')}</h2><form class="fd-form pl-form">
            <label for="pl-date">${W('التاريخ', 'Date')}</label><input id="pl-date" type="date" value="${today()}" max="${today()}">
            <label for="pl-act">${W('النشاط', 'Activity')}</label><input id="pl-act" maxlength="80" autocomplete="off" placeholder="${W('مثال: لعبة الحيوانات المخبأة', 'Example: hidden animals game')}">
            <span class="fd-label">${W('نسبة كل هدف اليوم', 'Each goal’s % today')} <small>(${W('اتركه فارغاً إذا لم يُعمل عليه', 'leave it empty if it was not worked on')})</small></span>
            ${active.map(g => `<div class="pl-score" role="group" aria-label="${esc(g.text)}"><span style="--c:${colorOf(plan, g)}"><i>${plan.goals.indexOf(g) + 1}</i>${esc(g.text)}</span>
                <div class="fd-seg">${SCORES.map(v => `<button type="button" data-score="${g.id}" data-v="${v}" aria-pressed="false">${v}%</button>`).join('')}</div></div>`).join('')}
            <label for="pl-note">${W('ملاحظات', 'Notes')} <small>(${W('اختياري', 'optional')})</small></label><input id="pl-note" maxlength="200" autocomplete="off">
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary">${W('حفظ الجلسة', 'Save the session')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        const form = api.dialog.querySelector('form');
        form.querySelectorAll('[data-score]').forEach(b => b.onclick = () => {
            const id = b.dataset.score, v = Number(b.dataset.v), same = picked[id] === v;
            if (same) delete picked[id]; else picked[id] = v;
            form.querySelectorAll(`[data-score="${id}"]`).forEach(o => o.setAttribute('aria-pressed', String(!same && Number(o.dataset.v) === v)));
        });
        form.onsubmit = async event => {
            event.preventDefault();
            const err = form.querySelector('.fd-error');
            if (!Object.keys(picked).length) { err.textContent = W('اختر نسبة هدف واحد على الأقل.', 'Choose a % for at least one goal.'); err.hidden = false; return; }
            const date = form.querySelector('#pl-date').value || today();
            plan.sessions.push({ id: uid(), date, source: 'clinic', activity: form.querySelector('#pl-act').value.trim(), note: form.querySelector('#pl-note').value.trim(), scores: { ...picked } });
            form.querySelector('[type=submit]').disabled = true;
            try { await onSave(); api.dialog.close(); } catch (e) { err.textContent = api.explain(e); err.hidden = false; form.querySelector('[type=submit]').disabled = false; }
        };
    }
    function goalDialog(plan, onSave) {
        api.openDialog(`<h2 id="fd-dialog-title">${W('هدف خاص', 'Own goal')}</h2><form class="fd-form">
            <label for="pl-goal">${W('الهدف', 'Goal')} <small>(${W('قصير وواضح، يُقاس بالنسبة', 'short and clear, measured in %')})</small></label><input id="pl-goal" maxlength="120" autocomplete="off" placeholder="${W('مثال: يميز بين «بابا» و«ماما» بالسمع فقط', 'Example: tells «baba» from «mama» by listening only')}">
            <p class="fd-error" role="alert" hidden></p>
            <footer><button type="submit" class="fd-primary">${W('إضافة', 'Add')}</button><button type="button" class="fd-soft" data-close>${W('إلغاء', 'Cancel')}</button></footer></form>`);
        const form = api.dialog.querySelector('form'); form.querySelector('input').focus();
        form.onsubmit = async event => {
            event.preventDefault();
            const text = form.querySelector('#pl-goal').value.replace(/\s+/g, ' ').trim(), err = form.querySelector('.fd-error');
            if (!text) { err.textContent = W('اكتب الهدف.', 'Type the goal.'); err.hidden = false; return; }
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
    return { blank, render, suggestions, settle, sessionDialog, goalDialog, report, sections, uid, latest, first, scored, colorOf, progressChart, goalBars, log };
};
