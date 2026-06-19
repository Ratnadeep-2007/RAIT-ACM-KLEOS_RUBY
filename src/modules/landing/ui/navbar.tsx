"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { useIsMobile } from "@/hooks/use-mobile";
import { useState } from "react";
import { Menu, X, Sparkles } from "lucide-react";

export default function Navbar() {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  if (isMobile) {
    return (
      <div className="w-full bg-[#08090a]/80 backdrop-blur-md border-b border-white/5 top-0 fixed z-50 text-white">
        <div className="flex items-center justify-between h-16 px-5">
          <Link href="/" className="font-extrabold flex gap-2 items-center text-sm tracking-wide">
            <Image alt="logo" width={18} height={18} src="/logo.svg" className="filter drop-shadow-[0_0_4px_rgba(147,51,234,0.3)]" />
            Lumina.ai
          </Link>

          <button
            className="cursor-pointer flex flex-col justify-center items-center w-8 h-8 text-zinc-400 hover:text-white transition-colors"
            onClick={() => setOpen(!open)}
            aria-label="Open menu"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {open && (
          <div className="flex flex-col px-6 pb-6 pt-2 gap-4 bg-[#0d0f11] border-b border-white/5 absolute top-16 left-0 w-full z-45 animate-in slide-in-from-top-3 duration-250">
            <Link href="#features" onClick={() => setOpen(false)} className="text-sm font-semibold text-zinc-400 hover:text-white transition-colors">
              Features
            </Link>
            <Link href="#about" onClick={() => setOpen(false)} className="text-sm font-semibold text-zinc-400 hover:text-white transition-colors">
              About
            </Link>
            <Link href="/sign-in" onClick={() => setOpen(false)}>
              <Button className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 font-extrabold text-xs uppercase tracking-wider h-10 rounded-xl cursor-pointer">
                Sign In
              </Button>
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full bg-[#08090a]/65 backdrop-blur-md border-b border-white/5 top-0 fixed z-50 text-white">
      <div className="mx-auto flex max-w-5xl justify-between h-16 items-center px-6">
        <Link href={"/"} className="font-extrabold text-base tracking-wide flex items-center gap-2 hover:opacity-90 transition-opacity">
          <Image alt="logo" width={20} height={20} src={"/logo.svg"} className="filter drop-shadow-[0_0_6px_rgba(147,51,234,0.3)]" />
          Lumina.ai
        </Link>
        
        <div className="flex gap-6 text-sm font-bold text-zinc-400">
          <Link href="#features" className="hover:text-white transition-colors">Features</Link>
          <Link href="#about" className="hover:text-white transition-colors">About</Link>
        </div>

        <Link href={"/sign-in"}>
          <Button className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider h-10 px-6 rounded-xl cursor-pointer shadow-lg hover:shadow-purple-500/10 transition-all hover:scale-105">
            Sign In
          </Button>
        </Link>
      </div>
    </div>
  );
}
