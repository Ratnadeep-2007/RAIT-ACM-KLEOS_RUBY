import React from "react";

interface Props {
  children: React.ReactNode;
}

const Layout = ({ children }: Props) => {
  return (
    <div className="relative min-h-svh flex flex-col items-center justify-center p-6 md:p-10 bg-[#08090a] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/25 via-black to-black overflow-hidden select-none">
      {/* Radial blur blobs */}
      <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl animate-pulse pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-3xl animate-pulse delay-1000 pointer-events-none" />
      
      <div className="w-full max-w-sm md:max-w-3xl z-10">{children}</div>
    </div>
  );
};

export default Layout;
