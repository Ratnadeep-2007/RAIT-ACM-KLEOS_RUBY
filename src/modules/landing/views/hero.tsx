"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowRight, Sparkles, Play, Code2, Brain } from "lucide-react";

const Hero = () => {
  return (
    <section
      id="hero"
      className="min-h-svh relative flex flex-col items-center justify-center px-6 pt-24 pb-16 bg-[#08090a] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-black to-black overflow-hidden"
    >
      {/* Decorative Blur Blobs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_65%,transparent_100%)] pointer-events-none" />

      <div className="text-center max-w-4xl z-10 mx-auto flex flex-col items-center gap-6">
        {/* Intro Badge */}
        <div className="flex items-center gap-2 px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full animate-bounce">
          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-purple-300">
            Introducing Checkpoint Sandboxes
          </span>
        </div>

        {/* Heading */}
        <h1 className="text-4xl md:text-7xl font-black tracking-tight text-white leading-[1.1] max-w-3xl">
          The Tutorial That Actually <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-400">Teaches</span>
        </h1>

        {/* Subtitle */}
        <p className="text-zinc-400 text-sm md:text-base max-w-2xl mx-auto leading-relaxed font-semibold">
          Stop passively watching coding tutorials and claiming completion. Lumina.ai wraps videos in active validation sandboxes, forcing interactive cognitive milestones in real time.
        </p>

        {/* Buttons */}
        <div className="mt-4 flex flex-col sm:flex-row items-center gap-4 w-fit">
          <Link href={"/sign-in"}>
            <Button className="h-12 px-8 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider rounded-2xl cursor-pointer shadow-lg hover:shadow-purple-500/25 transition-all hover:scale-105 flex items-center gap-2">
              Start Learning Free
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>

        {/* CSS Mockup of active sandbox (Replacing laptopmockup.png) */}
        <div className="w-full max-w-4xl mt-12 border border-white/10 bg-[#0d0f11]/80 backdrop-blur-md rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)] flex flex-col h-[320px] md:h-[400px]">
          {/* Mock Window Header */}
          <div className="bg-[#141618] border-b border-white/5 px-4 py-3 flex items-center justify-between text-xs text-zinc-500 select-none">
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500/35" />
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/35" />
              <span className="w-2.5 h-2.5 rounded-full bg-green-500/35" />
            </div>
            <span className="font-mono text-[10px] text-zinc-400 bg-black/40 px-4 py-0.5 rounded-md border border-white/5">
              classroom://express-js-tutorial
            </span>
            <span className="w-10" />
          </div>

          {/* Mock Window Panels split */}
          <div className="flex-1 grid grid-cols-12 gap-px bg-white/5">
            {/* Left Column: Mock Player Panel */}
            <div className="col-span-7 bg-[#101213] p-4 flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-15 backdrop-blur-[2px]">
                <div className="p-4 bg-purple-600/20 border border-purple-500/30 rounded-full mb-4 animate-pulse text-2xl">
                  🔒
                </div>
              </div>
              
              {/* Mock Video controls inside mockup */}
              <div className="flex-1 flex flex-col justify-end gap-2 relative z-20">
                <div className="flex items-center justify-between text-[9px] text-zinc-500 font-mono">
                  <span>05:20</span>
                  <span>15:00</span>
                </div>
                <div className="w-full bg-zinc-800 h-1 rounded-full relative overflow-hidden">
                  <div className="bg-purple-500 w-[35%] h-full rounded-full" />
                  <div className="absolute left-[35%] w-2 h-2 rounded-full bg-purple-400 -translate-y-1/2 top-1/2 border border-purple-500" />
                </div>
                <div className="flex items-center gap-3">
                  <span className="p-1.5 bg-white/5 border border-white/5 text-purple-400 rounded-lg">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <span className="text-[10px] font-bold text-zinc-400">Express Routing Basics</span>
                </div>
              </div>
            </div>

            {/* Right Column: Mock Workspace Panel */}
            <div className="col-span-5 bg-[#0e1011] p-4 flex flex-col justify-between text-left font-mono">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-purple-400">
                    ⚡ Sandbox Checkpoint
                  </span>
                  <span className="text-[9px] font-extrabold text-zinc-500 uppercase">
                    Challenge 1/3
                  </span>
                </div>
                <p className="text-[10px] text-zinc-200 font-sans leading-relaxed">
                  Write a GET route for <code className="text-purple-400">"/status"</code> returning the string <code className="text-purple-400">"Online"</code>.
                </p>

                {/* Mock Code Block */}
                <div className="bg-black/60 rounded-xl p-3 border border-white/5 text-[10px] text-zinc-400 space-y-1">
                  <p><span className="text-purple-400">app</span>.<span className="text-blue-400">get</span>(<span className="text-green-400">"/status"</span>, (req, res) =&gt; &#123;</p>
                  <p className="pl-4 text-zinc-300">res.<span className="text-blue-400">send</span>(<span className="text-green-400">"Online"</span>);</p>
                  <p>&#125;);</p>
                </div>
              </div>

              {/* Mock Buttons inside mockup */}
              <div className="flex justify-between items-center border-t border-white/5 pt-3">
                <span className="flex items-center gap-1.5 px-2 py-0.5 bg-white/5 border border-white/5 rounded-md text-[8px] font-bold text-zinc-400 uppercase">
                  <Brain className="w-2.5 h-2.5 text-purple-400" />
                  AI Verified
                </span>
                <button className="bg-purple-600 text-white px-3.5 py-1.5 rounded-lg text-[9px] font-extrabold uppercase tracking-wide">
                  Verify Code
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
