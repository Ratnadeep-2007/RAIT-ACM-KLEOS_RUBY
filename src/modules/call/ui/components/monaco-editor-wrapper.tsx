"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Play, Send, Loader2 } from "lucide-react";

// Load Monaco Editor dynamically with ssr: false to prevent hydration errors
const MonacoEditor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center h-full bg-[#1e1e1e] text-zinc-400 border border-white/10 rounded-2xl min-h-[300px]">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500 mb-2" />
        <span className="text-sm font-semibold tracking-wide">Loading code environment...</span>
      </div>
    ),
  }
);

interface MonacoEditorWrapperProps {
  value: string;
  onChange: (value: string) => void;
  language?: string;
  onSubmit: (code: string) => Promise<void>;
  isSubmitting?: boolean;
}

export const MonacoEditorWrapper = ({
  value,
  onChange,
  language = "javascript",
  onSubmit,
  isSubmitting = false,
}: MonacoEditorWrapperProps) => {
  const [consoleOutput, setConsoleOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isSuccess, setIsSuccess] = useState<boolean | null>(null);

  const handleRunCode = () => {
    setIsRunning(true);
    setConsoleOutput([]);
    setIsSuccess(null);

    const logs: string[] = [];
    const originalLog = console.log;
    const originalError = console.error;

    // Intercept console.log/error
    console.log = (...args) => {
      logs.push(
        args
          .map((arg) => (typeof arg === "object" ? JSON.stringify(arg) : String(arg)))
          .join(" ")
      );
    };
    console.error = (...args) => {
      logs.push(
        "[Error] " +
          args
            .map((arg) => (typeof arg === "object" ? JSON.stringify(arg) : String(arg)))
            .join(" ")
      );
    };

    try {
      // Execute the student code block
      const executionFunction = new Function(value);
      executionFunction();
      
      // Restore console functions
      console.log = originalLog;
      console.error = originalError;
      
      setConsoleOutput(logs.length > 0 ? logs : ["Code executed successfully with no logs."]);
      setIsSuccess(true);
    } catch (err: any) {
      console.log = originalLog;
      console.error = originalError;
      setConsoleOutput([`Runtime Error: ${err.message}`]);
      setIsSuccess(false);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 gap-4 min-h-[400px] h-full w-full">
      {/* Code Editor Header */}
      <div className="flex items-center justify-between bg-zinc-900 border border-white/5 px-4 py-2 rounded-xl text-xs font-bold text-zinc-400">
        <span>Language: {language.toUpperCase()}</span>
        <span className="flex items-center gap-1.5 text-[10px] text-purple-400">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-ping" />
          JS Sandbox Active
        </span>
      </div>

      {/* Editor Body */}
      <div className="flex-1 min-h-[250px] border border-white/10 rounded-2xl overflow-hidden shadow-inner bg-[#1e1e1e]">
        <MonacoEditor
          height="100%"
          language={language}
          theme="vs-dark"
          value={value}
          onChange={(val) => onChange(val || "")}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            padding: { top: 12 },
          }}
        />
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleRunCode}
          disabled={isRunning || isSubmitting}
          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl text-xs font-bold transition-all border border-white/5 disabled:opacity-50"
        >
          {isRunning ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4 text-green-400 fill-current" />
          )}
          Run Code
        </button>

        <button
          onClick={() => onSubmit(value)}
          disabled={isSubmitting || isRunning}
          className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white rounded-xl text-xs font-bold transition-all ml-auto"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          Submit Code
        </button>
      </div>

      {/* Console Output Block */}
      <div className="bg-[#0b0c0d] border border-white/5 rounded-2xl p-4 flex flex-col h-[130px] font-mono text-xs">
        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 select-none border-b border-white/5 pb-1">
          Console Output
        </span>
        <div className="flex-1 overflow-y-auto space-y-1 scrollbar-thin">
          {consoleOutput.length > 0 ? (
            consoleOutput.map((log, idx) => (
              <p
                key={idx}
                className={
                  log.startsWith("Runtime Error:") || log.startsWith("[Error]")
                    ? "text-red-400"
                    : isSuccess && idx === consoleOutput.length - 1
                    ? "text-green-400"
                    : "text-zinc-300"
                }
              >
                {log}
              </p>
            ))
          ) : (
            <p className="text-zinc-600 italic">No output. Click "Run Code" to execute.</p>
          )}
        </div>
      </div>
    </div>
  );
};
