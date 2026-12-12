"""Run the built UI against an isolated local server."""
import socket
import subprocess
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

import uvicorn

from main import create_app


def run() -> None:
    with TemporaryDirectory() as directory, socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        app = create_app(Path(directory) / "test.db")
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        thread = Thread(target=server.run, kwargs={"sockets": [listener]})
        thread.start()
        try:
            deadline = time.monotonic() + 15
            while not server.started:
                if not thread.is_alive() or time.monotonic() > deadline:
                    raise RuntimeError("Test server failed to start")
                time.sleep(0.05)
            subprocess.run(["node", "browser.mjs", f"http://127.0.0.1:{port}"], check=True)
        finally:
            server.should_exit = True
            thread.join()


if __name__ == "__main__":
    run()
