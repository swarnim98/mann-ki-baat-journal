import Link from "next/link";

export default function CheckoutSuccessPage() {
  return (
    <div className="max-w-md mx-auto text-center space-y-4 py-12">
      <h1 className="text-xl font-semibold">Payment received</h1>
      <p className="text-sm text-neutral-500">
        Your credits will show up as soon as Stripe&apos;s webhook confirms the
        payment — usually within a few seconds.
      </p>
      <Link href="/billing" className="underline text-sm">
        Back to billing
      </Link>
    </div>
  );
}
