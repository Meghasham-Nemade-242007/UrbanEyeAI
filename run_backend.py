import os
import sys
import webbrowser
import uvicorn
from pathlib import Path

# Add project root to Python module path
BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR))

from backend.config import HOST, PORT
from backend.database import init_db
from backend.seed_data import seed_database_if_empty

def main():
    print("=" * 70)
    print("  URBANEYE AI - Mobile Bus Urban Sensing Platform")
    print("  Turning Public Buses into Mobile AI-Powered Urban Sensors")
    print("=" * 70)
    print(f"[*] Initializing Database Schema...")
    init_db()
    seed_database_if_empty()

    url = f"http://localhost:{PORT}"
    print(f"[+] Launching UrbanEye AI Dashboard at: {url}")
    print("[*] Press Ctrl+C to terminate the server.\n")

    try:
        webbrowser.open(url)
    except Exception:
        pass

    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=False)

if __name__ == "__main__":
    main()
