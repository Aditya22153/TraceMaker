import {
  ArrowRight,
  BadgeCheck,
  Fingerprint,
  Gauge,
  Layers,
  MessageCircle,
  ScanSearch,
  ShieldCheck,
  ShieldX,
  Webhook,
} from "lucide-react";
import Link from "next/link";
import { SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { ScrollParticles, ScrollSection } from "../components/particles/ParticleViews";
import HeroXRay from "../components/landing/HeroXRay";
import ScannerSandbox from "../components/landing/ScannerSandbox";

const SECTIONS: ScrollSection[] = [
  { id: "hero", shape: "document", side: "right" },
  { id: "fingerprint", shape: "fingerprint", side: "left" },
  { id: "issue", shape: "distribution", side: "right" },
  { id: "scanner", shape: "scanner", side: "left" },
  { id: "sandbox", shape: "scanner", side: "left" },
  { id: "match", shape: "match", side: "right" },
  { id: "revoke", shape: "ledger", side: "left" },
  { id: "cta", shape: "shield", side: "center" },
];

const sectionCls = "relative z-10 flex
