"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";

export default function SettingsPage() {
  const { getToken, signOut } = useAuth();

  // Marketing consent withdrawal state
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawMessage, setWithdrawMessage] = useState("");

  // Account deletion state
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || "https://tracemaker.onrender.com";

  const handleWithdrawMarketing = async () => {
    setWithdrawing(true);
    setWithdrawMessage("");
    try {
      const token = await getToken();
      const res = await fetch(`${apiBase}/api/v1/consent/withdraw`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ consent_type: "marketing" }),
      });

      if (!res.ok) {
        throw new Error("Could not update consent.");
      }

      setWithdrawMessage("Marketing consent withdrawn.");
    } catch {
      setWithdrawMessage("Something went wrong. Please try again.");
    } finally {
      setWithdrawing(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      const token = await getToken();
      const res = await fetch(`${apiBase}/api/v1/account`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        throw new Error("Could not delete account.");
      }

      await signOut({ redirectUrl: "/" });
    } catch {
      setDeleteError("Could not delete account. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <main className="max-w-2xl mx-auto px-6 py-10 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Manage your privacy preferences and account.
        </p>
      </div>

      {/* Privacy & Consent */}
      <section className="p-5 rounded-xl border border-gray-200 dark:border-zinc-800 space-y-4">
        <h2 className="text-lg font-semibold">Privacy & Consent</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Review how TraceMark handles your data in our{" "}
          <Link href="/privacy" className="underline text-blue-600 dark:text-blue-400">
            Privacy Policy
          </Link>
          .
        </p>

        <div className="pt-2 space-y-2">
          <button
            type="button"
            disabled={withdrawing}
            onClick={handleWithdrawMarketing}
            className="px-4 py-2 rounded-lg border border-gray-300 dark:border-zinc-700 text-sm font-medium hover:bg-gray-50 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            {withdrawing ? "Updating..." : "Withdraw Marketing Consent"}
          </button>
          {withdrawMessage && (
            <p className="text-xs text-gray-600 dark:text-gray-400">
              {withdrawMessage}
            </p>
          )}
        </div>
      </section>

      {/* Delete Account */}
      <section className="p-5 rounded-xl border border-red-300 bg-red-50/40 dark:bg-red-950/20 dark:border-red-900 space-y-3">
        <h2 className="text-lg font-semibold text-red-700 dark:text-red-400">
          Delete Account
        </h2>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          This permanently deletes your TraceMark account, uploaded PDFs,
          delivery records, API keys, and consent logs. This action cannot be
          undone.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <input
            type="text"
            placeholder="Type DELETE to confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            className="border border-gray-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-900 w-full sm:w-56"
          />
          <button
            type="button"
            disabled={confirmText !== "DELETE" || deleting}
            onClick={handleDeleteAccount}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium disabled:opacity-40"
          >
            {deleting ? "Deleting..." : "Permanently Delete Account"}
          </button>
        </div>

        {deleteError && <p className="text-xs text-red-600">{deleteError}</p>}
      </section>
    </main>
  );
}
