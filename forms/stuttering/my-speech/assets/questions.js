/* «أنا وكلامي»: our own statements about living with stuttering, in the first person, about the last two weeks (children) or month. Written for this clinic;
   not taken from OASES or any published test, and it has no norms. `r` = a strength: scored the other way round.
   Keep the order: saved answers are read back by position. */
window.MY_SPEECH = {
    areas: [['مشاعري', 'My feelings'], ['ما أفعله', 'What I do'], ['المواقف', 'Situations'], ['حياتي وثقتي', 'My life and confidence']],
    scale: { 5: [['أبداً', 'Never'], ['نادراً', 'Rarely'], ['أحياناً', 'Sometimes'], ['كثيراً', 'Often'], ['دائماً', 'Always']], 3: [['لا', 'No'], ['أحياناً', 'Sometimes'], ['نعم، كثيراً', 'Yes, a lot']] },
    forms: {
        child: { ar: 'طفل 7–12', en: 'Child 7–12', scale: 3, when: ['في آخر أسبوعين', 'In the last two weeks'], items: [
            [['أخاف قبل أن أتكلم.', 'I feel scared before I talk.'], ['أزعل عندما تعلق الكلمة أو تتكرر.', 'I get upset when a word gets stuck or repeats.'], ['أفكر كثيراً في كلامي.', 'I think about my talking a lot.'], ['أحب أن أتكلم.', 'I like talking.', 'r']],
            [['أسكت حتى لا تعلق الكلمة.', 'I stay quiet so a word will not get stuck.'], ['أقول كلمة أسهل بدل الكلمة التي أريدها.', 'I say an easier word instead of the one I want.'], ['أضغط بقوة حتى تخرج الكلمة.', 'I push hard to get a word out.'], ['أكمل كلامي حتى لو علقت الكلمة.', 'I finish talking even if a word gets stuck.', 'r']],
            [['الجواب في الصف صعب عليّ.', 'Answering in class is hard for me.'], ['الكلام مع طفل لا أعرفه صعب عليّ.', 'Talking to a child I do not know is hard.'], ['الكلام صعب عليّ عندما يستعجلني أحد.', 'Talking is hard when someone rushes me.'], ['الكلام في البيت صعب عليّ.', 'Talking at home is hard for me.']],
            [['يضحك أطفال على كلامي.', 'Children laugh at how I talk.'], ['أترك اللعب مع غيري بسبب كلامي.', 'I stay out of games because of my talking.'], ['أطلب ما أريده بنفسي.', 'I ask for what I want myself.', 'r'], ['أحس أن ما أقوله مهم.', 'I feel that what I say matters.', 'r']]] },
        teen: { ar: 'يافع 13–17', en: 'Teen 13–17', scale: 5, when: ['في آخر شهر', 'In the last month'], items: [
            [['أتوتر قبل أن يأتي دوري في الكلام.', 'I get tense before my turn to speak.'], ['أعيد الموقف في رأسي بعد أن أتأتئ.', 'I replay the moment in my head after I stutter.'], ['أنزعج من نفسي عندما أتأتئ.', 'I get annoyed with myself when I stutter.'], ['أحس أن التأتأة تتحكم بي.', 'I feel that stuttering controls me.'], ['أتكلم براحة حتى لو تأتأت.', 'I talk comfortably even if I stutter.', 'r']],
            [['أبدّل الكلمة عندما أتوقع أن أتأتئ بها.', 'I swap a word when I expect to stutter on it.'], ['أختصر كلامي أكثر مما أريد.', 'I keep it shorter than I want to.'], ['أقول «لا أعرف» وأنا أعرف الجواب.', 'I say "I don\'t know" when I know the answer.'], ['أشد وجهي أو جسمي حتى تخرج الكلمة.', 'I tighten my face or body to get a word out.'], ['أكمل فكرتي حتى لو تأتأت.', 'I finish my idea even if I stutter.', 'r']],
            [['يصعب عليّ أن أقرأ بصوت عالٍ في الصف.', 'Reading aloud in class is hard for me.'], ['يصعب عليّ الكلام على الهاتف.', 'Talking on the phone is hard for me.'], ['يصعب عليّ أن أعرّف عن نفسي.', 'Introducing myself is hard for me.'], ['يصعب عليّ الكلام وسط مجموعة أصدقاء.', 'Talking in a group of friends is hard.'], ['يصعب عليّ الكلام مع أهلي.', 'Talking with my family is hard for me.']],
            [['أترك نشاطاً أحبه بسبب كلامي.', 'I give up an activity I like because of my speech.'], ['أسمع تعليقات مزعجة على كلامي.', 'I hear hurtful comments about my speech.'], ['أقلق على مستقبلي بسبب كلامي.', 'I worry about my future because of my speech.'], ['أقول رأيي حتى لو توقعت أن أتأتئ.', 'I give my opinion even if I expect to stutter.', 'r'], ['أعرف ما يساعدني عندما أتأتئ.', 'I know what helps me when I stutter.', 'r']]] },
        adult: { ar: 'بالغ 18+', en: 'Adult 18+', scale: 5, when: ['في آخر شهر', 'In the last month'], items: [
            [['أقلق من الكلام قبل الموقف بوقت طويل.', 'I worry about talking long before the moment comes.'], ['يبقى الموقف في بالي بعد أن أتأتئ.', 'The moment stays on my mind after I stutter.'], ['أقسو على نفسي عندما أتأتئ.', 'I am hard on myself when I stutter.'], ['أحس أن التأتأة تتحكم بي.', 'I feel that stuttering controls me.'], ['أتكلم براحة حتى لو تأتأت.', 'I talk comfortably even if I stutter.', 'r']],
            [['أبدّل الكلمة عندما أتوقع أن أتأتئ بها.', 'I swap a word when I expect to stutter on it.'], ['أختصر كلامي أكثر مما أريد.', 'I keep it shorter than I want to.'], ['أكتب رسالة بدل أن أتكلم، بسبب التأتأة.', 'I write a message instead of talking, because of stuttering.'], ['أشد وجهي أو جسمي حتى تخرج الكلمة.', 'I tighten my face or body to get a word out.'], ['أكمل فكرتي حتى لو تأتأت.', 'I finish my idea even if I stutter.', 'r']],
            [['يصعب عليّ أن أرد على رقم لا أعرفه.', 'Answering a call from an unknown number is hard.'], ['يصعب عليّ أن أقول اسمي عند التعارف.', 'Saying my name when I meet someone is hard.'], ['يصعب عليّ الكلام أمام مجموعة.', 'Talking in front of a group is hard.'], ['يصعب عليّ الكلام عندما يستعجلني أحد.', 'Talking is hard when someone rushes me.'], ['يصعب عليّ الكلام مع أهلي.', 'Talking with my family is hard for me.']],
            [['أعتذر عن مناسبة بسبب كلامي.', 'I turn down an occasion because of my speech.'], ['أتجنب أن أطلب شيئاً أحتاجه بسبب كلامي.', 'I avoid asking for something I need because of my speech.'], ['تزيد التأتأة تعبي في آخر اليوم.', 'Stuttering makes me more tired by the end of the day.'], ['أقول رأيي حتى لو توقعت أن أتأتئ.', 'I give my opinion even if I expect to stutter.', 'r'], ['أعرف ما يساعدني عندما أتأتئ.', 'I know what helps me when I stutter.', 'r']]] }
    }
};
/* answers[area][i] = button number from 0, -1 = does not apply, null = not answered. Every item becomes 0–4 (4 = most impact);
   an area is its mean as 0–100 and needs at least half its items; the overall index is the mean of all answered items. */
window.MySpeechScore = (() => {
    'use strict';
    const pct = list => Math.round(list.reduce((a, b) => a + b, 0) / list.length * 25);
    function total(run) {
        const form = window.MY_SPEECH.forms[run.form], step = 4 / (form.scale - 1);
        const points = form.items.map((area, a) => area.map((q, i) => { const v = run.answers[a][i]; return v == null || v < 0 ? null : q[2] === 'r' ? 4 - v * step : v * step; }));
        const areas = points.map(p => { const got = p.filter(v => v != null); return { size: p.length, n: got.length, score: got.length && got.length * 2 >= p.length ? pct(got) : null }; });
        const done = areas.every(a => a.score != null), all = points.flat().filter(v => v != null);
        return { points, areas, done, score: done ? pct(all) : null, n: all.length, of: points.flat().length, left: run.answers.flat().filter(v => v == null).length };
    }
    return { total };
})();
