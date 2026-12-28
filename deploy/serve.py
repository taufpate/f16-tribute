#!/usr/bin/env python3
"""Sirve el sitio estático detrás del túnel: rangos para video, gzip precomprimido y caché. Solo biblioteca estándar."""
import mimetypes, os, re, sys
from email.utils import formatdate
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

ROOT = os.path.realpath(sys.argv[1]); PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8416
TYPES = {'.webp': 'image/webp', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.woff2': 'font/woff2',
         '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.xml': 'application/xml'}

class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'; server_version = 'f16'; sys_version = ''; timeout = 60
    def do_GET(self): self.reply(True)
    def do_HEAD(self): self.reply(False)
    def log_message(self, *a): pass

    def find(self):
        path = unquote(urlsplit(self.path).path)
        if '\0' in path or '\\' in path or any(p.startswith('.') for p in path.split('/')): return None, 404
        full = os.path.realpath(os.path.join(ROOT, path.lstrip('/')))
        if full != ROOT and not full.startswith(ROOT + os.sep): return None, 404
        if os.path.isdir(full):
            if not path.endswith('/'): return re.sub('^/+', '/', path) + '/', 308
            full = os.path.join(full, 'index.html')
        if full.endswith('.gz') or not os.path.isfile(full): return None, 404
        return full, 200

    def reply(self, body):
        f, code = self.find()
        if code == 308: self.send_response(308); self.send_header('Location', f); self.send_header('Content-Length', '0'); self.end_headers(); return
        if code == 404: f = os.path.join(ROOT, '404.html')
        ext = os.path.splitext(f)[1]; src = f; gz = os.path.isfile(f + '.gz')
        if gz and 'gzip' in self.headers.get('Accept-Encoding', '') and 'Range' not in self.headers: src = f + '.gz'
        with open(src, 'rb') as fh:
            st = os.fstat(fh.fileno()); size = st.st_size; tag = f'"{int(st.st_mtime):x}-{size:x}"'
            a, b = 0, size - 1; r = re.fullmatch(r'bytes=(\d*)-(\d*)', self.headers.get('Range', '')) if code == 200 else None
            if code == 200 and self.headers.get('If-None-Match', '').replace('W/', '') == tag: code = 304
            elif r and (r[1] or r[2]) and self.headers.get('If-Range', tag) == tag:
                if r[1]: a = int(r[1]); b = min(int(r[2]), b) if r[2] else b
                else: a = max(0, size - int(r[2]))
                code = 206 if a <= b else 416
            self.send_response(code)
            self.send_header('Content-Type', TYPES.get(ext) or mimetypes.guess_type(f)[0] or 'application/octet-stream')
            if src != f: self.send_header('Content-Encoding', 'gzip')
            if gz: self.send_header('Vary', 'Accept-Encoding')
            self.send_header('Cache-Control', 'public, max-age=31536000, immutable' if '/_next/static/' in f and code != 404 else 'no-cache' if ext in ('.html', '.txt', '.xml') else 'public, max-age=86400')
            self.send_header('ETag', tag); self.send_header('Last-Modified', formatdate(st.st_mtime, usegmt=True)); self.send_header('Accept-Ranges', 'bytes')
            self.send_header('X-Content-Type-Options', 'nosniff'); self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin'); self.send_header('X-Frame-Options', 'SAMEORIGIN')
            if code == 206: self.send_header('Content-Range', f'bytes {a}-{b}/{size}')
            if code == 416: self.send_header('Content-Range', f'bytes */{size}')
            n = 0 if code in (304, 416) else b - a + 1
            if code != 304: self.send_header('Content-Length', str(n))
            self.end_headers()
            if not body or not n: return
            fh.seek(a)
            try:
                while n > 0:
                    d = fh.read(min(262144, n))
                    if not d: break
                    self.wfile.write(d); n -= len(d)
            except (BrokenPipeError, ConnectionResetError, TimeoutError): self.close_connection = True

class Server(ThreadingHTTPServer):
    daemon_threads = True; request_queue_size = 128
    def handle_error(self, *a): pass

if __name__ == '__main__': Server(('127.0.0.1', PORT), H).serve_forever()  # solo local: hacia fuera sale por el túnel
