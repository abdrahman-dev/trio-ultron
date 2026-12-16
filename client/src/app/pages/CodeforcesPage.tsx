import { SyncIndicator } from "../../features/codeforces/SyncIndicator";
import { VerifyHandlePanel } from "../../features/codeforces/VerifyHandlePanel";

export function CodeforcesPage() {
  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-bold">Codeforces account</h1>
        <p className="mt-2 text-muted">
          Link your handle once, then sync your submissions to unlock analytics.
        </p>
      </div>

      <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Handle verification</h2>
        <div className="mt-4">
          <VerifyHandlePanel />
        </div>
      </section>

      <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Sync</h2>
        <div className="mt-4">
          <SyncIndicator />
        </div>
      </section>
    </div>
  );
}
