import Link from "next/link";
export default function DeleteAccountPublicPage() {
  return (
    <main data-theme="dark" className="min-h-screen text-fg max-w-2xl mx-auto px-6 py-12 space-y-4">
      <Link href="/" className="button-sm inline-block text-accent">Back to home</Link>
      <h1 className="heading-5">Delete Your TraceMark Account</h1>
      <p className="body-6 text-muted">
        You can delete your TraceMark account and all associated data (uploaded PDFs, delivery logs, API keys, and consent records) at any time:
      </p>
      <ol className="list-decimal pl-6 body-6 space-y-2 text-muted">
        <li>Log in at <strong>tracemark-one.vercel.app</strong>.</li>
        <li>Go to <strong>Dashboard → Settings → Delete Account</strong>.</li>
        <li>Type <code>DELETE</code> and confirm. Deletion is immediate and permanent.</li>
      </ol>
      <p className="body-6 text-muted">
        If you cannot access your account, email your registered email address to{" "}
        <a
          href="mailto:support@tracemark-one.vercel.app"
          className="underline text-accent"
        >
          support@tracemark-one.vercel.app
        </a>{" "}
        with the subject <strong>Account Deletion Request</strong>. We will remove your data within 7 business days.
      </p>
    </main>
  );
}
