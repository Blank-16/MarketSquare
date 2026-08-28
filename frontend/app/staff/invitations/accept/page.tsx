import type { Metadata } from "next";
import { InvitationAcceptanceForm } from "@/components/platform/InvitationAcceptanceForm";

export const metadata: Metadata = {
  title: "Activate administrator account",
  robots: { index: false, follow: false },
};

export default function InvitationAcceptancePage() {
  return (
    <main className="container-shell py-10 sm:py-16">
      <div className="mx-auto max-w-xl overflow-hidden rounded-[2rem] border border-line bg-surface shadow-float">
        <InvitationAcceptanceForm />
      </div>
    </main>
  );
}
