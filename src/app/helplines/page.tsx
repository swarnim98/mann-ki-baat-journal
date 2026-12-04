import Link from "next/link";

const HELPLINES = [
  {
    name: "iCall",
    detail: "Psychosocial helpline run by TISS. Mon–Sat, 10am–8pm IST.",
    phone: "+91 9152987821",
    note: "Also offers email support.",
  },
  {
    name: "Vandrevala Foundation",
    detail: "24/7 mental health helpline.",
    phone: "1860 2662 345 / 1800 2333 330",
  },
  {
    name: "AASRA",
    detail: "24/7 helpline for those in distress or suicidal.",
    phone: "+91 98204 66726",
  },
];

export default function HelplinesPage() {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-5 space-y-2">
          <h1 className="text-xl font-semibold text-red-800">
            If you&apos;re going through a hard time, you don&apos;t have to be alone.
          </h1>
          <p className="text-sm text-red-700">
            Something you wrote sounded like you might be in real pain. This page is
            always free, always available, and separate from everything else in the
            app. If you are in immediate danger, please call a local emergency
            number or go to the nearest hospital right away.
          </p>
        </div>

        <div className="space-y-3">
          {HELPLINES.map((h) => (
            <div
              key={h.name}
              className="border border-neutral-200 rounded-lg p-4 bg-white"
            >
              <p className="font-medium">{h.name}</p>
              <p className="text-sm text-neutral-600">{h.detail}</p>
              <p className="text-sm font-mono mt-1">{h.phone}</p>
              {h.note && <p className="text-xs text-neutral-500 mt-1">{h.note}</p>}
            </div>
          ))}
        </div>

        <p className="text-xs text-neutral-400">
          Numbers listed as of this build — please verify they are current before
          relying on them in any real demo or deployment.
        </p>

        <Link href="/journal" className="text-sm underline text-neutral-600">
          Back to journal
        </Link>
      </div>
    </main>
  );
}
