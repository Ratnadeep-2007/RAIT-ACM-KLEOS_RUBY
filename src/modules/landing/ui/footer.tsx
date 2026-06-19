import Link from "next/link";

export default function Footer() {
  return (
    <footer className="py-8 bg-black border-t border-white/5 w-full text-zinc-600 font-semibold text-[11px]">
      <div className="flex flex-col sm:flex-row justify-between items-center max-w-5xl mx-auto px-6 gap-4">
        <div>© 2026 Lumina.ai. All rights reserved. Built for active self-learning.</div>
        <div className="flex gap-4">
          <Link href="#features" className="hover:text-white transition-colors">Features</Link>
          <Link href="#about" className="hover:text-white transition-colors">About</Link>
        </div>
      </div>
    </footer>
  );
}
