import { Users } from "lucide-react";
import { Link } from "react-router-dom";

export function TeamBuilderPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-3xl font-bold">Team Builder</h1>
        <p className="mt-2 text-muted">Build a balanced three-person team from your group.</p>
      </div>
      <section className="max-w-2xl rounded-md border border-edge bg-raised p-6">
        <Users aria-hidden="true" size={28} strokeWidth={1.65} className="text-brand" />
        <h2 className="mt-3 font-heading text-lg font-bold">Team suggestions are coming next</h2>
        <p className="mt-2 text-sm text-muted">
          Eligible members will need to opt in, verify their Codeforces handle, and complete a
          sync. Then you can score a selected team or ask for a suggestion.
        </p>
        <Link
          to="/groups"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-md border border-control-edge bg-surface px-3 text-sm font-semibold text-ink hover:bg-soft"
        >
          Open my groups
        </Link>
      </section>
    </div>
  );
}
