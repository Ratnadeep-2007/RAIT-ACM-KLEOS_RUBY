"use client";

import React from "react";
import { useTRPC } from "@/trpc/client";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Scroll, Award, CheckCircle2, XCircle, Clock, FileCode, MessageSquareCode, AwardIcon } from "lucide-react";

interface CompetencyLedgerProps {
  meetingId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CompetencyLedger = ({
  meetingId,
  open,
  onOpenChange,
}: CompetencyLedgerProps) => {
  const trpc = useTRPC();

  // Load ledger records and poll every 5s
  const { data: ledger = [], isLoading } = useQuery(
    trpc.tutorials.getVerificationLedger.queryOptions(
      { meetingId },
      { refetchInterval: 5000 }
    )
  );

  // Compute summary stats
  const totalSubmissions = ledger.length;
  const verifiedSubmissions = ledger.filter((l) => l.isVerified).length;
  const averageCorrectness =
    totalSubmissions > 0
      ? Math.round(
          ledger.reduce((acc, curr) => acc + (curr.scoreCorrectness || 0), 0) /
            totalSubmissions
        )
      : 0;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl w-[90vw] max-h-[85vh] bg-[#0b0c0d] border border-white/10 text-white rounded-3xl overflow-y-auto flex flex-col p-6 shadow-2xl">
        <DialogHeader className="border-b border-white/5 pb-4 mb-4">
          <DialogTitle className="flex items-center gap-2.5 text-xl font-black tracking-wide text-white">
            <Scroll className="w-6 h-6 text-purple-400" />
            Verified Competency Ledger
          </DialogTitle>
          <p className="text-zinc-400 text-xs mt-1">
            Real-time portfolio compiling conceptual and practical check validations during this session.
          </p>
        </DialogHeader>

        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-12">
            <div className="w-10 h-10 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin" />
            <span className="text-xs text-zinc-500 font-bold mt-4">Compiling ledger files...</span>
          </div>
        ) : ledger.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-4">
            <div className="p-4 bg-zinc-900 border border-white/5 rounded-3xl text-zinc-500 mb-4">
              <Scroll className="w-8 h-8" />
            </div>
            <h4 className="text-sm font-bold text-zinc-300">No validations recorded yet</h4>
            <p className="text-xs text-zinc-500 max-w-xs mt-2 leading-relaxed">
              Play the tutorial video and complete the checkpoints to verify skills and populate this ledger.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-6 overflow-y-auto pr-1">
            {/* Summary Banner */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#141618] border border-white/5 p-4 rounded-2xl relative overflow-hidden">
              <div className="absolute -inset-10 opacity-5 blur-[80px] bg-purple-500/20 pointer-events-none rounded-full" />
              
              <div className="flex flex-col gap-1 z-10">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Total Challenges</span>
                <span className="text-2xl font-black text-white">{totalSubmissions}</span>
              </div>

              <div className="flex flex-col gap-1 z-10 border-t md:border-t-0 md:border-l border-white/5 pt-3 md:pt-0 md:pl-4">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Verified Verified</span>
                <span className="text-2xl font-black text-green-400 flex items-center gap-1.5">
                  <Award className="w-5 h-5" />
                  {verifiedSubmissions}
                </span>
              </div>

              <div className="flex flex-col gap-1 z-10 border-t md:border-t-0 md:border-l border-white/5 pt-3 md:pt-0 md:pl-4">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Average Accuracy</span>
                <span className="text-2xl font-black text-purple-400">{averageCorrectness}%</span>
              </div>
            </div>

            {/* Submissions List */}
            <div className="space-y-4">
              <h3 className="text-xs font-black text-zinc-400 uppercase tracking-wider pl-1">Portfolio Entries</h3>

              {ledger.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-[#101213] border border-white/5 hover:border-white/10 rounded-2xl p-4 transition-all duration-200"
                >
                  {/* Title Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3 mb-3">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-zinc-500" />
                      <span className="text-xs font-mono font-bold text-zinc-300">
                        [{formatTime(entry.checkpointTime)}]
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wide bg-zinc-800 border border-white/5 text-zinc-400">
                        {entry.checkpointMode === "reverse" ? "Reverse Tutorial" : "Sandbox"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-zinc-400">
                        Grade: {entry.scoreCorrectness || 0}%
                      </span>
                      {entry.isVerified ? (
                        <span className="flex items-center gap-1 text-[9px] font-extrabold bg-green-500/10 border border-green-500/20 text-green-400 px-2 py-0.5 rounded-md uppercase tracking-wider">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[9px] font-extrabold bg-red-500/10 border border-red-500/20 text-red-400 px-2 py-0.5 rounded-md uppercase tracking-wider">
                          <XCircle className="w-3 h-3" /> Failed
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Context Metrics (Clarity, Confidence for Voice/Text explanations) */}
                  {entry.checkpointMode === "reverse" && (
                    <div className="grid grid-cols-2 gap-3 mb-3 max-w-xs text-[10px]">
                      <div className="bg-white/5 rounded-lg px-2.5 py-1.5 text-zinc-400 font-medium">
                        Clarity: <span className="font-extrabold text-white">{entry.scoreClarity}%</span>
                      </div>
                      <div className="bg-white/5 rounded-lg px-2.5 py-1.5 text-zinc-400 font-medium">
                        Confidence: <span className="font-extrabold text-white">{entry.scoreConfidence}%</span>
                      </div>
                    </div>
                  )}

                  {/* Submission detail */}
                  {entry.submittedCode && (
                    <div className="bg-black border border-white/5 rounded-xl p-3 mb-3 font-mono text-[11px] max-h-[150px] overflow-y-auto">
                      <div className="flex items-center gap-1 text-[9px] font-bold text-zinc-500 mb-1.5 uppercase select-none">
                        <FileCode className="w-3.5 h-3.5" /> Submitted Code
                      </div>
                      <pre className="text-purple-300 whitespace-pre">{entry.submittedCode}</pre>
                    </div>
                  )}

                  {(entry.submittedText || entry.submittedTranscript) && (
                    <div className="bg-black border border-white/5 rounded-xl p-3 mb-3 font-medium text-xs leading-relaxed text-zinc-300">
                      <div className="flex items-center gap-1 text-[9px] font-bold text-zinc-500 mb-1.5 uppercase select-none">
                        <MessageSquareCode className="w-3.5 h-3.5" /> Submission Explanation
                      </div>
                      "{entry.submittedText || entry.submittedTranscript}"
                    </div>
                  )}

                  {entry.submittedAnswerIndex !== null && entry.submittedAnswerIndex !== undefined && (
                    <div className="text-xs font-semibold text-zinc-300 mb-3 pl-1">
                      Submitted MCQ Index: <span className="text-purple-400 font-extrabold">{String.fromCharCode(65 + entry.submittedAnswerIndex)}</span>
                    </div>
                  )}

                  {/* Feedback block */}
                  {entry.aiFeedback && (
                    <div className="bg-purple-950/10 border border-purple-500/10 p-3 rounded-xl text-xs font-medium text-purple-200 leading-normal italic">
                      <span className="font-bold uppercase tracking-widest text-[9px] text-purple-400 block mb-1 not-italic">
                        AI Tutor Assessment
                      </span>
                      "{entry.aiFeedback}"
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
