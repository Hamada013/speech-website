/* Case history (تاريخ الحالة), decided 2026-12-10: one form in three versions, child 0–12, teen 13–17, adult 18+.
   Short essential questions only (they replace the old child and adult forms of 87 and 83 questions), following the
   case-history parts of the ASHA Practice Portal assessment pages. Name, birth date and gender come from the case.
   Types: text (one line), long (a few lines), one (pick one; tap again to clear), many (pick any),
   yn (yes / no; «نعم» opens a short detail line), num (a number with its unit), date. */
(() => {
    'use strict';
    const o = (...pairs) => pairs.map(([ar, en]) => ({ ar, en }));
    const q = (id, type, ar, en, extra = {}) => ({ id, type, ar, en, ...extra });
    const often = o(['دائماً', 'Always'], ['أحياناً', 'Sometimes'], ['نادراً', 'Rarely']);
    const sight = o(['طبيعي', 'Normal'], ['نظارة', 'Glasses'], ['مشكلة', 'A problem']);
    const hard = o(['بلا صعوبة', 'No difficulty'], ['صعوبة بسيطة', 'Mild difficulty'], ['صعوبة كبيرة', 'Marked difficulty']);
    const course = o(['تتحسن', 'Improving'], ['ثابتة', 'The same'], ['تسوء', 'Getting worse']);
    const family = o(['تأخر كلام', 'Late talking'], ['تأتأة', 'Stuttering'], ['ضعف سمع', 'Hearing loss'], ['صعوبات تعلم', 'Learning difficulties'], ['توحد', 'Autism'], ['لا شيء', 'None']);
    const months = { unit: { ar: 'شهراً', en: 'months' } };

    // The examiner's summary ends every version.
    const summary = { id: 'summary', ar: 'خلاصة الفاحص', en: 'Examiner summary', q: [
        q('notes', 'long', 'ملاحظات الفاحص', 'Examiner notes'),
        q('plan', 'many', 'التقييمات المقترحة', 'Assessments to do', { opts: o(['النطق', 'Speech sounds'], ['اللغة', 'Language'], ['الطلاقة', 'Fluency'], ['الصوت', 'Voice'], ['السمع', 'Hearing'], ['البلع', 'Swallowing'], ['التواصل الاجتماعي', 'Social communication'], ['الإدراك', 'Cognition']) }),
        q('referral', 'many', 'الإحالة', 'Referral', { opts: o(['سمعيات', 'Audiology'], ['أذن وأنف وحنجرة', 'ENT'], ['أعصاب', 'Neurology'], ['طب نفسي', 'Psychology / psychiatry'], ['أخرى', 'Other']) }),
        q('followup', 'date', 'موعد المتابعة', 'Follow-up date')
    ] };

    // Research (added 2026-12-21): our own norms for the Arabic language battery (ac-ec). The parents' consent is asked;
    // whether the child counts as typically developing is decided automatically from the other answers (typical() below).
    // The battery reads both from the saved case history and sends that child's visits, without the name, by itself.
    const research = { id: 'research', ar: 'البحث', en: 'Research', research: true, q: [
        q('consent', 'one', 'يوافق الأهل على استخدام نتائج الطفل في البحث بلا اسم', 'The parents agree that the child\'s results may be used in research, without the name', { opts: o(['نعم', 'Yes'], ['لا', 'No']) })
    ] };

    const child = { id: 'child', ar: 'طفل', en: 'Child', ages: '0–12', sections: [
        { id: 'reason', ar: 'سبب المراجعة', en: 'Reason for visit', q: [
            q('concern', 'long', 'ما المشكلة التي تقلقكم؟', 'What worries you?'),
            q('noticed', 'text', 'متى لاحظتموها؟', 'When did you notice it?'),
            q('referred', 'many', 'من نصحكم بالمراجعة؟', 'Who referred you?', { opts: o(['الأهل', 'Parents'], ['طبيب أطفال', 'Paediatrician'], ['طبيب أذن', 'ENT doctor'], ['الحضانة أو المدرسة', 'Nursery or school'], ['أخرى', 'Other']) }),
            q('hope', 'long', 'ماذا تتمنون أن يتحسن؟', 'What would you like to improve?')] },
        { id: 'birth', ar: 'الحمل والولادة', en: 'Pregnancy and birth', q: [
            q('pregnancy', 'yn', 'مشاكل في الحمل', 'Problems in pregnancy'),
            q('delivery', 'one', 'الولادة', 'Delivery', { opts: o(['طبيعية', 'Vaginal'], ['قيصرية', 'Caesarean']) }),
            q('term', 'one', 'موعد الولادة', 'Timing', { opts: o(['في موعدها', 'On time'], ['مبكرة', 'Early']) }),
            q('weeks', 'num', 'أسابيع الحمل', 'Weeks of pregnancy', { unit: { ar: 'أسبوعاً', en: 'weeks' } }),
            q('newborn', 'many', 'بعد الولادة', 'After birth', { opts: o(['حاضنة', 'Incubator'], ['يرقان شديد', 'Severe jaundice'], ['نقص أكسجة', 'Lack of oxygen'], ['لا شيء', 'None']) })] },
        { id: 'health', ar: 'الصحة', en: 'Health', q: [
            q('diagnoses', 'text', 'أمراض أو تشخيصات', 'Illnesses or diagnoses'),
            q('surgery', 'text', 'عمليات أو دخول مستشفى', 'Operations or hospital stays'),
            q('meds', 'text', 'أدوية حالياً', 'Current medicines'),
            q('hearing', 'one', 'السمع', 'Hearing', { opts: o(['طبيعي', 'Normal'], ['ضعف سمع', 'Hearing loss'], ['لم يُفحص', 'Not tested']) }),
            q('ears', 'yn', 'التهابات أذن متكررة', 'Frequent ear infections'),
            q('aid', 'yn', 'سماعة أو زرعة', 'Hearing aid or implant'),
            q('vision', 'one', 'النظر', 'Vision', { opts: sight }),
            q('snore', 'yn', 'شخير أو تنفس من الفم', 'Snoring or mouth breathing')] },
        { id: 'development', ar: 'التطور', en: 'Development', note: { ar: 'العمر بالأشهر', en: 'Age in months' }, q: [
            q('sat', 'num', 'جلس', 'Sat', months), q('walked', 'num', 'مشى', 'Walked', months),
            q('firstWord', 'num', 'أول كلمة', 'First word', months), q('twoWords', 'num', 'أول جملة من كلمتين', 'First two-word phrase', months),
            q('lost', 'yn', 'فقد كلاماً أو مهارات كانت عنده', 'Lost words or skills')] },
        { id: 'communication', ar: 'التواصل الآن', en: 'Communication now', q: [
            q('langs', 'text', 'اللغات في البيت', 'Languages at home'),
            q('asks', 'many', 'كيف يطلب ما يريد؟', 'How does the child ask for things?', { opts: o(['يشد اليد', 'Pulls a hand'], ['يشير', 'Points'], ['أصوات', 'Sounds'], ['كلمات مفردة', 'Single words'], ['جمل قصيرة', 'Short sentences'], ['جمل كاملة', 'Full sentences']) }),
            q('understands', 'many', 'ماذا يفهم؟', 'What does the child understand?', { opts: o(['اسمه', 'Own name'], ['أوامر بسيطة', 'Simple instructions'], ['أسئلة', 'Questions'], ['قصة قصيرة', 'A short story']) }),
            q('clearFamily', 'one', 'يفهم كلامَه الأهل', 'Family understand the child', { opts: often }),
            q('clearOthers', 'one', 'يفهم كلامَه الغرباء', 'Strangers understand the child', { opts: often }),
            q('stutter', 'yn', 'تأتأة', 'Stuttering'),
            q('hoarse', 'yn', 'بحة صوت', 'Hoarse voice'),
            q('social', 'many', 'التفاعل', 'Interaction', { opts: o(['ينظر في العين', 'Eye contact'], ['يستجيب لاسمه', 'Answers to name'], ['يلعب مع الأطفال', 'Plays with children'], ['يقلد', 'Imitates']) })] },
        { id: 'eating', ar: 'الأكل', en: 'Eating', q: [
            q('swallow', 'yn', 'صعوبة مضغ أو بلع أو شرقة متكررة', 'Trouble chewing or swallowing, or frequent choking'),
            q('drool', 'yn', 'سيلان لعاب', 'Drooling')] },
        { id: 'home', ar: 'البيت والمدرسة', en: 'Home and school', q: [
            q('school', 'text', 'الحضانة أو المدرسة والصف', 'Nursery or school, and class'),
            q('screens', 'num', 'الشاشات يومياً', 'Screens a day', { unit: { ar: 'ساعات', en: 'hours' } }),
            q('family', 'many', 'في العائلة', 'In the family', { opts: family }),
            q('previous', 'text', 'جلسات أو تقييمات سابقة', 'Earlier therapy or assessments')] },
        research, summary] };

    const teen = { id: 'teen', ar: 'يافع', en: 'Teen', ages: '13–17', sections: [
        { id: 'reason', ar: 'سبب المراجعة', en: 'Reason for visit', q: [
            q('difficulty', 'many', 'الصعوبة', 'Difficulty', { opts: o(['النطق', 'Speech sounds'], ['الطلاقة', 'Fluency'], ['الصوت', 'Voice'], ['الفهم', 'Understanding'], ['التعبير', 'Expressing ideas'], ['القراءة والكتابة', 'Reading and writing'], ['التواصل مع الناس', 'Social communication']) }),
            q('words', 'long', 'بكلماته هو', 'In their own words'),
            q('since', 'one', 'منذ متى؟', 'Since when?', { opts: o(['منذ الطفولة', 'Since childhood'], ['بدأت حديثاً', 'Recently']) }),
            q('course', 'one', 'الآن', 'Now', { opts: course }),
            q('hope', 'long', 'ماذا يريد أن يتحسن؟', 'What would they like to improve?')] },
        { id: 'health', ar: 'الصحة', en: 'Health', q: [
            q('diagnoses', 'text', 'أمراض أو تشخيصات', 'Illnesses or diagnoses'),
            q('meds', 'text', 'أدوية', 'Medicines'),
            q('injury', 'yn', 'إصابة رأس أو عملية', 'Head injury or operation'),
            q('hearing', 'one', 'السمع', 'Hearing', { opts: o(['طبيعي', 'Normal'], ['ضعف سمع', 'Hearing loss'], ['لم يُفحص', 'Not tested']) }),
            q('vision', 'one', 'النظر', 'Vision', { opts: sight })] },
        { id: 'childhood', ar: 'الطفولة', en: 'Childhood', q: [
            q('late', 'yn', 'تأخر كلام وهو صغير', 'Late talking as a child'),
            q('previous', 'text', 'جلسات سابقة', 'Earlier therapy')] },
        { id: 'communication', ar: 'التواصل الآن', en: 'Communication now', q: [
            q('langs', 'text', 'اللغات', 'Languages'),
            q('avoids', 'yn', 'يتجنب الكلام في مواقف معينة', 'Avoids speaking in some situations'),
            q('impact', 'many', 'الأثر', 'Impact', { opts: o(['في الصف', 'In class'], ['مع الأصدقاء', 'With friends'], ['على الثقة بالنفس', 'On confidence'], ['لا أثر', 'None']) })] },
        { id: 'school', ar: 'المدرسة', en: 'School', q: [
            q('grade', 'text', 'الصف', 'Grade'),
            q('marks', 'one', 'التحصيل', 'School results', { opts: o(['جيد', 'Good'], ['متوسط', 'Average'], ['ضعيف', 'Weak']) }),
            q('literacy', 'yn', 'صعوبة قراءة أو كتابة', 'Reading or writing difficulty')] },
        { id: 'eating', ar: 'الأكل والصوت', en: 'Eating and voice', q: [
            q('swallow', 'yn', 'شرقة أو صعوبة بلع', 'Choking or trouble swallowing'),
            q('voiceUse', 'yn', 'يستعمل صوته كثيراً (غناء، صراخ، رياضة)', 'Heavy voice use (singing, shouting, sport)')] },
        { id: 'family', ar: 'العائلة', en: 'Family', q: [
            q('family', 'many', 'في العائلة', 'In the family', { opts: family })] },
        summary] };

    const adult = { id: 'adult', ar: 'بالغ', en: 'Adult', ages: '18+', sections: [
        { id: 'reason', ar: 'سبب المراجعة', en: 'Reason for visit', q: [
            q('difficulty', 'many', 'الصعوبة', 'Difficulty', { opts: o(['النطق', 'Speech'], ['إيجاد الكلمات', 'Finding words'], ['الفهم', 'Understanding'], ['الطلاقة', 'Fluency'], ['الصوت', 'Voice'], ['البلع', 'Swallowing'], ['القراءة والكتابة', 'Reading and writing']) }),
            q('words', 'long', 'بكلماته هو', 'In their own words'),
            q('onset', 'one', 'البداية', 'Onset', { opts: o(['فجأة', 'Sudden'], ['تدريجياً', 'Gradual'], ['منذ الطفولة', 'Since childhood']) }),
            q('onsetDate', 'date', 'تاريخ البداية', 'Onset date'),
            q('course', 'one', 'الآن', 'Now', { opts: course }),
            q('hope', 'long', 'ماذا يريد أن يتحسن؟', 'What would they like to improve?')] },
        { id: 'health', ar: 'الصحة', en: 'Health', q: [
            q('conditions', 'many', 'الحالات الصحية', 'Conditions', { opts: o(['جلطة', 'Stroke'], ['إصابة رأس', 'Head injury'], ['باركنسون', 'Parkinson’s'], ['تصلب لويحي', 'Multiple sclerosis'], ['خرف', 'Dementia'], ['ورم بالرأس أو العنق', 'Head or neck tumour'], ['عملية بالرقبة أو الصدر', 'Neck or chest surgery'], ['أخرى', 'Other']) }),
            q('meds', 'text', 'أدوية', 'Medicines'),
            q('smoking', 'yn', 'التدخين', 'Smoking'),
            q('hearing', 'one', 'السمع', 'Hearing', { opts: o(['طبيعي', 'Normal'], ['ضعف', 'Reduced'], ['سماعة', 'Hearing aid']) }),
            q('vision', 'one', 'النظر', 'Vision', { opts: sight }),
            q('hand', 'one', 'اليد المستعملة', 'Handedness', { opts: o(['اليمنى', 'Right'], ['اليسرى', 'Left']) })] },
        { id: 'communication', ar: 'التواصل الآن', en: 'Communication now', q: [
            q('langs', 'text', 'اللغات', 'Languages'),
            q('understanding', 'one', 'يفهم الكلام', 'Understanding speech', { opts: hard }),
            q('expressing', 'one', 'يعبّر', 'Expressing', { opts: hard }),
            q('literacy', 'one', 'يقرأ ويكتب', 'Reading and writing', { opts: hard })] },
        { id: 'voice', ar: 'الصوت والبلع', en: 'Voice and swallowing', q: [
            q('hoarse', 'one', 'بحة منذ', 'Hoarse for', { opts: o(['لا بحة', 'No hoarseness'], ['أقل من شهر', 'Under a month'], ['1–3 أشهر', '1–3 months'], ['أكثر', 'Longer']) }),
            q('voiceWork', 'yn', 'يستعمل صوته بالعمل', 'Uses voice for work'),
            q('choke', 'yn', 'شرقة أو سعال مع الأكل', 'Choking or coughing with meals'),
            q('weight', 'yn', 'نقص وزن', 'Weight loss'),
            q('diet', 'one', 'الأكل', 'Diet', { opts: o(['عادي', 'Regular'], ['طري', 'Soft'], ['مهروس', 'Puréed'], ['أنبوب', 'Tube']) })] },
        { id: 'life', ar: 'الحياة اليومية', en: 'Daily life', q: [
            q('work', 'text', 'العمل', 'Work'),
            q('study', 'text', 'الدراسة', 'Education'),
            q('livesWith', 'text', 'يعيش مع', 'Lives with'),
            q('impact', 'many', 'الأثر', 'Impact', { opts: o(['العمل', 'Work'], ['العائلة', 'Family'], ['الحياة الاجتماعية', 'Social life'], ['لا أثر', 'None']) }),
            q('previous', 'text', 'علاج أو تقييم سابق', 'Earlier therapy or assessment')] },
        summary] };

    // Typically developing, for the norms: no reason found in the answers. Reasons follow the usual exclusions of
    // language test norm samples: born before 37 weeks, lack of oxygen at birth, hearing loss or a hearing device, a
    // diagnosis, lost skills, a first two-word phrase after 24 months (ASHA late-language-emergence sign), and a home
    // language other than Arabic. Unanswered questions are not counted as reasons.
    const empty = v => !String(v || '').trim() || /^(لا|لا يوجد|لا شيء|لايوجد|-|—|none|no)$/i.test(String(v).trim());
    const digits = v => parseFloat(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d.]/g, ''));
    function typical(a) {
        const why = [], add = (ar, en) => why.push({ ar, en }), weeks = digits(a.weeks);
        if (weeks > 0 ? weeks < 37 : a.term === 'مبكرة') add('وُلد قبل 37 أسبوعاً', 'Born before 37 weeks');
        if ((a.newborn || []).includes('نقص أكسجة')) add('نقص أكسجة عند الولادة', 'Lack of oxygen at birth');
        if (a.hearing === 'ضعف سمع') add('ضعف سمع', 'Hearing loss');
        if (a.aid === 'نعم') add('سماعة أو زرعة', 'Hearing aid or implant');
        if (!empty(a.diagnoses)) add('تشخيص: ' + String(a.diagnoses).trim(), 'Diagnosis: ' + String(a.diagnoses).trim());
        if (a.lost === 'نعم') add('فقد كلاماً أو مهارات', 'Lost words or skills');
        if (digits(a.twoWords) > 24) add('أول جملة من كلمتين بعد 24 شهراً', 'First two-word phrase after 24 months');
        if (!empty(a.langs) && !/عرب|arab/i.test(a.langs)) add('لغة البيت ليست العربية', 'Home language is not Arabic');
        return { typical: !why.length, consent: a.consent === 'نعم', include: !why.length && a.consent === 'نعم', why };
    }

    window.CH_DATA = {
        versions: [child, teen, adult],
        // The version that fits an age in years (13–17 teen, 18+ adult).
        versionFor: years => years == null ? 'child' : years >= 18 ? 'adult' : years >= 13 ? 'teen' : 'child',
        informants: o(['الأم', 'Mother'], ['الأب', 'Father'], ['الوالدان', 'Both parents'], ['المريض نفسه', 'The client'], ['قريب', 'A relative'], ['أخرى', 'Other']),
        yesNo: o(['نعم', 'Yes'], ['لا', 'No']),
        typical
    };
})();
