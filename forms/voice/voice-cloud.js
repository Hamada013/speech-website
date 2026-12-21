/* Saves a voice form under its case on the clinic board (forms/dashboard), like the other forms.
   - The board opens a form with ?case=<child id>; without it the typed name finds the case.
   - Forms never add cases: no matching case (or no connection) keeps the visit on this device under
     «غير مرتبطة» on the board, to attach there later.
   - The «النتائج» section is always in Arabic: the board reads its labels and «N من M» values back for its graphs.
   Used by voice/assessment, voice/assessment arabic and voice/SVHI (each passes its own details). */
window.VoiceCloud = (() => {
    'use strict';
    const caseId = new URLSearchParams(location.search).get('case') || '';
    const UNLINKED = 'speech-forms-unlinked';
    const started = 'voice-' + Date.now().toString(36);
    const isAr = () => (document.documentElement.lang || '').startsWith('ar');
    const T = (ar, en) => (isAr() ? ar : en);
    const NA = /^(N\/A|غير متوفر|غير محدد|—|-)?$/i;

    // Report text → sections. A line ending in ":" starts a section; «- label: value» and «label: value» lines are its items.
    function parse(text, { skip = [] } = {}) {
        const out = [];
        let cur = null;
        for (const raw of String(text || '').split('\n')) {
            const line = raw.trim();
            if (!line || /^[=\-]{3,}$/.test(line)) continue;
            if (!line.startsWith('-') && /[:：]$/.test(line)) { cur = { title: line.slice(0, -1).trim(), items: [] }; out.push(cur); continue; }
            const m = /^-?\s*([^:]+?):\s*(.*)$/.exec(line);
            if (!m || !cur) continue;
            const [, label, value] = m;
            if (NA.test(value.trim()) || skip.some(s => label.trim() === s)) continue;
            cur.items.push({ label: label.trim(), value: value.trim() });
        }
        return out.filter(s => s.items.length);
    }

    function keep(details) {
        try {
            const list = JSON.parse(localStorage.getItem(UNLINKED) || '[]').filter(x => x.id !== started);
            list.push({ id: started, kept: new Date().toISOString(), details: { ...details, child: { name: details.child.name, birth: details.child.birth || undefined } } });
            localStorage.setItem(UNLINKED, JSON.stringify(list));
            return true;
        } catch { return false; }
    }

    /** host: element the save row goes after. details(): { form, title, date, examiner, child: { name, birth? }, sections }.
     *  className: the form's own button class. prefill(child): fills the name and birth from the case opened by the board. */
    function mount({ host, details, className = '', prefill }) {
        let cloudId = null, savedFor = '';
        const row = document.createElement('div');
        row.className = 'vc-save';
        row.innerHTML = `<button type="button" class="${className} vc-btn"></button><p class="vc-status" role="status" aria-live="polite"></p>`;
        host.after(row);
        if (!document.getElementById('vc-style')) document.head.insertAdjacentHTML('beforeend', '<style id="vc-style">.vc-save{margin-block:12px}.vc-save .vc-btn{margin:0}.vc-status{margin:8px 0 0;font-size:.95rem;color:#374151;line-height:1.6}.vc-status:empty{display:none}</style>');
        const button = row.querySelector('button'), status = row.querySelector('.vc-status');
        const label = () => { button.textContent = T('حفظ في ملف الحالة', 'Save to the case file'); };
        label();
        new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
        const say = text => { status.textContent = text; };

        button.addEventListener('click', async () => {
            const d = details();
            if (!String(d.child?.name || '').trim()) { say(T('اكتب اسم الحالة أولاً.', 'Type the name first.')); return; }
            if (caseId) d.child.id = caseId;
            // A different case on the same page is a new assessment, not an update of the last one.
            const who = caseId || d.child.name.trim();
            if (who !== savedFor) cloudId = null;
            button.disabled = true; say(T('جارٍ الحفظ…', 'Saving…'));
            try {
                if (!window.SpeechCloud) throw Object.assign(Error('offline'), { code: 'unavailable' });
                if (!(await window.SpeechCloud.user())) await window.SpeechCloud.signIn();
                cloudId = (await window.SpeechCloud.saveAssessment({ ...d, assessmentId: cloudId || undefined })).assessmentId;
                savedFor = who;
                say(T('حُفظ في ملف الحالة. الحفظ مرة أخرى يحدّث التقييم نفسه.', 'Saved to the case file. Saving again updates the same assessment.'));
            } catch (error) {
                const why = error?.code === 'no-child' ? T('لا توجد حالة بهذا الاسم في لوحة العيادة.', 'No case with this name on the clinic board.')
                    : (window.SpeechCloud?.explain?.(error) || T('تعذّر الحفظ.', 'Could not save.'));
                say(`${why} ${keep(d) ? T('حُفظ على هذا الجهاز في «غير مرتبطة» بلوحة العيادة.', 'Kept on this device under «غير مرتبطة» on the clinic board.') : ''}`.trim());
            } finally { button.disabled = false; }
        });

        // Opened from the board: fill the name (and birth) from the case when this device is already signed in.
        if (caseId && prefill) (async () => {
            try {
                if (!window.SpeechCloud || !(await window.SpeechCloud.user())) return;
                const child = (await window.SpeechCloud.children()).find(c => c.id === caseId);
                if (child) prefill(child);
            } catch { /* offline: the therapist types the name */ }
        })();
        return row;
    }

    return { mount, parse, caseId };
})();
