/**
 * Seeds ~60 days of realistic, varied demo journal entries for one user,
 * so Pattern Scan has something real to find (sleep/mood correlation,
 * recurring people/topics, a visible trend over time).
 *
 * Usage:
 *   npx tsx scripts/seed.ts
 *
 * Requires in .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * JOURNAL_ENCRYPTION_KEY, SEED_DEMO_USER_ID (an existing Supabase auth user id —
 * sign up once in the app first, then copy their id from Authentication -> Users).
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";
import { encryptJournalContent } from "../src/lib/crypto/journal";

const DAYS_BACK = 60;

type Mood = "good" | "neutral" | "low";

interface DayPlan {
  daysAgo: number;
  mood: Mood;
  poorSleep: boolean;
  content: string;
}

const PEOPLE = ["Priya", "Amma", "Rohan", "my manager Vikram"];
const WORK_TOPICS = [
  "the Q3 launch deadline",
  "a client call that ran late",
  "the new intern's onboarding",
  "a bug that took half the day",
];

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

function buildPlan(): DayPlan[] {
  const plans: DayPlan[] = [];

  for (let daysAgo = DAYS_BACK; daysAgo >= 0; daysAgo--) {
    // Skip ~20% of days — real journaling isn't every single day.
    if (daysAgo !== 0 && (daysAgo * 7) % 11 === 0) continue;

    const weekday = daysAgo % 7; // 0..6, stand-in for day-of-week pattern
    const isWeekday = weekday < 5;

    // Build a recurring low-mood-after-poor-sleep pattern roughly every 6 days,
    // more frequent in the back half (so the data also shows a trend).
    const inSecondHalf = daysAgo < DAYS_BACK / 2;
    const poorSleep = daysAgo % (inSecondHalf ? 5 : 8) === 0;
    const low = poorSleep && daysAgo % 2 === 0;
    const mood: Mood = low ? "low" : poorSleep ? "neutral" : isWeekday ? "neutral" : "good";

    const person = pick(PEOPLE, daysAgo);
    const workTopic = pick(WORK_TOPICS, daysAgo + 3);

    let content = "";

    if (mood === "low") {
      content = `Didn't sleep well again last night — maybe 4 hours. Felt pretty low all day, hard to focus on anything. ${
        isWeekday ? `Still had to deal with ${workTopic}.` : "Mostly just stayed in."
      } Talked to ${person} for a bit in the evening, that helped a little.`;
    } else if (poorSleep) {
      content = `Rough night, couldn't fall asleep till really late. Managed to get through the day okay though — ${
        isWeekday ? `pushed through ${workTopic}.` : "took it slow."
      } ${person} checked in, which was nice.`;
    } else if (mood === "good") {
      content = `Good day today. Went for a run in the morning and it set a nice tone. Had lunch with ${person} and we talked about ${
        daysAgo % 3 === 0 ? "a trip we're planning" : "random stuff, it was good to laugh"
      }. Slept fine last night too.`;
    } else {
      content = `Fairly normal day. ${
        isWeekday ? `Spent most of it on ${workTopic}.` : "Ran some errands, nothing major."
      } Messaged ${person} in the evening. Nothing particularly good or bad to report.`;
    }

    // A couple of entries with explicit crisis-adjacent language are
    // deliberately NOT included here — the safety layer is tested
    // separately and seeding it into demo data would be irresponsible.

    plans.push({ daysAgo, mood, poorSleep, content });
  }

  return plans;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const userId = process.env.SEED_DEMO_USER_ID;

  if (!url || !serviceKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing in .env.local");
  }
  if (!userId) {
    throw new Error(
      "SEED_DEMO_USER_ID missing in .env.local — sign up once in the app, then copy that user's id from Supabase Authentication -> Users.",
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const plans = buildPlan();
  const rows = plans.map((plan) => {
    const createdAt = new Date();
    createdAt.setDate(createdAt.getDate() - plan.daysAgo);
    createdAt.setHours(20, Math.floor(Math.random() * 59), 0, 0); // most people journal in the evening

    return {
      user_id: userId,
      content: encryptJournalContent(plan.content),
      language_code: "en-IN",
      is_voice: false,
      crisis_flagged: false,
      created_at: createdAt.toISOString(),
    };
  });

  const { error } = await supabase.from("journal_entries").insert(rows);
  if (error) throw error;

  console.log(`Seeded ${rows.length} journal entries for user ${userId}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
