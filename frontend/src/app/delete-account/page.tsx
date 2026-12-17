export default function DeleteAccountPublicPage() {
  return (
    <main className="max-w-2xl mx-auto px-6 py-12 space-y-4">
      <h1 className="text-2xl font-bold">Delete Your TraceMark Account</h1>
      <p className="text-sm text-gray-700 dark:text-gray-300">
        You can delete your TraceMark account and all associated data (uploaded PDFs, delivery logs, API keys, and consent records) at any time:
      </p>
      <ol className="list-decimal pl-5 text-sm space-y-2 text-gray-700 dark:text-gray-300">
        <li>Log in at <strong>tracemark-one.vercel.app</strong>.</li>
        <li>Go to <strong>Dashboard → Settings → Delete Account</strong>.</li>
        <li>Type <code>DELETE</code> and confirm. Deletion is immediate and permanent.</li>
      </ol>
      <p className="text-sm text-gray-700 dark:text-gray-300">
        If you cannot access your account, email your registered email address to{" "}
        <a
          href="mailto:support@tracemark-one.vercel.app"
          className="underline text-blue-600 dark:text-blue-400"
        >
          support@tracemark-one.vercel.app
        </a>{" "}
        with the subject <strong>Account Deletion Request</strong>. We will remove your data within 7 business days.
      </p>
    </main>
  );
}
