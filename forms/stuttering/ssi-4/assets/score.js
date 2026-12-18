/* SSI-4 scoring, with no screen code. SSIScore.sample(s) → one sample; SSIScore.total(run) → the whole assessment.
   %SS is rounded to a whole number before the table (any stuttering counts as at least 1%). Nonreaders: the mean %SS of the
   speaking samples. Readers: the reading %SS and the mean speaking %SS each get their own score, then added
   (as in the published plan of trial NCT04492956, p. 26; averaging two speaking samples is our own choice). Duration: the mean of the
   three longest timed events over all samples, to 0.1 s. Without tables.local.js the therapist types the scores (run.hand). */
(() => {
    'use strict';
    const MAX = { freq: 18, dur: 18, phys: 20, total: 56 }, PHYS = ['sounds', 'face', 'head', 'limbs'];
    const inside = (s, i) => s.last == null || i == null || i <= s.last;
    const counted = s => (s.events || []).filter(e => e.ok !== false && inside(s, e.i));
    const mean = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
    const longest = events => events.map(e => e.ms).filter(Boolean).sort((a, b) => b - a).slice(0, 3);
    const row = (table, value) => table.filter(r => value >= r[0]).pop() || null;
    // %SS as a whole number for the tables; any stuttering counts as at least 1%.
    const whole = v => v === 0 ? 0 : Math.max(1, Math.round(v));
    function sample(s) {
        if (!s || !(s.words || s.syl)) return null;
        const syl = s.words ? s.words.reduce((n, w, i) => n + (inside(s, i) ? w.n : 0), 0) : s.syl, ev = counted(s), top = longest(ev);
        return { syl, st: ev.length, pct: syl ? ev.length / syl * 100 : null, top, mean: top.length ? mean(top) / 1000 : null, events: ev };
    }
    function total(run, T = window.SSI_TABLES) {
        const all = ['s1', 's2', 's3'].map(id => [id, sample(run.samples[id])]).filter(x => x[1]?.pct != null), by = Object.fromEntries(all), reader = run.reader === 'yes';
        const talk = all.filter(([id]) => !(reader && id === 's1')).map(x => x[1].pct), out = { samples: by, read: reader ? by.s1?.pct ?? null : null, talk: mean(talk), hand: !T, kinds: {} };
        const events = all.flatMap(x => x[1].events), top = longest(events);
        events.forEach(e => { out.kinds[e.kind] = (out.kinds[e.kind] || 0) + 1; });
        out.missing = [...(by.s1 ? [] : ['s1']), ...(by.s2 ? [] : ['s2']), ...(PHYS.every(k => run.phys?.[k] != null) ? [] : ['phys'])];
        out.pending = ['s1', 's2', 's3'].reduce((n, id) => n + (run.samples[id]?.events || []).filter(e => e.ok == null).length, 0);
        out.top = top; out.mean = top.length ? Math.round(mean(top) / 100) / 10 : null; out.events = events.length;
        const at = (table, v) => v == null ? null : v === 0 ? 0 : row(table, whole(v))?.[1] ?? 0, hand = run.hand || {};
        if (T) {
            out.freq = reader ? (out.read == null || out.talk == null ? null : at(T.read, out.read) + at(T.talk, out.talk)) : at(T.nonreader, out.talk);
            // No stuttering: 0. Stuttering with no timed event: all were brief, so the lowest step.
            out.dur = !all.length ? null : !events.length ? 0 : row(T.duration, out.mean ?? 0)[1];
        } else { out.freq = hand.freq ?? null; out.dur = hand.dur ?? null; }
        out.phys = out.missing.includes('phys') ? null : PHYS.reduce((n, k) => n + run.phys[k], 0);
        out.done = !out.missing.length && out.freq != null && out.dur != null;
        out.total = out.done ? out.freq + out.dur + out.phys : null;
        const norm = T && out.done ? row(T.norms[run.group], out.total) : null;
        // Totals under the first row of the table have no percentile.
        out.percentile = T ? norm?.[1] ?? null : hand.percentile || null; out.severity = T ? norm?.[2] ?? null : hand.severity ?? null; out.below = !!T && out.done && !norm;
        return out;
    }
    window.SSIScore = { MAX, PHYS, row, whole, sample, total, counted };
})();
