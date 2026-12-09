#!/usr/bin/env python3
"""
Local Laptop Studio Server for 7508 56th Ave NE 3D House Remodel.
Serves the web app on http://127.0.0.1:8080 and writes changes directly to design.json.
Commit & push design.json to GitHub so iPhone/iPad (GitHub Pages) always load the latest design.
"""
import json
import os
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
DESIGN_PATH = os.path.join(ROOT, "design.json")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080


class StudioHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # Prevent stale caching of design.json or index.html during local editing
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def _send_json(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?")[0] == "/api/capabilities":
            self._send_json(200, {"localWrite": True, "file": "design.json"})
            return
        super().do_GET()

    def do_POST(self):
        if self.path.split("?")[0] == "/api/save-design":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > 25 * 1024 * 1024:
                    self._send_json(400, {"ok": False, "error": "Invalid payload size"})
                    return
                raw = self.rfile.read(length)
                parsed = json.loads(raw.decode("utf-8"))
                if not isinstance(parsed, dict) or "exterior" not in parsed or "rooms" not in parsed:
                    self._send_json(400, {"ok": False, "error": "Invalid design JSON structure"})
                    return
                formatted = json.dumps(parsed, indent=2) + "\n"
                tmp_path = DESIGN_PATH + ".tmp"
                with open(tmp_path, "w", encoding="utf-8") as f:
                    f.write(formatted)
                os.replace(tmp_path, DESIGN_PATH)
                self._send_json(200, {"ok": True, "bytes": len(formatted)})
            except Exception as exc:
                self._send_json(500, {"ok": False, "error": str(exc)})
            return
        self._send_json(404, {"ok": False, "error": "Not found"})


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), StudioHandler)
    url = f"http://127.0.0.1:{PORT}/"
    print(f"7508 56th Ave NE — 3D Studio running at {url}")
    print(f"Saves directly to: {DESIGN_PATH}")
    print("Press Ctrl+C to stop.")
    if "--no-open" not in sys.argv:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
