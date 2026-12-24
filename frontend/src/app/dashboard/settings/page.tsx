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
    <main className="max-w-2xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="heading-5">Settings</h1>
        <p className="body-6 text-muted">
          Manage your privacy preferences and account.
        </p>
      </div>

      {/* Privacy & Consent */}
      <section className="p-4 rounded-xl border border-line space-y-4">
        <h2 className="title-2">Privacy & Consent</h2>
        <p className="body-6 text-muted">
          Review how TraceMark handles your data in our{" "}
          <Link href="/privacy" className="underline text-accent">
            Privacy Policy
          </Link>
          .
        </p>

        <div className="pt-2 space-y-2">
          <button
            type="button"
            disabled={withdrawing}
            onClick={handleWithdrawMarketing}
            className="body-5 px-4 py-2 rounded-lg border border-line hover:bg-panel2 disabled:opacity-40"
          >
            {withdrawing ? "Updating…" : "Withdraw Marketing Consent"}
          </button>
          {withdrawMessage && (
            <p className="caption-5 text-muted">
              {withdrawMessage}
            </p>
          )}
        </div>
      </section>

      {/* Delete Account */}
      <section className="p-4 rounded-xl border border-red-500/40 space-y-3">
        <h2 className="title-2 text-red-500">
          Delete Account
        </h2>
        <p className="body-6 text-muted">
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
            className="body-6 border border-line rounded-lg px-3 py-2 bg-surface w-full sm:w-56"
          />
          <button
            type="button"
            disabled={confirmText !== "DELETE" || deleting}
            onClick={handleDeleteAccount}
            className="body-5 px-4 py-2 rounded-lg bg-red-600 text-white disabled:opacity-40"
          >
            {deleting ? "Deleting…" : "Permanently Delete Account"}
          </button>
        </div>

        {deleteError && <p className="caption-5 text-red-600">{deleteError}</p>}
      </section>
    </main>
  );
}
