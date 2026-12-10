/* Speech perception test: the test catalogue and which tests each age group starts with.
   Items (words, sentences, questions) come from docs/speech-perception-draft.html, approved 2026-12-10;
   they are added per test as each test screen is built. */
window.SP_DATA = {
    sessions: [
        { id: 'pre', ar: 'قبل العملية', en: 'Before surgery' },
        { id: 'fit', ar: 'أول تشغيل', en: 'First fitting' },
        { id: 'm1', ar: 'شهر 1', en: 'Month 1' },
        { id: 'm3', ar: 'شهر 3', en: 'Month 3' },
        { id: 'm6', ar: 'شهر 6', en: 'Month 6' },
        { id: 'm12', ar: 'شهر 12', en: 'Month 12' },
        { id: 'year', ar: 'سنوي', en: 'Yearly' },
        { id: 'other', ar: 'أخرى', en: 'Other' }
    ],
    ears: [
        { id: 'right', ar: 'اليمنى', en: 'Right' },
        { id: 'left', ar: 'اليسرى', en: 'Left' },
        { id: 'both', ar: 'الاثنتان', en: 'Both' }
    ],
    devices: [
        { id: 'ci', ar: 'زرعة', en: 'Implant' },
        { id: 'ha', ar: 'سماعة', en: 'Hearing aid' },
        { id: 'ci-ha', ar: 'زرعة + سماعة', en: 'Implant + aid' },
        { id: 'none', ar: 'بدون جهاز', en: 'No device' }
    ],
    // mode: what the child does. pictures = taps a picture; repeat = says it back; questions = parent or adult answers.
    tests: {
        ling: { ar: 'أصوات لنج', en: 'Ling sounds', min: 1, mode: 'ling' },
        pattern: { ar: 'نمط المقاطع بالصور', en: 'Syllable pattern (pictures)', min: 4, mode: 'pictures' },
        wordPics: { ar: 'تعرّف الكلمات بالصور', en: 'Word pictures', min: 5, mode: 'pictures' },
        soundAlike: { ar: 'كلمات متشابهة بالصور', en: 'Sound-alike pictures', min: 5, mode: 'pictures' },
        picSentences: { ar: 'جمل بالصور', en: 'Picture sentences', min: 4, mode: 'pictures' },
        easyWords: { ar: 'كلمات سهلة (يكرر)', en: 'Easy words (repeat)', min: 5, mode: 'repeat' },
        longWords: { ar: 'كلمات طويلة (يكرر)', en: 'Longer words (repeat)', min: 4, mode: 'repeat' },
        cnc: { ar: 'كلمات بمقطع واحد (يكرر)', en: 'One-syllable words (repeat)', min: 8, mode: 'repeat' },
        kidSentences: { ar: 'جمل بالهدوء', en: 'Sentences in quiet', min: 6, mode: 'repeat' },
        kidNoise: { ar: 'جمل مع ضجيج خلفي', en: 'Sentences with background noise', min: 6, mode: 'repeat' },
        adultSentences: { ar: 'جمل بالهدوء', en: 'Sentences in quiet', min: 6, mode: 'repeat' },
        adultNoise: { ar: 'جمل مع ضجيج خلفي', en: 'Sentences with background noise', min: 6, mode: 'repeat' },
        parentHearing: { ar: 'أسئلة الأهل: السمع', en: 'Parent questions: hearing', min: 5, mode: 'questions' },
        parentSpeech: { ar: 'أسئلة الأهل: الكلام', en: 'Parent questions: speech', min: 3, mode: 'questions' },
        adultQuestions: { ar: 'أسئلة عن السمع اليومي', en: 'Everyday hearing questions', min: 4, mode: 'questions' },
        kidQuestions: { ar: 'أسئلة السمع في البيت والمدرسة', en: 'Listening at home and school', min: 4, mode: 'questions' }
    },
    // Age decides only the suggestion; the therapist turns tests on or off. on = ticked by default.
    groups: [
        { id: 'a2', ar: '2–3 سنوات', en: '2–3 years', from: 2, to: 3, tests: [['ling', 1], ['pattern', 1], ['parentHearing', 1], ['parentSpeech', 0]] },
        { id: 'a3', ar: '3–5 سنوات', en: '3–5 years', from: 3, to: 5, tests: [['ling', 1], ['pattern', 1], ['wordPics', 1], ['easyWords', 1], ['longWords', 0], ['soundAlike', 0], ['parentHearing', 0], ['parentSpeech', 0]] },
        { id: 'a5', ar: '5–12 سنة', en: '5–12 years', from: 5, to: 13, tests: [['ling', 1], ['cnc', 1], ['kidSentences', 1], ['kidNoise', 0], ['soundAlike', 0], ['picSentences', 0], ['kidQuestions', 1]] },
        { id: 'a13', ar: '13 سنة وأكبر', en: '13 years and up', from: 13, to: 200, tests: [['ling', 1], ['cnc', 1], ['adultSentences', 1], ['adultNoise', 0], ['adultQuestions', 1]] }
    ]
};

// Ling six sounds: the picture each sound goes with (detection, then the child taps the picture or says it back).
// Silent tries (no sound) are mixed in so a tap without hearing shows up.
window.SP_DATA.ling = {
    ar: [['m', 'مممم', 'cake'], ['u', 'وووو', 'train'], ['i', 'يييي', 'slide'], ['a', 'آآآآ', 'plane'], ['sh', 'ششش', 'sleeping'], ['s', 'سسسس', 'snake']],
    en: [['m', 'mmm', 'icecream'], ['u', 'ooo', 'train'], ['i', 'eee', 'mouse'], ['a', 'ahh', 'plane'], ['sh', 'shhh', 'sleeping'], ['s', 'sss', 'snake']]
};
// Picture tests. img = file in pictures/ (without .webp); null = picture still missing (a dashed card with the word).
// trials: pattern = 9 (3 pictures, one per length); words / alike = each word once (4 pictures); sentences = 8.
window.SP_DATA.pictures = {
    pattern: {
        ar: [
            [['بيت', 'house'], ['كلب', 'dog'], ['موز', 'banana'], ['فيل', 'elephant']],
            [['طابة', 'ball'], ['بطّة', 'duck'], ['قطّة', 'cat'], ['وردة', 'rose']],
            [['سيّارة', 'car'], ['طيّارة', 'plane'], ['بندورة', 'tomato'], ['زرافة', 'giraffe']]
        ],
        en: [
            [['dog', 'dog'], ['fish', 'fish'], ['shoe', 'shoes'], ['book', 'book']],
            [['apple', 'apple'], ['monkey', 'monkey'], ['baby', 'baby'], ['flower', 'rose']],
            [['banana', 'banana'], ['elephant', 'elephant'], ['butterfly', 'butterfly'], ['dinosaur', 'dinosaur']]
        ]
    },
    soundAlike: {
        ar: [
            [['عين', 'eye'], ['زيت', 'oil'], ['ديك', 'rooster'], ['تين', 'fig']],
            [['توت', 'berry'], ['حوت', 'whale'], ['ثوم', 'garlic'], ['بوط', 'shoes']],
            [['باب', 'door'], ['كاس', 'glass'], ['باص', 'bus'], ['غاز', 'stove']]
        ],
        en: [
            [['cat', 'cat'], ['hat', 'hat'], ['bag', 'bag'], ['fan', 'fan']],
            [['bee', 'bee'], ['key', 'key'], ['tree', 'tree'], ['knee', 'knee']],
            [['boat', 'boat'], ['coat', 'coat'], ['goat', 'goat'], ['soap', 'soap']]
        ]
    },
    picSentences: {
        ar: [
            [['الولد عم ياكل', 'eat'], ['الولد عم يشرب', 'drink'], ['الولد عم يركض', 'run'], ['الولد نايم', 'boy-sleep']],
            [['الطابة جوّا العلبة', 'in'], ['الطابة فوق العلبة', 'on'], ['الطابة تحت العلبة', 'under'], ['الطابة جنب العلبة', 'next']]
        ],
        en: [
            [['The boy is eating', 'eat'], ['The boy is drinking', 'drink'], ['The boy is running', 'run'], ['The boy is sleeping', 'boy-sleep']],
            [['The ball is in the box', 'in'], ['The ball is on the box', 'on'], ['The ball is under the box', 'under'], ['The ball is next to the box', 'next']]
        ]
    }
};
window.SP_DATA.pictures.wordPics = window.SP_DATA.pictures.pattern;
// Reasons a try was not scored (not counted in the percentage).
window.SP_DATA.noAnswer = [
    { id: 'attention', ar: 'لم ينتبه', en: 'Not attending' },
    { id: 'refused', ar: 'رفض', en: 'Refused' },
    { id: 'device', ar: 'مشكلة بالجهاز', en: 'Device problem' },
    { id: 'skip', ar: 'تخطي', en: 'Skip' }
];

// Repeat tests (the therapist says it live, the child says it back). Two equal lists each.
// cnc: [word, its three sounds]. Children's sentences: *key words* are the ones scored. Adults: every word is scored.
window.SP_DATA.lists = {"easyWords": {"ar": [["مي", "خبز", "بيض", "شاي", "راس", "إيد", "تم", "نار", "دب", "سن", "تلج", "عش", "تاج", "نور", "زر"], ["رز", "لحم", "بس", "ضو", "دار", "جيب", "قرد", "صحن", "بنت", "كف", "مشط", "بوس", "ريش", "شوك", "نص"]], "en": [["milk", "juice", "hand", "eye", "hair", "car", "toy", "bird", "egg", "cake", "tooth", "horse", "bear", "door", "ball"], ["bread", "cow", "foot", "sleep", "frog", "chair", "ear", "light", "boy", "girl", "box", "star", "train", "sit", "jump"]]}, "longWords": {"ar": [["بابا", "حليب", "تفاحة", "كرسي", "طاولة", "سرير", "صابون", "مفتاح", "قميص", "بنطلون"], ["تيتا", "جاجة", "برتقان", "شنتاية", "مخدة", "صرماية", "بالون", "شجرة", "أرنب", "فرشاية"]], "en": [["water", "tiger", "pizza", "rabbit", "window", "carrot", "sister", "teddy", "bottle", "crayon"], ["kitchen", "pencil", "yellow", "garden", "button", "chicken", "puppy", "potato", "computer", "umbrella"]]}, "cnc": {"ar": [[["فول", ["ف", "و", "ل"]], ["سيف", ["س", "ي", "ف"]], ["كوب", ["ك", "و", "ب"]], ["دود", ["د", "و", "د"]], ["ليل", ["ل", "ي", "ل"]], ["توب", ["ت", "و", "ب"]], ["نوم", ["ن", "و", "م"]], ["جار", ["ج", "ا", "ر"]], ["فار", ["ف", "ا", "ر"]], ["طير", ["ط", "ي", "ر"]], ["غيم", ["غ", "ي", "م"]], ["بير", ["ب", "ي", "ر"]], ["حيط", ["ح", "ي", "ط"]], ["خيط", ["خ", "ي", "ط"]], ["ريح", ["ر", "ي", "ح"]], ["صوف", ["ص", "و", "ف"]], ["ديل", ["د", "ي", "ل"]], ["طين", ["ط", "ي", "ن"]], ["موج", ["م", "و", "ج"]], ["كوع", ["ك", "و", "ع"]], ["جوع", ["ج", "و", "ع"]], ["ضيف", ["ض", "ي", "ف"]], ["ساق", ["س", "ا", "ق"]], ["سور", ["س", "و", "ر"]], ["شال", ["ش", "ا", "ل"]]], [["صيف", ["ص", "ي", "ف"]], ["عود", ["ع", "و", "د"]], ["لوح", ["ل", "و", "ح"]], ["مال", ["م", "ا", "ل"]], ["جوز", ["ج", "و", "ز"]], ["طوق", ["ط", "و", "ق"]], ["سوق", ["س", "و", "ق"]], ["عيد", ["ع", "ي", "د"]], ["تور", ["ت", "و", "ر"]], ["قوس", ["ق", "و", "س"]], ["ليف", ["ل", "ي", "ف"]], ["سيخ", ["س", "ي", "خ"]], ["دين", ["د", "ي", "ن"]], ["شيخ", ["ش", "ي", "خ"]], ["غار", ["غ", "ا", "ر"]], ["جيل", ["ج", "ي", "ل"]], ["حوش", ["ح", "و", "ش"]], ["لون", ["ل", "و", "ن"]], ["صوت", ["ص", "و", "ت"]], ["خال", ["خ", "ا", "ل"]], ["دوش", ["د", "و", "ش"]], ["حيل", ["ح", "ي", "ل"]], ["دور", ["د", "و", "ر"]], ["بوق", ["ب", "و", "ق"]], ["فيش", ["ف", "ي", "ش"]]]], "en": [[["bed", ["b", "e", "d"]], ["cap", ["c", "a", "p"]], ["cup", ["c", "u", "p"]], ["sock", ["s", "o", "ck"]], ["pin", ["p", "i", "n"]], ["rug", ["r", "u", "g"]], ["leaf", ["l", "ea", "f"]], ["gum", ["g", "u", "m"]], ["dish", ["d", "i", "sh"]], ["wheel", ["wh", "ee", "l"]], ["moon", ["m", "oo", "n"]], ["top", ["t", "o", "p"]], ["chain", ["ch", "ai", "n"]], ["jam", ["j", "a", "m"]], ["fork", ["f", "or", "k"]], ["net", ["n", "e", "t"]], ["ship", ["sh", "i", "p"]], ["soup", ["s", "ou", "p"]], ["bike", ["b", "i", "ke"]], ["road", ["r", "oa", "d"]], ["five", ["f", "i", "ve"]], ["cage", ["c", "a", "ge"]], ["mouth", ["m", "ou", "th"]], ["kite", ["k", "i", "te"]], ["judge", ["j", "u", "dge"]]], [["bus", ["b", "u", "s"]], ["pen", ["p", "e", "n"]], ["sun", ["s", "u", "n"]], ["wig", ["w", "i", "g"]], ["mud", ["m", "u", "d"]], ["lock", ["l", "o", "ck"]], ["bath", ["b", "a", "th"]], ["mouse", ["m", "ou", "se"]], ["nose", ["n", "o", "se"]], ["ten", ["t", "e", "n"]], ["van", ["v", "a", "n"]], ["chip", ["ch", "i", "p"]], ["rain", ["r", "ai", "n"]], ["lid", ["l", "i", "d"]], ["page", ["p", "a", "ge"]], ["hug", ["h", "u", "g"]], ["shell", ["sh", "e", "ll"]], ["duck", ["d", "u", "ck"]], ["note", ["n", "o", "te"]], ["thumb", ["th", "u", "mb"]], ["bone", ["b", "o", "ne"]], ["gate", ["g", "a", "te"]], ["nail", ["n", "ai", "l"]], ["sheep", ["sh", "ee", "p"]], ["food", ["f", "oo", "d"]]]]}, "kidSentences": {"ar": [["*الولد* عم *ياكل* *تفاحة*.", "*ماما* حطّت *الحليب* *بالبراد*.", "*البسة* *نايمة* *عالكنباية*.", "بدي *إلعب* *بالطابة* *برّا*.", "*البنت* لابسة *فستان* *أحمر*.", "*بابا* راح *عالشغل* *الصبح*.", "*الطيارة* طايرة *فوق* *البيت*.", "*غسّل* *إيديك* قبل *الأكل*.", "أخي عم *يرسم* *شجرة* *كبيرة*.", "*الكلب* عم *يركض* *بالحديقة*."], ["*تيتا* عملت *كعكة* *طيبة*.", "*السمكة* عم *تسبح* *بالمي*.", "*سكّر* *الباب* لأنو في *برد*.", "*الولاد* عم *يلعبوا* *بالمدرسة*.", "*البيبي* عم *يبكي* *بالسرير*.", "*جبتلك* *موزة* *صفرا*.", "*العصفور* *قاعد* *عالشجرة*.", "*خالتي* *ساكنة* *بالشام*.", "*لبست* *جزمتي* *الجديدة*.", "*الشمس* طالعة و*السما* *زرقا*."]], "en": [["The *baby* is *drinking* *milk*.", "We *went* to the *park* *today*.", "The *red* *car* is very *fast*.", "Can you *find* my *shoes*, *please*?", "The *bird* is *singing* in the *tree*.", "I *brushed* my *teeth* after *dinner*.", "The *fish* *swims* in the *water*.", "*Grandma* made a *chocolate* *cake*.", "*Put* the *toys* in the *box*.", "The *frog* *jumped* into the *pond*."], ["My *cat* likes to *sleep* on the *bed*.", "The *bus* is *yellow* and *big*.", "We *read* a *story* at *night*.", "The *sun* is *hot* *today*.", "*Give* the *ball* to your *sister*.", "The *duck* is *eating* *bread*.", "I can *ride* my *bike* *fast*.", "*Dad* is *cooking* *eggs* for breakfast.", "The *rabbit* has *long* *ears*.", "*Close* the *door*, *please*."]]}, "adultSentences": {"ar": [["رحت عالسوق واشتريت خضرة للغدا.", "الطقس اليوم بارد وفي غيم كتير.", "ابني بيدرس بالجامعة سنة تانية.", "نسيت مفاتيح السيارة عالطاولة بالمطبخ.", "بدنا نزور أهلي يوم الجمعة الجاية.", "الدكتور قلي اشرب مي أكتر.", "الباص تأخر نص ساعة الصبح.", "عم دوّر على شغل قريب من البيت.", "حطيت التلفون عالشحن قبل ما نام.", "جارتنا عملت مجدّرة وبعتتلنا صحن."], ["الكهربا قطعت مبارح طول الليل.", "اشتريت قميص أزرق من المحل الجديد.", "بنتي بتحب ترسم وتلوّن كل يوم.", "لازم صلّح الغسالة قبل العيد.", "شربنا قهوة عالبلكون بعد العشا.", "أخوي مسافر عبيروت الجمعة الجاية.", "فتحت الشباك لأنو الغرفة شوب.", "البحر كان هادي والمي دافية.", "ما لقيت محل صف السيارة فيه.", "الولاد رجعوا من المدرسة جوعانين."]], "en": [["I missed the bus this morning.", "The coffee shop opens at eight.", "She bought new curtains for the living room.", "Turn the music down a little.", "We are meeting friends for dinner on Friday.", "My phone battery is almost empty.", "The doctor told me to rest for a week.", "They painted the kitchen light blue.", "It rained all night and the roads are wet.", "Can you pick up some bread on your way home?"], ["The keys are in my jacket pocket.", "He has been working late every night.", "Our neighbors just got a new puppy.", "The store was closed for the holiday.", "I need to fix the leaking tap.", "She called her sister after lunch.", "The train was full of students.", "Please write your name at the top.", "We watched a film at the cinema yesterday.", "The soup needs a little more salt."]]}, "kidNoise": "kidSentences", "adultNoise": "adultSentences"};

// Questionnaires: one question per screen, answers 0–4 (from the draft, section 9). Asked in the interface language.
window.SP_DATA.questions = {"parentHearing": {"scale": {"ar": ["أبداً", "نادراً", "أحياناً", "غالباً", "دائماً"], "en": ["Never", "Rarely", "Sometimes", "Often", "Always"]}, "ar": ["هل يطلب طفلك جهازه أو ينزعج إذا انطفأ؟", "هل يلتفت عندما تناديه باسمه وأنت قريب منه؟", "هل يلتفت عندما تناديه من غرفة ثانية؟", "هل ينتبه لأصوات البيت (الباب، التلفون، الغسالة)؟", "هل ينتبه لأصوات برّا (سيارة، كلب، طيارة)؟", "هل يعرف صوت ماما من صوت بابا بدون ما يشوف؟", "هل يفهم كلمات معروفة بدون ما يشوف وجهك (باي، لا، ماما)؟", "هل يصدر أصواتاً أكثر وهو لابس الجهاز؟", "هل يقلّد أصواتاً أو كلمات يسمعها؟", "هل يفهم طلباً بسيطاً بدون إشارة (جيب الطابة)؟"], "en": ["Does your child ask for the device, or get upset when it is off?", "Does your child turn when you call their name from nearby?", "Does your child turn when you call from another room?", "Does your child notice home sounds (door, phone, washing machine)?", "Does your child notice outside sounds (car, dog, plane)?", "Can your child tell mum's voice from dad's without looking?", "Does your child understand familiar words without seeing your face (bye-bye, no, mama)?", "Does your child make more sounds while wearing the device?", "Does your child copy sounds or words they hear?", "Does your child follow a simple request without a gesture (bring the ball)?"]}, "parentSpeech": {"scale": {"ar": ["أبداً", "نادراً", "أحياناً", "غالباً", "دائماً"], "en": ["Never", "Rarely", "Sometimes", "Often", "Always"]}, "ar": ["هل يستعمل صوته ليلفت انتباهك؟", "هل يستعمل أصواتاً أو كلمات مع الإشارة ليطلب شيئاً؟", "هل يتكلم أو يصدر أصواتاً مع أشخاص لا يعرفهم جيداً؟", "هل يفهم أهل البيت كلامه بدون مساعدة منك؟", "هل يفهم الغرباء كلامه؟", "إذا لم تفهم عليه، هل يعيد أو يغيّر كلامه؟"], "en": ["Does your child use their voice to get your attention?", "Does your child use sounds or words with gestures to ask for things?", "Does your child talk or vocalize with people they don't know well?", "Does the family understand your child's speech without your help?", "Do strangers understand your child's speech?", "When you don't understand, does your child repeat or change what they said?"]}, "adultQuestions": {"scale": {"ar": ["صعب جداً", "صعب", "متوسط", "سهل", "سهل جداً"], "en": ["Very hard", "Hard", "Medium", "Easy", "Very easy"]}, "ar": ["تفهم شخصاً واحداً يحكي معك بغرفة هادئة؟", "تتابع حديث مجموعة على طاولة واحدة؟", "تفهم الكلام بمكان فيه ضجة (مطعم، سوق)؟", "تفهم التلفزيون بصوت عادي يناسب غيرك؟", "تفهم المكالمات على التلفون؟", "تعرف من أي جهة يأتي الصوت؟", "الأصوات والأصوات البشرية تبدو طبيعية لك؟", "تنهي يوماً فيه كلام كثير بدون تعب من الاستماع؟"], "en": ["Understanding one person talking to you in a quiet room?", "Following a conversation in a group at one table?", "Understanding speech in a noisy place (restaurant, market)?", "Understanding TV at a volume that suits others?", "Understanding phone calls?", "Telling which direction a sound comes from?", "Do sounds and voices sound natural to you?", "Getting through a day of talking without listening fatigue?"]}};

// 5–12 years: parents answer (the child joins from about 7–8). Own items, in the style of CHILD and LIFE-R: home and class.
window.SP_DATA.questions.kidQuestions = { scale: window.SP_DATA.questions.adultQuestions.scale, ar: ["يفهم عليك وأنتو قاعدين لحالكن بغرفة هادية؟", "يفهم عليك إذا حكيت معه من غرفة تانية؟", "يتابع الحديث على سفرة الأكل مع كل العيلة؟", "يفهم التلفزيون أو الفيديو بصوت عادي؟", "يفهم المكالمة على التلفون؟", "يفهم الكلام بالسيارة أو بمكان فيه ضجة (سوق، عرس)؟", "يفهم الأستاذ أو الآنسة بالصف وقت الشرح؟", "يفهم جواب رفقاته بالصف؟", "يفهم رفقاته وقت الفرصة أو اللعب برّا؟", "بيخلص يوم المدرسة بدون ما يتعب من السمع؟"], en: ["Understanding you one-to-one in a quiet room?", "Understanding you when you talk from another room?", "Following the conversation at the family dinner table?", "Understanding TV or videos at a normal volume?", "Understanding phone calls?", "Understanding speech in the car or a noisy place (market, party)?", "Understanding the teacher during a lesson?", "Understanding classmates' answers in class?", "Understanding friends at break or when playing outside?", "Getting through a school day without listening fatigue?"] };
