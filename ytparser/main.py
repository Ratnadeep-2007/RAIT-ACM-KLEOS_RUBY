"""
ytparser — YouTube Transcript Parser & Checkpoint Generator
============================================================
Runs on http://localhost:8000

Endpoints:
  GET  /health   → {"status": "ok"}
  POST /setup    → { "video_url": "https://youtube.com/watch?v=..." }
               ← { "title", "duration", "transcript", "checkpoints": [...] }

The /setup endpoint:
  1. Extracts the YouTube video ID from the URL
  2. Fetches transcript via youtube-transcript-api (free, no API key)
  3. Fetches video metadata via YouTube Data API v3 (if YOUTUBE_API_KEY is set)
  4. Sends transcript + title + duration to Gemini 2.5 Flash to generate
     exactly 3 smart checkpoints covering beginning / middle / end of video.
  5. Returns the full payload to the Next.js tRPC backend.

Checkpoint JSON schema (each item):
  {
    "time":          number,   // seconds into video
    "type":          "code" | "conceptual" | "quiz",
    "topic":         string,
    "question":      string,
    "starterCode":   string,   // empty string if not code
    "options":       string[], // empty array if not quiz
    "correctAnswer": number,   // -1 if not quiz
    "reversePrompt": string    // confused-beginner question for Reverse Tutorial Mode
  }
"""

import os
import re
import json
import logging
import httpx

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from youtube_transcript_api import YouTubeTranscriptApi, NoTranscriptFound, TranscriptsDisabled
import google.genai as genai

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

logging.basicConfig(level=logging.INFO, format="%(asctime)s [ytparser] %(message)s")
logger = logging.getLogger(__name__)

GEMINI_API_KEY   = os.getenv("GEMINI_API_KEY", "")
YOUTUBE_API_KEY  = os.getenv("YOUTUBE_API_KEY", "")
GROK_API_KEY     = os.getenv("GROK_API_KEY", "") or os.getenv("XAI_API_KEY", "")

if not GEMINI_API_KEY:
    raise RuntimeError("GEMINI_API_KEY is not set in .env — ytparser cannot start.")

gemini_client = genai.Client(api_key=GEMINI_API_KEY)

app = FastAPI(title="ytparser — YT Checkpoint Generator", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3006", "http://localhost:3000", "*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# ── Helpers ──────────────────────────────────────────────────────────────────

YT_ID_RE = re.compile(
    r"(?:youtube\.com/(?:watch\?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})"
)

def extract_video_id(url: str) -> str | None:
    m = YT_ID_RE.search(url)
    return m.group(1) if m else None


def parse_iso8601_duration(s: str) -> int:
    """PT1H2M3S → seconds"""
    m = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", s)
    if not m:
        return 600
    h = int(m.group(1) or 0)
    mi = int(m.group(2) or 0)
    se = int(m.group(3) or 0)
    return h * 3600 + mi * 60 + se


async def fetch_yt_metadata(video_id: str) -> tuple[str, int]:
    """Returns (title, duration_seconds). Falls back gracefully."""
    if not YOUTUBE_API_KEY:
        return "YouTube Tutorial", 600
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(
                "https://www.googleapis.com/youtube/v3/videos",
                params={"part": "snippet,contentDetails", "id": video_id, "key": YOUTUBE_API_KEY},
            )
            data = r.json()
        if data.get("items"):
            item = data["items"][0]
            title    = item["snippet"].get("title", "YouTube Tutorial")
            duration = parse_iso8601_duration(item["contentDetails"].get("duration", "PT10M"))
            return title, duration
    except Exception as e:
        logger.warning(f"YouTube metadata fetch failed: {e}")
    return "YouTube Tutorial", 600


def fetch_transcript(video_id: str) -> list[dict]:
    """
    Returns list of { text, start, duration } dicts in seconds.
    Tries English captions first, then auto-generated.
    """
    try:
        segments = YouTubeTranscriptApi.get_transcript(video_id, languages=["en", "en-US"])
    except NoTranscriptFound:
        # Try any auto-generated caption
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)
        generated = transcript_list.find_generated_transcript(["en"])
        segments = generated.fetch()
    # Normalise: some versions return start in ms, some in seconds
    first_start = segments[0]["start"] if segments else 0
    is_ms = first_start > 1000
    return [
        {
            "text":     s["text"],
            "start":    round(s["start"] / 1000 if is_ms else s["start"]),
            "duration": round(s["duration"] / 1000 if is_ms else s["duration"]),
        }
        for s in segments
    ]


SYSTEM_INSTRUCTION = """You are an expert curriculum designer and Socratic tutor.
Given a technical YouTube tutorial transcript you must identify exactly 3 logical milestones
(checkpoints) that enforce comprehension at the beginning, middle, and final stages of the video.

For each checkpoint generate a configuration object. The 3 checkpoints MUST be in ascending
chronological order. Each checkpoint MUST follow exactly this JSON schema:

{
  "time":          number,   // exact timestamp in seconds where the video should freeze
  "type":          "code" | "conceptual" | "quiz",
  "topic":         string,   // concise topic label e.g. "GET Routes"
  "question":      string,   // the challenge question shown to the student
  "starterCode":   string,   // boilerplate code if type == "code", else ""
  "options":       string[], // 4 MCQ options if type == "quiz", else []
  "correctAnswer": number,   // 0-3 index of correct MCQ option, or -1 if not quiz
  "reversePrompt": string    // a confused-beginner question the student must answer to teach back
}

Vary checkpoint types: use at least one "quiz", one "conceptual" or "code".
Questions must be highly specific to the transcript content, not generic.
Return a JSON object: { "checkpoints": [ ...3 items... ] }"""

GEMINI_MODEL = "gemini-2.5-flash"


async def generate_checkpoints(title: str, duration: int, transcript_text: str) -> list:
    prompt = (
        f'Video Title: "{title}"\n'
        f"Video Duration: {duration} seconds\n\n"
        f"Timestamped transcript:\n{transcript_text}\n\n"
        f"Generate exactly 3 checkpoints in JSON. "
        f"Ensure time values are within 0–{duration} and map to the transcript concepts."
    )

    if GROK_API_KEY:
        try:
            logger.info("Generating checkpoints using Grok API (x.ai)...")
            async with httpx.AsyncClient(timeout=45.0) as client:
                r = await client.post(
                    "https://api.x.ai/v1/chat/completions",
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {GROK_API_KEY}",
                    },
                    json={
                        "model": "grok-2-1212",
                        "messages": [
                            {"role": "system", "content": SYSTEM_INSTRUCTION},
                            {"role": "user", "content": prompt},
                        ],
                        "temperature": 0.4,
                    }
                )
                r.raise_for_status()
                data = r.json()
                raw = data["choices"][0]["message"]["content"].strip()
                if raw.startswith("```"):
                    raw = re.sub(r"^```(?:json)?\n?", "", raw)
                    raw = re.sub(r"\n?```$", "", raw)
                parsed = json.loads(raw)
                checkpoints = parsed.get("checkpoints", [])
                if isinstance(checkpoints, list) and len(checkpoints) > 0:
                    logger.info(f"Successfully generated {len(checkpoints)} checkpoints using Grok AI.")
                    return checkpoints
        except Exception as e:
            logger.warning(f"Grok checkpoint generation failed, falling back to Gemini: {e}")

    logger.info("Generating checkpoints using Gemini API...")
    response = await gemini_client.aio.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=genai.types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            response_mime_type="application/json",
            temperature=0.4,
        ),
    )

    raw = response.text.strip()
    # Strip markdown code fences if Gemini wraps with ```json
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\n?", "", raw)
        raw = re.sub(r"\n?```$", "", raw)

    parsed = json.loads(raw)
    checkpoints = parsed.get("checkpoints", [])
    if not isinstance(checkpoints, list) or len(checkpoints) == 0:
        raise ValueError("Gemini returned no checkpoints")
    return checkpoints


# ── Routes ───────────────────────────────────────────────────────────────────

class SetupRequest(BaseModel):
    video_url: str


@app.get("/health")
def health():
    return {"status": "ok", "gemini_model": GEMINI_MODEL}


@app.post("/setup")
async def setup(body: SetupRequest):
    """
    Main entry-point called by Next.js tRPC setupTutorial.
    Returns { title, duration, transcript, checkpoints }.
    """
    video_id = extract_video_id(body.video_url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL — could not extract video ID.")

    logger.info(f"Processing video: {video_id}")

    # 1. Metadata
    title, duration = await fetch_yt_metadata(video_id)
    logger.info(f"Metadata → title={title!r}  duration={duration}s")

    # 2. Transcript
    try:
        segments = fetch_transcript(video_id)
    except (NoTranscriptFound, TranscriptsDisabled) as e:
        raise HTTPException(
            status_code=422,
            detail=f"No English transcript available for this video: {e}",
        )
    except Exception as e:
        logger.error(f"Transcript fetch failed: {e}")
        raise HTTPException(status_code=500, detail=f"Transcript fetch error: {str(e)}")

    transcript_text = "\n".join(f"[{s['start']}s] {s['text']}" for s in segments)
    logger.info(f"Transcript fetched: {len(segments)} segments, {len(transcript_text)} chars")

    # 3. Checkpoint generation via Gemini
    try:
        checkpoints = await generate_checkpoints(title, duration, transcript_text)
    except Exception as e:
        logger.error(f"Gemini checkpoint generation failed: {e}")
        raise HTTPException(
            status_code=500, detail=f"Checkpoint generation failed: {str(e)}"
        )

    logger.info(f"Generated {len(checkpoints)} checkpoints for '{title}'")
    return {
        "title":       title,
        "duration":    duration,
        "transcript":  transcript_text,
        "checkpoints": checkpoints,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
