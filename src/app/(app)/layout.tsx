import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCreditBalance, LOW_BALANCE_THRESHOLD } from "@/lib/credits";
import { signOut } from "@/app/actions/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const balance = await getCreditBalance(supabase, data.user.id);

  return (
    <div className="flex-1 flex flex-col">
      <header className="border-b border-neutral-200 bg-white">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/journal" className="font-semibold">
            Make it Count
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/journal" className="text-neutral-600 hover:text-neutral-900">
              Journal
            </Link>
            <Link href="/billing" className="text-neutral-600 hover:text-neutral-900">
              Credits: {balance}
            </Link>
            <Link href="/settings" className="text-neutral-600 hover:text-neutral-900">
              Settings
            </Link>
            <form action={signOut}>
              <button type="submit" className="text-neutral-600 hover:text-neutral-900">
                Log out
              </button>
            </form>
          </nav>
        </div>
      </header>

      {balance < LOW_BALANCE_THRESHOLD && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-800 text-sm px-4 py-2 text-center">
          You&apos;re low on Insight Credits ({balance} left).{" "}
          <Link href="/billing" className="underline font-medium">
            Top up
          </Link>{" "}
          to keep running Pattern Scans.
        </div>
      )}

      <div className="flex-1 max-w-3xl w-full mx-auto px-4 py-6">{children}</div>
    </div>
  );
}
