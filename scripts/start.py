"""Set up and start PayResolve with one command. Safe to run again.

Windows: double-click start.bat. Mac or Linux: python3 scripts/start.py
"""
import os
import secrets
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PYTHON = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
URL = "http://localhost:8000"


def stop(message: str) -> None:
    sys.exit(f"\n{message}\n")


def env_value(name: str) -> str:
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith(name + "="):
            return line.split("=", 1)[1].strip()
    return ""


def main() -> None:
    if sys.version_info < (3, 11):
        stop(f"PayResolve needs Python 3.11 or later. This is {sys.version.split()[0]}. Install a newer one from python.org.")
    os.chdir(ROOT)
    with socket.socket() as probe:
        if probe.connect_ex(("127.0.0.1", 8000)) == 0:
            stop("Port 8000 is already in use. PayResolve may already be running: open " + URL)

    if not PYTHON.exists():
        print("1/4  Creating a private Python environment...")
        subprocess.run([sys.executable, "-m", "venv", ".venv"], check=True)
    print("2/4  Installing packages. The first time can take a few minutes...")
    subprocess.run([str(PYTHON), "-m", "pip", "install", "-q", "--disable-pip-version-check", "-r", "requirements-dev.txt"], check=True)

    if not (ROOT / ".env").exists():
        text = (ROOT / ".env.example").read_text(encoding="utf-8")
        text = text.replace("OPS_PASSWORD=choose-a-password", "OPS_PASSWORD=" + secrets.token_hex(4))
        text = text.replace("RAZORPAY_WEBHOOK_SECRET=choose-a-long-random-secret", "RAZORPAY_WEBHOOK_SECRET=" + secrets.token_hex(24))
        (ROOT / ".env").write_text(text, encoding="utf-8")

    first_run = not (ROOT / "payresolve.db").exists() and not env_value("DATABASE_URL")
    print("3/4  Starting PayResolve...")
    app = subprocess.Popen([str(PYTHON), "-m", "uvicorn", "payresolve.app:create_app", "--factory", "--log-level", "warning"])
    try:
        for _ in range(60):
            if app.poll() is not None:
                stop("PayResolve stopped while starting. The reason is shown above.")
            try:
                urllib.request.urlopen(URL + "/health", timeout=2).close()
                break
            except (urllib.error.URLError, OSError):
                time.sleep(0.5)
        else:
            stop("PayResolve did not start within 30 seconds.")
        if first_run:
            print("4/4  Adding sample cases...")
            subprocess.run([str(PYTHON), "scripts/simulate.py"], check=True)
        print(f"\nPayResolve is running at {URL}\n  Username: anything\n  Password: {env_value('OPS_PASSWORD')}\n\nKeep this window open. Press Ctrl+C to stop.\n")
        if "--no-browser" not in sys.argv:
            webbrowser.open(URL)
        app.wait()
    except KeyboardInterrupt:
        print("\nPayResolve has stopped.")
    finally:
        if app.poll() is None:
            app.terminate()
            app.wait(timeout=10)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError:
        stop("A setup step failed. The reason is shown above.")
