import functools
import http.server
import socket
import socketserver
import threading
import time
import webbrowser
import os

GALLERY_DIR = os.path.dirname(os.path.abspath(__file__))


def find_free_port(preferred=8765):
    for port in range(preferred, preferred + 30):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return 0


def main():
    port = find_free_port(8765)
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=GALLERY_DIR)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", port), handler) as httpd:
        url = f"http://127.0.0.1:{httpd.server_address[1]}"
        print(f"Wallpaper Gallery is running at: {url}", flush=True)
        print("Passcode (default): 2026  (Edit site-config.js to change)", flush=True)
        print("Keep this window open while browsing. Press Ctrl+C to stop.", flush=True)

        def _open():
            time.sleep(0.4)
            webbrowser.open(url)

        threading.Thread(target=_open, daemon=True).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()
