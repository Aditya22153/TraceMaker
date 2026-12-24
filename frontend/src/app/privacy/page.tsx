import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-12 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Privacy Policy — TraceMark</h1>
        <p className="text-sm text-gray-500 mt-1">
          Policy Version: 2026-12-v1 | Effective: December 2026
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">1. What We Collect</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-gray-700 dark:text-gray-300">
          <li><strong>Account info (via Clerk):</strong> Name, email address, Google profile info (if you sign in with Google), and user ID.</li>
          <li><strong>Documents &amp; deliveries:</strong> Master PDF files you upload, buyer names/emails/phone numbers passed during issuance, and forensic watermark/delivery logs.</li>
          <li><strong>Consent logs:</strong> Your user ID, which consents you ticked or withdrew, policy version, and timestamp.</li>
          <li><strong>Payments (via Razorpay):</strong> Order IDs, payment status, and buyer notes sent through Razorpay webhooks. We do not store card numbers or bank details.</li>
          <li><strong>API &amp; technical data:</strong> API keys (hashed), IP address, and basic request logs from Vercel and Render for security and troubleshooting.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">2. Why We Use It</h2>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          We use this data only to let you log in, store your master PDFs, apply forensic watermarks, issue downloads, verify payments, record your consent preferences, and keep the service secure. Marketing emails are sent only if you opt in.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">3. Who We Share It With</h2>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          We do not sell your data. We rely on these infrastructure providers to run TraceMark: <strong>Clerk</strong> (authentication), <strong>Neon PostgreSQL</strong> (database &amp; PDF storage), <strong>Vercel</strong> (frontend hosting), <strong>Render</strong> (backend API hosting), and <strong>Razorpay</strong> (payment processing).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">4. Your Rights &amp; Account Deletion</h2>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          You can withdraw marketing consent at any time in <strong>Dashboard → Settings</strong>. You can also permanently delete your account and all stored data from <strong>Settings</strong> or by visiting our{" "}
          <Link href="/delete-account" className="underline text-blue-600 dark:text-blue-400">
            Delete Account page
          </Link>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">5. Grievance Officer &amp; Contact (DPDP Act)</h2>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          For questions, data access, buyer record erasure requests, or grievances regarding your personal data, please contact us at{" "}
          <a href="mailto:support@tracemark-one.vercel.app" className="underline text-blue-600 dark:text-blue-400">
            support@tracemark-one.vercel.app
          </a>
          . *(Replace this with your active email address if different.)*
        </p>
      </section>
    </main>
  );
}
