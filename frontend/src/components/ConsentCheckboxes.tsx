"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";

interface ConsentCheckboxesProps {
  onAccepted: () => void;
}

export function ConsentCheckboxes({ onAccepted }: ConsentCheckboxesProps) {
  const { getToken } = useAuth();
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Marketing is optional; signup/continue works without it
  const canContinue = terms && privacy && !saving;

  const handleSubmit = async () => {
    setSaving(true);
    setError("");
    try {
      const token = await getToken();
      const apiBase =
        process.env.NEXT_PUBLIC_API_URL || "https://tracemaker.onrender.com";

      const res = await fetch(`${apiBase}/api/v1/consent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          terms_accepted: terms,
          privacy_accepted: privacy,
          marketing_accepted: marketing,
          policy_version: "2026-12-v1",
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Could not save consent.");
      }

      onAccepted();
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 rounded-xl border border-gray-200 bg-white dark:bg-zinc-900 dark:border-zinc-800 space-y-4 shadow-sm">
      <h2 className="text-lg font-semibold">Before you continue</h2>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Please review and accept our policies to use TraceMark.
      </p>

      <div className="space-y-3 text-sm">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-gray-300"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="underline text-blue-600 dark:text-blue-400">
              Terms of Service
            </Link>{" "}
            (required).
          </span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={privacy}
            onChange={(e) => setPrivacy(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-gray-300"
          />
          <span>
            I have read and agree to the{" "}
            <Link href="/privacy" className="underline text-blue-600 dark:text-blue-400">
              Privacy Policy
            </Link>{" "}
            (required).
          </span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-gray-300"
          />
          <span>
            I want to receive product updates and promotional emails (optional).
          </span>
        </label>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <button
        type="button"
        disabled={!canContinue}
        onClick={handleSubmit}
        className="w-full py-2.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-sm font-medium disabled:opacity-40 transition"
      >
        {saving ? "Saving..." : "Continue to TraceMark"}
      </button>
    </div>
  );
}
