"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useTRPC } from "@/trpc/client";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { TutorialPlayer } from "./tutorial-player";
import { MonacoEditorWrapper } from "./monaco-editor-wrapper";
import {
  Mic,
  MicOff,
  Send,
  Brain,
  CheckCircle2,
  AlertCircle,
  Play,
  Loader2,
  Zap,
  Code2,
  MessageSquare,
  ListChecks,
  RefreshCw,
  ChevronRight,
} from "lucide-react";

interface Checkpoint {
  time: number;
  type: "code" | "conceptual" | "quiz";
  topic: string;
  question: string;
  starterCode?: string;
  options?: string[];
  correctAnswer?: number;
  reversePrompt: string;
}

interface TutorialSandboxProps {
  videoUrl: string;
  checkpoints: Checkpoint[];
  meetingId: string;
}

type ActiveTab = "code" | "conceptual" | "quiz" | "reverse";

// ── Dual-track Voice Recording ───────────────────────────────────────────────
// Track 1: Web Speech API   → live interim text displayed while speaking
// Track 2: MediaRecorder    → final audio blob → /api/stt → faster-whisper
//
// On stop: if faster-whisper returns a transcript, it replaces the Web Speech
// API text. Otherwise, the Web Speech API text is used as-is (silent fallback).

export const TutorialSandbox = ({
  videoUrl,
  checkpoints,
  meetingId,
}: TutorialSandboxProps) => {
  const trpc = useTRPC();

  const { mutateAsync: gradeSubmission, isPending: isGrading } = useMutation(
    trpc.tutorials.gradeSubmission.mutationOptions()
  );

  // ── Core state ────────────────────────────────────────────────────────────
  const [isLocked, setIsLocked] = useState(false);
  const [activeCheckpoint, setActiveCheckpoint] = useState<Checkpoint | null>(null);
  const [checkpointMode, setCheckpointMode] = useState<"sandbox" | "reverse">("sandbox");
  const [activeTab, setActiveTab] = useState<ActiveTab>("code");

  // ── Submission content ────────────────────────────────────────────────────
  const [currentCode, setCurrentCode] = useState("");
  const [textAnswer, setTextAnswer] = useState("");
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);

  // ── Voice / STT ───────────────────────────────────────────────────────────
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false); // faster-whisper in progress
  const [sttSource, setSttSource] = useState<"whisper" | "browser" | null>(null);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const interimTextRef = useRef(""); // live Web Speech API interim

  // ── Scorecard ─────────────────────────────────────────────────────────────
  const [scorecard, setScorecard] = useState<{
    scoreCorrectness: number;
    scoreClarity?: number;
    scoreConfidence?: number;
    aiFeedback: string;
    isVerified: boolean;
  } | null>(null);

  // ── Sandbox Webcam Preview ────────────────────────────────────────────────
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const sandboxVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (isLocked && (activeTab === "reverse" || activeTab === "conceptual")) {
      let isMounted = true;
      let activeStream: MediaStream | null = null;
      navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        .then((stream) => {
          if (isMounted) {
            activeStream = stream;
            setCameraStream(stream);
          } else {
            stream.getTracks().forEach((track) => track.stop());
          }
        })
        .catch((err) => {
          console.warn("Failed to start sandbox camera preview:", err);
        });

      return () => {
        isMounted = false;
        if (activeStream) {
          activeStream.getTracks().forEach((track) => track.stop());
        }
      };
    } else {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        setCameraStream(null);
      }
    }
  }, [isLocked, activeTab]);

  useEffect(() => {
    if (sandboxVideoRef.current && cameraStream) {
      sandboxVideoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream, activeTab]);


  // ── Initialize Web Speech API (Track 1) ───────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onresult = (event: any) => {
      let interim = "";
      let finalChunk = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalChunk += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      interimTextRef.current = interim;
      if (finalChunk) {
        setTextAnswer((prev) => (prev ? `${prev} ${finalChunk}` : finalChunk));
      }
    };

    rec.onerror = () => setIsRecording(false);
    rec.onend   = () => { setIsRecording(false); interimTextRef.current = ""; };

    recognitionRef.current = rec;
  }, []);

  // ── Send audio blob to faster-whisper via /api/stt (Track 2) ─────────────
  const submitToWhisper = useCallback(async (blob: Blob) => {
    setIsTranscribing(true);
    try {
      const form = new FormData();
      form.append("audio", blob, "recording.webm");

      const res = await fetch("/api/stt", { method: "POST", body: form });
      const data = await res.json();

      if (data.transcript && data.transcript.trim()) {
        setTextAnswer(data.transcript.trim());
        setSttSource("whisper");
        toast.success("🎙 Transcribed by Faster-Whisper", { duration: 2500 });
      } else {
        // Faster-whisper returned nothing → keep Web Speech API text
        setSttSource("browser");
      }
    } catch {
      setSttSource("browser");
    } finally {
      setIsTranscribing(false);
    }
  }, []);

  // ── Mic button handler (starts / stops both tracks simultaneously) ─────────
  const handleVoiceToggle = useCallback(async () => {
    if (isRecording) {
      // ── STOP ──────────────────────────────────────────────────────────────
      recognitionRef.current?.stop();
      mediaRecorderRef.current?.stop(); // onStop triggers submitToWhisper
      setIsRecording(false);
    } else {
      // ── START ─────────────────────────────────────────────────────────────
      setTextAnswer("");
      setSttSource(null);
      audioChunksRef.current = [];
      interimTextRef.current = "";

      // Track 1: Web Speech API
      try {
        recognitionRef.current?.start();
      } catch {
        /* already started or unsupported */
      }

      // Track 2: MediaRecorder (requires browser mic permission)
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mr = new MediaRecorder(stream, { mimeType: "audio/webm" });

        mr.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };

        mr.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
          if (blob.size > 1000) {
            await submitToWhisper(blob);
          } else {
            setSttSource("browser");
          }
        };

        mr.start(250); // collect 250ms chunks
        mediaRecorderRef.current = mr;
      } catch {
        // MediaRecorder not available → Web Speech API only
        setSttSource("browser");
      }

      setIsRecording(true);
      toast.info("🎙 Recording… Speak clearly. Faster-Whisper will process on stop.");
    }
  }, [isRecording, submitToWhisper]);

  // ── Checkpoint hit ────────────────────────────────────────────────────────
  const handleCheckpointHit = (seconds: number) => {
    const cp = checkpoints.find((c) => c.time === seconds);
    if (!cp) return;

    setActiveCheckpoint(cp);
    setIsLocked(true);
    setScorecard(null);
    setTextAnswer("");
    setSelectedOptionIndex(null);
    setSttSource(null);

    // 50 / 50 mode selection
    const mode = Math.random() < 0.5 ? "sandbox" : "reverse";
    setCheckpointMode(mode);

    if (mode === "reverse") {
      setActiveTab("reverse");
    } else {
      if (cp.type === "code") {
        setActiveTab("code");
        setCurrentCode(cp.starterCode || "");
      } else if (cp.type === "quiz") {
        setActiveTab("quiz");
      } else {
        setActiveTab("conceptual");
      }
    }

    toast.warning(
      `Checkpoint Paused — verify your understanding of "${cp.topic}"`,
      { icon: <Brain className="w-5 h-5 text-purple-400" /> }
    );
  };

  // ── Grade submission ──────────────────────────────────────────────────────
  const handleVerifyAnswer = async (type: "code" | "text" | "quiz") => {
    if (!activeCheckpoint) return;

    const payload: any = {
      meetingId,
      checkpointTime: activeCheckpoint.time,
      checkpointMode,
      submissionType: type,
    };

    if (type === "code")       payload.submittedCode  = currentCode;
    else if (type === "text") {
      payload.submittedText  = textAnswer;
      payload.isVoice        = !!sttSource;
    }
    else if (type === "quiz") {
      if (selectedOptionIndex === null) { toast.error("Select an option first."); return; }
      payload.submittedAnswerIndex = selectedOptionIndex;
    }

    try {
      const res = await gradeSubmission(payload);
      setScorecard(res);
      res.isVerified
        ? toast.success("Concept verified! 🎉")
        : toast.error("Verification failed — try again.");
    } catch (err: any) {
      toast.error("Submission failed: " + err.message);
    }
  };

  const handleProceed = () => {
    setIsLocked(false);
    setActiveCheckpoint(null);
    setScorecard(null);
  };

  // ── Shared mic button (used in both Reverse & Conceptual tabs) ────────────
  const MicButton = () => (
    <button
      onClick={handleVoiceToggle}
      disabled={isTranscribing}
      title={isRecording ? "Stop Recording" : "Voice Input (Faster-Whisper AI)"}
      className={`relative p-3 rounded-xl border flex items-center gap-2 transition-all text-xs font-semibold ${
        isTranscribing
          ? "bg-amber-500/15 border-amber-500/30 text-amber-400 cursor-wait"
          : isRecording
          ? "bg-red-500/20 border-red-500/40 text-red-400 animate-pulse scale-105"
          : "bg-zinc-800 border-white/10 text-zinc-300 hover:bg-zinc-700 hover:border-white/20"
      }`}
    >
      {isTranscribing ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="hidden sm:inline">Transcribing…</span>
        </>
      ) : isRecording ? (
        <>
          <MicOff className="w-4 h-4" />
          <span className="hidden sm:inline">Stop</span>
        </>
      ) : (
        <>
          <Mic className="w-4 h-4" />
          <span className="hidden sm:inline">Voice</span>
        </>
      )}

      {/* AI badge */}
      {!isTranscribing && (
        <span className="absolute -top-1.5 -right-1.5 bg-purple-600 text-white text-[8px] font-black px-1 rounded-full leading-4">
          AI
        </span>
      )}
    </button>
  );

  // ── STT source tag ────────────────────────────────────────────────────────
  const SttTag = () =>
    sttSource ? (
      <span
        className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
          sttSource === "whisper"
            ? "bg-purple-950/50 text-purple-400 border border-purple-500/30"
            : "bg-zinc-800 text-zinc-500 border border-white/5"
        }`}
      >
        {sttSource === "whisper" ? "✓ Faster-Whisper" : "Browser STT"}
      </span>
    ) : null;

  // ── Tab icons ─────────────────────────────────────────────────────────────
  const tabMeta: Record<ActiveTab, { icon: React.ReactNode; label: string; color: string }> = {
    code:        { icon: <Code2       className="w-3.5 h-3.5" />, label: "Code IDE",       color: "text-blue-400 border-blue-500/40 bg-blue-950/20" },
    conceptual:  { icon: <MessageSquare className="w-3.5 h-3.5" />, label: "Explain",    color: "text-teal-400 border-teal-500/40 bg-teal-950/20" },
    quiz:        { icon: <ListChecks  className="w-3.5 h-3.5" />, label: "Quiz",          color: "text-amber-400 border-amber-500/40 bg-amber-950/20" },
    reverse:     { icon: <RefreshCw  className="w-3.5 h-3.5" />,  label: "Reverse Tutorial", color: "text-purple-400 border-purple-500/40 bg-purple-950/20" },
  };

  const currentTabMeta = tabMeta[activeTab];

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-140px)] w-full items-stretch p-2">

      {/* ── Left: YouTube Player (7/12) ──────────────────────────────────── */}
      <div className="lg:col-span-7 flex flex-col h-full">
        <TutorialPlayer
          videoUrl={videoUrl}
          checkpoints={checkpoints.map((c) => c.time)}
          isLocked={isLocked}
          onCheckpointHit={handleCheckpointHit}
        />
      </div>

      {/* ── Right: Interactive Workspace (5/12) ──────────────────────────── */}
      <div className="lg:col-span-5 bg-[#0d0e10]/90 border border-white/8 rounded-3xl flex flex-col h-full shadow-2xl relative overflow-hidden backdrop-blur-xl">

        {/* ambient glow */}
        <div className="absolute -inset-10 opacity-[0.07] blur-[100px] bg-gradient-to-br from-purple-600 via-indigo-600 to-transparent pointer-events-none rounded-full" />

        {isLocked && activeCheckpoint ? (
          <div className="flex-1 flex flex-col min-h-0 z-10 p-5">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between mb-4 flex-shrink-0">
              <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${currentTabMeta.color}`}>
                {currentTabMeta.icon}
                {checkpointMode === "reverse" ? "Reverse Tutorial Mode" : `Sandbox — ${currentTabMeta.label}`}
              </div>
              <span className="text-[10px] text-zinc-500 font-semibold truncate ml-2">
                {activeCheckpoint.topic}
              </span>
            </div>

            {/* ── Scorecard overlay ──────────────────────────────────────── */}
            {scorecard ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 text-center animate-in zoom-in-95 duration-300">
                <div
                  className={`p-4 rounded-full border mb-4 transition-all ${
                    scorecard.isVerified
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.12)]"
                      : "bg-red-500/10 border-red-500/30 text-red-400"
                  }`}
                >
                  {scorecard.isVerified
                    ? <CheckCircle2 className="w-12 h-12" />
                    : <AlertCircle  className="w-12 h-12" />}
                </div>

                <h4 className="text-base font-black text-white mb-1">
                  {scorecard.isVerified ? "Checkpoint Verified ✓" : "Validation Failed"}
                </h4>
                <p className="text-[10px] text-zinc-500 mb-5">
                  {checkpointMode === "reverse" ? "Reverse Tutorial Score" : "Sandbox Score"}
                </p>

                {/* Score grid */}
                <div className={`grid gap-2 w-full max-w-xs mb-5 ${checkpointMode === "reverse" ? "grid-cols-3" : "grid-cols-1"}`}>
                  <ScoreCell label="Accuracy" value={scorecard.scoreCorrectness} highlight />
                  {checkpointMode === "reverse" && (
                    <>
                      <ScoreCell label="Clarity"     value={scorecard.scoreClarity     ?? 0} />
                      <ScoreCell label="Confidence"  value={scorecard.scoreConfidence   ?? 0} />
                    </>
                  )}
                </div>

                {/* Feedback */}
                <div className="bg-white/4 border border-white/6 rounded-2xl p-4 text-xs text-zinc-300 max-w-sm text-left leading-relaxed italic mb-5">
                  "{scorecard.aiFeedback}"
                </div>

                {scorecard.isVerified ? (
                  <button
                    onClick={handleProceed}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 px-6 rounded-2xl text-xs transition-all shadow-[0_0_20px_rgba(147,51,234,0.25)] hover:scale-105"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Resume Tutorial
                  </button>
                ) : (
                  <button
                    onClick={() => setScorecard(null)}
                    className="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-white/8 text-white font-bold py-3 px-6 rounded-2xl text-xs transition-all"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Try Again
                  </button>
                )}
              </div>

            ) : (
              /* ── Challenge workspace tabs ───────────────────────────── */
              <div className="flex-1 flex flex-col min-h-0">

                {/* ── CODE IDE tab ───────────────────────────────────── */}
                {activeTab === "code" && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3">
                    <div className="bg-blue-950/15 border border-blue-500/15 rounded-2xl p-3 flex-shrink-0">
                      <span className="text-[9px] font-extrabold text-blue-400 uppercase tracking-widest block mb-1">Challenge</span>
                      <p className="text-zinc-200 text-xs leading-relaxed font-semibold">
                        {activeCheckpoint.question}
                      </p>
                    </div>
                    <div className="flex-1 min-h-0">
                      <MonacoEditorWrapper
                        value={currentCode}
                        onChange={setCurrentCode}
                        onSubmit={() => handleVerifyAnswer("code")}
                        isSubmitting={isGrading}
                      />
                    </div>
                    <button
                      onClick={() => handleVerifyAnswer("code")}
                      disabled={isGrading || !currentCode.trim()}
                      className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white py-3 rounded-2xl text-xs font-extrabold transition-all flex-shrink-0"
                    >
                      {isGrading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                      Grade My Code
                    </button>
                  </div>
                )}

                {/* ── CONCEPTUAL tab ─────────────────────────────────── */}
                {activeTab === "conceptual" && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3">
                    <div className="bg-teal-950/15 border border-teal-500/15 rounded-2xl p-3 flex-shrink-0 flex gap-3 items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <span className="text-[9px] font-extrabold text-teal-400 uppercase tracking-widest block mb-1">Concept Question</span>
                        <p className="text-zinc-200 text-xs leading-relaxed font-semibold">
                          {activeCheckpoint.question}
                        </p>
                      </div>
                      {cameraStream && (
                        <div className="w-24 h-24 rounded-2xl overflow-hidden border border-teal-500/30 bg-black flex-shrink-0 shadow-lg relative">
                          <video
                            ref={sandboxVideoRef}
                            autoPlay
                            muted
                            playsInline
                            className="w-full h-full object-cover scale-x-[-1]"
                          />
                        </div>
                      )}
                    </div>
                    <textarea
                      className="flex-1 bg-zinc-950/70 border border-white/8 rounded-2xl p-4 text-xs text-white resize-none outline-none focus:border-teal-500/40 leading-relaxed font-medium placeholder:text-zinc-600"
                      placeholder="Type your explanation, or use the AI-powered voice input below…"
                      value={textAnswer}
                      onChange={(e) => setTextAnswer(e.target.value)}
                    />
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <MicButton />
                      <SttTag />
                      <button
                        onClick={() => handleVerifyAnswer("text")}
                        disabled={isGrading || !textAnswer.trim()}
                        className="flex-1 flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white py-3 rounded-xl text-xs font-extrabold transition-all"
                      >
                        {isGrading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        Submit Answer
                      </button>
                    </div>
                  </div>
                )}

                {/* ── QUIZ tab ───────────────────────────────────────── */}
                {activeTab === "quiz" && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3">
                    <div className="bg-amber-950/15 border border-amber-500/15 rounded-2xl p-3 flex-shrink-0">
                      <span className="text-[9px] font-extrabold text-amber-400 uppercase tracking-widest block mb-1">Quiz</span>
                      <p className="text-zinc-200 text-xs leading-relaxed font-semibold">
                        {activeCheckpoint.question}
                      </p>
                    </div>
                    <div className="flex-1 flex flex-col gap-2 overflow-y-auto">
                      {activeCheckpoint.options?.map((option, idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelectedOptionIndex(idx)}
                          className={`w-full p-3.5 rounded-2xl border text-left text-xs transition-all duration-150 leading-normal font-semibold ${
                            selectedOptionIndex === idx
                              ? "bg-amber-600/12 border-amber-500/50 text-white shadow-[0_0_12px_rgba(217,119,6,0.08)]"
                              : "bg-zinc-950/60 border-white/5 hover:border-white/12 text-zinc-300 hover:text-white"
                          }`}
                        >
                          <span className="font-black mr-2 text-amber-400">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {option}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => handleVerifyAnswer("quiz")}
                      disabled={selectedOptionIndex === null || isGrading}
                      className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white py-3.5 rounded-2xl text-xs font-extrabold transition-all flex-shrink-0"
                    >
                      {isGrading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      Lock In Answer
                    </button>
                  </div>
                )}

                {/* ── REVERSE TUTORIAL tab ───────────────────────────── */}
                {activeTab === "reverse" && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3">

                    {/* Confused AI bubble */}
                    <div className="bg-gradient-to-br from-purple-950/30 to-indigo-950/20 border border-purple-500/20 p-4 rounded-2xl flex gap-3 flex-shrink-0 items-start justify-between">
                      <div className="flex gap-3 flex-1 min-w-0">
                        <div className="p-2 bg-purple-500/12 border border-purple-500/25 rounded-xl h-fit flex-shrink-0">
                          <Brain className="w-5 h-5 text-purple-400 animate-pulse" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[8px] font-extrabold text-purple-400 uppercase tracking-[0.12em] block mb-1">
                            Confused AI Beginner
                          </span>
                          <p className="text-zinc-200 text-xs italic font-medium leading-relaxed">
                            "{activeCheckpoint.reversePrompt}"
                          </p>
                        </div>
                      </div>
                      {cameraStream && (
                        <div className="w-24 h-24 rounded-2xl overflow-hidden border border-purple-500/30 bg-black flex-shrink-0 shadow-lg relative">
                          <video
                            ref={sandboxVideoRef}
                            autoPlay
                            muted
                            playsInline
                            className="w-full h-full object-cover scale-x-[-1]"
                          />
                        </div>
                      )}
                    </div>

                    {/* Faster-Whisper STT hint */}
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-purple-950/20 border border-purple-500/10 rounded-xl flex-shrink-0">
                      <Zap className="w-3 h-3 text-purple-500 flex-shrink-0" />
                      <span className="text-[9px] text-purple-400/80 font-semibold">
                        Voice input powered by Faster-Whisper AI for accurate transcription
                      </span>
                    </div>

                    {/* Answer textarea */}
                    <textarea
                      className="flex-1 bg-zinc-950/70 border border-white/8 rounded-2xl p-4 text-xs text-white resize-none outline-none focus:border-purple-500/40 leading-relaxed font-medium placeholder:text-zinc-600"
                      placeholder="Teach the concept back to the AI… speak or type your explanation."
                      value={textAnswer}
                      onChange={(e) => setTextAnswer(e.target.value)}
                    />

                    {/* Controls row */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <MicButton />
                      <SttTag />
                      <button
                        onClick={() => handleVerifyAnswer("text")}
                        disabled={isGrading || !textAnswer.trim()}
                        className="flex-1 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white py-3 rounded-xl text-xs font-extrabold transition-all shadow-[0_0_15px_rgba(147,51,234,0.2)] hover:shadow-[0_0_20px_rgba(147,51,234,0.35)]"
                      >
                        {isGrading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Brain className="w-3.5 h-3.5" />}
                        Grade My Explanation
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

        ) : (
          /* ── Idle state: waiting for first checkpoint ──────────────────── */
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 z-10">
            <div className="relative mb-4">
              <div className="p-4 bg-purple-600/10 border border-purple-500/20 rounded-2xl text-purple-400">
                <Brain className="w-8 h-8 animate-pulse" />
              </div>
              <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
              <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-500" />
            </div>
            <h3 className="text-sm font-extrabold text-white mb-2">Sandbox Ready</h3>
            <p className="text-zinc-500 text-xs leading-relaxed max-w-[200px] font-medium">
              Watch the tutorial. AI checkpoints will pause the video and open here for verification.
            </p>
            <div className="mt-6 flex flex-col gap-2 w-full max-w-[200px]">
              {[
                { icon: <Code2 className="w-3.5 h-3.5" />,        label: "Code IDE (Monaco)",     color: "text-blue-400" },
                { icon: <MessageSquare className="w-3.5 h-3.5" />, label: "Conceptual + Voice",    color: "text-teal-400" },
                { icon: <ListChecks className="w-3.5 h-3.5" />,    label: "MCQ Quiz",              color: "text-amber-400" },
                { icon: <RefreshCw className="w-3.5 h-3.5" />,     label: "Reverse Tutorial",      color: "text-purple-400" },
              ].map((f) => (
                <div key={f.label} className="flex items-center gap-2 text-xs text-zinc-500">
                  <span className={f.color}>{f.icon}</span>
                  {f.label}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Score cell helper ──────────────────────────────────────────────────────
function ScoreCell({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  const color =
    value >= 70 ? "text-emerald-400" : value >= 40 ? "text-amber-400" : "text-red-400";
  return (
    <div className={`p-3 rounded-2xl border ${highlight ? "bg-white/6 border-white/10" : "bg-white/4 border-white/6"}`}>
      <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">{label}</span>
      <span className={`text-lg font-extrabold block ${color}`}>{value}%</span>
    </div>
  );
}
