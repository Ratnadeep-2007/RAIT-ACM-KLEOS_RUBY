"""
faster-whisper STT Microservice
================================
Runs on http://localhost:8001

Endpoints:
  GET  /health        → {"status": "ok", "model": "tiny"}
  POST /transcribe    → Multipart audio file → {"transcript": "...", "language": "en", "duration": 6.0}

Audio format: WebM, WAV, OGG, MP3 — anything ffmpeg/av can decode.
Model: WhisperModel("tiny", device="cpu", compute_type="int8")
"""

import io
import sys
import logging
import tempfile
import os

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# ── Add the faster-whisper package to sys.path ──────────────────────────────
# We are running from the faster-whisper/ directory, so the package is here.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from faster_whisper import WhisperModel  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [STT] %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(title="Faster-Whisper STT Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3006", "http://localhost:3000", "*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# ── Load model once at startup (singleton) ───────────────────────────────────
logger.info("Loading WhisperModel (tiny, cpu, int8) …")
model = WhisperModel("tiny", device="cpu", compute_type="int8")
logger.info("WhisperModel ready.")


@app.get("/health")
def health():
    return {"status": "ok", "model": "tiny", "device": "cpu"}


@app.post("/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    """
    Accepts a browser audio blob (WebM/WAV/OGG) via multipart form.
    Returns the full transcript as a single string.
    """
    raw = await audio.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio file received.")

    # Write to a temp file so faster-whisper / av can decode it
    suffix = os.path.splitext(audio.filename or "audio.webm")[-1] or ".webm"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(raw)
        tmp_path = tmp.name

    try:
        logger.info(f"Transcribing {len(raw)} bytes ({suffix}) …")
        segments, info = model.transcribe(
            tmp_path,
            beam_size=5,
            language="en",
            vad_filter=True,           # silence removal
            vad_parameters={"min_silence_duration_ms": 500},
        )
        transcript = " ".join(seg.text.strip() for seg in segments).strip()
        logger.info(f"Transcript ({info.duration:.1f}s): {transcript[:80]!r}")
        return {
            "transcript": transcript,
            "language": info.language,
            "duration": round(info.duration, 2),
        }
    except Exception as e:
        logger.error(f"Transcription failed: {e}")
        raise HTTPException(status_code=500, detail=f"Transcription error: {str(e)}")
    finally:
        os.unlink(tmp_path)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001, reload=False)
