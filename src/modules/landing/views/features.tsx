import { features } from "@/lib/constants/features";
import FeatureCard from "../ui/feature-card";

export default function Features() {
  return (
    <section id="features" className="px-6 py-20 bg-black/40 border-y border-white/5 relative">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-purple-500/5 rounded-full blur-[100px] pointer-events-none" />
      
      <div className="max-w-4xl mx-auto text-center mb-12">
        <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight">
          Redefining Comprehension
        </h2>
        <p className="text-zinc-500 text-xs md:text-sm mt-3 max-w-md mx-auto font-medium">
          Say goodbye to video completion badges. Validate your knowledge using active, guided feedback sandboxes.
        </p>
      </div>

      <div className="space-y-4">
        {features.map((feature) => (
          <FeatureCard key={feature.id} feature={feature} />
        ))}
      </div>
    </section>
  );
}
