import Link from "next/link";

export default function CheckoutCancelPage() {
  return (
    <div className="max-w-md mx-auto text-center space-y-4 py-12">
      <h1 className="text-xl font-semibold">Checkout cancelled</h1>
      <p className="text-sm text-neutral-500">No charge was made.</p>
      <Link href="/billing" className="underline text-sm">
        Back to billing
      </Link>
    </div>
  );
}
