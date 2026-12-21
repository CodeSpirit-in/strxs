import { CheckCircle2, Database, KeyRound, ShieldCheck, Terminal } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/env";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function SetupPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-screen bg-[#F7FAF7] px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#4F9D69] text-white">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#202820]">Strxs – Daily Task Tracker &amp; Increase Efficiency</h1>
            <p className="text-sm text-[#788378]">Supabase Backend Setup Required</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#4F9D69]" />
              {configured
                ? "Supabase environment variables detected"
                : "Connect your Supabase project to launch"}
            </CardTitle>
            <CardDescription>
              This app does not use mock data or localStorage as a database. Every user account,
              habit, journal entry, and monthly expense persists securely to Supabase PostgreSQL
              with Row Level Security.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-[#3b463b]">
            <div className="rounded-xl border border-[#E5EBE5] bg-[#F7FAF7] p-4 space-y-2">
              <p className="font-semibold text-[#202820] flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#4F9D69]" />
                1. Create <code>.env.local</code> in project root
              </p>
              <pre className="overflow-x-auto rounded-lg bg-[#202820] p-3 text-xs text-[#EAF5EC] leading-relaxed">
{`NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: Web Push reminders when app is closed
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:you@example.com
CRON_SECRET=long_random_secret`}
              </pre>
            </div>

            <div className="rounded-xl border border-[#E5EBE5] bg-[#F7FAF7] p-4 space-y-2">
              <p className="font-semibold text-[#202820] flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#4F9D69]" />
                2. Run SQL migrations in Supabase SQL Editor
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-[#586458]">
                <li>
                  <code>supabase/migrations/0001_initial_schema.sql</code> — creates all 19 tables,
                  triggers, indexes, and RLS policies.
                </li>
                <li>
                  <code>supabase/migrations/0002_cron_and_helpers.sql</code> — adds audit log
                  immutability, cross-table ownership guards, and optional pg_cron Web Push schedule.
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-[#E5EBE5] bg-[#F7FAF7] p-4 space-y-1.5">
              <p className="font-semibold text-[#202820] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#4F9D69]" />
                3. Configure Supabase Auth URLs & Restart Dev Server
              </p>
              <p className="text-xs sm:text-sm text-[#586458]">
                Add <code>http://localhost:3000/auth/callback</code> to{" "}
                <strong>Authentication → URL Configuration → Redirect URLs</strong>, then restart{" "}
                <code>npm run dev</code>.
              </p>
            </div>

            {configured && (
              <div className="pt-2">
                <Button asChild>
                  <Link href="/login">Continue to Sign In</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
