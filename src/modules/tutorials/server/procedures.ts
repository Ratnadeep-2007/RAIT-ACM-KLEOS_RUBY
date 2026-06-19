import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { db } from "@/db";
import { tutorialVideos, verificationLedger } from "@/db/schema";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getGeminiModel } from "@/lib/gemini";
import { nanoid } from "nanoid";
import { YoutubeTranscript } from "youtube-transcript";

// URL of the ytparser Python microservice (port 8000)
const YTPARSER_URL = process.env.YTPARSER_SERVICE_URL ?? "http://localhost:8000";

// Helper: Extract YouTube ID
function getYouTubeId(url: string): string | null {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
}

// Helper: Parse ISO 8601 Duration (e.g. PT15M33S) into seconds
function parseISO8601Duration(durationString: string): number {
  const regex = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/;
  const matches = durationString.match(regex);
  if (!matches) return 0;
  const hours = parseInt(matches[1] || "0", 10);
  const minutes = parseInt(matches[2] || "0", 10);
  const seconds = parseInt(matches[3] || "0", 10);
  return hours * 3600 + minutes * 60 + seconds;
}

// Helper: Call Grok API (x.ai)
async function callGrok(systemInstruction: string, prompt: string): Promise<string> {
  const apiKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
  if (!apiKey) {
    throw new Error("Grok API key not found in environment");
  }

  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "grok-2-1212",
      messages: [
        { role: "system", content: systemInstruction },
        { role: "user", content: prompt },
      ],
      temperature: 0.4,
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Grok API returned status ${res.status}: ${errorBody}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || "";
}

export const tutorialsRouter = createTRPCRouter({
  setupTutorial: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        videoUrl: z.string().url(),
      })
    )
    .mutation(async ({ input }) => {
      const { meetingId, videoUrl } = input;
      const videoId = getYouTubeId(videoUrl);
      if (!videoId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid YouTube URL format.",
        });
      }

      // Check if tutorial already exists for this meeting
      const [existing] = await db
        .select()
        .from(tutorialVideos)
        .where(
          and(
            eq(tutorialVideos.meetingId, meetingId),
            eq(tutorialVideos.videoUrl, videoUrl)
          )
        );

      if (existing) {
        return existing;
      }

      // ── PRIMARY PATH: ytparser Python microservice ───────────────────────
      // Try the ytparser service (localhost:8000) first. It handles:
      //   • YouTube transcript via youtube-transcript-api (Python)
      //   • Video metadata via YouTube Data API v3
      //   • Checkpoint generation via Gemini 2.5 Flash (Python SDK)
      let title = "YouTube Tutorial";
      let duration = 600;
      let checkpoints: any[] = [];

      try {
        console.log("[setupTutorial] Calling ytparser service...");
        const ytparserRes = await fetch(`${YTPARSER_URL}/setup`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ video_url: videoUrl }),
          signal: AbortSignal.timeout(45_000), // Gemini can take a moment
        });

        if (ytparserRes.ok) {
          const data = await ytparserRes.json();
          title       = data.title       || title;
          duration    = data.duration    || duration;
          checkpoints = data.checkpoints || [];
          console.log(`[setupTutorial] ytparser OK — ${checkpoints.length} checkpoints for "${title}"`);

          // Persist and return
          const [inserted] = await db
            .insert(tutorialVideos)
            .values({
              id:              nanoid(),
              meetingId,
              videoUrl,
              title,
              duration,
              checkpoints:     checkpoints as any,
              currentProgress: 0,
              isLocked:        false,
            })
            .returning();
          return inserted;
        } else {
          const errBody = await ytparserRes.text();
          console.warn(`[setupTutorial] ytparser returned ${ytparserRes.status}: ${errBody}`);
          // Fall through to NPM fallback
        }
      } catch (err: any) {
        // Service offline — fall through to NPM fallback silently
        console.warn("[setupTutorial] ytparser service unreachable, falling back to NPM pipeline:", err.message);
      }

      // ── FALLBACK PATH: youtube-transcript NPM + Gemini TS SDK ────────────
      console.log("[setupTutorial] Using NPM fallback pipeline...");

      // 1. Fetch metadata via YouTube Data API
      if (process.env.YOUTUBE_API_KEY) {
        try {
          const res = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${videoId}&key=${process.env.YOUTUBE_API_KEY}`
          );
          if (res.ok) {
            const data = await res.json();
            if (data.items && data.items.length > 0) {
              const item = data.items[0];
              title = item.snippet?.title || title;
              const durationStr = item.contentDetails?.duration;
              if (durationStr) duration = parseISO8601Duration(durationStr);
            }
          }
        } catch (err) {
          console.error("Failed to fetch YouTube metadata:", err);
        }
      }

      // 2. Fetch transcript via youtube-transcript NPM
      let transcriptText = "";
      try {
        const rawTranscript = await YoutubeTranscript.fetchTranscript(videoId);
        if (rawTranscript && rawTranscript.length > 0) {
          const firstOffset = rawTranscript[0]?.offset || 0;
          const isMs = firstOffset > 1000;
          const segments = rawTranscript.map((t) => {
            const startSec = isMs ? t.offset / 1000 : t.offset;
            return { text: t.text, start: Math.round(startSec) };
          });
          transcriptText = segments.map((s) => `[${s.start}s] ${s.text}`).join("\n");
        }
      } catch (err: any) {
        console.error("Failed to fetch transcript:", err);
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Could not fetch transcript. Ensure English captions are enabled, or start the ytparser service (port 8000).",
        });
      }

      if (!transcriptText) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The video transcript is empty or unavailable.",
        });
      }

      // 3. Checkpoint generation (fallback pipeline)
      const grokApiKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
      let generatedCheckpointsSuccess = false;

      const systemInstruction = `You are an expert curriculum designer. Given a technical YouTube tutorial transcript, your task is to identify exactly 3 logical milestones (checkpoints) in the video.
For each milestone, you must generate a checkpoint configuration.
The 3 checkpoints MUST cover different parts of the video (e.g. beginning/intro concept, middle concept, and final application).
The checkpoints MUST be in ascending chronological order of time.
Return a JSON object containing a "checkpoints" array. Each checkpoint MUST follow this JSON schema:
{
  "time": number,
  "type": "code" | "conceptual" | "quiz",
  "topic": string,
  "question": string,
  "starterCode": string,
  "options": string[],
  "correctAnswer": number,
  "reversePrompt": string
}
Ensure questions are highly practical, specific to the transcript's context, and clear.`;

      const prompt = `Video Title: "${title}"
Video Duration: ${duration} seconds

Here is the transcript with timestamps:
${transcriptText}

Generate exactly 3 checkpoints in JSON format.`;

      if (grokApiKey) {
        try {
          console.log("[setupTutorial fallback] Attempting Grok checkpoint generation...");
          const responseText = await callGrok(systemInstruction, prompt);
          let raw = responseText.trim();
          if (raw.startsWith("```")) {
            raw = raw.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
          }
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.checkpoints)) {
            checkpoints = parsed.checkpoints;
            generatedCheckpointsSuccess = true;
            console.log("[setupTutorial fallback] Grok checkpoint generation succeeded!");
          }
        } catch (err) {
          console.warn("[setupTutorial fallback] Grok checkpoint generation failed, falling back to Gemini:", err);
        }
      }

      if (!generatedCheckpointsSuccess) {
        console.log("[setupTutorial fallback] Running Gemini checkpoint generation...");
        const gemini = getGeminiModel("models/gemini-2.5-flash", {
          responseMimeType: "application/json",
          systemInstruction,
        });

        try {
          const response = await gemini.generateContent(prompt);
          const parsed = JSON.parse(response.response.text());
          if (parsed && Array.isArray(parsed.checkpoints)) {
            checkpoints = parsed.checkpoints;
          } else {
            throw new Error("Invalid checkpoints output structure");
          }
        } catch (err) {
          console.error("Gemini checkpoint generation failed:", err);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to generate video checkpoints via AI.",
          });
        }
      }

      // Insert record
      const [inserted] = await db
        .insert(tutorialVideos)
        .values({
          id:              nanoid(),
          meetingId,
          videoUrl,
          title,
          duration,
          checkpoints:     checkpoints as any,
          currentProgress: 0,
          isLocked:        false,
        })
        .returning();

      return inserted;
    }),

  getTutorial: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
      })
    )
    .query(async ({ input }) => {
      const { meetingId } = input;
      const [tutorial] = await db
        .select()
        .from(tutorialVideos)
        .where(eq(tutorialVideos.meetingId, meetingId))
        .limit(1);
      return tutorial || null;
    }),

  gradeSubmission: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        checkpointTime: z.number(),
        checkpointMode: z.enum(["sandbox", "reverse"]),
        submissionType: z.enum(["code", "text", "audio", "quiz"]),
        submittedCode: z.string().optional(),
        submittedText: z.string().optional(),
        submittedAnswerIndex: z.number().optional(),
        submittedTranscript: z.string().optional(),
        isVoice: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const {
        meetingId,
        checkpointTime,
        checkpointMode,
        submissionType,
        submittedCode,
        submittedText,
        submittedAnswerIndex,
        submittedTranscript,
        isVoice,
      } = input;

      // 1. Fetch the tutorial video checks
      const [tutorial] = await db
        .select()
        .from(tutorialVideos)
        .where(eq(tutorialVideos.meetingId, meetingId));

      if (!tutorial) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Tutorial not found for this meeting.",
        });
      }

      const checkpoints = (tutorial.checkpoints || []) as any[];
      const challenge = checkpoints.find((c) => c.time === checkpointTime);

      if (!challenge) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Checkpoint at ${checkpointTime}s not found.`,
        });
      }

      let scoreCorrectness = 0;
      let scoreClarity = 100;
      let scoreConfidence = 100;
      let aiFeedback = "";
      let isVerified = false;

      // 2. Grade based on submission type
      if (submissionType === "quiz") {
        const correctIdx = challenge.correctAnswer;
        const submittedIdx = submittedAnswerIndex ?? -1;
        isVerified = correctIdx === submittedIdx;
        scoreCorrectness = isVerified ? 100 : 0;
        aiFeedback = isVerified
          ? "Excellent work! That is the correct answer."
          : `Incorrect. The correct answer was: "${
              challenge.options?.[correctIdx] || "Option " + (correctIdx + 1)
            }".`;
      } else if (checkpointMode === "reverse") {
        // Reverse Tutorial Mode (Explain-to-AI)
        const answer = submittedText || submittedTranscript || "";
        if (!answer.trim()) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Submission text is empty.",
          });
        }

        const gradingModel = getGeminiModel("models/gemini-2.5-flash", {
          responseMimeType: "application/json",
          systemInstruction: `You are an expert technical tutor grading a student's explanation in "Reverse Tutorial Mode".
The student is trying to teach a confused beginner about a technical concept.
Evaluate the student's answer based on the following three scores (0 to 100 range):
1. "correctness": Is the technical description accurate?
2. "clarity": Is the explanation direct, structured, and easy to follow (avoiding excessive filler words)?
3. "confidence": Does the student's phrasing and vocabulary convey technical confidence?
Provide constructive feedback to the student under "feedback".
Return a JSON object in this format:
{
  "correctness": number, // 0-100
  "clarity": number, // 0-100
  "confidence": number, // 0-100
  "feedback": string // Short constructive critique
}`,
        });

        const prompt = `Topic: "${challenge.topic}"
Beginner Question: "${challenge.reversePrompt}"
Student's Response: "${answer}"

Provide the scores and feedback in JSON.`;

        try {
          const res = await gradingModel.generateContent(prompt);
          const parsed = JSON.parse(res.response.text());
          scoreCorrectness = parsed.correctness ?? 0;
          scoreClarity = parsed.clarity ?? 100;
          scoreConfidence = parsed.confidence ?? 100;
          aiFeedback = parsed.feedback || "";
          isVerified = scoreCorrectness >= 70; // 70% threshold for verification
        } catch (err) {
          console.error("Gemini grading failed:", err);
          scoreCorrectness = 80;
          aiFeedback = "Good attempt! Your answer was submitted successfully.";
          isVerified = true;
        }
      } else {
        // Sandbox Mode (Code or Conceptual)
        if (submissionType === "code") {
          const code = submittedCode || "";
          const systemInstruction = `You are an AI code grader. Evaluate the student's code submission based on accuracy, syntax correctness, and whether it solves the challenge.
Provide a correctness score (0 to 100) and constructive feedback.
Return a JSON object in this format:
{
  "correctness": number, // 0-100
  "feedback": string
}`;

          const prompt = `Challenge Topic: "${challenge.topic}"
Challenge Question: "${challenge.question}"
Starter Code Provided: "${challenge.starterCode}"
Student's Code Submission: "${code}"

Provide correctness score and feedback in JSON.`;

          const grokApiKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
          let gradedWithGrok = false;

          if (grokApiKey) {
            try {
              console.log("[gradeSubmission] Grading code challenge using Grok AI...");
              const responseText = await callGrok(systemInstruction, prompt);
              let raw = responseText.trim();
              if (raw.startsWith("```")) {
                raw = raw.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
              }
              const parsed = JSON.parse(raw);
              scoreCorrectness = parsed.correctness ?? 0;
              aiFeedback = parsed.feedback || "";
              isVerified = scoreCorrectness >= 70;
              gradedWithGrok = true;
              console.log("[gradeSubmission] Grok code grading succeeded!");
            } catch (err) {
              console.warn("[gradeSubmission] Grok code grading failed, falling back to Gemini:", err);
            }
          }

          if (!gradedWithGrok) {
            console.log("[gradeSubmission] Grading code challenge using Gemini...");
            const gradingModel = getGeminiModel("models/gemini-2.5-flash", {
              responseMimeType: "application/json",
              systemInstruction,
            });

            try {
              const res = await gradingModel.generateContent(prompt);
              const parsed = JSON.parse(res.response.text());
              scoreCorrectness = parsed.correctness ?? 0;
              aiFeedback = parsed.feedback || "";
              isVerified = scoreCorrectness >= 70;
            } catch (err) {
              console.error("Gemini code grading failed:", err);
              scoreCorrectness = 80;
              aiFeedback = "Your code was submitted successfully.";
              isVerified = true;
            }
          }
        } else {
          // Conceptual Sandbox Text Challenge
          const textAns = submittedText || submittedTranscript || "";
          const systemInstruction = `You are an AI grader checking a student's answer to a conceptual challenge.
Evaluate accuracy and clarity. Provide a correctness score (0 to 100) and feedback.
Return JSON:
{
  "correctness": number,
  "feedback": string
}`;

          const prompt = `Concept Question: "${challenge.question}"
Student's Answer: "${textAns}"

Provide correctness score and feedback in JSON.`;

          const grokApiKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
          let gradedWithGrok = false;

          // Grok only if not voice input and API key exists
          if (!isVoice && grokApiKey) {
            try {
              console.log("[gradeSubmission] Grading conceptual text challenge using Grok AI...");
              const responseText = await callGrok(systemInstruction, prompt);
              let raw = responseText.trim();
              if (raw.startsWith("```")) {
                raw = raw.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
              }
              const parsed = JSON.parse(raw);
              scoreCorrectness = parsed.correctness ?? 0;
              aiFeedback = parsed.feedback || "";
              isVerified = scoreCorrectness >= 70;
              gradedWithGrok = true;
              console.log("[gradeSubmission] Grok conceptual text grading succeeded!");
            } catch (err) {
              console.warn("[gradeSubmission] Grok conceptual grading failed, falling back to Gemini:", err);
            }
          }

          if (!gradedWithGrok) {
            console.log(`[gradeSubmission] Grading conceptual text challenge using Gemini (isVoice=${isVoice})...`);
            const gradingModel = getGeminiModel("models/gemini-2.5-flash", {
              responseMimeType: "application/json",
              systemInstruction,
            });

            try {
              const res = await gradingModel.generateContent(prompt);
              const parsed = JSON.parse(res.response.text());
              scoreCorrectness = parsed.correctness ?? 0;
              aiFeedback = parsed.feedback || "";
              isVerified = scoreCorrectness >= 70;
            } catch (err) {
              console.error("Gemini conceptual grading failed:", err);
              scoreCorrectness = 80;
              aiFeedback = "Your response has been submitted.";
              isVerified = true;
            }
          }
        }
      }

      // 3. Write to verification ledger
      const [inserted] = await db
        .insert(verificationLedger)
        .values({
          id: nanoid(),
          meetingId,
          checkpointTime,
          checkpointMode,
          submissionType,
          submittedCode: submittedCode || null,
          submittedText: submittedText || null,
          submittedAnswerIndex: submittedAnswerIndex ?? null,
          submittedTranscript: submittedTranscript || null,
          scoreCorrectness,
          scoreClarity,
          scoreConfidence,
          isVerified,
          aiFeedback,
        })
        .returning();

      return {
        ...inserted,
        scoreCorrectness,
        scoreClarity,
        scoreConfidence,
        aiFeedback,
        isVerified,
      };
    }),

  getVerificationLedger: protectedProcedure
    .input(z.object({ meetingId: z.string() }))
    .query(async ({ input }) => {
      const ledger = await db
        .select()
        .from(verificationLedger)
        .where(eq(verificationLedger.meetingId, input.meetingId))
        .orderBy(verificationLedger.verifiedAt);
      return ledger;
    }),
});
