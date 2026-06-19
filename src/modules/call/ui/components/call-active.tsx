import Link from "next/link";
import Image from "next/image";
import {
  Video,
  VideoOff,
  PhoneOff,
  Frown,
  Brain,
  BrainCircuit,
  Trash2,
  Loader2Icon,
  ScrollText,
  Palette,
  X,
} from "lucide-react";
import { useCallback, useState, useEffect } from "react";
import { useTRPC } from "@/trpc/client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useEmotionDetection } from "../../hooks/use-emotion-detection";
import { useRouter } from "next/navigation";
import { TutorialSandbox } from "./tutorial-sandbox";
import { CompetencyLedger } from "./competency-ledger";
import { YouTubeSuggestions } from "./youtube-suggestions";
import dynamic from "next/dynamic";

const ExcalidrawWrapper = dynamic(
  () => import("./excalidraw-wrapper"),
  { ssr: false }
);

interface CallActiveProps {
  meetingName: string;
  meetingId: string;
  creatorId: string;
  userId: string;
  onWhiteboardToggle?: () => void;
  isWhiteboardOpen?: boolean;
  agentId?: string;
  agentName?: string;
  agentLanguage?: string;
}

export const CallActive = ({
  meetingName,
  meetingId,
  creatorId,
  userId,
  onWhiteboardToggle,
  isWhiteboardOpen,
  agentId,
  agentName,
  agentLanguage,
}: CallActiveProps) => {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  
  const { mutateAsync: updateMeeting } = useMutation(
    trpc.meetings.update.mutationOptions(),
  );
  const { mutateAsync: removeMeeting } = useMutation(
    trpc.meetings.remove.mutationOptions(),
  );

  const isOwner = userId === creatorId;

  // Active Tutorial states
  const [activeTutorial, setActiveTutorial] = useState<any>(null);
  const [isSettingUpTutorial, setIsSettingUpTutorial] = useState(false);
  const [youtubeInput, setYoutubeInput] = useState("");
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [isCameraTracking, setIsCameraTracking] = useState(true);

  // Whiteboard integration states
  const [localWhiteboardOpen, setLocalWhiteboardOpen] = useState(false);
  const whiteboardOpen = isWhiteboardOpen ?? localWhiteboardOpen;
  const toggleWhiteboard = onWhiteboardToggle ?? (() => setLocalWhiteboardOpen(!localWhiteboardOpen));

  const { mutateAsync: setupTutorial } = useMutation(
    trpc.tutorials.setupTutorial.mutationOptions()
  );

  // Poll for existing tutorial on this meeting
  const { data: tutorialData } = useQuery(
    trpc.tutorials.getTutorial.queryOptions(
      { meetingId },
      {
        refetchInterval: 5000,
      }
    )
  );

  useEffect(() => {
    if (tutorialData) {
      setActiveTutorial(tutorialData);
    }
  }, [tutorialData]);

  const handleStartSandbox = async () => {
    if (!youtubeInput.trim()) return;
    setIsSettingUpTutorial(true);
    try {
      const res = await setupTutorial({
        meetingId,
        videoUrl: youtubeInput.trim(),
      });
      setActiveTutorial(res);
      toast.success("Active Sandbox generated successfully! Let's watch the tutorial.");
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load YouTube tutorial: " + err.message);
    } finally {
      setIsSettingUpTutorial(false);
    }
  };

  const handleConfused = useCallback(
    async (source: "manual" | "proactive" = "manual") => {
      if (!meetingId) return;

      const contextMessage =
        source === "manual"
          ? "The student just clicked the 'I am confused' button. Please pause, check in with them warmly, and explain the current topic in a simpler way."
          : "The AI emotion detector noticed the student looks confused or concerned. Please pause, check in with them warmly, and explain the current topic in a simpler way.";

      if (source === "manual") {
        toast.success("AI has been notified that you're confused!");
      } else {
        toast.info(
          "AI noticed you might be confused and is adapting...",
          {
            icon: <Brain className="size-4" />,
          },
        );
      }

      updateMeeting({
        id: meetingId,
        currentPrompt: contextMessage,
      }).catch((err) => {
        console.error("Failed to notify AI in database:", err);
      });
    },
    [meetingId, updateMeeting],
  );

  const { videoRef, isModelsLoaded } = useEmotionDetection(
    () => handleConfused("proactive"),
    isCameraTracking,
  );

  const handleLeaveSession = () => {
    router.push("/dashboard/meetings");
  };

  const handleRemove = async () => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this session permanently? This action cannot be undone.",
    );
    if (!confirmDelete) return;

    try {
      await removeMeeting({ id: meetingId });
      toast.success("Session deleted successfully");
      router.push("/dashboard/meetings");
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete session");
    }
  };

  return (
    <div className="flex h-full text-white relative overflow-hidden bg-[#0a0b0d] w-full">
      <div className="flex flex-col justify-between p-4 flex-1 transition-all duration-300 w-full">
        {/* Hidden Video for Emotion Detection */}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="hidden absolute -z-50 opacity-0 pointer-events-none"
        />

        {/* Header */}
        <div className="bg-[#101213] rounded-full p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href={"/dashboard/meetings"}
              className="flex items-center p-1 bg-white/10 rounded-full w-fit hover:bg-white/20 transition-colors"
            >
              <Image src={"/logo.svg"} width={22} height={22} alt="logo" />
            </Link>
            <h4 className="text-base font-medium whitespace-nowrap">{meetingName}</h4>
          </div>

          {/* Action options when sandbox is active */}
          {activeTutorial ? (
            <div className="flex items-center gap-3">
              {/* Toggle camera tracking */}
              <button
                onClick={() => setIsCameraTracking(!isCameraTracking)}
                className={`flex items-center gap-1.5 px-4 py-2 border rounded-full text-xs font-bold transition-all ${
                  isCameraTracking
                    ? "bg-blue-950/20 border-blue-500/25 text-blue-400 hover:bg-blue-950/40"
                    : "bg-zinc-800 border-white/10 text-zinc-400 hover:bg-zinc-700"
                }`}
                title={isCameraTracking ? "Pause AI camera tracking" : "Resume AI camera tracking"}
              >
                {isCameraTracking ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                {isCameraTracking ? "AI Camera On" : "AI Camera Off"}
              </button>

              {/* I'm Confused button */}
              <button
                onClick={() => handleConfused("manual")}
                className="flex items-center gap-1.5 px-4 py-2 bg-orange-950/20 border border-orange-500/25 hover:bg-orange-950/40 text-orange-400 rounded-full text-xs font-bold transition-all"
                title="I'm Confused"
              >
                <Frown className="w-3.5 h-3.5" />
                I'm Confused
              </button>

              {/* Whiteboard Toggle */}
              <button
                onClick={toggleWhiteboard}
                className={`flex items-center gap-1.5 px-4 py-2 border rounded-full text-xs font-bold transition-all ${
                  whiteboardOpen
                    ? "bg-purple-950/20 border-purple-500/25 text-purple-400 hover:bg-purple-950/40"
                    : "bg-zinc-800 border-white/10 text-zinc-400 hover:bg-zinc-700"
                }`}
                title={whiteboardOpen ? "Close whiteboard" : "Open whiteboard"}
              >
                <Palette className="w-3.5 h-3.5" />
                Whiteboard
              </button>

              {/* Competency Ledger button */}
              <button
                onClick={() => setIsLedgerOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-green-950/20 border border-green-500/25 hover:bg-green-950/40 text-green-400 rounded-full text-xs font-bold transition-all"
              >
                <ScrollText className="w-3.5 h-3.5" />
                Ledger Log
              </button>

              {/* Leave Sandbox button */}
              <button
                onClick={handleLeaveSession}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-950/20 border border-red-500/25 hover:bg-red-950/40 text-red-400 rounded-full text-xs font-bold transition-all"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                Leave Session
              </button>

              {isOwner && (
                <button
                  onClick={handleRemove}
                  className="flex items-center gap-1.5 px-4 py-2 bg-zinc-800 border border-white/5 hover:bg-black text-white rounded-full text-xs font-bold transition-all"
                  title="Delete Session Permanently"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={handleLeaveSession}
                className="flex items-center gap-1.5 px-4 py-2 bg-zinc-800 border border-white/10 hover:bg-zinc-700 text-zinc-300 rounded-full text-xs font-bold transition-all"
              >
                Go to Dashboard
              </button>
              {isOwner && (
                <button
                  onClick={handleRemove}
                  className="flex items-center gap-1.5 px-4 py-2 bg-red-950/20 border border-red-500/25 hover:bg-red-950/40 text-red-400 rounded-full text-xs font-bold transition-all"
                  title="Delete Session Permanently"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}

          {/* Emotion Detection Status */}
          {isModelsLoaded && (
            <div
              className="flex items-center gap-2 px-3 py-1 bg-blue-500/20 border border-blue-500/30 rounded-full animate-pulse"
              title="AI Emotion Detection Active"
            >
              <BrainCircuit className="size-4 text-blue-400" />
              <span className="text-xs font-medium text-blue-100">AI Active</span>
            </div>
          )}
        </div>

        {/* Competency Ledger Modal */}
        <CompetencyLedger
          open={isLedgerOpen}
          onOpenChange={setIsLedgerOpen}
          meetingId={meetingId}
        />

        {/* Main Content Area */}
        {activeTutorial ? (
          /* Sandbox is active */
          <div className="flex-1 flex min-h-0 relative z-10 mb-4 items-stretch mt-4">
            <TutorialSandbox
              videoUrl={activeTutorial.videoUrl}
              checkpoints={activeTutorial.checkpoints as any}
              meetingId={meetingId}
            />
          </div>
        ) : (
          /* Pre-Meeting Sandbox Setup Screen suitable for alignment_spec.md */
          <div className="flex-1 flex flex-col items-center justify-center p-6 relative z-10 animate-in fade-in duration-300 mt-4">
            {/* Setup card */}
            <div className="relative bg-[#0d0e10]/80 border border-white/10 backdrop-blur-2xl rounded-3xl p-8 max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col gap-6">
              {/* ambient glow */}
              <div className="absolute -inset-10 opacity-[0.06] blur-[80px] bg-gradient-to-br from-purple-600 via-indigo-600 to-transparent pointer-events-none rounded-full" />
              
              <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-600/10 border border-purple-500/20 rounded-2xl text-purple-400">
                  <Brain className="w-8 h-8 animate-pulse" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white">Active Sandbox Classroom</h2>
                  <p className="text-xs text-zinc-400 mt-1">Transform tutorial video watching into active, validated learning.</p>
                </div>
              </div>

              <div className="text-xs text-zinc-300 leading-relaxed border-t border-b border-white/5 py-4 my-2">
                <p className="mb-2 font-semibold">How it works:</p>
                <ul className="list-disc list-inside space-y-1 text-zinc-400 font-medium">
                  <li>Paste any programming or conceptual tutorial video link below.</li>
                  <li>Our AI will analyze the video transcript and place checkpoints.</li>
                  <li>During checkpoints, the video will freeze for validation (Code Monaco IDE, MCQ Quiz, or explaining-to-AI reverse tutorials).</li>
                </ul>
              </div>

              {/* YouTube Video URL pasting input */}
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">YouTube Video Link</label>
                <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-2xl p-2 focus-within:border-purple-500/40 transition-all">
                  <input
                    type="text"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={youtubeInput}
                    onChange={(e) => setYoutubeInput(e.target.value)}
                    className="bg-transparent text-sm text-white outline-none border-none focus:ring-0 w-full px-2 placeholder:text-zinc-600"
                  />
                  <button
                    onClick={handleStartSandbox}
                    disabled={isSettingUpTutorial || !youtubeInput.trim()}
                    className="bg-purple-600 hover:bg-purple-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shadow-[0_0_15px_rgba(147,51,234,0.15)] flex items-center gap-1.5"
                  >
                    {isSettingUpTutorial ? (
                      <>
                        <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      "Start Sandbox"
                    )}
                  </button>
                </div>
              </div>

              {/* Suggestions */}
              <div className="mt-2">
                <YouTubeSuggestions meetingId={meetingId} />
              </div>

              {/* Webhook Hint */}
              <div className="bg-purple-950/15 border border-purple-500/10 rounded-2xl p-4 text-center">
                <span className="text-[10px] font-extrabold text-purple-400 uppercase tracking-widest block mb-1">💡 Webhook Active</span>
                <p className="text-xs text-zinc-400 leading-relaxed font-medium">
                  You can also start the session directly by typing in the chat:<br />
                  <code className="text-purple-300 font-mono text-[11px] bg-black/40 px-2 py-0.5 rounded border border-purple-500/10 mt-1 inline-block">
                    @ytparser https://youtube.com/watch?v=...
                  </code>
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Whiteboard Overlay - Full Screen */}
      {whiteboardOpen && (
        <div className="absolute inset-0 z-40 h-full w-full bg-white overflow-hidden animate-in fade-in duration-200">
          <div className="h-full w-full">
            <ExcalidrawWrapper
              meetingId={meetingId}
              agentId={agentId || ""}
            />
          </div>
          {/* Close Button */}
          <button
            onClick={toggleWhiteboard}
            className="absolute top-4 right-4 z-50 group flex items-center gap-2 bg-gray-900/90 backdrop-blur-sm hover:bg-gray-800/90 text-white px-4 py-2 rounded-full shadow-lg border border-gray-700/50 transition-all duration-200 hover:scale-105"
          >
            <X className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
            <span className="text-sm font-medium">Close Whiteboard</span>
          </button>
        </div>
      )}
    </div>
  );
};

