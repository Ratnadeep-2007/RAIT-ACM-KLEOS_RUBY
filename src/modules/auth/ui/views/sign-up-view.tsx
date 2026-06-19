"use client";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent } from "@/components/ui/card";
import React, { useState, useEffect } from "react";
import { Alert } from "@/components/ui/alert";
import { OctagonAlertIcon, Mail, Lock, User, Sparkles, ArrowRight, ShieldAlert, Cpu, Languages } from "lucide-react";
import { useForm } from "react-hook-form";
import { AlertTitle } from "@/components/ui/alert";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { FaGoogle } from "react-icons/fa";

const formSchema = z
  .object({
    name: z.string().min(1, { message: "Name is required" }),
    email: z.string().email({ message: "Invalid email address" }),
    password: z.string().min(1, { message: "Password is required" }),
    confirmPassword: z.string().min(1, { message: "Confirm password is required" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const SignUpView = () => {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    setError(null);
    setPending(true);
    authClient.signUp.email(
      {
        name: data.name,
        email: data.email,
        password: data.password,
      },
      {
        onSuccess: () => {
          router.push("/dashboard");
          setPending(false);
        },
        onError: (error) => {
          setError(error.error.message || "An error occurred while signing up");
          setPending(false);
          console.warn("Sign up error details:", error);
        },
      }
    );
  };

  const onSocial = (provider: "google") => {
    setError(null);
    setPending(true);
    authClient.signIn.social(
      {
        provider: provider,
        callbackURL: "/dashboard",
      },
      {
        onSuccess: () => {
          setPending(false);
        },
        onError: (error) => {
          setError(error.error.message || "An error occurred while signing in");
          setPending(false);
          console.warn("Sign up error details:", error);
        },
      }
    );
  };

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in zoom-in-95 duration-500">
      <Card className="overflow-hidden p-0 border border-white/10 bg-[#0d0f11]/85 backdrop-blur-2xl rounded-[2rem] shadow-[0_0_50px_rgba(0,0,0,0.8)]">
        <CardContent className="grid p-0 md:grid-cols-2">
          {/* Form Container */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="p-8 lg:p-12 flex flex-col justify-center">
              <div className="flex flex-col gap-5">
                {/* Header */}
                <div className="flex flex-col items-center md:items-start text-center md:text-left">
                  <div className="flex items-center gap-2 px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full mb-3">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-purple-300">
                      Create Sandbox Account
                    </span>
                  </div>
                  <h1 className="text-3xl font-black tracking-tight text-white">Get Started</h1>
                  <p className="text-zinc-400 text-xs mt-1.5 font-semibold">
                    Set up your study classroom workspace in seconds.
                  </p>
                </div>

                {/* Name field */}
                <div className="grid gap-1">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-zinc-300 text-xs font-bold pl-1">Full Name</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                            <Input
                              className="pl-11 placeholder:text-zinc-600 bg-black/40 border-white/5 text-white focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/30 rounded-2xl h-11 text-xs font-medium"
                              type="text"
                              placeholder="John Doe"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage className="text-xs text-red-400 mt-1 pl-1" />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Email field */}
                <div className="grid gap-1">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-zinc-300 text-xs font-bold pl-1">Email Address</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                            <Input
                              className="pl-11 placeholder:text-zinc-600 bg-black/40 border-white/5 text-white focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/30 rounded-2xl h-11 text-xs font-medium"
                              type="email"
                              placeholder="you@example.com"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage className="text-xs text-red-400 mt-1 pl-1" />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Password field */}
                <div className="grid gap-1">
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-zinc-300 text-xs font-bold pl-1">Password</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                            <Input
                              className="pl-11 placeholder:text-zinc-600 bg-black/40 border-white/5 text-white focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/30 rounded-2xl h-11 text-xs font-medium"
                              type="password"
                              placeholder="••••••••"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage className="text-xs text-red-400 mt-1 pl-1" />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Confirm Password field */}
                <div className="grid gap-1">
                  <FormField
                    control={form.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-zinc-300 text-xs font-bold pl-1">Confirm Password</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                            <Input
                              className="pl-11 placeholder:text-zinc-600 bg-black/40 border-white/5 text-white focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/30 rounded-2xl h-11 text-xs font-medium"
                              type="password"
                              placeholder="••••••••"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage className="text-xs text-red-400 mt-1 pl-1" />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Error Banner */}
                {!!error && (
                  <Alert className="bg-red-500/10 border-red-500/20 text-red-200 rounded-2xl p-3 flex gap-2 items-center">
                    <ShieldAlert className="h-5 w-5 text-red-400 flex-shrink-0" />
                    <AlertTitle className="text-xs font-bold">{error}</AlertTitle>
                  </Alert>
                )}

                {/* Submit button */}
                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-2xl h-11 text-xs font-extrabold uppercase tracking-wider transition-all duration-300 shadow-lg hover:shadow-purple-500/20 flex items-center justify-center gap-1.5"
                  disabled={pending}
                >
                  {pending ? "Creating account..." : "Sign Up"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>

                {/* Separator */}
                <div className="relative my-1 text-center text-xs">
                  <div className="absolute inset-x-0 top-1/2 border-t border-white/5"></div>
                  <span className="bg-[#0d0f11] relative z-10 px-3 text-zinc-500 font-bold uppercase tracking-widest text-[9px]">
                    Or continue with
                  </span>
                </div>

                {/* Social Login Button */}
                <Button
                  type="button"
                  disabled={pending}
                  variant="outline"
                  className="w-full h-11 border-white/5 bg-black/20 hover:bg-white/5 text-white rounded-2xl text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-2"
                  onClick={() => onSocial("google")}
                >
                  <FaGoogle className="text-red-400" />
                  Google
                </Button>

                {/* Footer Sign in backlink */}
                <div className="text-center text-xs text-zinc-500 font-semibold mt-2">
                  Already have an account?{" "}
                  <Link
                    href="/sign-in"
                    className="text-purple-400 hover:text-purple-300 underline underline-offset-4 font-bold"
                  >
                    Sign in
                  </Link>
                </div>
              </div>
            </form>
          </Form>

          {/* Interactive Right-side visual panel */}
          <div className="bg-[#090b0d] border-l border-white/5 relative hidden md:flex flex-col items-center justify-center p-8 overflow-hidden min-h-[500px]">
            {/* High-tech Grid Background */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff03_1px,transparent_1px),linear-gradient(to_bottom,#ffffff03_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_70%,transparent_100%)]" />

            {/* Glowing neon orbits */}
            <div className="absolute w-[280px] h-[280px] border border-white/5 rounded-full animate-spin [animation-duration:20s]" />
            <div className="absolute w-[180px] h-[180px] border border-purple-500/10 rounded-full animate-spin [animation-duration:12s]" />

            {/* Orbit Badges */}
            <div className="absolute flex flex-col items-center justify-center gap-6 z-10 text-center">
              {/* Central Glowing Orb */}
              <div className="relative group">
                <div className="absolute -inset-4 bg-purple-500/20 rounded-full blur-xl group-hover:bg-purple-500/35 transition-all duration-700 pointer-events-none" />
                <div className="relative w-20 h-20 bg-gradient-to-tr from-purple-600 to-indigo-600 border border-purple-400/30 rounded-3xl flex items-center justify-center shadow-lg shadow-purple-500/20">
                  <img src="/logo.svg" alt="Lumina.ai logo" className="h-10 w-10 filter drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]" />
                </div>
              </div>

              {/* Title & Slogan */}
              <div className="space-y-2 mt-4 max-w-xs">
                <h3 className="text-xl font-black text-white tracking-wide">Lumina.ai</h3>
                <p className="text-xs font-semibold leading-relaxed text-zinc-400">
                  The Active Video Classroom. Redefining online learning through forced friction, sandboxes, and AI role-play tutoring.
                </p>
              </div>

              {/* Glowing Micro indicators */}
              <div className="flex gap-4 mt-6">
                <div className="flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/5 rounded-full text-[9px] font-bold text-zinc-400 uppercase">
                  <Cpu className="w-3 h-3 text-purple-400" />
                  Code Sandbox
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/5 rounded-full text-[9px] font-bold text-zinc-400 uppercase">
                  <Languages className="w-3 h-3 text-blue-400" />
                  Speech STT
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SignUpView;
