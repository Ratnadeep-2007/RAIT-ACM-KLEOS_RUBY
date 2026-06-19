import { Button } from "@/components/ui/button";
import { Star, Sparkles } from "lucide-react";
import Link from "next/link";

export default function CTA() {
  return (
    <section className="h-[60vh] bg-black border-t border-white/5 w-full flex items-center justify-center relative overflow-hidden px-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-purple-500/10 via-transparent to-transparent pointer-events-none" />

      <div className="mx-auto max-w-2xl text-center flex flex-col gap-6 items-center z-10">
        <div className="flex items-center gap-2 px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full w-fit">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-purple-300">
            Get Instant Access
          </span>
        </div>
        <h2 className="text-3xl md:text-5xl font-black text-white leading-tight">
          Ready to Transform Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-400">Way of Learning?</span>
        </h2>
        <p className="text-zinc-500 text-xs md:text-sm font-semibold max-w-md">
          Join self-learners validating active comprehension checkpoints with personal AI mentors.
        </p>
        <Link href={"/sign-in"} className="mt-2">
          <Button className="font-extrabold h-12 px-8 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-2xl text-xs uppercase tracking-wider cursor-pointer shadow-lg hover:shadow-purple-500/25 transition-all hover:scale-105 flex items-center gap-1.5">
            <Star className="w-4 h-4 fill-current text-yellow-300" />
            Get Started For Free
          </Button>
        </Link>
      </div>
    </section>
  );
}
