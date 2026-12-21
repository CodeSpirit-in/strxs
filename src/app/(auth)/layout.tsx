import type { ReactNode } from "react";
import Image from "next/image";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7FAF7] flex flex-col justify-center px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Image
            src="/icons/icon-192.png"
            alt="Strxs"
            width={48}
            height={48}
            className="h-12 w-12 rounded-2xl shadow-[0_2px_8px_rgba(79,157,105,0.28)]"
          />
          <h1 className="mt-3 text-xl font-bold tracking-tight text-[#202820]">
            Strxs
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#788378]">
            Daily Task Tracker &amp; Increase Efficiency
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
