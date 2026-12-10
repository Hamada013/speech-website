/* Auditory skills checklist (قائمة المهارات السمعية): our own items, approved 2026-12-10 (docs/auditory-checklist-draft.html).
   Eight levels from noticing sound to conversation (Erber 1982; Estabrooks et al. 2016; Ling 2002; ASHA Practice Portal,
   Permanent Childhood Hearing Loss). Each item: ar, en, and an optional Syrian Arabic example (ex).
   Ratings: 0 لا يظهر · 1 ناشئ · 2 متقن · null not assessed. A level is mastered at 80%. */
window.AC_DATA = {
    ratings: [
        { v: 0, ar: 'لا يظهر', en: 'Not yet' },
        { v: 1, ar: 'ناشئ', en: 'Emerging' },
        { v: 2, ar: 'متقن', en: 'Mastered' }
    ],
    informants: [
        { id: 'therapist', ar: 'ملاحظة المعالج', en: 'Therapist observed' },
        { id: 'parents', ar: 'كلام الأهل', en: 'Parents reported' },
        { id: 'both', ar: 'الاثنان', en: 'Both' }
    ],
    devices: [
        { id: 'ci', ar: 'زرعة', en: 'Cochlear implant' },
        { id: 'ha', ar: 'سماعة', en: 'Hearing aid' },
        { id: 'bimodal', ar: 'زرعة + سماعة', en: 'Implant + aid' },
        { id: 'none', ar: 'بدون جهاز', en: 'No device' }
    ],
    levels: [
        { id: 'detect', ar: 'الانتباه للصوت والكشف عنه', en: 'Awareness and detection', items: [
            { ar: 'ينتبه لوجود صوت: يوقف حركته، يلتفت، أو يتغير وجهه.', ex: 'بيوقف لعب لما يرن جرس الباب.', en: 'Notices that a sound is there: stops moving, turns or changes expression.' },
            { ar: 'ينتبه لكلام بصوت عادي على بعد متر واحد.', ex: 'بيطلّع لما ماما تحكي من وراه.', en: 'Notices normal-level speech from 1 m away.' },
            { ar: 'يلاحظ توقف الصوت.', ex: 'بيوقف رقص لما توقف الأغنية.', en: 'Notices when a sound stops.' },
            { ar: 'يكشف أصوات لنج الستة كلها (يدل أنه سمع، دون أن يميزها).', en: 'Detects all six Ling sounds (shows he heard, without telling them apart).' },
            { ar: 'يعطي استجابة مشروطة: يقوم بحركة متفق عليها كلما سمع صوتاً.', ex: 'بيحط خرزة بالعلبة كل ما سمع «با».', en: 'Conditioned response: does an agreed action each time he hears a sound.' }
        ] },
        { id: 'locate', ar: 'مكان الصوت ومسافته', en: 'Localisation and distance', items: [
            { ar: 'يبحث عن مصدر الصوت بنظره أو بجسمه.', en: 'Searches for where a sound comes from.' },
            { ar: 'يحدد جهة الصوت (يمين أو يسار) بالسمع فقط.', ex: 'بيلتفت صح لما نهز الخشخيشة من جهة وحدة.', en: 'Turns to the correct side (right or left) by hearing alone.' },
            { ar: 'يستجيب لكلام بصوت عادي من 3 أمتار.', en: 'Responds to normal speech from 3 m away.' },
            { ar: 'يستجيب لاسمه من غرفة ثانية.', en: 'Responds to his name from another room.' }
        ] },
        { id: 'discriminate', ar: 'التمييز: نفس الصوت أو مختلف', en: 'Discrimination', items: [
            { ar: 'يميز بين صوتين من البيئة مختلفين جداً.', ex: 'طبل وجرس.', en: 'Tells apart two very different everyday sounds (drum, bell).' },
            { ar: 'يميز الطويل من المتقطع.', ex: '«آآآآآ» و«آ آ آ».', en: 'Tells long from broken sounds ("aaaa" vs "a a a").' },
            { ar: 'يميز العالي من الواطي، والصوت الغليظ من الرفيع.', ex: 'صوت الدب الكبير وصوت العصفور.', en: 'Tells loud from soft, and low from high voices.' },
            { ar: 'يميز النغمة: سؤال أم خبر، فرح أم زعل.', ex: '«بابا إجا؟» و«بابا إجا».', en: 'Tells intonation apart: question or statement, happy or upset.' },
            { ar: 'يميز كلمتين مختلفتين في عدد المقاطع.', ex: '«بس» و«بندورة».', en: 'Tells apart two words with a different number of syllables.' }
        ] },
        { id: 'identify', ar: 'التعرّف: يختار ما سمعه من بين خيارات', en: 'Identification (closed set)', items: [
            { ar: 'يتعرف على صوت حيوان أو لعبة من 3 أو 4 صور.', en: 'Picks the animal or toy he heard from 3–4 pictures.' },
            { ar: 'يتعرف على أصوات البيت المألوفة ويربطها بمعناها.', ex: 'بيروح عالباب لما يدق الجرس، بيطلّع عالسما لما تمر طيارة.', en: 'Links familiar home sounds to what they mean (doorbell, plane).' },
            { ar: 'يتعرف على كلمات تختلف في عدد المقاطع من مجموعة صور.', en: 'Identifies words that differ in length from a set of pictures.' },
            { ar: 'يتعرف على كلمات بنفس الطول تختلف في الحروف.', ex: '«موز» و«بيت» و«كلب».', en: 'Identifies same-length words that differ in their sounds.' },
            { ar: 'يتعرف على كلمات متشابهة تختلف بصوت واحد.', ex: '«تين» و«طين»، «فار» و«نار».', en: 'Identifies words that differ by one sound only.' },
            { ar: 'يعرف اسمه وأسماء أهل البيت عند سماعها.', en: 'Recognises his own name and family names.' }
        ] },
        { id: 'comprehend', ar: 'الفهم بالسمع', en: 'Comprehension', items: [
            { ar: 'ينفذ أمراً بسيطاً مألوفاً بالسمع فقط.', ex: '«جيب الصباط».', en: 'Follows a familiar one-step direction by hearing alone.' },
            { ar: 'يفهم جملة فيها كلمتان مهمتان لازم يسمعهما ليختار صح.', ex: 'من أمام سيارات وطابات حمر وزرق: «عطيني الطابة الزرقا».', en: 'Understands a sentence with two key words he must hear to choose right.' },
            { ar: 'يفهم جملة فيها 3 كلمات مهمة أو أكثر.', ex: '«حط الدب الصغير تحت الكرسي».', en: 'Understands a sentence with three or more key words.' },
            { ar: 'ينفذ أمرين متتاليين.', ex: '«سكّر الباب وتعا اقعد».', en: 'Follows a two-step direction.' },
            { ar: 'يجيب عن أسئلة بسيطة (شو؟ وين؟ مين؟) بالسمع فقط.', en: 'Answers simple what / where / who questions by hearing alone.' },
            { ar: 'يعرف شيئاً من وصفه.', ex: '«شي منشرب فيه، بيكون بالمطبخ».', en: 'Names a thing from a spoken description.' },
            { ar: 'يفهم كلاماً عن موضوع جديد غير متوقع (دون صور أو سياق).', en: 'Understands talk on a new, unexpected topic (no pictures or context).' }
        ] },
        { id: 'memory', ar: 'الذاكرة السمعية والتسلسل', en: 'Auditory memory and sequencing', items: [
            { ar: 'يتذكر عنصرين سمعهما ويجيبهما.', ex: '«جيب الطابة والمشط».', en: 'Remembers and brings two named things.' },
            { ar: 'يتذكر 3 أو 4 عناصر بالترتيب.', en: 'Remembers three or four items in order.' },
            { ar: 'يعيد 3 أرقام أو أكثر كما سمعها.', en: 'Repeats three or more digits as heard.' },
            { ar: 'يكمل كلمات أغنية أو أنشودة يعرفها.', en: 'Fills in the words of a song or rhyme he knows.' },
            { ar: 'يعيد قصة قصيرة من 3 أحداث بالترتيب.', en: 'Retells a short three-event story in order.' }
        ] },
        { id: 'hard', ar: 'الاستماع في ظروف صعبة', en: 'Listening in hard conditions', items: [
            { ar: 'يفهم الكلام مع ضجيج (تلفزيون، أولاد يلعبون، صف).', en: 'Understands speech with background noise (TV, children, class).' },
            { ar: 'يفهم دون أن يرى الوجه.', ex: 'بالسيارة من المقعد الخلفي، أو بالعتمة قبل النوم.', en: 'Understands without seeing the face (back seat, dark room).' },
            { ar: 'يفهم وهو مشغول بنشاط آخر.', ex: 'يلوّن ويسمع قصة ويجاوب عنها.', en: 'Understands while busy with something else.' },
            { ar: 'يفهم على الهاتف أو مكالمة فيديو دون صورة.', en: 'Understands on the phone.' }
        ] },
        { id: 'conversation', ar: 'المحادثة والتعلم من السمع', en: 'Conversation and incidental learning', items: [
            { ar: 'يتابع محادثة من 4 أدوار أو أكثر بالسمع فقط.', en: 'Keeps a conversation going for 4+ turns by hearing alone.' },
            { ar: 'يتعلم كلمات أو عبارات سمعها عرضاً ولم يتدرب عليها.', ex: 'بيقول عبارة سمعها من أخوه.', en: 'Picks up words or phrases he overheard and was not taught.' },
            { ar: 'يلاحظ خطأً في كلام غيره.', ex: 'ماما تقول «القطة بتنبح» فيضحك ويصحح.', en: 'Notices a mistake in someone else\'s speech.' },
            { ar: 'يصحح كلامه بنفسه بعد ما يسمع النموذج.', en: 'Corrects his own speech after hearing a model.' }
        ] }
    ]
};
// Item ids: level id + number (detect-1 …), stable across visits.
window.AC_DATA.levels.forEach(level => level.items.forEach((item, i) => { item.id = `${level.id}-${i + 1}`; }));
