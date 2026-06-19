import Footer from "@/modules/landing/ui/footer";
import Navbar from "@/modules/landing/ui/navbar";
import About from "@/modules/landing/views/about";
import CTA from "@/modules/landing/views/cta";
import Features from "@/modules/landing/views/features";
import Hero from "@/modules/landing/views/hero";

export default function Home() {
  return (
    <div className="bg-black min-h-screen text-white font-sans selection:bg-purple-500/30 selection:text-white overflow-hidden">
      <Navbar />
      <Hero />
      <Features />
      <About />
      <CTA />
      <Footer />
    </div>
  );
}
