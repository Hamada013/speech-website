/* Recording for the SSI-4 page. Audio stays on this device (IndexedDB 'ssi4-audio'); it is never sent to the clinic cloud.
     SSIAudio.start(onLevel) → { stop(), pause(), resume() }      SSIAudio.keep/get/drop(id)
     SSIAudio.helper() → is the transcription helper running on this Mac?   SSIAudio.transcribe(blob, text, 'ar' | 'en') → result */
(() => {
    'use strict';
    const HELPER = 'http://127.0.0.1:8879';
    const db = () => new Promise((ok, no) => {
        const r = indexedDB.open('ssi4-audio', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('audio');
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    const op = async (mode, run) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('audio', mode), q = run(t.objectStore('audio')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };

    async function start(onLevel) {
        // The browser's voice clean-up is off: it can swallow quiet repetitions and blocks.
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const type = ['audio/webm;codecs=opus', 'audio/mp4'].find(x => MediaRecorder.isTypeSupported(x));
        const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 96000 } : undefined), parts = [];
        rec.ondataavailable = e => e.data.size && parts.push(e.data);
        const ctx = new AudioContext(), meter = ctx.createAnalyser(), data = new Uint8Array(512); meter.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(meter);
        let alive = true;
        (function tick() { if (!alive) return; meter.getByteTimeDomainData(data); onLevel?.(rec.state === 'recording' ? Math.min(1, Math.max(...data.map(v => Math.abs(v - 128))) / 70) : 0); requestAnimationFrame(tick); })();
        rec.start(1000);
        return {
            pause: () => rec.state === 'recording' && rec.pause(), resume: () => rec.state === 'paused' && rec.resume(),
            stop: () => new Promise(ok => {
                rec.onstop = () => { alive = false; stream.getTracks().forEach(t => t.stop()); ctx.close(); ok(new Blob(parts, { type: rec.mimeType })); };
                rec.state === 'inactive' ? rec.onstop() : rec.stop();
            })
        };
    }
    async function helper() {
        try { return (await fetch(HELPER + '/health', { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; }
    }
    async function transcribe(blob, text, lang) {
        const res = await fetch(`${HELPER}/transcribe?lang=${lang}${text ? `&text=${encodeURIComponent(text)}` : ''}`, { method: 'POST', body: blob });
        const out = await res.json(); if (!res.ok) throw new Error(out.error || 'helper'); return out;
    }
    window.SSIAudio = { start, helper, transcribe, keep: (id, blob) => op('readwrite', s => s.put(blob, id)), get: id => op('readonly', s => s.get(id)), drop: id => op('readwrite', s => s.delete(id)) };
})();
