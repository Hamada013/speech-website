"""Transcription helper for the SSI-4 page. Runs on the therapist's Mac only (127.0.0.1:8879): the page sends a recording,
gets back words with times and possible stutters. Nothing leaves the Mac and nothing is kept: the temporary copy is deleted.
Start it with start.command (double-click)."""
import difflib, json, os, re, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import numpy as np
from faster_whisper import WhisperModel

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from detect import detect

PORT, MODEL, LIMIT = 8879, os.environ.get('SSI4_MODEL', 'medium'), 80_000_000
ORIGINS = {'http://localhost:5502', 'http://127.0.0.1:5502', 'https://hamada013.github.io'}
# Lines Whisper invents over silence.
INVENTED = re.compile(r'اشتركوا في القناة|ترجمة نانسي|شكرا للمشاهدة|[Tt]hanks? (you )?for watching')
lock, model = threading.Lock(), None


def plain(w):
    w = re.sub(r'[^\u0621-\u064Aa-z0-9]', '', re.sub(r'[\u064B-\u0652\u0670\u0640]', '', w.lower()))
    return w.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي')


def transcribe(path, text, lang):
    global model
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True)
    a = np.frombuffer(raw.stdout, np.float32)
    if len(a) < 8000:
        raise ValueError('short')
    with lock:
        if model is None:
            model = WhisperModel(MODEL, device='cpu', compute_type='int8')
        segs = [s for s in model.transcribe(a, language=lang, word_timestamps=True, condition_on_previous_text=False)[0] if not INVENTED.search(s.text)]
    words = [{'w': w.word.strip(), 's': round(w.start, 2), 'e': round(w.end, 2)} for s in segs for w in s.words if w.word.strip() and w.end > w.start]
    last, match = None, None
    if text and words:
        words, last, match = align(text.split(), words)
    ends = [w['e'] for w in words if 's' in w and re.search(r'[.،؟!:,?]$', w['w'])]
    found = detect(a, ends)
    timed = [i for i, w in enumerate(words) if 's' in w]
    for f in found:
        if not timed:
            break
        # The stutter comes just before its word: the word that starts as it starts, else the one that starts nearest its end.
        start = lambda i: words[i]['s']
        at = [i for i in timed if abs(start(i) - f['s']) < .35] or timed
        i = min(at, key=lambda i: abs(start(i) - (f['s'] if len(at) < len(timed) else f['e'])))
        f['i'] = i
    return {'words': words, 'last': last, 'match': match, 'found': [f for f in found if 'i' in f], 'seconds': round(len(a) / 16000, 1)}


def align(text, heard):
    """Reading: the words are the passage's own; each gets the time of the word heard in its place. `last` = last word read,
    and how well the two texts match (0 to 1)."""
    out, last = [{'w': w} for w in text], None
    m = difflib.SequenceMatcher(None, [plain(w) for w in text], [plain(h['w']) for h in heard], autojunk=False)
    for op, a0, a1, b0, b1 in m.get_opcodes():
        if op == 'equal' or (op == 'replace' and b1 > b0):
            if op == 'replace' and a1 == len(text) and a1 - a0 > 2 * (b1 - b0) + 1:
                a1 = a0 + (b1 - b0)            # stopped before the end
            for n, i in enumerate(range(a0, a1)):
                h = heard[min(b1 - 1, b0 + n * (b1 - b0) // (a1 - a0))]
                out[i].update(s=h['s'], e=h['e']); last = i
    return out, last, round(m.ratio(), 2)


class Handler(BaseHTTPRequestHandler):
    def allowed(self):
        # Only this site's own pages, and only when addressed as this Mac.
        return self.headers.get('Origin') in ORIGINS and self.headers.get('Host', '').split(':')[0] in ('127.0.0.1', 'localhost')

    def reply(self, code, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        if self.headers.get('Origin') in ORIGINS:
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
            self.send_header('Access-Control-Allow-Private-Network', 'true')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Vary', 'Origin')
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.reply(200 if self.allowed() else 403, {})

    def do_GET(self):
        ok = self.allowed() and urlparse(self.path).path == '/health'
        self.reply(200 if ok else 403, {'ok': ok})

    def do_POST(self):
        url, size = urlparse(self.path), int(self.headers.get('Content-Length') or 0)
        if not self.allowed() or url.path != '/transcribe':
            return self.reply(403, {'error': 'not allowed'})
        if not 0 < size <= LIMIT:
            return self.reply(413, {'error': 'size'})
        path = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix='.audio') as f:
                path = f.name
                f.write(self.rfile.read(size))
            query = parse_qs(url.query)
            t, out = time.time(), transcribe(path, query.get('text', [''])[0], 'en' if query.get('lang') == ['en'] else 'ar')
            print(f"{out['seconds']} s of audio in {time.time() - t:.0f} s", flush=True)
            self.reply(200, out)
        except ValueError as e:
            self.reply(422, {'error': str(e)})
        except Exception as e:
            print('error:', e, flush=True)
            self.reply(500, {'error': 'failed'})
        finally:
            if path and os.path.exists(path):
                os.unlink(path)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    print(f'SSI-4 helper is ready on this Mac (port {PORT}). Keep this window open; close it to stop.', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
