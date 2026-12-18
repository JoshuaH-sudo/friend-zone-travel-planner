import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { publicPageMetadata } from "@/components/legal/pageMetadata";

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("terms");
}

export default function TermsPage() {
  return <LegalDocument doc="terms" />;
}
