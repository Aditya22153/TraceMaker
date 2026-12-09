"use client";

import type { ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { setAuthTokenGetter } from "../../lib/api";

export default function AuthTokenBridge({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  setAuthTokenGetter(() => getToken());
  return <>{children}</>;
}
