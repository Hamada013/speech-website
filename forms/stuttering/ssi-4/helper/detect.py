"""Finds places that MAY be stuttering in 16 kHz mono speech, from the sound only (Whisper writes clean words and drops
them). Three kinds: 'rep' (a short piece of sound said again and again), 'pro' (one sound held), 'block' (a silence in the
middle of a phrase). These are suggestions for the therapist to confirm by ear, not a diagnosis."""
import numpy as np

SR, HOP, WIN = 16000, 160, 400          # 10 ms steps
REP_SIM, REP_DIP, REP_LEN = .9, .5, 6    # tuned on synthetic stutters (two voices); real speech still needs checking


def features(a):
    """Per 10 ms: log band energies (24 mel bands) and loudness in dB."""
    n = max(1, 1 + (len(a) - WIN) // HOP)
    if len(a) < WIN:
        a = np.pad(a, (0, WIN - len(a)))
    frames = a[np.arange(WIN)[None, :] + HOP * np.arange(n)[:, None]] * np.hanning(WIN)
    power = np.abs(np.fft.rfft(frames, 512)) ** 2
    mel = lambda f: 2595 * np.log10(1 + f / 700)
    edges = np.interp(np.linspace(mel(80), mel(7600), 26), mel(np.linspace(0, SR / 2, 257)), np.arange(257))
    bins = np.arange(257)
    bank = np.array([np.clip(np.minimum((bins - l) / max(c - l, 1), (r - bins) / max(r - c, 1)), 0, None)
                     for l, c, r in zip(edges, edges[1:], edges[2:])])
    return np.log(power @ bank.T + 1e-8), 10 * np.log10(power.sum(1) + 1e-8)


def runs(mask, least):
    """(start, end) of every stretch of True at least `least` frames long."""
    d = np.diff(np.concatenate([[0], mask.astype(int), [0]]))
    return [(s, e) for s, e in zip(np.where(d == 1)[0], np.where(d == -1)[0]) if e - s >= least]


def detect(a, phrase_ends=()):
    """phrase_ends: times (s) where a pause is ordinary (after . ، ؟ in the text)."""
    mel, db = features(a)
    floor, top = np.percentile(db, 5), np.percentile(db, 95)
    loud = db > max(floor + 8, top - 32)
    found = []
    # Held sound: the spectrum barely changes for 0.35 s or more.
    shape = mel - mel.mean(1, keepdims=True)
    unit = shape / (np.linalg.norm(shape, axis=1, keepdims=True) + 1e-6)
    lag = 8
    same = np.zeros(len(unit), bool)
    same[:-lag] = ((unit[:-lag] * unit[lag:]).sum(1) > .95) & loud[:-lag] & loud[lag:]
    # One odd frame does not break a held sound.
    for s, e in runs(~same, 1):
        if e - s <= 3 and s > 0 and e < len(same):
            same[s:e] = True
    found += [('pro', s, e + lag) for s, e in runs(same, 35)]
    # Quiet gaps between repetitions keep a faint copy of the sound (codec, room): count them as silence.
    unit = unit * loud[:, None]
    # Repeated piece: a short piece of sound that comes back 0.14–0.5 s later, after the sound in between was different
    # (a steady vowel matches itself at every step, so it has no such dip).
    W = 14
    def patch(k):
        sim = (unit[:-k] * unit[k:]).sum(1)
        return np.convolve(sim, np.ones(W) / W, 'same')
    near = np.ones(len(unit)); best = np.zeros(len(unit)); at = np.zeros(len(unit), int)
    for k in range(5, 51):
        if k >= len(unit):
            break
        sim = patch(k)
        if k >= 14:
            heard = np.convolve(loud, np.ones(W) / W, 'same')
            score = np.where((sim > REP_SIM) & (sim - near[:-k] > REP_DIP) & (heard[:-k] > .55) & (heard[k:] > .55), sim, 0)
            better = score > best[:-k]
            best[:-k][better] = score[better]; at[:-k][better] = k
        near[:-k] = np.minimum(near[:-k], sim)
    for s, e in runs(best > 0, REP_LEN):
        k = int(np.median(at[s:e]))
        if any(kind == 'pro' and s < pe and e + k > ps for kind, ps, pe in found):
            continue
        found.append(('rep', max(0, s - 5), min(len(unit), e + k)))
    # Silence inside a phrase.
    speech = np.where(loud)[0]
    if len(speech):
        for s, e in runs(~loud, 45):
            if s > speech[0] and e < speech[-1] and not any(abs(s * .01 - t) < .6 or s * .01 - .3 < t < e * .01 + .3 for t in phrase_ends):
                found.append(('block', s, e))
    found.sort(key=lambda x: x[1])
    out = []
    for kind, s, e in found:
        if out and s <= out[-1][2] + 12 and (kind == out[-1][0] or s < out[-1][2]):
            out[-1] = (out[-1][0], out[-1][1], max(e, out[-1][2])); continue
        out.append((kind, s, e))
    return [{'kind': k, 's': round(float(s) * .01, 2), 'e': round(float(e) * .01, 2)} for k, s, e in out]
