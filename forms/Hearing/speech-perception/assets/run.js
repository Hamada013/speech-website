/* Speech perception test: the test run.
   Picture tests (pattern, word pictures, sound-alike, picture sentences) start with a short picture intro:
   a drawn hand moves over each picture while the therapist names it. Then each try shows 3 or 4 big pictures;
   the therapist says the target live (it shows small in the therapist strip) and the child taps a picture.
   The child sees no right/wrong. Tries can be undone or marked not scored (not attending, refused, device).
   Ling: the six pictures stay on screen; each sound twice plus two silent tries. The child taps the picture,
   or the therapist marks heard only / said it back / not heard.
   Repeat tests: the therapist holds the device. Words: right / wrong. One-syllable words: tap any wrong sound.
   Sentences: every key word starts right; tap the ones the child missed. Noise tests play soft steady noise.
   Questions: one question per screen, the therapist taps the parent's (or adult's) answer, 0 to 4.
   The run is saved in the browser after every tap, so «متابعة اختبار» can carry on. Results: assets/results.js. */
(() => {
    'use strict';
    const D = window.SP_DATA, KEY = 'speech-perception-run';
    const $ = s => document.querySelector(s);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const ui = () => document.documentElement.lang === 'en' ? 'en' : 'ar';
    const tr = (ar, en) => ui() === 'ar' ? ar : en;
    const name = item => item[ui()] ?? item.ar;
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { /* private mode */ } };
    const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const PICTURE_TESTS = ['pattern', 'wordPics', 'soundAlike', 'picSentences'];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let run = null, handTimer = null;

    // ---- Tries ----
    const item = ([word, img]) => ({ word, img });
    function makeTrials(test, lang) {
        const sets = D.pictures[test][lang].map(set => set.map(item));
        if (test === 'pattern') {
            // 9 tries: three of each length; the other two pictures are one of each other length.
            const trials = [];
            for (let k = 0; k < 3; k++) sets.forEach((set, len) => {
                const others = sets.filter((_, i) => i !== len).map(s => shuffle(s)[0]);
                trials.push({ target: set[k].word, cards: shuffle([set[k], ...others]) });
            });
            return shuffle(trials);
        }
        // Every word or sentence once as the target, among the pictures of its own set.
        return shuffle(sets.flatMap(set => set.map(target => ({ target: target.word, cards: shuffle(set) }))));
    }
    const lingCards = lang => D.ling[lang].map(([id, sound, img]) => ({ id, word: sound, img }));
    function lingTrials(lang) {
        const cards = lingCards(lang);
        const tries = shuffle([...cards, ...cards].map(c => ({ target: c.word, id: c.id })).concat([{ silent: true }, { silent: true }]));
        // Never start with a silent try.
        if (tries[0].silent) tries.push(tries.shift());
        return tries;
    }
    const listOf = test => { const l = D.lists[test]; return typeof l === 'string' ? D.lists[l] : l; };
    function repeatTrials(test, lang, list) {
        const items = listOf(test)[lang][list];
        if (test === 'cnc') return items.map(([word, sounds]) => ({ target: word, sounds, wrong: [] }));
        if (/Sentences|Noise/.test(test)) return items.map(sentence => {
            const kid = sentence.includes('*');
            const words = sentence.replace(/[.,?،؟]/g, ' ').split(/\s+/).filter(Boolean)
                .map(w => ({ w: w.replace(/\*/g, ''), key: !kid || /\*/.test(w) }));
            return { target: sentence.replace(/\*/g, ''), words, wrong: [] };
        });
        return items.map(word => ({ target: word }));
    }
    const kind = test => test === 'ling' ? 'ling' : PICTURE_TESTS.includes(test) ? 'pictures' : D.tests[test].mode === 'questions' ? 'questions'
        : D.tests[test].mode === 'repeat' ? (test === 'cnc' ? 'sounds' : /Sentences|Noise/.test(test) ? 'sentence' : 'word') : 'soon';
    function introPages(test, lang) {
        if (test === 'ling') return [lingCards(lang)];
        // Pattern and word pictures share one set of 12 pictures: shown in pages of 4.
        return D.pictures[test][lang].map(set => set.map(item));
    }

    // ---- Start / resume ----
    function start(setup) {
        run = {
            started: new Date().toISOString(), case: setup.case, session: setup.session, ear: setup.ear, device: setup.device,
            lang: setup.lang, group: setup.group, errors: setup.errors, t: 0, results: {},
            // Tests run in the order the setup screen lists them, not the order they were ticked.
            tests: (order => [...setup.tests].sort((a, b) => order.indexOf(a) - order.indexOf(b)))((D.groups.find(g => g.id === setup.group)?.tests || []).map(([id]) => id))
        };
        openTest(); save(); location.hash = 'run';
    }
    function resume() {
        run = load();
        if (!run) { alert(tr('لا يوجد اختبار لم يكتمل.', 'There is no unfinished test.')); return; }
        run.noiseOn = false; location.hash = 'run'; render();
    }
    function openTest() {
        const test = run.tests[run.t];
        if (!test) { run.stage = 'done'; return; }
        const k = kind(test);
        // A noise test starts on the list its quiet test did not use, so the child never hears the same sentences twice.
        const quiet = typeof D.lists[test] === 'string' ? run.results[D.lists[test]] : null;
        const list = quiet ? 1 - quiet.list : 0;
        const r = run.results[test] ||= { list, i: 0, trials: k === 'pictures' ? makeTrials(test, run.lang) : k === 'ling' ? lingTrials(run.lang)
            : k === 'questions' ? D.questions[test][run.lang].map(q => ({ target: q })) : k === 'soon' ? [] : repeatTrials(test, run.lang, list) };
        run.stage = k === 'soon' ? 'soon' : (k === 'pictures' || k === 'ling') && !r.i ? 'intro' : 'test';
        run.page = 0;
    }
    function nextTest() { noise(false); run.t++; openTest(); save(); render(); }

    // ---- Screens ----
    const close = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
    const undoIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/></svg>`;
    const eyeIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>`;
    const HAND = `<svg class="hand" viewBox="0 0 64 80" aria-hidden="true"><g stroke="#22445a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path fill="#ffd9b8" d="M22 40V10a5 5 0 0 1 10 0v24-4a5 5 0 0 1 10 0v5-2a5 5 0 0 1 10 0v5a5 5 0 0 1 10 0v16c0 12-8 20-20 20h-4c-8 0-12-4-16-10L6 52c-2-3-1-7 2-8 3-1 6 0 8 3l6 5z"/><path fill="none" d="M32 34v10M42 35v10M52 38v8"/></g></svg>`;

    function card(c, i, opts = {}) {
        const pic = c.img ? `<img src="pictures/${c.img}.webp" alt="" draggable="false">` : `<span class="missing">${esc(c.word)}<small>${tr('صورة ناقصة', 'Picture missing')}</small></span>`;
        return `<button type="button" class="pic${c.img ? '' : ' none'}" data-i="${i}" aria-label="${esc(c.word)}"${opts.disabled ? ' tabindex="-1"' : ''}>${pic}</button>`;
    }
    function strip(test, extra = '') {
        return `<div class="strip">
            <button type="button" class="tool" data-act="exit" aria-label="${tr('إيقاف وحفظ', 'Stop and save')}" title="${tr('إيقاف وحفظ', 'Stop and save')}">${close}</button>
            <span class="what"><b>${esc(name(D.tests[test]))}</b><small>${esc(run.case?.name || '')}</small></span>
            ${extra}
        </div>`;
    }

    function render() {
        clearInterval(handTimer);
        const box = $('.run'); if (!box || !run) return;
        if (run.stage === 'done') return window.SPResults.render(box);
        const test = run.tests[run.t];
        if (run.stage === 'intro') return renderIntro(box, test);
        if (run.stage === 'test') { const k = kind(test); return k === 'ling' ? renderLing(box, test) : k === 'pictures' ? renderTrial(box, test) : k === 'questions' ? renderQuestions(box, test) : renderRepeat(box, test); }
        if (run.stage === 'end') return renderEnd(box, test);
        // Tests whose screens are not built yet.
        box.innerHTML = `${strip(test)}<div class="center"><p class="soon">${tr('شاشة هذا الاختبار قيد البناء.', 'This test screen is still being built.')}</p>
            <button type="button" class="big" data-act="skip">${tr('التالي', 'Next')}</button></div>`;
    }

    function renderIntro(box, test) {
        const pages = introPages(test, run.lang), page = pages[run.page] || pages[0];
        const last = run.page >= pages.length - 1;
        box.innerHTML = `${strip(test, `<span class="count">${tr('تعريف الصور', 'Meet the pictures')} ${run.page + 1} / ${pages.length}</span>`)}
            <p class="hint">${test === 'ling' ? tr('قل صوت كل صورة عندما تقف اليد عليها.', 'Say each picture\'s sound when the hand stops on it.') : tr('سمِّ كل صورة عندما تقف اليد عليها.', 'Name each picture when the hand stops on it.')}</p>
            <div class="stage n${page.length} intro">${page.map((c, i) => card(c, i, { disabled: true })).join('')}${HAND}</div>
            <div class="foot-row">
                <button type="button" class="chip" data-act="skip-intro">${tr('تخطي التعريف', 'Skip the intro')}</button>
                <button type="button" class="big" data-act="${last ? 'begin' : 'page'}">${last ? tr('ابدأ الاختبار', 'Start the test') : tr('الصور التالية', 'Next pictures')}</button>
            </div>`;
        moveHand(box);
    }
    function moveHand(box) {
        const hand = box.querySelector('.hand'), stage = box.querySelector('.stage'), cards = [...box.querySelectorAll('.pic')];
        if (!hand || !cards.length) return;
        let k = 0;
        const step = () => {
            const c = cards[k % cards.length], s = stage.getBoundingClientRect(), r = c.getBoundingClientRect();
            cards.forEach(x => x.classList.toggle('lit', x === c));
            // The fingertip (27, 5 of 64 × 80) lands a little below the card's centre.
            const w = hand.getBoundingClientRect().width;
            hand.style.transform = `translate(${r.left - s.left + r.width / 2 - w * 27 / 64}px, ${r.top - s.top + r.height * .55}px)`;
            hand.classList.remove('tap'); void hand.offsetWidth; hand.classList.add('tap');
            k++;
        };
        requestAnimationFrame(step);
        if (!reduced) handTimer = setInterval(step, 1800);
    }

    function renderTrial(box, test) {
        const r = run.results[test], trial = r.trials[r.i];
        if (!trial) { run.stage = 'end'; save(); return render(); }
        const hidden = run.hideTarget;
        box.innerHTML = `${strip(test, `
            <span class="count">${r.i + 1} / ${r.trials.length}</span>
            <button type="button" class="say${hidden ? ' off' : ''}" data-act="peek" aria-label="${tr('الكلمة المطلوبة', 'Target')}"><small>${tr('قل', 'Say')}</small><b>${hidden ? '••••' : esc(trial.target)}</b>${eyeIcon}</button>
            <button type="button" class="tool" data-act="undo" ${r.i ? '' : 'disabled'} aria-label="${tr('تراجع', 'Undo')}" title="${tr('تراجع', 'Undo')}">${undoIcon}</button>
            <button type="button" class="chip" data-act="no">${tr('لم يُجب', 'No answer')}</button>`)}
            <div class="stage n${trial.cards.length}">${trial.cards.map((c, i) => card(c, i)).join('')}</div>
            <div class="noans" hidden>${D.noAnswer.map(n => `<button type="button" class="chip" data-code="${n.id}">${esc(name(n))}</button>`).join('')}</div>`;
    }
    function answer(i) {
        const test = run.tests[run.t], r = run.results[test], trial = r.trials[r.i];
        const chosen = trial.cards[i];
        trial.choice = chosen.word; trial.ok = chosen.word === trial.target; delete trial.code;
        const el = $(`.run .pic[data-i="${i}"]`);
        el?.classList.add('chosen');
        r.i++; save();
        setTimeout(render, reduced ? 120 : 450);
    }
    function noAnswer(code) {
        const test = run.tests[run.t], r = run.results[test], trial = r.trials[r.i];
        trial.code = code; delete trial.choice; delete trial.ok;
        r.i++; save(); render();
    }
    function undo() {
        const test = run.tests[run.t], r = run.results[test];
        if (!r.i) return;
        r.i--; const trial = r.trials[r.i]; delete trial.choice; delete trial.ok; delete trial.code; delete trial.res; delete trial.a;
        if (trial.wrong) trial.wrong = [];
        save(); render();
    }

    // ---- Ling ----
    const LING_MARKS = [['det', 'سمع فقط', 'Heard only'], ['rep', 'كرّره صح', 'Said it back'], ['no', 'لم يسمع', 'Not heard']];
    function renderLing(box, test) {
        const r = run.results[test], trial = r.trials[r.i];
        if (!trial) { run.stage = 'end'; save(); return render(); }
        const cards = lingCards(run.lang), hidden = run.hideTarget;
        const say = trial.silent ? `<span class="say quiet"><b>${tr('بدون صوت', 'No sound')}</b><small>${tr('لا تقل شيئاً', 'Say nothing')}</small></span>`
            : `<button type="button" class="say${hidden ? ' off' : ''}" data-act="peek"><small>${tr('قل', 'Say')}</small><b>${hidden ? '••••' : esc(trial.target)}</b>${eyeIcon}</button>`;
        const marks = trial.silent ? [['quiet', 'لم يستجب', 'No response']] : LING_MARKS;
        box.innerHTML = `${strip(test, `<span class="count">${r.i + 1} / ${r.trials.length}</span>${say}
            <button type="button" class="tool" data-act="undo" ${r.i ? '' : 'disabled'} aria-label="${tr('تراجع', 'Undo')}" title="${tr('تراجع', 'Undo')}">${undoIcon}</button>`)}
            <div class="stage n6">${cards.map((c, i) => card(c, i)).join('')}</div>
            <div class="marks">${marks.map(([id, ar, en]) => `<button type="button" class="chip" data-mark="${id}">${tr(ar, en)}</button>`).join('')}</div>`;
    }
    function lingAnswer(i, mark) {
        const r = run.results.ling, trial = r.trials[r.i];
        if (mark) trial.res = mark;
        else { const c = lingCards(run.lang)[i]; trial.res = trial.silent ? 'false' : c.id === trial.id ? 'id' : 'wrong'; trial.choice = c.id; $(`.run .pic[data-i="${i}"]`)?.classList.add('chosen'); }
        r.i++; save();
        setTimeout(render, mark || reduced ? 60 : 450);
    }

    // ---- Repeat tests: the therapist scores what the child says back ----
    function renderRepeat(box, test) {
        const r = run.results[test], trial = r.trials[r.i], k = kind(test);
        if (!trial) { run.stage = 'end'; save(); return render(); }
        const lists = listOf(test)[run.lang].length;
        const listChips = r.i ? `<span class="count">${tr('قائمة', 'List')} ${r.list + 1}</span>` :
            `<span class="lists">${Array.from({ length: lists }, (_, n) => `<button type="button" class="chip${r.list === n ? ' on' : ''}" data-list="${n}">${tr('قائمة', 'List')} ${n + 1}</button>`).join('')}</span>`;
        const noisy = /Noise/.test(test);
        const noiseBtn = noisy ? `<button type="button" class="chip${run.noiseOn ? ' on' : ''}" data-act="noise">${run.noiseOn ? tr('إيقاف الضجيج', 'Stop noise') : tr('تشغيل الضجيج', 'Play noise')}</button>` : '';
        const errs = run.errors?.length ? `<p class="errs">${tr('تُحسب صحيحة', 'Counted right')}: ${run.errors.map(e => `<bdi>${esc(e.from)} ← ${esc(e.to)}</bdi>`).join(' · ')}</p>` : '';
        let body = '', actions = '';
        if (k === 'word') {
            body = `<p class="target">${esc(trial.target)}</p>`;
            actions = `<button type="button" class="judge no" data-judge="0">${tr('خطأ', 'Wrong')}</button><button type="button" class="judge yes" data-judge="1">${tr('صح', 'Right')}</button>`;
        } else if (k === 'sounds') {
            body = `<p class="target">${esc(trial.target)}</p><p class="tip">${tr('اضغط على الصوت الذي أخطأ فيه', 'Tap any sound the child got wrong')}</p>
                <div class="parts" dir="${run.lang === 'ar' ? 'rtl' : 'ltr'}">${trial.sounds.map((p, n) => `<button type="button" class="part${trial.wrong.includes(n) ? ' bad' : ''}" data-part="${n}" aria-pressed="${trial.wrong.includes(n)}">${esc(p)}</button>`).join('')}</div>`;
            actions = `<button type="button" class="judge yes" data-act="done">${trial.wrong.length ? tr('التالي', 'Next') : tr('كلها صح', 'All right')}</button>`;
        } else {
            body = `<p class="tip">${tr('اضغط على الكلمة التي لم يقلها', 'Tap any word the child missed')}</p>
                <div class="parts words" dir="${run.lang === 'ar' ? 'rtl' : 'ltr'}">${trial.words.map((w, n) => w.key
                    ? `<button type="button" class="part${trial.wrong.includes(n) ? ' bad' : ''}" data-part="${n}" aria-pressed="${trial.wrong.includes(n)}">${esc(w.w)}</button>`
                    : `<span class="plain">${esc(w.w)}</span>`).join('')}</div>`;
            actions = `<button type="button" class="judge yes" data-act="done">${trial.wrong.length ? tr('التالي', 'Next') : tr('كلها صح', 'All right')}</button>`;
        }
        box.innerHTML = `${strip(test, `${listChips}<span class="count">${r.i + 1} / ${r.trials.length}</span>${noiseBtn}
            <button type="button" class="tool" data-act="undo" ${r.i ? '' : 'disabled'} aria-label="${tr('تراجع', 'Undo')}" title="${tr('تراجع', 'Undo')}">${undoIcon}</button>
            <button type="button" class="chip" data-act="no">${tr('لم يُجب', 'No answer')}</button>`)}
            <div class="repeat">${body}${errs}</div>
            <div class="judges">${actions}</div>
            <div class="noans" hidden>${D.noAnswer.map(n => `<button type="button" class="chip" data-code="${n.id}">${esc(name(n))}</button>`).join('')}</div>`;
    }
    function judge(ok) {
        const test = run.tests[run.t], r = run.results[test], trial = r.trials[r.i];
        if (ok == null) ok = !trial.wrong.length;
        trial.ok = !!ok; delete trial.code; r.i++; save(); render();
    }
    function togglePart(n) {
        const trial = run.results[run.tests[run.t]].trials[run.results[run.tests[run.t]].i];
        trial.wrong = trial.wrong.includes(n) ? trial.wrong.filter(x => x !== n) : [...trial.wrong, n];
        save(); render();
    }
    function pickList(n) {
        const test = run.tests[run.t]; const r = run.results[test];
        if (r.i) return; r.list = n; r.trials = repeatTrials(test, run.lang, n); save(); render();
    }

    // Soft steady noise (pink-ish) from the device speaker, for the noise tests. Informal: the therapist sets the volume.
    let audio = null;
    function noise(on) {
        run && (run.noiseOn = on);
        if (!on) { audio?.src.stop(); audio?.ctx.close(); audio = null; return; }
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .05; }
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const gain = ctx.createGain(); gain.gain.value = .5; src.connect(gain).connect(ctx.destination); src.start();
        audio = { ctx, src };
    }

    // ---- Questions ----
    function renderQuestions(box, test) {
        const r = run.results[test], trial = r.trials[r.i];
        if (!trial) { run.stage = 'end'; save(); return render(); }
        const scale = D.questions[test].scale[run.lang];
        box.innerHTML = `${strip(test, `<span class="count">${r.i + 1} / ${r.trials.length}</span>
            <button type="button" class="tool" data-act="undo" ${r.i ? '' : 'disabled'} aria-label="${tr('السؤال السابق', 'Previous question')}" title="${tr('السؤال السابق', 'Previous question')}">${undoIcon}</button>`)}
            <div class="question"><p class="q" dir="${run.lang === 'ar' ? 'rtl' : 'ltr'}">${esc(trial.target)}</p></div>
            <div class="answers" dir="${run.lang === 'ar' ? 'rtl' : 'ltr'}">${scale.map((a, n) => `<button type="button" class="answer" data-answer="${n}"><b>${n}</b><span>${esc(a)}</span></button>`).join('')}</div>`;
    }
    function answerQuestion(n) {
        const test = run.tests[run.t], r = run.results[test];
        r.trials[r.i].a = n; r.i++; save(); render();
    }

    function score(test) {
        const trials = run.results[test]?.trials || [];
        if (test === 'ling') {
            const sounds = trials.filter(t => !t.silent && t.res), silent = trials.filter(t => t.silent && t.res);
            const heard = sounds.filter(t => t.res !== 'no').length, known = sounds.filter(t => t.res === 'id' || t.res === 'rep').length;
            return { ling: true, of: sounds.length, heard, known, pct: sounds.length ? Math.round(known / sounds.length * 100) : null,
                heardPct: sounds.length ? Math.round(heard / sounds.length * 100) : null, falseTaps: silent.filter(t => t.res === 'false').length };
        }
        const scored = trials.filter(t => 'ok' in t), right = scored.filter(t => t.ok).length;
        if (kind(test) === 'sounds') {
            const parts = scored.reduce((n, t) => n + t.sounds.length, 0), bad = scored.reduce((n, t) => n + t.wrong.length, 0);
            return { right, of: scored.length, pct: scored.length ? Math.round(right / scored.length * 100) : null, partsPct: parts ? Math.round((parts - bad) / parts * 100) : null, notScored: trials.filter(t => t.code).length };
        }
        if (kind(test) === 'sentence') {
            const keys = scored.reduce((n, t) => n + t.words.filter(w => w.key).length, 0), bad = scored.reduce((n, t) => n + t.wrong.length, 0);
            return { right: keys - bad, of: keys, pct: keys ? Math.round((keys - bad) / keys * 100) : null, words: true, notScored: trials.filter(t => t.code).length };
        }
        if (kind(test) === 'questions') {
            const done = trials.filter(t => t.a != null), sum = done.reduce((n, t) => n + t.a, 0);
            return { questions: true, sum, max: done.length * 4, of: done.length, pct: done.length ? Math.round(sum / (done.length * 4) * 100) : null };
        }
        if (kind(test) === 'word') return { right, of: scored.length, pct: scored.length ? Math.round(right / scored.length * 100) : null, notScored: trials.filter(t => t.code).length };
        const cards = trials[0]?.cards.length || 4;
        return { right, of: scored.length, pct: scored.length ? Math.round(right / scored.length * 100) : null, chance: Math.round(100 / cards), notScored: trials.filter(t => t.code).length };
    }
    function renderEnd(box, test) {
        const s = score(test);
        box.innerHTML = `${strip(test)}<div class="center">
            <div class="done-star" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg></div>
            <p class="end-line">${tr('أحسنت!', 'Well done!')}</p>
            <p class="end-score">${s.pct == null ? tr('لا توجد محاولات محسوبة', 'No scored tries')
                : s.ling ? `${tr('سمع', 'Heard')} ${s.heardPct}% · ${tr('ميّز', 'Knew')} ${s.pct}%` : s.questions ? `${s.sum} / ${s.max} · ${s.pct}%` : `${s.right} / ${s.of} · ${s.pct}%`}
            <small>${[s.chance ? `${tr('الصدفة', 'Chance')} ${s.chance}%` : '', s.partsPct != null ? `${tr('الأصوات', 'Sounds')} ${s.partsPct}%` : '', s.words ? tr('الكلمات المهمة', 'Key words') : '',
                s.ling && s.falseTaps ? `${tr('لمس بدون صوت', 'Tapped with no sound')}: ${s.falseTaps}` : '', s.notScored ? `${tr('غير محسوبة', 'Not scored')}: ${s.notScored}` : ''].filter(Boolean).join(' · ')}</small></p>
            <div class="foot-row"><button type="button" class="chip" data-act="redo">${tr('إعادة هذا الاختبار', 'Redo this test')}</button>
            <button type="button" class="big" data-act="next">${run.t < run.tests.length - 1 ? tr('الاختبار التالي', 'Next test') : tr('النتائج', 'Results')}</button></div></div>`;
    }
    // ---- Taps ----
    document.addEventListener('click', event => {
        const box = event.target.closest('.run'); if (!box || !run) return;
        const pic = event.target.closest('.pic');
        if (pic && run.stage === 'test' && !box.querySelector('.pic.chosen')) return run.tests[run.t] === 'ling' ? lingAnswer(Number(pic.dataset.i)) : answer(Number(pic.dataset.i));
        const t = event.target;
        if (t.closest('[data-answer]')) return answerQuestion(Number(t.closest('[data-answer]').dataset.answer));
        if (t.closest('[data-mark]')) return lingAnswer(null, t.closest('[data-mark]').dataset.mark);
        if (t.closest('[data-judge]')) return judge(t.closest('[data-judge]').dataset.judge === '1');
        if (t.closest('[data-part]')) return togglePart(Number(t.closest('[data-part]').dataset.part));
        if (t.closest('[data-list]')) return pickList(Number(t.closest('[data-list]').dataset.list));
        const code = event.target.closest('[data-code]')?.dataset.code;
        if (code) return noAnswer(code);
        switch (event.target.closest('[data-act]')?.dataset.act) {
            case 'exit': noise(false); save(); location.hash = ''; break;
            case 'noise': noise(!run.noiseOn); save(); render(); break;
            case 'done': judge(); break;
            case 'home': run = null; try { localStorage.removeItem(KEY); } catch { /* private mode */ } location.hash = ''; break;
            case 'page': run.page++; save(); render(); break;
            case 'skip-intro': case 'begin': run.stage = 'test'; save(); render(); break;
            case 'peek': run.hideTarget = !run.hideTarget; save(); render(); break;
            case 'undo': undo(); break;
            case 'no': box.querySelector('.noans').hidden = !box.querySelector('.noans').hidden; break;
            case 'redo': { const test = run.tests[run.t]; delete run.results[test]; openTest(); save(); render(); break; }
            case 'next': case 'skip': nextTest(); break;
        }
    });
    addEventListener('resize', () => { if (run?.stage === 'intro') render(); });

    window.SPRun = {
        start, resume, score, kind, save, tr, esc, name, lingCards,
        get run() { return run; },
        saved: () => !!load(),
        active: () => !!run,
        refresh: () => { if (run && location.hash === '#run') render(); }
    };
    document.addEventListener('DOMContentLoaded', () => { if (location.hash === '#run') { run = load(); if (run) { run.noiseOn = false; render(); } } });
})();
