/* SSI-4 graphs, the same on screen and in the PDF. Every one has its numbers written out, never colour alone.
   `x` = { T(ar, en), esc, dir }. */
window.SSICharts = x => {
    'use strict';
    const { T, esc } = x, n1 = v => v == null ? '—' : (Math.round(v * 10) / 10).toString(), ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
    const SEV = [['خفيفة جداً', 'Very mild'], ['خفيفة', 'Mild'], ['متوسطة', 'Moderate'], ['شديدة', 'Severe'], ['شديدة جداً', 'Very severe']], COLOR = { total: '#22445a', freq: '#b04a34', dur: '#8a5a0c', phys: '#3e7fb0' };
    const figure = (title, note, body) => `<figure class="chart"><figcaption>${title}${note ? ` <small>${note}</small>` : ''}</figcaption>${body}</figure>`;
    // Where the total falls on the age group's severity bands; the last visit is the grey mark.
    function severity(total, prev, norms) {
        if (!norms || total == null) return '';
        const from = SEV.map((_, i) => norms.find(r => r[2] === i)[0]), end = Math.max(from[4] + 8, total + 2), start = Math.min(from[0], total, prev ?? 99);
        const pos = v => Math.max(0, Math.min(100, (v - start) / (end - start) * 100)), edge = i => i === 0 ? start : from[i];
        const zones = SEV.map((s, i) => { const a = edge(i), b = i < 4 ? from[i + 1] : end; return `<span class="z z${i}" style="inline-size:${pos(b) - pos(a)}%"><b>${T(...s)}</b><small>${ltr(i < 4 ? `${from[i]}–${from[i + 1] - 1}` : `${from[4]}+`)}</small></span>`; }).join('');
        const same = prev != null && Math.abs(pos(prev) - pos(total)) < 9;
        return figure(T('الشدة', 'Severity'), prev != null ? T('العلامة الرمادية: الزيارة السابقة', 'Grey mark: last visit') : '', `<div class="sev"><div class="sev-marks${same ? ' two' : ''}">${prev != null ? `<i class="was${same ? ' low' : ''}" style="inset-inline-start:${pos(prev)}%"><b>${prev}</b></i>` : ''}<i style="inset-inline-start:${pos(total)}%"><b>${total}</b></i></div><div class="sev-bar">${zones}</div></div>`);
    }
    // rows: [name, value, max, previous, text, colour]
    function bars(title, rows, hasPrev, note = '') {
        return figure(title, [note, hasPrev ? T('الشريط الرمادي: الزيارة السابقة', 'Grey bar: last visit') : ''].filter(Boolean).join(' · '), `<div class="bars">${rows.map(([name, v, max, prev, text, color]) => `<div class="b" style="--c:${color}"><span>${esc(name)}</span><div class="track"><i style="inline-size:${Math.min(100, (v || 0) / max * 100)}%"></i>${prev != null ? `<u style="inline-size:${Math.min(100, prev / max * 100)}%"></u>` : ''}</div><b>${ltr(text)}${prev != null ? `<small>${T('كانت', 'was')} ${ltr(n1(prev))}</small>` : ''}</b></div>`).join('')}</div>`);
    }
    // Total and its three parts over the visits.
    function trend(visits) {
        if (visits.length < 2) return '';
        const small = innerWidth < 600, W = small ? 360 : 640, H = small ? 250 : 230, L = 36, R = 34, TOP = 14, B = 32, px = i => L + i * (W - L - R) / (visits.length - 1), py = v => TOP + (56 - v) * (H - TOP - B) / 56, every = Math.ceil(visits.length / (small ? 3 : 7));
        const lines = [['total', T('المجموع', 'Total')], ['freq', T('التكرار', 'Frequency')], ['dur', T('المدة', 'Duration')], ['phys', T('المظاهر المصاحبة', 'Physical signs')]];
        const grid = [0, 14, 28, 42, 56].map(v => `<line x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}"/><text x="${L - 8}" y="${py(v) + 4}" text-anchor="end">${v}</text>`).join('');
        const dates = visits.map((v, i) => i % every && i < visits.length - 1 ? '' : `<text x="${px(i)}" y="${H - 8}" text-anchor="middle">${esc(v.date.slice(2))}</text>`).join('');
        const draw = lines.map(([k], n) => { const p = visits.map((v, i) => [i, v[k]]).filter(q => q[1] != null); return `<g style="--c:${COLOR[k]}" class="${k}"><polyline points="${p.map(q => `${px(q[0])},${py(q[1])}`).join(' ')}"/>${p.map(q => `<circle cx="${px(q[0])}" cy="${py(q[1])}" r="${n ? 3.5 : 5}"/>`).join('')}</g>`; }).join('');
        const last = visits[visits.length - 1], table = `<table class="hide"><caption>${T('الدرجات عبر الزيارات', 'Scores across visits')}</caption><tr><th></th>${visits.map(v => `<th>${esc(v.date)}</th>`).join('')}</tr>${lines.map(([k, name]) => `<tr><th>${name}</th>${visits.map(v => `<td>${v[k] ?? '—'}</td>`).join('')}</tr>`).join('')}</table>`;
        return figure(T('الدرجات عبر الزيارات', 'Scores across visits'), T('الأقل أفضل', 'Lower is better'), `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('الدرجات عبر الزيارات', 'Scores across visits')}" dir="ltr">${grid}${dates}${draw}</svg><ul class="legend">${lines.map(([k, name]) => `<li style="--c:${COLOR[k]}"><span></span>${name} <b>${last[k] ?? '—'}</b></li>`).join('')}</ul>${table}`);
    }
    return { SEV, COLOR, severity, bars, trend };
};
