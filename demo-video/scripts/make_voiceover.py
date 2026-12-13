"""Generate the narration with a Pakistani neural voice (Microsoft Edge TTS,
no API key) and write per-scene MP3s plus their durations for Remotion.

    pip install edge-tts
    python scripts/make_voiceover.py            # uses scripts/voiceover.json
    python scripts/make_voiceover.py --voice ur-PK-AsadNeural   # male voice
"""
import argparse
import asyncio
import json
import subprocess
import time
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
FPS = 30


async def speak(text: str, voice: str, rate: str, out: Path) -> None:
    for attempt in range(4):  # the service occasionally drops a connection
        try:
            await edge_tts.Communicate(text, voice, rate=rate).save(str(out))
            if out.stat().st_size > 0:
                return
        except Exception:
            pass
        time.sleep(2 + attempt * 2)
    raise SystemExit(f"Could not generate {out.name}")


def seconds(path: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice")
    args = ap.parse_args()
    cfg = json.loads((ROOT / "scripts/voiceover.json").read_text())
    voice = args.voice or cfg["voice"]
    out_dir = ROOT / "public/voiceover"
    out_dir.mkdir(parents=True, exist_ok=True)
    timing = {}
    for scene in cfg["scenes"]:
        mp3 = out_dir / f"{scene['id']}.mp3"
        asyncio.run(speak(scene["text"], voice, cfg["rate"], mp3))
        timing[scene["id"]] = {"seconds": round(seconds(mp3), 3), "frames": int(seconds(mp3) * FPS) + 1, "text": scene["text"]}
        print(f"{scene['id']:8} {timing[scene['id']]['seconds']:5.2f}s")
    (ROOT / "src/voiceover.json").write_text(json.dumps({"voice": voice, "fps": FPS, "scenes": timing}, indent=1))


if __name__ == "__main__":
    main()
