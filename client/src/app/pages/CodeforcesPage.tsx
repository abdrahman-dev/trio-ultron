import { SyncIndicator } from "../../features/codeforces/SyncIndicator";
import { VerifyHandlePanel } from "../../features/codeforces/VerifyHandlePanel";

export function CodeforcesPage() {
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Codeforces account</h1>
        <p className="page-lede">
          Connect your public submissions in two steps: prove your handle is yours, then import your
          results.
        </p>
      </header>

      <div className="codeforces-grid">
        <section
          id="cf-verification-panel"
          className="panel codeforces-panel"
          aria-labelledby="cf-verify-heading"
          tabIndex={-1}
        >
          <span className="codeforces-step">Step 1</span>
          <h2 id="cf-verify-heading" className="panel-title">
            Verify your handle
          </h2>
          <p className="panel-note">
            Confirm account ownership with one temporary submission. No password needed.
          </p>
          <div className="mt-4">
            <VerifyHandlePanel />
          </div>
        </section>

        <section className="panel codeforces-panel" aria-labelledby="cf-sync-heading">
          <span className="codeforces-step">Step 2</span>
          <h2 id="cf-sync-heading" className="panel-title">
            Sync your submissions
          </h2>
          <p className="panel-note">
            Import your results to update tasks, analytics, and recommendations.
          </p>
          <div className="mt-4">
            <SyncIndicator focusVerification />
          </div>
        </section>
      </div>
    </div>
  );
}
