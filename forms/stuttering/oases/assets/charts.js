/* OASES graphs, the same on screen and in the PDF: 1 (least impact) to 5 (most). Numbers are always written out. */
window.OASESCharts = x => {
    'use strict';
    const { T, esc } = x;
    const RATING = [['خفيف', 'Mild'], ['خفيف إلى متوسط', 'Mild-moderate'], ['متوسط', 'Moderate'], ['متوسط إلى شديد', 'Moderate-severe'], ['شديد', 'Severe']];
    const SECTIONS = [['معلومات عامة', 'General information'], ['ردود الفعل', 'Reactions to stuttering'], ['التواصل اليومي', 'Daily communication'], ['جودة الحياة', 'Quality of life']];
    const COLOR = ['#3e7fb0', '#b04a34', '#8a5a0c', '#6d4fc2'], TOTAL = '#22445a', B = window.OASESScore.BANDS;
    const f2 = v => v == null ? '—' : v.toFixed(2), ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`, pos = v => (v - 1) / 4 * 100;
    const figure = (title, note, body) => `<figure class="chart"><figcaption>${title}${note ? ` <small>${note}</small>` : ''}</figcaption>${body}</figure>`;
    function scale(v, prev) {
        if (v == null) return '';
        const zones = RATING.map((r, i) => { const end = B[i + 1] ?? 5; return `<span class="z z${i}" style="inline-size:${pos(end) - pos(B[i])}%"><b>${T(...r)}</b><small>${ltr(`${f2(B[i])}–${i < 4 ? f2(end - .01) : '5.00'}`)}</small></span>`; }).join('');
        const same = prev != null && Math.abs(pos(prev) - pos(v)) < 12;
        return figure(T('التأثير العام', 'Overall impact'), prev != null ? T('العلامة الرمادية: الزيارة السابقة', 'Grey mark: last visit') : '', `<div class="sev"><div class="sev-marks${same ? ' two' : ''}">${prev != null ? `<i class="was${same ? ' low' : ''}" style="inset-inline-start:${pos(prev)}%"><b>${f2(prev)}</b></i>` : ''}<i style="inset-inline-start:${pos(v)}%"><b>${f2(v)}</b></i></div><div class="sev-bar">${zones}</div></div>`);
    }
    function sections(r, prev) {
        return figure(T('التأثير حسب القسم', 'Impact by section'), [T('من 1 إلى 5، الأقل أفضل', '1 to 5, lower is better'), prev ? T('الشريط الرمادي: الزيارة السابقة', 'Grey bar: last visit') : ''].filter(Boolean).join(' · '), `<div class="bars secs">${r.sections.map((s, i) => `<div class="b" style="--c:${COLOR[i]}"><span>${T(...SECTIONS[i])}</span><div class="track"><i style="inline-size:${s.score == null ? 0 : Math.max(1.5, pos(s.score))}%"></i>${prev?.sections[i] != null ? `<u style="inline-size:${Math.max(1.5, pos(prev.sections[i]))}%"></u>` : ''}</div><b>${ltr(f2(s.score))}<small>${s.band == null ? '' : T(...RATING[s.band])}${prev?.sections[i] != null ? ` · ${T('كانت', 'was')} ${ltr(f2(prev.sections[i]))}` : ''}</small></b></div>`).join('')}</div>`);
    }
    // How often each answer 1–5 was given.
    function spread(counts) {
        const most = Math.max(...counts); if (!most) return '';
        return figure(T('توزيع الإجابات', 'Answers given'), T('5 = أكبر تأثير سلبي', '5 = most negative impact'), `<div class="bars short">${counts.map((n, i) => `<div class="b" style="--c:${['#5aa593', '#93a84a', '#c08a1e', '#c8683f', '#8f2d1d'][i]}"><span>${i + 1}</span><div class="track"><i style="inline-size:${n / most * 100}%"></i></div><b>${n}</b></div>`).join('')}</div>`);
    }
    function trend(visits) {
        if (visits.length < 2) return '';
        const small = innerWidth < 600, W = small ? 360 : 640, H = small ? 250 : 230, L = 36, R = 34, TOP = 14, M = 32, px = i => L + i * (W - L - R) / (visits.length - 1), py = v => TOP + (5 - v) * (H - TOP - M) / 4, every = Math.ceil(visits.length / (small ? 3 : 7));
        const lines = [[T('التأثير العام', 'Overall impact'), TOTAL, v => v.score], ...SECTIONS.map((s, i) => [T(...s), COLOR[i], v => v.sections[i]])];
        const grid = [1, 2, 3, 4, 5].map(v => `<line x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}"/><text x="${L - 8}" y="${py(v) + 4}" text-anchor="end">${v}</text>`).join('');
        const dates = visits.map((v, i) => i % every && i < visits.length - 1 ? '' : `<text x="${px(i)}" y="${H - 8}" text-anchor="middle">${esc(v.date.slice(2))}</text>`).join('');
        const draw = lines.map(([, c, get], n) => { const p = visits.map((v, i) => [i, get(v)]).filter(q => q[1] != null); return `<g style="--c:${c}" class="${n ? '' : 'total'}"><polyline points="${p.map(q => `${px(q[0])},${py(q[1])}`).join(' ')}"/>${p.map(q => `<circle cx="${px(q[0])}" cy="${py(q[1])}" r="${n ? 3.5 : 5}"/>`).join('')}</g>`; }).reverse().join('');
        const title = T('التأثير عبر الزيارات', 'Impact across visits'), last = visits[visits.length - 1];
        return figure(title, T('الأقل أفضل', 'Lower is better'), `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}" dir="ltr">${grid}${dates}${draw}</svg><ul class="legend">${lines.map(([name, c, get]) => `<li style="--c:${c}"><span></span>${name} <b>${f2(get(last))}</b></li>`).join('')}</ul><table class="hide"><caption>${title}</caption><tr><th></th>${visits.map(v => `<th>${esc(v.date)}</th>`).join('')}</tr>${lines.map(([name, , get]) => `<tr><th>${name}</th>${visits.map(v => `<td>${f2(get(v))}</td>`).join('')}</tr>`).join('')}</table>`);
    }
    return { RATING, SECTIONS, COLOR, f2, ltr, scale, sections, spread, trend };
};
