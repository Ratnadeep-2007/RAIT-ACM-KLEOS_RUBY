"use client";

import React, { useRef, useState, useEffect } from "react";
import ReactPlayer from "react-player";
import { Play, Pause, RotateCcw, Volume2, VolumeX, Maximize } from "lucide-react";

interface TutorialPlayerProps {
  videoUrl: string;
  checkpoints: number[];
  isLocked: boolean;
  onCheckpointHit: (seconds: number) => void;
  currentProgress?: number;
  onProgressUpdate?: (seconds: number) => void;
}

export const TutorialPlayer = ({
  videoUrl,
  checkpoints,
  isLocked,
  onCheckpointHit,
  currentProgress = 0,
  onProgressUpdate,
}: TutorialPlayerProps) => {
  const Player = ReactPlayer as any;
  const playerRef = useRef<any>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [playedSeconds, setPlayedSeconds] = useState(0);
  const [duration, setDuration] = useState(0);
  const [triggeredCheckpoints, setTriggeredCheckpoints] = useState<number[]>([]);

  // Automatically pause if locked
  useEffect(() => {
    if (isLocked) {
      setPlaying(false);
    }
  }, [isLocked]);

  // Handle seeking to progress if initialized
  useEffect(() => {
    if (currentProgress > 0 && playerRef.current && playedSeconds === 0) {
      playerRef.current.seekTo(currentProgress, "seconds");
    }
  }, [currentProgress]);

  const handlePlayPause = () => {
    if (isLocked) return;
    setPlaying(!playing);
  };

  const handleProgress = (state: { playedSeconds: number }) => {
    const currentSecond = Math.floor(state.playedSeconds);
    setPlayedSeconds(state.playedSeconds);

    if (onProgressUpdate) {
      onProgressUpdate(currentSecond);
    }

    // Check if we hit a checkpoint milestone
    const matchedCheckpoint = checkpoints.find(
      (cp) => cp === currentSecond && !triggeredCheckpoints.includes(cp)
    );

    if (matchedCheckpoint !== undefined && !isLocked) {
      setTriggeredCheckpoints((prev) => [...prev, matchedCheckpoint]);
      setPlaying(false);
      onCheckpointHit(matchedCheckpoint);
    }
  };

  const handleDuration = (dur: number) => {
    setDuration(dur);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked) return;
    const loc = parseFloat(e.target.value);
    setPlayedSeconds(loc);
    playerRef.current?.seekTo(loc, "seconds");
  };

  return (
    <div className="flex flex-col bg-[#101213] border border-white/10 rounded-3xl overflow-hidden shadow-2xl h-full w-full">
      {/* Player Section */}
      <div className="relative flex-1 bg-black aspect-video lg:aspect-auto min-h-[300px] overflow-hidden group">
        <Player
          ref={playerRef}
          url={videoUrl}
          playing={playing}
          volume={volume}
          muted={muted}
          onProgress={handleProgress}
          onDuration={handleDuration}
          width="100%"
          height="100%"
          controls={false} // Custom controls to enforce locks
          config={{
            youtube: {
              playerVars: {
                disablekb: 1,
                fs: 0,
                modestbranding: 1,
                rel: 0,
              },
            },
          }}
          style={{ position: "absolute", top: 0, left: 0 }}
        />

        {/* Lock Overlay screen */}
        {isLocked && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-30 flex flex-col items-center justify-center text-center p-6 animate-in fade-in duration-300">
            <div className="p-4 bg-purple-600/20 border border-purple-500/30 rounded-full mb-4 animate-bounce">
              <span className="text-3xl">🔒</span>
            </div>
            <h3 className="text-xl font-black text-white tracking-wide">Tutorial Paused</h3>
            <p className="text-zinc-400 text-sm max-w-xs mt-2 leading-relaxed">
              Complete the checkpoint validation challenge on the right to unlock and resume your tutorial.
            </p>
          </div>
        )}
      </div>

      {/* Control Bar */}
      <div className="p-4 bg-[#141618] border-t border-white/5 flex flex-col gap-3 z-20">
        {/* Progress bar slider */}
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-mono font-bold text-zinc-400 select-none">
            {formatTime(playedSeconds)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step="any"
            value={playedSeconds}
            onChange={handleSeekChange}
            disabled={isLocked}
            className="flex-1 accent-purple-500 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <span className="text-[10px] font-mono font-bold text-zinc-400 select-none">
            {formatTime(duration)}
          </span>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={handlePlayPause}
              disabled={isLocked}
              className={`p-2.5 rounded-xl border transition-all duration-200 ${
                playing
                  ? "bg-purple-600/10 text-purple-400 border-purple-500/20 hover:bg-purple-600/20"
                  : "bg-white/5 text-white border-white/10 hover:bg-white/10"
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            </button>

            {/* Volume Control */}
            <div className="flex items-center gap-2 group/volume">
              <button
                onClick={() => setMuted(!muted)}
                className="p-2 bg-white/5 border border-white/10 rounded-xl text-zinc-300 hover:text-white transition-colors"
              >
                {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step="0.05"
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setVolume(parseFloat(e.target.value));
                  setMuted(false);
                }}
                className="w-16 accent-purple-500 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-zinc-500 select-none">
            {checkpoints.length > 0 && (
              <span className="px-2 py-1 bg-purple-950/20 border border-purple-500/15 text-purple-400 rounded-md">
                {triggeredCheckpoints.length} / {checkpoints.length} Checkpoints Hit
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
