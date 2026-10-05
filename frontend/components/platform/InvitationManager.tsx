import { InvitationForm } from "@/components/platform/InvitationForm";
import { InvitationList } from "@/components/platform/InvitationList";

export function InvitationManager() {
  return (
    <section className="surface-card overflow-hidden rounded-3xl" aria-labelledby="invitation-heading">
      <div className="border-b border-line p-5">
        <p className="text-xs font-semibold tracking-tight tracking-[0.14em] text-brand-600 uppercase">
          Controlled onboarding
        </p>
        <h2 id="invitation-heading" className="mt-1 text-xl font-semibold tracking-tight">
          Staff invitations
        </h2>
        <p className="mt-1 text-xs text-ink-500">
          Issue a time-bounded, single-use activation link. The secret is shown once.
        </p>
      </div>
      <div className="grid lg:grid-cols-[0.8fr_1.2fr]">
        <InvitationForm />
        <InvitationList />
      </div>
    </section>
  );
}
