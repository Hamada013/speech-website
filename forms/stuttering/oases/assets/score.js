/* OASES arithmetic. Section impact score = points ÷ items completed (1.00–5.00); overall = all points ÷ all items completed.
   Bands: Yaruss & Quesal (2016), as printed on the response forms. Items per section: Jansson-Verkasalo, Laiho & Yaruss (2021), tables 6–8.
   A section counts only when at least half its items are answered: Yaruss & Quesal (2006), p. 102. The questions themselves are not here. */
window.OASESScore = (() => {
    'use strict';
    const FORMS = { S: [15, 20, 15, 10], T: [15, 25, 20, 20], A: [20, 30, 25, 25] };
    // The adult form restarts its numbering in lettered parts (Yaruss & Quesal, 2006, Appendix A).
    const PARTS = { A: [[5, 5, 10], [10, 10, 10], [10, 5, 5, 5], [3, 4, 5, 5, 8]] };
    const BANDS = [1, 1.5, 2.25, 3, 3.75];
    const band = v => v == null ? null : BANDS.reduce((k, from, i) => v >= from ? i : k, 0);
    const ratio = (points, items) => Math.round(points * 100 / items) / 100;
    function label(form, section, i) {
        const parts = PARTS[form]?.[section]; if (!parts) return String(i + 1);
        let p = 0; while (i >= parts[p]) i -= parts[p++];
        return 'ABCDE'[p] + (i + 1);
    }
    // run: { form, mode: 'items'|'totals', answers: [[1–5 | 0 = does not apply | null]], totals: [{ points, items }] }
    function total(run) {
        const sizes = FORMS[run.form], sections = sizes.map((size, s) => {
            const list = run.answers?.[s] || [], given = list.filter(v => v >= 1), t = run.totals?.[s] || {}, hand = run.mode === 'totals';
            const points = hand ? t.points ?? null : given.reduce((a, b) => a + b, 0), items = hand ? t.items ?? null : given.length;
            const bad = hand && points != null && items != null && (items < 1 || items > size || points < items || points > items * 5);
            const few = !bad && (items || 0) * 2 < size, left = hand ? 0 : size - list.filter(v => v != null).length;
            const score = points == null || items == null || bad || few ? null : ratio(points, items);
            return { size, points, items, bad, few, left, score, band: band(score), same: !hand && given.length > 5 && given.every(v => v === given[0]) };
        });
        const done = sections.every(s => s.score != null), sum = k => sections.reduce((a, s) => a + s[k], 0);
        const points = done ? sum('points') : null, items = done ? sum('items') : null, score = done ? ratio(points, items) : null;
        return { sections, done, points, items, score, band: band(score), left: sum('left') };
    }
    return { FORMS, BANDS, band, label, total };
})();
