import { NextRequest, NextResponse } from "next/server";
import { getGeminiModel } from "@/lib/gemini";

/**
 * POST /api/stt
 * Receives a browser audio blob (WebM/WAV) as multipart FormData,
 * proxies it to the faster-whisper STT Python service on port 8001,
 * and returns { transcript: string }.
 *
 * Falls back with { transcript: "" } if the service is unreachable
 * (so the frontend can silently fall back to Web Speech API text).
 */

const STT_SERVICE_URL = process.env.STT_SERVICE_URL ?? "http://localhost:8001";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio");

    if (!audioFile || typeof audioFile === "string") {
      return NextResponse.json(
        { error: "No audio file provided", transcript: "" },
        { status: 400 }
      );
    }

    // Forward the exact same FormData to the Python service
    const upstream = new FormData();
    upstream.append("audio", audioFile);

    const res = await fetch(`${STT_SERVICE_URL}/transcribe`, {
      method: "POST",
      body: upstream,
      // 30-second timeout for larger audio blobs
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("[/api/stt] STT service error:", err);
      return NextResponse.json(
        { error: "STT service error", transcript: "" },
        { status: 502 }
      );
    }

    const data = await res.json();
    const rawTranscript = data.transcript ?? "";
    let correctedTranscript = rawTranscript;

    if (rawTranscript.trim()) {
      try {
        const correctionModel = getGeminiModel("models/gemini-2.5-flash", {
          systemInstruction: `You are an AI assistant correcting speech-to-text transcripts. 
The student is speaking about technical software engineering concepts.
Your task is to fix any spelling, grammar, punctuation, or technical jargon mistakes (e.g. "import react" instead of "import read", "express routes", "middleware", API names, variable names, etc.).
Keep the exact meaning and tone of the original speech. Do not add any introduction, explanations, or formatting. Return ONLY the corrected transcript.`,
        });
        const geminiRes = await correctionModel.generateContent(`Please correct the spelling and grammar of this speech-to-text transcription: "${rawTranscript}"`);
        const corrected = geminiRes.response.text()?.trim();
        if (corrected) {
          correctedTranscript = corrected;
        }
      } catch (geminiErr) {
        console.error("[/api/stt] Gemini correction failed, using raw transcript:", geminiErr);
      }
    }

    return NextResponse.json({
      transcript: correctedTranscript,
      language:   data.language   ?? "en",
      duration:   data.duration   ?? 0,
    });
  } catch (err: any) {
    // Service unreachable — return empty transcript so frontend falls back
    console.error("[/api/stt] STT service unreachable:", err.message);
    return NextResponse.json(
      { error: "STT service unavailable", transcript: "" },
      { status: 200 } // 200 so the frontend treats it as a silent fallback
    );
  }
}
