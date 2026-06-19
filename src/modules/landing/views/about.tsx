import { Card, CardContent } from "@/components/ui/card";
import { team } from "@/lib/constants/team";
import { Sparkles } from "lucide-react";

export default function About() {
  return (
    <section
      id="about"
      className="px-6 py-20 max-w-5xl mx-auto flex flex-col border-t border-white/5"
    >
      <div className="flex flex-col gap-24">
        {/* Intro */}
        <div className="flex flex-col items-center gap-4 text-center max-w-2xl mx-auto">
          <div className="flex items-center gap-2 px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full w-fit">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-purple-300">
              Our Vision
            </span>
          </div>
          <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight">
            About <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-400">Lumina.ai</span>
          </h2>
          <p className="text-zinc-400 text-xs md:text-sm leading-relaxed font-semibold">
            In today's tutorial-heavy classrooms, self-learning students consume hours of code content without verifying their practical competency. Lumina.ai bridges the gap between tutorial consumption and hands-on execution. We offer an active, socratic, siri-like learning sandbox that keeps you accountable for every concept taught.
          </p>
        </div>

        {/* Team list */}
        <div>
          <h3 className="text-xl md:text-2xl font-black text-center text-white mb-10 tracking-tight">
            Meet Our Team
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {team.map((member) => (
              <Card key={member.name} className="text-center bg-[#0d0f11]/60 border border-white/5 rounded-3xl relative overflow-hidden group">
                <div className="absolute -inset-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-purple-500/5 via-transparent to-transparent pointer-events-none rounded-full" />
                <CardContent className="py-6 flex items-center justify-center flex-col gap-6 relative z-10">
                  <div className="rounded-full size-24 overflow-hidden border border-white/10 group-hover:border-purple-500/30 transition-colors duration-300">
                    <img
                      className="size-full object-cover"
                      src={member.image || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop"}
                      alt={member.name}
                    />
                  </div>
                  <div className="flex gap-1 flex-col">
                    <h4 className="text-sm font-extrabold text-white">{member.name}</h4>
                    <p className="text-purple-400 text-[10px] font-extrabold uppercase tracking-wider">
                      {member.role}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
