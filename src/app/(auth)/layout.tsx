import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7FAF7] flex flex-col justify-center px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4F9D69] text-white shadow-[0_2px_8px_rgba(79,157,105,0.28)]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-lg font-bold tracking-tight text-[#202820]">
            CHANGE MYSELF – 90 DAYS
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#788378]">
            Personal discipline, routine, learning, journal &amp; finance tracker
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
