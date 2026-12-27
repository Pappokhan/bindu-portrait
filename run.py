import os
import threading
import webbrowser

from waitress import serve

from bindu import create_app

app = create_app()

if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    address = f"http://127.0.0.1:{port}"
    print(f"Bindu is running at {address}")
    print("Press Ctrl+C to stop.")
    if os.environ.get("OPEN_BROWSER", "1") == "1":
        threading.Timer(1.2, webbrowser.open, args=(address,)).start()
    serve(app, host=host, port=port, threads=12)
