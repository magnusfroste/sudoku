#!/usr/bin/env python3
"""mp3.py – records every line in public/rader.js with Shipholm's voice omni (tool speak).
Run: python3 mp3.py   (needs speak() from an omni helper on sys.path, see OMNI_PATH)."""
import hashlib, json, os, subprocess, sys
sys.path.insert(0, os.environ.get("OMNI_PATH", "."))
from omni import speak

HERE = os.path.dirname(os.path.abspath(__file__))
LJUD = os.path.join(HERE, "public", "ljud")
os.makedirs(LJUD, exist_ok=True)
R = json.loads(subprocess.check_output(["node", "-e",
    "global.window={};require('./public/rader.js');process.stdout.write(JSON.stringify(window.RADER))"], cwd=HERE).decode())
lines = list(dict.fromkeys(R.values()))
mapp, saknas = {}, []
for text in lines:
    fid = hashlib.sha1(("omni|" + text).encode("utf-8")).hexdigest()[:10]
    path = os.path.join(LJUD, fid + ".mp3")
    if (os.path.exists(path) and os.path.getsize(path) > 400) or speak(text, path):
        mapp[text] = fid
    else:
        saknas.append(text)
open(os.path.join(LJUD, "lines.js"), "w", encoding="utf-8").write(
    "window.__ROST = " + json.dumps(mapp, ensure_ascii=False, indent=1) + ";\n")
print(f"{len(mapp)}/{len(lines)} lines recorded, {len(saknas)} missing")
for t in saknas:
    print("  MISSING:", t)
