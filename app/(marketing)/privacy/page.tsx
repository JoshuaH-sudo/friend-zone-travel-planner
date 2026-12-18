import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { publicPageMetadata } from "@/components/legal/pageMetadata";

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("privacy");
}

export default function PrivacyPage() {
  return <LegalDocument doc="privacy" />;
}
