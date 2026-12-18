import { LoaderCircle, Search } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  CodeforcesRequestError,
  SAMPLE_PROFILE,
  fetchCodeforcesProfile,
  formatTopic,
  weaknessScore,
  type CodeforcesProfile,
} from "./codeforces";

function ProfileCard({ profile }: { profile: CodeforcesProfile }) {
  const topTopics = useMemo(
    () =>
      Object.entries(profile.topics)
        .sort(([, a], [, b]) => b.solved - a.solved)
        .slice(0, 5),
    [profile],
  );
  const focus = useMemo(
    () =>
      Object.entries(profile.topics)
        .filter(([, stats]) => stats.attempted >= 3)
        .sort(([, a], [, b]) => weaknessScore(b) - weaknessScore(a))[0],
    [profile],
  );
  const maxSolved = topTopics[0]?.[1].solved ?? 1;

  return (
    <div className="try-card">
      <div className="try-stats">
        <div className="try-name">{profile.handle}</div>
        <div>
          <strong>{profile.rating ?? "—"}</strong>
          <span>Rating</span>
        </div>
        <div>
          <strong>{profile.maxRating ?? "—"}</strong>
          <span>Peak rating</span>
        </div>
        <div>
          <strong>{profile.rank ? formatTopic(profile.rank) : "Unrated"}</strong>
          <span>Rank</span>
        </div>
        <div>
          <strong>{profile.solved}</strong>
          <span>Problems solved</span>
        </div>
        <p className="try-focus">
          {focus
            ? `Next focus: ${formatTopic(focus[0])} — your strongest practice signal from recent submissions.`
            : "Solve a few more problems to reveal your next practice focus."}
        </p>
      </div>
      <div className="try-bars" aria-label="Top topics by solved problems">
        {topTopics.length > 0 ? (
          topTopics.map(([topic, stats]) => (
            <div className="try-topic" key={topic}>
              <div className="mini-label">
                <span>{formatTopic(topic)}</span>
                <span>{stats.solved}</span>
              </div>
              <div className="mini-track" aria-hidden="true">
                <div
                  className="mini-fill"
                  style={{ width: `${Math.max(3, (stats.solved / maxSolved) * 100)}%` }}
                />
              </div>
            </div>
          ))
        ) : (
          <p className="try-msg">
            No tagged solved problems found in the recent submission window.
          </p>
        )}
      </div>
    </div>
  );
}

export function CodeforcesDemo() {
  const [handle, setHandle] = useState("tourist");
  const [profile, setProfile] = useState<CodeforcesProfile | null>(SAMPLE_PROFILE);
  const [message, setMessage] = useState(
    "Example profile · enter a handle and press Analyze for live data.",
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const analyze = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedHandle = handle.trim();
    if (!normalizedHandle) {
      setError("Enter a Codeforces handle first.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage(`Reading public submissions for ${normalizedHandle}…`);
    try {
      const result = await fetchCodeforcesProfile(normalizedHandle);
      setProfile(result);
      setMessage("Based on the latest 3,000 submissions · public Codeforces API");
    } catch (requestError: unknown) {
      if (requestError instanceof CodeforcesRequestError && requestError.code === "notfound") {
        setProfile(null);
        setMessage("");
        setError(
          `Couldn’t find “${normalizedHandle}” on Codeforces. Check the spelling and try again.`,
        );
      } else {
        setProfile(SAMPLE_PROFILE);
        setMessage(
          `Couldn’t reach Codeforces, so this is a sample profile, not “${normalizedHandle}”.`,
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <form className="try-form" onSubmit={(event) => void analyze(event)}>
        <label className="landing-sr" htmlFor="cf-handle">
          Codeforces handle
        </label>
        <input
          id="cf-handle"
          value={handle}
          onChange={(event) => setHandle(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          maxLength={64}
          placeholder="e.g. tourist"
          aria-invalid={error ? true : undefined}
          aria-describedby="cf-demo-note"
        />
        <button className="button button-primary" type="submit" disabled={loading}>
          {loading ? (
            <LoaderCircle className="landing-spin" aria-hidden="true" />
          ) : (
            <Search aria-hidden="true" />
          )}
          {loading ? "Analyzing…" : "Analyze"}
        </button>
      </form>
      <div className="try-out" aria-live="polite" aria-busy={loading}>
        {loading ? (
          <div className="try-loading" role="status">
            <LoaderCircle className="landing-spin" aria-hidden="true" size={20} />
            Reading the public profile and recent submissions…
          </div>
        ) : null}
        {!loading && profile ? <ProfileCard profile={profile} /> : null}
        {error ? (
          <p className="try-msg try-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="try-msg" id="cf-demo-note">
          {message}
        </p>
      </div>
    </>
  );
}
