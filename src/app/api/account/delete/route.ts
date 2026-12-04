import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = auth.user.id;
  const admin = createAdminClient();

  // Voice recordings live in Storage, which isn't covered by the
  // on-delete-cascade from auth.users -> journal_entries etc.
  const { data: files } = await admin.storage.from("journal-audio").list(userId);
  if (files && files.length > 0) {
    await admin.storage
      .from("journal-audio")
      .remove(files.map((f) => `${userId}/${f.name}`));
  }

  // Deleting the auth user cascades profiles, journal_entries, credit_ledger,
  // scan_results and stripe_checkout_sessions via their FK constraints.
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.auth.signOut();

  return NextResponse.json({ deleted: true });
}
