"use client";

import Image from "next/image";
import { Sparkles } from "lucide-react";

type Feature = {
  id: number;
  img: string;
  text: string;
  description: string;
  alignment: "left" | "right";
};

interface Props {
  feature: Feature;
}

export default function FeatureCard({ feature }: Props) {
  const isLeft = feature.alignment === "left";

  return (
    <div className="py-8 w-full max-w-4xl mx-auto">
      <div className="bg-[#0d0f11]/40 border border-white/5 backdrop-blur-sm rounded-[2rem] p-8 md:p-12 hover:border-purple-500/10 transition-all duration-300 relative overflow-hidden group">
        <div className="absolute -inset-10 opacity-0 group-hover:opacity-100 transition-opacity duration-700 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-purple-500/5 via-transparent to-transparent pointer-events-none rounded-full" />
        
        <div className={`flex flex-col ${isLeft ? "lg:flex-row" : "lg:flex-row-reverse"} items-center gap-8 lg:gap-12 relative z-10`}>
          {/* Feature Visual Placeholder Container */}
          <div className="flex-1 flex justify-center w-full">
            <div className="relative w-full aspect-[4/3] max-w-[360px] bg-black/60 border border-white/5 rounded-2xl flex flex-col items-center justify-center p-4 text-center overflow-hidden">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:16px_16px]" />
              
              {feature.id === 1 && (
                <div className="flex flex-col items-center gap-3">
                  <span className="text-4xl animate-bounce">🎨</span>
                  <div className="bg-white/5 border border-white/5 px-3 py-1 rounded-full text-[9px] font-bold text-zinc-400 uppercase">
                    Interactive Overlay Canvas
                  </div>
                </div>
              )}

              {feature.id === 2 && (
                <div className="flex flex-col items-center gap-3">
                  <span className="text-4xl animate-pulse">🎙️</span>
                  <div className="bg-white/5 border border-white/5 px-3 py-1 rounded-full text-[9px] font-bold text-zinc-400 uppercase">
                    Zero-Latency Voice STT
                  </div>
                </div>
              )}

              {feature.id === 3 && (
                <div className="flex flex-col items-center gap-3">
                  <span className="text-4xl">📝</span>
                  <div className="bg-white/5 border border-white/5 px-3 py-1 rounded-full text-[9px] font-bold text-zinc-400 uppercase">
                    AI Competency Ledgers
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Description Column */}
          <div className="flex-1 text-center lg:text-left flex flex-col justify-center">
            <div className="flex items-center gap-2 mb-3 justify-center lg:justify-start">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span className="text-[10px] font-black text-purple-400 uppercase tracking-widest">
                Feature 0{feature.id}
              </span>
            </div>
            <h3 className="text-xl md:text-2xl font-black text-white mb-4">
              {feature.text}
            </h3>
            <p className="text-xs md:text-sm text-zinc-400 leading-relaxed max-w-md mx-auto lg:mx-0 font-medium">
              {feature.description}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
