/* «أنا وكلامي» graphs, the same on screen and in the PDF: 0 (no impact) to 100. No severity bands: the questionnaire has no norms. */
window.MySpeechCharts = x => {
    'use strict';
    const { T, esc } = x, A = window.MY_SPEECH.areas, COLOR = ['#3e7fb0', '#b04a34', '#8a5a0c', '#6d4fc2'], TOTAL = '#22445a';
    const n0 = v => v == null ? '—' : String(v), ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
    const figure = (title, note, body) => `<figure class="chart"><figcaption>${title}${note ? ` <small>${note}</small>` : ''}</figcaption>${body}</figure>`;
    function areas(r, prev) {
        const rows = [[T('المؤشر العام', 'Overall index'), TOTAL, r.score, prev?.score], ...A.map((a, i) => [T(...a), COLOR[i], r.areas[i].score, prev?.areas[i]])];
        return figure(T('الأثر حسب المجال', 'Impact by area'), [T('من 0 إلى 100، الأقل أفضل', '0 to 100, lower is better'), prev ? T('الشريط الرمادي: الزيارة السابقة', 'Grey bar: last visit') : ''].filter(Boolean).join(' · '), `<div class="bars my">${rows.map(([name, c, v, was]) => `<div class="b" style="--c:${c}"><span>${name}</span><div class="track"><i style="inline-size:${v == null ? 0 : Math.max(1, v)}%"></i>${was != null ? `<u style="inline-size:${Math.max(1, was)}%"></u>` : ''}</div><b>${n0(v)}${was != null ? `<small>${T('كانت', 'was')} ${was}</small>` : ''}</b></div>`).join('')}</div>`);
    }
    function trend(visits) {
        if (visits.length < 2) return '';
        const small = innerWidth < 600, W = small ? 360 : 640, H = small ? 250 : 230, L = 40, R = 34, TOP = 14, M = 32, px = i => L + i * (W - L - R) / (visits.length - 1), py = v => TOP + (100 - v) * (H - TOP - M) / 100, every = Math.ceil(visits.length / (small ? 3 : 7));
        const lines = [[T('المؤشر العام', 'Overall index'), TOTAL, v => v.score], ...A.map((a, i) => [T(...a), COLOR[i], v => v.areas[i]])];
        const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}"/><text x="${L - 8}" y="${py(v) + 4}" text-anchor="end">${v}</text>`).join('');
        const dates = visits.map((v, i) => i % every && i < visits.length - 1 ? '' : `<text x="${px(i)}" y="${H - 8}" text-anchor="middle">${esc(v.date.slice(2))}</text>`).join('');
        const draw = lines.map(([, c, get], n) => { const p = visits.map((v, i) => [i, get(v)]).filter(q => q[1] != null); return `<g style="--c:${c}" class="${n ? '' : 'total'}"><polyline points="${p.map(q => `${px(q[0])},${py(q[1])}`).join(' ')}"/>${p.map(q => `<circle cx="${px(q[0])}" cy="${py(q[1])}" r="${n ? 3.5 : 5}"/>`).join('')}</g>`; }).reverse().join('');
        const title = T('الأثر عبر الزيارات', 'Impact across visits'), last = visits[visits.length - 1];
        return figure(title, T('الأقل أفضل', 'Lower is better'), `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}" dir="ltr">${grid}${dates}${draw}</svg><ul class="legend">${lines.map(([name, c, get]) => `<li style="--c:${c}"><span></span>${name} <b>${n0(get(last))}</b></li>`).join('')}</ul><table class="hide"><caption>${title}</caption><tr><th></th>${visits.map(v => `<th>${esc(v.date)}</th>`).join('')}</tr>${lines.map(([name, , get]) => `<tr><th>${name}</th>${visits.map(v => `<td>${n0(get(v))}</td>`).join('')}</tr>`).join('')}</table>`);
    }
    return { A, ltr, areas, trend };
};
