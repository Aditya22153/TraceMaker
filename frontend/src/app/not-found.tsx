import Link from "next/link";
import { FingerprintIcon } from "@phosphor-icons/react/dist/ssr";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#131209] px-6 text-center text-white">
      <FingerprintIcon className="size-12 text-[#d4ff4f]" />
      <h1 className="heading-3">No match for this page</h1>
      <p className="body-3 text-[#9b9b9b]">The address may be mistyped, or the page has moved.</p>
      <Link href="/" className="button-md rounded-lg bg-[#d4ff4f] text-[#131209] px-3 py-2 transition-transform hover:-translate-y-0.5 active:scale-[0.98]">
        Back to home
      </Link>
    </main>
  );
}
