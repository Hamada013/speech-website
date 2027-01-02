/* App progress for the clinic board (moved from the tools reports page, 2026-12-21).
 * Each app sends its saved child to the clinic database (records/{app}_{device}); apps on this same site also keep
 * it in this browser. Both are read here, sessions from several devices are joined, and each app's own goal file
 * (assets/intervention-goals.js in the app) gives the goals and their automatic percentages. Read-only: plans and
 * ratings are changed inside the apps (therapist mode).
 * Adding an app: one entry in APPS (id, names, colour, storage key, address, goal files, skills, read(child)). */
(function (root) {
    'use strict';
    const SITE = 'https://hamada013.github.io/';
    const sum = (list, field) => list.reduce((total, item) => total + (Number(item[field]) || 0), 0);
    /** One point for each day (an app may give the time of every session): the last one of the day. */
    const daily = list => [...new Map(list.map(h => { const d = new Date(h.date), at = String(h.date).length > 10 && !Number.isNaN(+d) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : h.date; return [at, { ...h, date: at }]; })).values()];
    const skillsOf = (records, fallbackDomain) => {
        const skills = {};
        for (const record of records || []) {
            const domain = record.domain || fallbackDomain; if (!domain || !(Number(record.total) > 0)) continue;
            const skill = skills[domain] ||= { correct: 0, total: 0 }; skill.correct += Number(record.correct) || 0; skill.total += Number(record.total) || 0;
        }
        return skills;
    };
    const APPS = [
        { id: 'voc', logo: SITE + 'vocabulary-builder/icons/icon-192.png', name: 'كلمة', color: '#0284c7', key: 'vocabulary-builder-v1', url: SITE + 'vocabulary-builder/', goals: SITE + 'vocabulary-builder/assets/intervention-goals.js',
            skills: { receptive: 'الفهم', expressive: 'التعبير' },
            sources: { workplace: 'مساحة العمل', test: 'اختبار الفهم', rapid: 'اختبار التسمية', matching: 'المطابقة', memory: 'الذاكرة', where: 'وين؟' },
            read: child => ({ level: child.level, plan: child.intervention || null, roadmap: child.roadmap || null,
                sessions: (child.sessions || []).filter(s => !s.partial).map(s => ({ date: s.date || s.started, kind: s.kind, source: s.source, skills: skillsOf(s.records, s.domain), raw: s })) }) },
        { id: 'senb', logo: SITE + 'sentences-builder/assets/icons/icon-192.png', name: 'جملة', color: '#7c3aed', key: 'sentences-builder-v1', url: SITE + 'sentences-builder/', goals: SITE + 'sentences-builder/assets/intervention-goals.js',
            // Since 2027 a session has a language, a mode and one of 36 stops; understanding, building and saying are measured in every
            // day of practice. English is counted apart. Before 2027, and on the sentence board: records without a language.
            skills: { receptive: 'فهم الجمل', build: 'بناء الجمل', expressive: 'قول الجمل', 'en-receptive': 'الفهم بالإنكليزية', 'en-build': 'البناء بالإنكليزية', 'en-expressive': 'القول بالإنكليزية' },
            sources: { road: 'تدريب اليوم', practice: 'قول جمل من صور', test: 'اختبار قبل وبعد', workplace: 'لوحة الجمل', comprehension: 'اختبار الفهم', expressive: 'اختبار التعبير', game: 'البطاقة الناقصة', repetition: 'التكرار' },
            read: child => ({ level: child.level || child.senb?.level, plan: child.senb?.intervention || null, roadmap: child.senb?.roadmap || null,
                sessions: (child.senb?.sessions || []).filter(s => !s.partial).map(s => {
                    const fresh = !!s.lang && ['road', 'practice', 'test'].includes(s.mode), skills = skillsOf(fresh && s.lang === 'en' ? s.records.map(r => ({ ...r, domain: 'en-' + r.domain })) : s.records);
                    return { date: s.date || s.startedAt, kind: fresh ? 'assessment' : s.kind, source: fresh ? s.mode : s.source || s.mode || s.activity, by: s.by, skills, raw: s };
                }) }) },
        { id: 'taffaha', logo: SITE + 'syllables-builder/assets/icons/icon-192.png', name: 'مقطع', color: '#059669', key: 'syllables-builder-v1', url: SITE + 'syllables-builder/', goals: SITE + 'syllables-builder/assets/intervention-goals.js',
            // The sound train: eight stations, shown here as four skills. Every measured session counts (kind assessment); what the
            // child says at home is not marked (ok: null) and does not count. attempts are the answers from before 2026-12-27.
            skills: { units: 'الكلمات والمقاطع', rhyme: 'القافية', edges: 'أول وآخر صوت', phonemes: 'جمع الأصوات وفصلها وتبديلها' },
            sources: { road: 'القطار', practice: 'تدريب', test: 'اختبار' },
            read: child => {
                const groups = new Map(), SKILL = { sentence: 'units', syllable: 'units', rhyme: 'rhyme', first: 'edges', last: 'edges' };
                const count = (session, station, ok) => { const skill = session.skills[SKILL[station] || 'phonemes'] ||= { correct: 0, total: 0 }; skill.total++; if (ok) skill.correct++; };
                for (const attempt of child.taffaha?.attempts || []) {
                    if (!attempt.completed) continue;
                    const id = attempt.sessionId || attempt.date?.slice(0, 10), right = attempt.correct && attempt.firstTry;
                    const session = groups.get(id) || { date: attempt.date, kind: 'assessment', source: 'test', by: attempt.by, skills: {}, raw: { records: [] } };
                    count(session, attempt.mode === 'count' ? 'syllable' : 'blend', right);
                    session.raw.records.push({ key: attempt.wordId, domain: attempt.mode, correct: right ? 1 : 0, total: 1, count: attempt.count });
                    groups.set(id, session);
                }
                const now = (child.taffaha?.sessions || []).filter(s => s.records?.length).map(s => { const session = { date: s.date, kind: s.records.some(r => r.ok != null) ? 'assessment' : 'practice', source: s.mode, by: s.by, skills: {}, raw: s }; for (const r of s.records) if (r.ok != null) count(session, r.s, r.ok === 1); return session; });
                return { level: child.level || child.taffaha?.level, plan: child.taffaha?.intervention || null, sessions: [...groups.values(), ...now] };
            } },
        { id: 'arabicsounds', logo: SITE + 'arabic-sounds/icons/icon-192.png', name: 'أصواتي العربية', color: '#be185d', key: 'arabicsounds-children-v1', url: SITE + 'arabic-sounds/', goals: SITE + 'arabic-sounds/assets/intervention-goals.js',
            // Eight listening stations, shown here as four skills; what was done in English is one skill of its own. Every first
            // answer counts (kind assessment). Sessions with s.skill are from the app before 2027: only their tests count.
            skills: { hear: 'سماع الصوت', different: 'تمييز الأصوات المختلفة', similar: 'تمييز الأصوات المتشابهة', judge: 'سماع الخطأ في الكلمة', en: 'أصوات الإنكليزية' },
            sources: { road: 'الطريق', practice: 'لعبة', test: 'اختبار', old: 'تدريب' },
            read: child => {
                const own = child.soundApps?.arabicsounds || {}, SKILL = { hear: 'hear', vowel: 'different', far: 'different', manner: 'different', voice: 'similar', place: 'similar', close: 'similar', judge: 'judge' }, plan = own.intervention || own.en?.intervention || null;
                const sessions = (own.sessions || []).filter(s => !s.partial && s.records?.length).map(s => {
                    const old = !!s.skill, session = { date: s.date, source: old ? s.kind === 'assessment' ? 'test' : 'old' : s.mode, by: s.by, skills: {}, raw: s };
                    for (const r of s.records) {
                        const id = old ? s.kind !== 'assessment' ? '' : /^ling/.test(s.skill) ? 'hear' : s.skill === 'pair' ? 'different' : '' : r.ok == null ? '' : s.lang === 'en' ? 'en' : SKILL[r.s]; if (!id) continue;
                        const skill = session.skills[id] ||= { correct: 0, total: 0 }; skill.total++; if (old ? r.correct : r.ok === 1) skill.correct++;
                    }
                    session.kind = Object.keys(session.skills).length ? 'assessment' : 'practice'; return session;
                });
                return { level: child.level, plan: plan && { ...plan, goals: [...(own.intervention?.goals || []), ...(own.en?.intervention?.goals || [])] }, sessions }; // the goals of both languages (English ids: en-...)
            } },
        { id: 'auditory-rehabilitation', logo: SITE + 'non-speech-sounds-rehab/icons/icon-192.png', name: 'أصوات من حولي', color: '#0891b2', key: 'auditory-rehabilitation-children-v1', url: SITE + 'non-speech-sounds-rehab/', goals: SITE + 'non-speech-sounds-rehab/assets/intervention-goals.js',
            // Ten listening stations, shown here as six skills; what was done in English is one skill of its own. Every first answer
            // counts (kind assessment). Sessions with s.skill are from the app before 2027: only their tests count, without the memory game.
            skills: { hear: 'سماع الصوت والسكوت', know: 'معرفة الأصوات', near: 'تمييز الأصوات المتشابهة', noise: 'الصوت وسط الضجة', order: 'تذكّر الترتيب', act: 'معنى الصوت', en: 'بالإنكليزية' },
            sources: { road: 'الطريق', practice: 'لعبة', test: 'اختبار', old: 'تدريب' },
            read: child => {
                const own = child.soundApps?.['auditory-rehabilitation'] || {}, SKILL = { hear: 'hear', length: 'hear', far: 'know', farm: 'know', home: 'know', street: 'know', own: 'know', near: 'near', noise: 'noise', order: 'order', act: 'act' }, plan = own.intervention || own.en?.intervention || null;
                const sessions = (own.sessions || []).filter(s => !s.partial && s.records?.length).map(s => {
                    const old = !!s.skill, test = s.kind === 'assessment', was = { detection: 'hear', duration: 'hear', identification: 'know', discrimination: /2/.test(s.activity || '') ? 'near' : 'know' }[s.skill], session = { date: s.date, source: old ? test ? 'test' : 'old' : s.mode, by: s.by, skills: {}, raw: s };
                    for (const r of s.records) { const id = old ? test && was : r.ok == null ? '' : s.lang === 'en' ? 'en' : SKILL[r.s]; if (!id) continue; const skill = session.skills[id] ||= { correct: 0, total: 0 }; skill.total++; if (old ? r.correct : r.ok === 1) skill.correct++; }
                    session.kind = Object.keys(session.skills).length ? 'assessment' : 'practice'; return session;
                });
                return { level: child.level, plan: plan && { ...plan, goals: [...(own.intervention?.goals || []), ...(own.en?.intervention?.goals || [])] }, sessions };
            } },
        { id: 'follow', logo: SITE + 'follow-direction/assets/icon-192.png', name: 'اتبع التعليمات', color: '#16a34a', key: 'follow-direction-children-v1', url: SITE + 'follow-direction/', goals: [SITE + 'follow-direction/assets/bank.js', SITE + 'follow-direction/assets/intervention-goals.js'],
            // Since 2027: child.follow, sessions with a language and one of 36 stops; in the room and for real are measured every day,
            // English apart. child.sessions is the app before 2027 and stays readable.
            skills: { room: 'تعليمات في الغرفة', real: 'بالجسم وبأشياء حقيقية', 'en-room': 'في الغرفة، بالإنكليزية', 'en-real': 'في الحقيقة، بالإنكليزية', one: 'حركة واحدة', objects: 'أشياء مألوفة', attributes: 'لون وحجم', quantity: 'واحد واثنان وثلاثة', function: 'استخدام الأشياء', space: 'المكان', two: 'حركتان بالترتيب', order: 'أشياء بالترتيب', play: 'خطوتان في اللعب', condition: 'إذا…', three: 'ثلاث خطوات' },
            sources: { road: 'تدريب اليوم', test: 'اختبار قبل وبعد', practice: 'التدريب السابق', screen: 'الفرز السابق' },
            // Answers count when done without help; the plan is the therapist's intervention plan (goal bank in the app).
            read: child => {
                const skillOf = item => String(item || '').replace(/[-_]?\d+$/, '');
                const sessions = (child.sessions || []).filter(s => s.ended).map(s => {
                    const skills = {};
                    for (const r of s.results || []) { if (r.outcome === 'skip') continue; const k = skills[skillOf(r.item)] ||= { correct: 0, total: 0 }; k.total++; if (r.outcome === 'independent') k.correct++; }
                    return { date: s.finished || s.started, kind: s.mode === 'screen' ? 'assessment' : 'practice', source: s.mode, skills, raw: s };
                });
                for (const s of child.follow?.sessions || []) if (s.records?.length) sessions.push({ date: s.date, kind: 'assessment', source: s.mode, by: s.by, skills: skillsOf(s.lang === 'en' ? s.records.map(x => ({ ...x, domain: 'en-' + x.domain })) : s.records), raw: s });
                return { level: child.follow ? child.level || null : null, plan: child.follow?.intervention || child.intervention || null, sessions };
            } },
        { id: 'aural', logo: SITE + 'aural-rehabilitation-/icons/icon-192.png', name: 'روتيني', color: '#0369a1', key: 'aural-rehabilitation-children-v1', url: SITE + 'aural-rehabilitation-/', goals: [SITE + 'aural-rehabilitation-/assets/lessons.js', SITE + 'aural-rehabilitation-/assets/intervention-goals.js'],
            skills: { 'b-routines': 'روتين اليوم', 'b-mess': 'الفوضى', 'b-move': 'يلّا نتحرّك', 'my-house': 'بيتي', 'my-kitchen': 'مطبخي', transport: 'مواصلات', buses: 'الباصات', animals: 'الحيوانات', pets: 'قطط وكلاب', body: 'جسمي', faces: 'وجوه ومشاعر', food: 'طعامنا', fruits: 'فواكه وخضار', zoo: 'حديقة الحيوان', monkeys: 'القرود', birds: 'الطيور', nature: 'الطبيعة', bugs: 'الحشرات', ocean: 'البحر', sharks: 'القرش والحوت', clothes: 'الملابس', hats: 'القبّعات والأحذية', colours: 'الألوان', shapes: 'الأشكال والأعداد', jobs: 'المهن', fire: 'رجال الإطفاء', family: 'عائلتي', hobbies: 'هواياتنا', tales: 'الحكايات الخيالية', pony: 'سامي يركب المهر', shop: 'سامي يتسوّق', picnic: 'سيران عند النهر', birthday: 'عيد ميلاد سامي' },
            sources: { station: 'محطة' },
            // Each station play is one entry in child.aural.log ({t, l: lesson, v: level, s: station, pct}).
            read: child => {
                const log = child.aural?.log || [], days = new Map();
                for (const play of log) {
                    const day = new Date(play.t).toISOString().slice(0, 10), session = days.get(day) || { date: new Date(play.t).toISOString(), kind: 'assessment', source: 'station', skills: {}, raw: { records: [] } };
                    const skill = session.skills[play.l] ||= { correct: 0, total: 0 }; skill.total += 100; skill.correct += play.pct || 0;
                    session.raw.records.push(play); days.set(day, session);
                }
                const played = [...new Set(log.map(play => `${play.l}.${play.v}`))];
                return { level: null, plan: child.intervention || (played.length ? { goals: played.map(key => ({ prefix: key })) } : null), sessions: [...days.values()] };
            } },
        { id: 'articulation', logo: SITE + 'speech-sound-arctic-/icons/icon-192.png', name: 'نطقي', color: '#e11d48', key: 'articulation-children-v1', url: SITE + 'speech-sound-arctic-/',
            // The goal file reads the plan engine's patterns, so the engine runs first.
            goals: [SITE + 'speech-sound-arctic-/assets/therapy.js', SITE + 'speech-sound-arctic-/assets/intervention-goals.js'],
            skills: { syllables: 'المقاطع', words: 'الكلمات', phrases: 'العبارات', sentences: 'الجمل', stories: 'القصص', approaches: 'المناهج' },
            sources: { syllables: 'المقاطع', words: 'الكلمات', phrases: 'العبارات', sentences: 'الجمل', stories: 'القصص', approaches: 'المناهج' },
            // The app keeps a summary with each child (its assets/clinic.js): the therapist-graded sessions by part, and
            // every sound by level for the table below. Home practice is shown apart and never counts here.
            read: child => ({ level: null, plan: child.intervention || null, sessions: (child.summary?.sessions || []).map(s => ({ date: s.date, kind: 'assessment', source: s.part, skills: { [s.part]: { correct: s.percent ?? 0, total: 100 } }, raw: s })) }),
            },
        { id: 'english-artic', logo: SITE + 'English-speech-artic/icons/icon-192.png', name: 'My Artic', color: '#0284c7', key: 'english-artic-children-v1', url: SITE + 'English-speech-artic/',
            // English articulation (General American): the same plan engine and summary as نطقي, sounds by id (p, th, s+C…).
            goals: [SITE + 'English-speech-artic/assets/therapy.js', SITE + 'English-speech-artic/assets/intervention-goals.js'],
            skills: { syllables: 'Syllables', words: 'Words', phrases: 'Phrases', sentences: 'Sentences', stories: 'Stories', approaches: 'Approaches' },
            sources: { syllables: 'Syllables', words: 'Words', phrases: 'Phrases', sentences: 'Sentences', stories: 'Stories', approaches: 'Approaches' },
            read: child => ({ level: null, plan: child.intervention || null, sessions: (child.summary?.sessions || []).map(s => ({ date: s.date, kind: 'assessment', source: s.part, skills: { [s.part]: { correct: s.percent ?? 0, total: 100 } }, raw: s })) }),
            },
        { id: 'bw', logo: SITE + 'before-the-word/icons/icon-192.png', name: 'قبل الكلمة', color: '#2f7d8c', key: 'before-word-children-v1', url: SITE + 'before-the-word/', goals: SITE + 'before-the-word/assets/intervention-goals.js',
            // Eight stations of communication before words, and what was done in English as one skill of its own. Alone counts 2, with
            // help 1, not yet 0. A five-minute count has no score. child.bw.sessions and checks are from the app before 2027 (seven
            // skills A to G, F2 was asking for help); its home play never counted.
            skills: { look: 'النظر إلى الوجه', ask: 'الطلب', copy: 'التقليد', turns: 'تبادل الأدوار', point: 'اتباع الإشارة', sign: 'الإشارات', show: 'المشاركة', say: 'الأصوات', en: 'بالإنكليزية' },
            sources: { road: 'الطريق', practice: 'لعبة', test: 'اختبار', count: 'عدّ التواصل', old: 'جلسة' },
            read: child => {
                const own = child.bw || {}, OLD = { A: 'look', B: 'point', C: 'show', D: 'copy', E: 'turns', F: 'sign', G: 'say' }, plan = own.intervention || own.app?.en?.intervention || null, was = id => id === 'F2' ? 'ask' : OLD[id[0]];
                const make = (s, source, marks, raw, free) => { const skills = {}; if (!free) for (const [id, v] of marks) { if (!id || v == null) continue; const k = skills[id] ||= { correct: 0, total: 0 }; k.correct += v; k.total += 2; } return { date: s.date, kind: Object.keys(skills).length ? 'assessment' : 'practice', source, by: s.by, skills, raw }; };
                const probes = (s, id) => make(s, 'test', Object.entries(s.probes).map(([q, v]) => [was(q), v]), { ...s, id }), sessions = [
                    ...Object.entries(own.sessions || {}).filter(([, s]) => s?.date && !s.skipped).map(([n, s]) => s.probes ? probes(s, 'old-' + n) : make(s, 'old', (s.blocks || []).flatMap(b => (b.trials || []).map(v => [OLD[b.skill], v])), { ...s, id: 'old-' + n }, s.home)),
                    ...Object.entries(own.checks || {}).filter(([, s]) => s?.date && s.probes).map(([n, s]) => probes(s, 'check-' + n)),
                    ...(own.app?.sessions || []).filter(s => s.records?.length || s.count).map(s => make(s, s.mode, (s.records || []).map(r => [s.lang === 'en' ? 'en' : r.s, r.v]), s))];
                return { level: child.level, plan: plan && { ...plan, goals: [...(own.intervention?.goals || []), ...(own.app?.en?.intervention?.goals || [])] }, sessions };
            } },
        { id: 'fluency', logo: SITE + 'fluency-flow/assets/icons/icon-192.png', name: 'كلام وطلاقة', color: '#3d7a6a', key: 'fluency-children-v1', url: SITE + 'fluency-flow/', goals: SITE + 'fluency-flow/assets/intervention-goals.js',
            // Three levels chosen by the therapist, for any age: child.ff.app.{kids, school, adult}. After each turn: easy 2, with help 1,
            // stuttered 0. "ease" is the daily rating: severity 0 is 100%. One session per day, made from everything practised that day.
            // child.ff.sessions, ratings and older are from the app before 2027 (the last four skills, severity 0 to 9, own rating 1 to 5).
            skills: { slow: 'كلام بطيء وناعم', beat: 'كلام بالمقاطع', tools: 'أدوات الكلام', brave: 'الثقة مع الآخرين', studio: 'النمط المختار في القراءة', saying: 'يخبر عن التأتأة', ease: 'سهولة الكلام في التقييم اليومي', T: 'كلام السلحفاة (قبل 2027)', O: 'البداية السهلة (قبل 2027)', B: 'التنفس (قبل 2027)', P: 'كلام سلس بالصور (قبل 2027)' },
            sources: { day: 'تدريب اليوم', session: 'جلسة', assessment: 'تقييم', practice: 'تدريب', self: 'تقييم الكلام' },
            read: child => {
                const ff = child.ff || {}, now = ff.app || {}, K = { words: 'slow', sentences: 'slow', stories: 'slow', asks: 'slow', frogs: 'beat' }, S = { soft: 'tools', flights: 'tools', light: 'tools', bumps: 'tools', asks: 'brave', clouds: 'brave', interview: 'brave' }, A = { studio: 'studio', saying: 'saying' }, days = {}, sessions = [];
                const on = d => days[d] ||= { skills: {}, games: new Set() }, add = (day, id, right, of) => { const k = day.skills[id] ||= { correct: 0, total: 0 }; k.correct += right; k.total += of; };
                for (const lv of ['kids', 'school', 'adult']) {
                    const part = now[lv] || {}; for (const t of part.talks || []) { const id = (lv === 'kids' ? K : S[t.k] ? S : A)[t.k] || K[t.k]; if (t.d && id) add(on(t.d), id, t.v, 2); }
                    for (const [d, x] of Object.entries(part.days || {})) for (const g of [...(x.all || []), x.game, x.home && 'home']) if (g) on(d).games.add(g);
                    for (const [list, easy] of [[part.rate, v => 10 - v], [part.sev, v => 10 - v], [part.ease, v => v]]) for (const [d, v] of Object.entries(list || {})) if (Number.isFinite(v)) add(on(d), 'ease', easy(v), 10);
                    for (const [d, v] of [...(part.tried || []), ...(part.tries || [])].map(t => [t.d, t.p || 'step'])) if (d) on(d).games.add(v);
                }
                for (const [d, x] of Object.entries(days)) sessions.push({ date: d, kind: Object.keys(x.skills).length ? 'assessment' : 'practice', source: 'day', skills: x.skills, raw: { id: 'day-' + d, n: x.games.size } });
                for (const s of Object.values(ff.sessions || {})) if (s?.date && !s.skipped) { const day = { skills: {} }; for (const b of s.blocks || []) for (const v of b.trials || []) add(day, b.skill, v, 2); sessions.push({ date: s.date, kind: s.test || Object.keys(day.skills).length ? 'assessment' : 'session', source: s.test ? 'assessment' : 'session', skills: day.skills, raw: s }); }
                for (const r of ff.ratings || []) if (r?.date && Number.isFinite(r.value)) sessions.push({ date: r.date, kind: 'assessment', source: 'self', by: r.by, skills: { ease: { correct: 9 - r.value, total: 9 } }, raw: { id: 'rating-' + r.date } });
                for (const d of ff.older?.days || []) if (d.n) sessions.push({ date: d.at, kind: 'practice', source: 'practice', by: d.by, skills: {}, raw: { id: 'older-' + d.day, ...d } });
                for (const r of ff.older?.self || []) sessions.push({ date: new Date(r.at).toISOString(), kind: 'assessment', source: 'self', skills: { ease: { correct: 5 - r.value, total: 4 } }, raw: { id: 'self-' + r.at } });
                const was = Object.keys(ff.older?.goals || {}), plan = ff.intervention || null, have = new Set((plan?.goals || []).map(g => g.id)), goals = [...(plan?.goals || []), ...was.filter(id => !have.has(id)).map(id => ({ id }))];
                return { level: now.level || null, plan: goals.length ? { ...plan, goals } : null, sessions };
            },
            // Several devices keep the same days, so they are put together before they are counted (the app does it the same way: its store.js).
            join: children => {
                const out = structuredClone(children[0]), ff = out.ff ||= {}, app = ff.app ||= {}, keyOf = x => x.t ? 't' + x.t : JSON.stringify(x);
                for (const more of children.slice(1)) {
                    const from = more.ff || {}; for (const lv of ['kids', 'school', 'adult']) {
                        const b = from.app?.[lv]; if (!b) continue; const a = app[lv] ||= {};
                        for (const f of ['talks', 'tried', 'tries', 'judge', 'beliefs']) if (b[f]?.length) { const have = new Set((a[f] ||= []).map(keyOf)); for (const x of b[f]) if (!have.has(keyOf(x))) a[f].push(x); }
                        for (const f of ['rate', 'sev', 'ease', 'clinic', 'mood']) if (b[f]) a[f] = { ...b[f], ...a[f] };
                        for (const f of ['brave', 'said', 'left', 'praised']) for (const [d, n] of Object.entries(b[f] || {})) (a[f] ||= {})[d] = Math.max(a[f][d] || 0, n);
                        for (const [d, x] of Object.entries(b.days || {})) { const y = (a.days ||= {})[d] ||= {}; for (const f of ['film', 'home', 'game']) y[f] ||= x[f]; if (x.all) y.all = [...new Set([...(y.all || []), ...x.all])]; }
                    }
                    for (const [n, s] of Object.entries(from.sessions || {})) (ff.sessions ||= {})[ff.sessions[n] && ff.sessions[n].date !== s?.date ? n + '-' + s?.date : n] ||= s;
                    if (from.ratings?.length) { const have = new Set((ff.ratings ||= []).map(r => r.date)); ff.ratings.push(...from.ratings.filter(r => !have.has(r.date))); }
                    if (from.older) { const o = ff.older ||= {}; for (const [f, k] of [['days', 'day'], ['self', 'at']]) { const have = new Set((o[f] ||= []).map(x => x[k])); o[f].push(...(from.older[f] || []).filter(x => !have.has(x[k]))); } o.goals = { ...from.older.goals, ...o.goals }; }
                }
                return out;
            } },
        { id: 'songs', logo: SITE + 'songs-builder/assets/icons/icon-192.png', name: 'يلا نغني', color: '#c026d3', key: 'songs-children-v1', url: SITE + 'songs-builder/', goals: SITE + 'songs-builder/assets/intervention-goals.js',
            // Songs with picture cards. Where the song stops for a word, the word counts as right when the child gave it without
            // a hint, with the card or aloud. Listening without stops is a session, not a test.
            skills: { tap: 'الكلمة بالبطاقة', said: 'الكلمة بصوته' },
            sources: { words: 'إكمال الكلمة', sing: 'الأغنية' },
            read: child => ({ level: null, plan: child.intervention || null, sessions: (child.sessions || []).map(s => {
                const skills = {}, words = s.records || [];
                for (const r of words) { const k = skills[r.how === 'said' ? 'said' : 'tap'] ||= { correct: 0, total: 0 }; k.total++; if (r.outcome === 'independent') k.correct++; }
                return { date: s.date, kind: words.length ? 'assessment' : 'practice', source: words.length ? 'words' : 'sing', by: s.by, skills, raw: s };
            }) }) },
        { id: 'naming', logo: SITE + 'whats-my-name/assets/icons/icon-192.png', name: 'ما اسمي؟', color: '#6745ab', key: 'naming-children-v1', url: SITE + 'whats-my-name/', goals: SITE + 'whats-my-name/assets/intervention-goals.js',
            // The name of a picture through its clues. In practice the therapist marks how the name came; the clue answers are counted
            // by the app (right at the first try). The test has no clues: named, or known without its name.
            skills: { alone: 'يسمّي وحده', helped: 'الاسم مع التلميحات', clues: 'جواب التلميح', known: 'يعرف الصورة' },
            sources: { road: 'الطريق', practice: 'تدريب', test: 'اختبار' },
            read: child => ({ level: child.level, plan: child.intervention || null, sessions: (child.sessions || []).filter(s => s.records?.length).map(s => {
                const skills = {}, add = (id, right) => { const k = skills[id] ||= { correct: 0, total: 0 }; k.total++; if (right) k.correct++; };
                for (const r of s.records) {
                    if (r.how || r.result) add('alone', r.how === 'alone' || r.result === 1);
                    if (r.how) add('helped', r.how !== 'together'); if (r.result) add('known', r.result < 3);
                    for (const [, missed] of r.clues || []) add('clues', !missed);
                }
                return { date: s.date, kind: 'assessment', source: s.mode, by: s.by, skills, raw: s };
            }) }) },
    ];

    /** The version of an app for one child. Since 2027 every app has one version for all ages; the pages still ask here. */
    const versionFor = app => app;

    // English names (the Arabic ones above are what the apps show).
    const EN = {
        voc: ['Vocabulary Builder', { receptive: 'Understanding', expressive: 'Naming' }, { workplace: 'Workplace', test: 'Understanding test', rapid: 'Naming test', matching: 'Matching', memory: 'Memory', where: 'Where?' }],
        senb: ['Sentences', { receptive: 'Understanding sentences', build: 'Building sentences', expressive: 'Saying sentences', 'en-receptive': 'Understanding, in English', 'en-build': 'Building, in English', 'en-expressive': 'Saying, in English' }, { road: 'Day', practice: 'Saying from pictures', test: 'Before and after test', workplace: 'Sentence board', comprehension: 'Understanding test', expressive: 'Expression test', game: 'Missing card', repetition: 'Repetition' }],
        taffaha: ['Sound Train', { units: 'Words and syllables', rhyme: 'Rhyme', edges: 'First and last sound', phonemes: 'Blending, segmenting, changing sounds' }, { road: 'Train', practice: 'Practice', test: 'Test' }],
        arabicsounds: ['My Sounds', { hear: 'Hearing sounds', different: 'Telling different sounds apart', similar: 'Telling similar sounds apart', judge: 'Hearing a mistake in a word', en: 'English sounds' }, { road: 'Road', practice: 'Game', test: 'Test', old: 'Practice' }],
        'auditory-rehabilitation': ['Sounds Around Me', { hear: 'Hearing sound and silence', know: 'Knowing sounds', near: 'Telling close sounds apart', noise: 'A sound in the noise', order: 'Remembering the order', act: 'What a sound means', en: 'In English' }, { road: 'Road', practice: 'Game', test: 'Test', old: 'Practice' }],
        follow: ['Follow Directions', { room: 'Directions in the room', real: 'With the body and real things', 'en-room': 'In the room, in English', 'en-real': 'For real, in English', one: 'One action', objects: 'Familiar objects', attributes: 'Colour and size', quantity: 'One, two, three', function: 'Object use', space: 'Place', two: 'Two steps in order', order: 'Objects in order', play: 'Two steps in play', condition: 'If…', three: 'Three steps' }, { road: 'Day', test: 'Before and after test', practice: 'Earlier practice', screen: 'Earlier screening' }],
        aural: ['My Routine', {}, { station: 'Station' }],
        articulation: ['Arabic Articulation', { syllables: 'Syllables', words: 'Words', phrases: 'Phrases', sentences: 'Sentences', stories: 'Stories', approaches: 'Approaches' }],
        'english-artic': ['My Artic', {}],
        bw: ['Before Words', { look: 'Looking at faces', ask: 'Asking', copy: 'Imitation', turns: 'Turn-taking', point: 'Following a point', sign: 'Gestures', show: 'Sharing', say: 'Sounds', en: 'In English' }, { road: 'Road', practice: 'Game', test: 'Test', count: 'Communication count', old: 'Session' }],
        fluency: ['Fluency Flow', { slow: 'Slow, easy talking', beat: 'Syllable talking', tools: 'Speech tools', brave: 'Confidence with others', studio: 'Chosen technique in reading', saying: 'Telling others about stuttering', ease: 'How easy talking was (daily rating)', T: 'Turtle talk (before 2027)', O: 'Easy start (before 2027)', B: 'Breathing (before 2027)', P: 'Smooth speech with pictures (before 2027)' }, { day: 'Practice of the day', session: 'Session', assessment: 'Assessment', practice: 'Practice', self: 'Rating of talking' }],
        songs: ['Yalla Sing', { tap: 'Word with the card', said: 'Word aloud' }, { words: 'Finishing the word', sing: 'The song' }],
        naming: ["What's My Name?", { alone: 'Names it alone', helped: 'Name with clues', clues: 'Clue answers', known: 'Knows the picture' }, { road: 'Road', practice: 'Practice', test: 'Test' }]
    };
    for (const app of APPS) { const [name, skills = {}, sources = {}] = EN[app.id] || []; app.en = name || app.name; app.skillsEn = skills; app.sourcesEn = sources; }

    const normalizeName = name => String(name || '').normalize('NFKC').replace(/[\u064B-\u0670\u065F\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    const sessionKey = s => { const r = s.raw; const id = r && typeof r === 'object' ? (r.id ?? r.started ?? r.startedAt ?? r.at ?? '') : ''; return `${id || ''}|${String(s.date || '').slice(0, 16)}|${s.source || ''}`; };
    const readOne = (app, child) => { try { const r = app.read(child); r.sessions = r.sessions.filter(s => s.date).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)); return r; } catch { return null; } };
    // This browser's own app accounts (same site as the apps), by the child's name.
    function local(name) {
        const key = normalizeName(name), out = [];
        for (const app of APPS) {
            let data = null; try { data = JSON.parse(localStorage.getItem(app.key)); } catch { /* none */ }
            for (const child of data?.children || []) {
                if (!child?.id || child.role === 'admin' || data.deletedChildren?.[child.id] || normalizeName(child.name) !== key) continue;
                const r = readOne(app, child); if (r) out.push({ app, child, from: null, updated: '', ...r });
            }
        }
        return out;
    }
    // Practice at home and in the clinic count together (2026-12-26): one child made of every device's saved answers, so the
    // app's own rule (three sessions in a row at 80%, every station…) sees all of them. The rest stays as on the main device.
    const LISTS = { voc: ['sessions'], senb: ['senb', 'sessions'], taffaha: [['taffaha', 'attempts'], ['taffaha', 'sessions']], follow: [['sessions'], ['follow', 'sessions']], songs: ['sessions'], naming: ['sessions'], aural: ['aural', 'log'],
        arabicsounds: ['soundApps', 'arabicsounds', 'sessions'], 'auditory-rehabilitation': ['soundApps', 'auditory-rehabilitation', 'sessions'], bw: ['bw', 'app', 'sessions'] };
    const at = (child, path) => path.reduce((o, k) => o?.[k], child), when = x => x.t || Date.parse(x.finished || x.date || x.started || x.startedAt || 0) || 0;
    // Articulation (Arabic and English) sends each goal's numbers with the child: the newest of every therapist device.
    function withGoals(main, accounts) {
        const all = accounts.map(a => a.child?.summary?.goals).filter(Boolean); if (all.length < 2) return main.child;
        const goals = {}; for (const one of all) for (const [id, n] of Object.entries(one)) if (!goals[id] || String(n.last) > String(goals[id].last)) goals[id] = n;
        return { ...main.child, summary: { ...main.child.summary, goals } };
    }
    function joined(main, accounts) {
        if (main.app.join) return main.app.join([main.child, ...accounts.filter(a => a !== main).map(a => a.child)]);
        const lists = LISTS[main.app.id]; if (accounts.length < 2 || !lists) return withGoals(main, accounts);
        const child = structuredClone(main.child); let box = child;
        for (const path of Array.isArray(lists[0]) ? lists : [lists]) {
            const seen = new Set(), all = []; box = child;
            for (const a of accounts) for (const x of at(a.child, path) || []) { const k = x.id ? `${x.id}|${when(x)}|${x.wordId || ''}` : `${when(x)}|${x.l || ''}${x.v || ''}${x.s || x.wordId || ''}`; if (!seen.has(k)) { seen.add(k); all.push(x); } }
            for (const k of path.slice(0, -1)) box = box[k] ||= {};
            box[path.at(-1)] = all.sort((a, b) => when(a) - when(b));
        }
        // The aural app also keeps the best score of each station: the best of every device.
        if (main.app.id === 'aural') for (const a of accounts) for (const [lesson, p] of Object.entries(a.child.aural?.progress || {})) {
            const mine = (box.progress ||= {})[lesson] ||= {};
            for (const field of ['best', 'pct', 'last']) for (const [k, v] of Object.entries(p[field] || {})) (mine[field] ||= {})[k] = Math.max(mine[field][k] || 0, v);
            for (const [k, r] of Object.entries(p.rate || {})) if (!(mine.rate ||= {})[k] || mine.rate[k].t < r.t) mine.rate[k] = r;
        }
        return child;
    }
    // Goals a phone at home added by itself: shown once the child has practised them (goals() checks), unless the
    // therapist took them out of the plan.
    function homeGoals(main, others) {
        const have = new Set((main.plan.goals || []).map(g => g.id)), out = new Set(main.plan.auto || []), list = [];
        for (const a of others) for (const g of a.plan.goals) { const id = g.id || g.prefix; if (!id || have.has(id) || out.has(id)) continue; have.add(id); list.push(g); }
        return list;
    }
    // Every app of one child: the database records plus this browser's accounts, joined per app.
    function of(name, records = [], options = {}) {
        const list = options.local === false ? [] : [...local(name)]; // a specialist's child is not this browser's child of the same name
        for (const rec of records) {
            const known = APPS.find(a => a.id === rec.app); if (!known || !rec.child) continue;
            const app = known, r = readOne(app, rec.child); if (!r) continue;
            const by = rec.child._by || {}; for (const s of r.sessions) s.by = by[sessionKey(s).split('|')[0]] || by[String(s.raw?.id ?? s.raw?.started ?? s.raw?.date ?? '')] || s.by || null;
            list.push({ app, child: rec.child, from: { role: rec.role, name: rec.label }, updated: rec.updated || '', ...r });
        }
        const byApp = new Map();
        for (const acc of list) {
            const g = byApp.get(acc.app.id) || { app: acc.app, accounts: [], sessions: [], seen: new Set() };
            g.accounts.push(acc);
            for (const s of acc.sessions) { const k = sessionKey(s); if (g.seen.has(k)) continue; g.seen.add(k); g.sessions.push({ ...s, by: s.by || acc.from?.role || 'therapist' }); }
            byApp.set(acc.app.id, g);
        }
        return [...byApp.values()].map(g => {
            if (g.app.join) { // devices of the clinic together, phones at home together
                const home = a => a.from?.role === 'parents'; g.sessions = [false, true].flatMap(side => { const list = g.accounts.filter(a => home(a) === side), r = list.length && readOne(g.app, g.app.join(list.map(a => a.child))); return r ? r.sessions.map(s => ({ ...s, by: s.by || (side ? 'parents' : list[0].from?.role || 'therapist') })) : []; });
                if (g.accounts.length > 1) { const seen = new Set(); g.sessions = g.sessions.filter(s => { const k = s.raw?.id?.startsWith?.('day-') ? Symbol() : sessionKey(s); return !seen.has(k) && seen.add(k); }); } // what both sides kept from the app before 2027 counts once
            }
            g.sessions.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
            // The plan and level: the therapist's own plan first (a phone at home builds its own automatic plan, which must
            // not replace it), else the one updated last (this browser's counts as newest).
            const mine = a => a.from?.role !== 'parents', withPlan = g.accounts.filter(a => a.plan?.goals?.length).sort((a, b) => mine(b) - mine(a) || ((b.from ? b.updated : '9') > (a.from ? a.updated : '9') ? 1 : -1));
            const main = withPlan[0] || g.accounts.find(mine) || g.accounts[0], plan = main.plan ? { ...main.plan, home: homeGoals(main, withPlan.slice(1)) } : null;
            delete g.seen; return { ...g, plan, child: joined(main, g.accounts), level: main.level || null, tests: g.sessions.filter(s => s.kind === 'assessment') };
        });
    }
    const percent = skill => skill?.total ? Math.round(skill.correct / skill.total * 100) : null;
    const scoreOf = session => { const parts = Object.values(session.skills || {}); const total = sum(parts, 'total'); return total ? Math.round(sum(parts, 'correct') / total * 100) : null; };
    // Each skill's % over the app's test days: { days: ['YYYY-MM-DD'…], lines: [[skill id, [{x, y}]]] }, x = index into days
    // (tests of one skill on the same day count together).
    const dayOf = d => { const t = new Date(d); return Number.isNaN(t.getTime()) ? String(d || '').slice(0, 10) : t.toISOString().slice(0, 10); };
    function series(group) {
        const days = [...new Set(group.tests.map(s => dayOf(s.date)))].sort(), sums = new Map();
        for (const s of group.tests) for (const [id, skill] of Object.entries(s.skills || {})) {
            if (!skill?.total) continue;
            const key = id + '|' + dayOf(s.date), t = sums.get(key) || { id, x: days.indexOf(dayOf(s.date)), correct: 0, total: 0 };
            t.correct += Number(skill.correct) || 0; t.total += Number(skill.total) || 0; sums.set(key, t);
        }
        const lines = new Map();
        for (const t of [...sums.values()].sort((a, b) => a.x - b.x)) { if (!lines.has(t.id)) lines.set(t.id, []); lines.get(t.id).push({ x: t.x, y: Math.round(t.correct / t.total * 100) }); }
        return { days, lines: [...lines] };
    }
    function totals(group) {
        const skills = Object.fromEntries(Object.keys(group.app.skills).map(id => { const parts = group.tests.map(s => s.skills[id]).filter(Boolean); const total = sum(parts, 'total'); return [id, { correct: sum(parts, 'correct'), total, percent: total ? Math.round(sum(parts, 'correct') / total * 100) : null }]; }));
        return { sessions: group.sessions.length, tests: group.tests.length, skills, last: group.sessions.at(-1)?.date || null };
    }
    // Goal banks: each app's own goal file(s), run in a sandbox once (needs the internet once).
    const banks = new Map();
    function bank(app) {
        if (!app.goals) return Promise.resolve(null);
        const id = app.id;
        if (!banks.has(id)) banks.set(id, Promise.all([].concat(app.goals).map(url => fetch(url).then(r => r.ok ? r.text() : Promise.reject(new Error(url))))).then(parts => parts.join(';\n'))
            .then(code => { const sandbox = {}; new Function('globalThis', 'window', 'self', 'module', code)(sandbox, sandbox, sandbox, undefined); return sandbox.InterventionGoals || null; })
            .catch(() => null));
        return banks.get(id);
    }
    // A goal's value: the therapist's rating when newer than the last measured session, else the app's estimate.
    // Without a plan, the app's ready plan for the child's level (سهل→بداية …) stands as a temporary plan.
    function goals(b, plan, child, level) {
        if (!b) return null;
        let temporary = false;
        if (!plan?.goals?.length) {
            const ready = b.PLANS?.[{ easy: 0, moderate: 1, advanced: 2, kids: 0, school: 1, adult: 2 }[level] ?? 0];
            if (!ready?.goals?.length) return null;
            plan = { goals: ready.goals.map(id => ({ id })) }; temporary = true;
        }
        const open = list => list.flatMap(goal => goal.prefix ? b.GOALS.flatMap(long => long.short).filter(item => item.id.startsWith(goal.prefix + '.')).map(item => ({ id: item.id })) : [goal]);
        let estimates = {}; try { estimates = b.estimate?.(child) || {}; } catch { /* old data */ }
        plan = { ...plan, goals: open(plan.goals) };
        const have = new Set([...plan.goals.map(goal => goal.id), ...(plan.auto || [])]);
        for (const goal of open(plan.home || [])) if (!have.has(goal.id) && estimates[goal.id]) { have.add(goal.id); plan.goals.push(goal); }
        if (b.migrate) plan = { ...plan, goals: b.migrate(plan.goals).goals }; // كلمة renamed its goals on 2026-12-21
        const rows = plan.goals.filter(goal => b.short(goal.id)).map(goal => {
            const est = estimates[goal.id], manualAt = goal.history?.at?.(-1)?.date;
            const manualFirst = goal.rating != null && (!est?.last || (manualAt && manualAt >= est.last));
            const value = manualFirst ? goal.rating : est?.percent ?? goal.rating ?? null;
            const long = b.short(goal.id).long;
            return { id: goal.id, text: b.short(goal.id).text, long: long?.title || '', longId: long?.id || '', area: long?.area || '', percent: value, history: est?.history ? daily(est.history) : null, name: [long?.title, b.short(goal.id).where].filter(Boolean).join(' · '), achieved: goal.achieved || est?.achieved || null, by: manualFirst ? 'therapist' : est ? 'app' : null };
        });
        const done = rows.filter(r => r.achieved), working = rows.filter(r => !r.achieved);
        let next = []; try { next = (b.suggest?.(plan.goals.map(g => g.id), done.map(r => r.id)) || []).map(id => ({ id, text: b.short(id)?.text || id, long: b.short(id)?.long?.title || '', longId: b.short(id)?.long?.id || '', area: b.short(id)?.long?.area || '' })); } catch { /* none */ }
        const measured = rows.filter(r => r.percent != null);
        return { done, working, next, temporary, percent: measured.length ? Math.round(sum(measured, 'percent') / measured.length) : null };
    }
    // Minutes at home per phone: { phone: { app: [minutes per day] } }. A phone that was signed out and in again sends the
    // same days under two numbers: when three days or more match, it is one phone and counts once.
    function oncePerPhone(phones) {
        const ids = Object.keys(phones);
        for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
            const a = phones[ids[i]], b = phones[ids[j]]; if (!a || !b) continue;
            let same = 0, other = 0;
            for (const app of Object.keys(a)) a[app].forEach((m, k) => { const n = b[app]?.[k] || 0; if (m && n) { if (m === n) same++; else other++; } });
            if (same < 3 || same <= other * 3) continue;
            for (const app of Object.keys(b)) { const x = a[app] || [], y = b[app]; a[app] = Array.from({ length: Math.max(x.length, y.length) }, (_, k) => Math.max(x[k] || 0, y[k] || 0)); }
            delete phones[ids[j]];
        }
        return phones;
    }
    root.FDApps = { APPS, versionFor, oncePerPhone, of, series, totals, bank, goals, percent, scoreOf, normalizeName };
})(globalThis);
