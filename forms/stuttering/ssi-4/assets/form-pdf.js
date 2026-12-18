/* The printed report, laid out in the order of an SSI-4 record form: identifying information, frequency, duration, physical
   signs and total on page 1; severity and progress on page 2; the counts behind the scores on page 3. Our own wording and
   design. The score tables print only where tables.local.js is present, with the client's row marked.
   SSIForm(x) → html. x: { T, lang, esc, run, r, defs, charts, groups, phys, scale, age, code, trend, kinds, words, notes }. */
window.SSIForm = x => {
    'use strict';
    const { T, esc, run, r } = x, S = window.SSIScore, TB = window.SSI_TABLES, ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
    const line = (label, value) => `<div class="ln"><span>${label}</span><b><bdi>${esc(value || '')}</bdi></b></div>`;
    const box = (label, on) => `<span class="cb${on ? ' on' : ''}"><i>${on ? '<svg viewBox="0 0 12 12"><path d="M2 6.5l3 3 5-7"/></svg>' : ''}</i>${label}</span>`;
    const score = (label, v, max) => `<div class="sc"><span>${label}</span><b>${v ?? ''}</b><small>${T('من', 'of')} ${max}</small></div>`;
    const reader = run.reader === 'yes', pc = v => v == null ? '' : v.toFixed(1);
    // A score table: the first column is the range from this row up to the next.
    const table = (title, head, rows, unit, hit, label) => `<table class="t"><caption>${title}</caption><tr><th>${head}</th><th>${T('الدرجة', 'Score')}</th></tr>${rows.map((q, i) => { const next = rows[i + 1]?.[0], end = next == null ? null : Math.round((next - unit) * 10) / 10, name = label ? label(q, i, end) : next == null ? `${q[0]}+` : end <= q[0] ? `${q[0]}` : `${q[0]}–${end}`; return `<tr class="${hit === q ? 'hit' : ''}"><td>${ltr(name)}</td><td>${q[1]}</td></tr>`; }).join('')}</table>`;
    const at = (rows, v) => v ? S.row(rows, S.whole(v)) : null;
    const pct = '<bdi dir="ltr">%SS</bdi>', y = run.case.birth;
    const head = (n, title) => `<header class="fh"><img src="assets/logo.svg" alt=""><div><h1>${T('شدة التأتأة', 'Stuttering severity')} · SSI-4</h1><p>${title}</p></div><aside>SLP. AhmadGhanem<small>${esc(run.case.name)} · ${ltr(run.date)} · ${n}/3</small></aside></header>`;
    const freqTables = !TB ? '' : reader ? table(T('1. القراءة', '1. Reading'), pct, TB.read, 1, at(TB.read, r.read)) + table(T('2. الكلام', '2. Speaking'), pct, TB.talk, 1, at(TB.talk, r.talk)) : table(T('3. الكلام (لا يقرأ)', '3. Speaking (nonreader)'), pct, TB.nonreader, 1, at(TB.nonreader, r.talk));
    const durTable = !TB ? '' : table(T('متوسط أطول 3 تأتآت (بالثانية)', 'Mean of the 3 longest (seconds)'), T('المدة', 'Length'), TB.duration, .1, r.events ? S.row(TB.duration, r.mean ?? 0) : null, (q, i, end) => i === 0 ? `≤ ${end.toFixed(1)}` : end == null ? `${q[0]}+` : `${q[0].toFixed(1)}–${end.toFixed(1)}`);
    const mine = (name, v) => `<p class="mine"><span>${name}</span><b>${v}</b></p>`;
    const dots = (from, to, v) => `<span class="dots">${Array.from({ length: to - from + 1 }, (_, i) => i + from).map(n => `<i class="${n === v ? 'on' : ''}">${n}</i>`).join('')}</span>`;
    const page1 = `<section class="pg">${head(1, T('نموذج النتائج', 'Results form'))}
        <h2>${T('المعلومات الشخصية', 'Identifying information')}</h2>
        <div class="id"><div>${line(T('الاسم', 'Name'), run.case.name)}${line(T('الرقم', 'Number'), x.code)}${line(T('تاريخ التقييم', 'Date of testing'), run.date)}</div><div>${line(T('تاريخ الميلاد', 'Date of birth'), y)}${line(T('العمر', 'Age'), x.age)}${line(T('الفاحص', 'Examiner'), run.examiner)}</div></div>
        <p class="cbs">${box(T('أنثى', 'Female'), run.case.gender === 'female')}${box(T('ذكر', 'Male'), run.case.gender === 'male')}<s></s>${x.groups.map(g => box(T(g.ar, g.en), g.id === run.group)).join('')}<s></s>${box(T('يقرأ', 'Reader'), reader)}${box(T('لا يقرأ', 'Nonreader'), !reader)}</p>
        <h2>${T('التكرار', 'Frequency')}</h2><div class="row"><div class="tabs">${freqTables}</div><div class="own">${reader ? mine(`${T('القراءة', 'Reading')} ${pct}`, pc(r.read)) : ''}${mine(`${T('الكلام', 'Speaking')} ${pct}`, pc(r.talk))}${score(T('درجة التكرار', 'Frequency score'), r.freq, 18)}</div></div>
        <h2>${T('المدة', 'Duration')}</h2><div class="row"><div class="tabs">${durTable}</div><div class="own">${mine(T('أطول 3 (ثانية)', '3 longest (s)'), r.top.length ? ltr(r.top.map(v => (v / 1000).toFixed(2)).join(' · ')) : '')}${mine(T('المتوسط', 'Mean'), r.mean == null ? '' : r.mean.toFixed(1))}${score(T('درجة المدة', 'Duration score'), r.dur, 18)}</div></div>
        <h2>${T('المظاهر المصاحبة', 'Physical signs')}</h2><div class="row"><ol class="key" start="0">${x.scale.map((s, i) => `<li><b>${i}</b> ${T(...s)}</li>`).join('')}</ol><div class="ps">${x.phys.map(p => `<div><span><b>${T(p.ar, p.en)}</b><small>${T(p.exAr, p.exEn)}</small></span>${dots(0, 5, run.phys?.[p.id])}</div>`).join('')}</div><div class="own">${score(T('درجة المظاهر', 'Physical score'), r.phys, 20)}</div></div>
        <div class="sum-row"><span>${T('التكرار', 'Frequency')} <b>${r.freq ?? ''}</b></span><em>+</em><span>${T('المدة', 'Duration')} <b>${r.dur ?? ''}</b></span><em>+</em><span>${T('المظاهر', 'Physical')} <b>${r.phys ?? ''}</b></span><em>=</em><strong>${r.total ?? ''}</strong><span>${T('المئين', 'Percentile')} <b>${r.percentile ? ltr(r.percentile) : ''}</b></span><span>${T('الشدة', 'Severity')} <b>${x.severity}</b></span></div>${x.warn ? `<p class="fw">${x.warn}</p>` : ''}</section>`;
    const group = x.groups.find(g => g.id === run.group), N = TB?.norms[run.group], hitN = N && r.done ? S.row(N, r.total) : null;
    const norms = N ? `<table class="t norms"><caption>${T('المجموع والمئين والشدة', 'Total, percentile and severity')} · ${T(group.ar, group.en)}</caption><tr><th>${T('المجموع', 'Total')}</th><th>${T('المئين', 'Percentile')}</th><th>${T('الشدة', 'Severity')}</th></tr>${N.map((q, i) => `<tr class="${hitN === q ? 'hit' : ''}"><td>${ltr(N[i + 1] ? `${q[0]}–${N[i + 1][0] - 1}` : `${q[0]}+`)}</td><td>${ltr(q[1])}</td><td>${T(...x.charts.SEV[q[2]])}</td></tr>`).join('')}</table>` : '';
    const page2 = `<section class="pg">${head(2, T('الشدة والتقدّم', 'Severity and progress'))}<div class="two">${norms}<div>${x.parts}</div></div>${x.sev}${x.pcts}${x.trend}</section>`;
    const samples = x.defs.map((d, i) => { const s = r.samples[d.id]; return `<div class="cmp"><h3>${T('العينة', 'Sample')} ${i + 1} · ${T(d.ar, d.en)}${d.optional ? ` <small>${T('اختيارية', 'optional')}</small>` : ''}</h3><div class="eq"><span class="fr"><b>${s ? s.st : ''}</b><u>${s ? s.syl : ''}</u></span><span class="frl"><i>${T('مرات التأتأة', 'Stuttering events')}</i><i>${T('عدد المقاطع', 'Number of syllables')}</i></span><span>× 100 =</span><strong>${s ? pc(s.pct) : ''}</strong><span>${pct}</span></div></div>`; }).join('');
    const all = x.defs.map(d => r.samples[d.id]?.pct), have = all.filter(v => v != null), avg = have.length ? have.reduce((a, b) => a + b, 0) / have.length : null;
    const page3 = `<section class="pg">${head(3, T('حساب نسبة التأتأة', 'Frequency computations'))}${samples}
        <div class="avg" dir="ltr">${all.map((v, i) => `${i ? '<em>+</em>' : ''}<span><small>${T('عينة', 'Sample')} ${i + 1}</small><b>${pc(v)}</b></span>`).join('')}<em>÷ ${have.length || ''} =</em><span class="mean"><small>${T('متوسط', 'Average')} ${pct}</small><b>${pc(avg)}</b></span></div>
        <h2>${T('طبيعية الكلام', 'Speech naturalness')}</h2><div class="nat"><span>${T('طبيعي جداً', 'Very natural')}</span>${dots(1, 9, run.phys?.natural)}<span>${T('غير طبيعي أبداً', 'Very unnatural')}</span></div>
        ${x.kinds}${x.words}${run.notes ? `<h2>${T('ملاحظات', 'Notes')}</h2><p class="nt">${esc(run.notes)}</p>` : ''}
        <p class="src" dir="ltr">Scored after: Riley, G. D. (2009). Stuttering Severity Instrument (4th ed.). PRO-ED. This is the therapist's own report, not the publisher's record form.</p></section>`;
    return `<div class="sf" dir="${x.lang === 'ar' ? 'rtl' : 'ltr'}" lang="${x.lang}">${page1}${page2}${page3}</div>`;
};
