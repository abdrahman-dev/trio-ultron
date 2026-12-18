import { Check, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { TrioMark3D } from "./TrioMark";
import {
  CodeforcesRequestError,
  calculateTeamScore,
  fetchCodeforcesProfile,
  formatTopic,
} from "./codeforces";

interface Candidate {
  initials: string;
  name: string;
  detail: string;
}

const SAMPLE_CANDIDATES: Candidate[] = [
  { initials: "OH", name: "Omar Hassan", detail: "Graphs · Rating 1480" },
  { initials: "SA", name: "Salma Adel", detail: "Dynamic programming · Rating 1320" },
  { initials: "YA", name: "Youssef Ali", detail: "Greedy · Rating 1210" },
];

const FORMATION_MESSAGES = [
  "Three separate strengths",
  "First strength connected",
  "Two strengths connected",
  "Your Trio is complete",
];

export function TeamBuilderDemo() {
  const [candidates, setCandidates] = useState(SAMPLE_CANDIDATES);
  const [selected, setSelected] = useState([false, false, false]);
  const [suggesting, setSuggesting] = useState(false);
  const [handles, setHandles] = useState(["", "", ""]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [loadMessage, setLoadMessage] = useState("");
  const [usesRealProfiles, setUsesRealProfiles] = useState(false);
  const [teamScore, setTeamScore] = useState(54.8);
  const [teamMessage, setTeamMessage] = useState(
    "Strong coverage across graphs, dynamic programming, and greedy.",
  );
  const suggestionTimers = useRef<number[]>([]);
  const selectedCount = selected.filter(Boolean).length;

  useEffect(
    () => () => {
      suggestionTimers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  const clearSuggestion = () => {
    suggestionTimers.current.forEach((timer) => window.clearTimeout(timer));
    suggestionTimers.current = [];
    setSuggesting(false);
  };

  const toggleCandidate = (candidateIndex: number) => {
    clearSuggestion();
    setSelected((current) =>
      current.map((value, index) => (index === candidateIndex ? !value : value)),
    );
  };

  const suggestTeam = () => {
    clearSuggestion();
    setSelected([false, false, false]);
    setSuggesting(true);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    [0, 1, 2].forEach((candidateIndex) => {
      const timer = window.setTimeout(
        () => {
          setSelected((current) =>
            current.map((value, index) => (index === candidateIndex ? true : value)),
          );
          if (candidateIndex === 2) setSuggesting(false);
        },
        reducedMotion ? 0 : 250 + candidateIndex * 550,
      );
      suggestionTimers.current.push(timer);
    });
  };

  const loadTeam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedHandles = handles.map((handle) => handle.trim());
    if (normalizedHandles.some((handle) => !handle)) {
      setLoadMessage("Enter all three handles.");
      return;
    }

    clearSuggestion();
    setLoadingTeam(true);
    setLoadMessage("");
    try {
      const profiles = [];
      for (let index = 0; index < normalizedHandles.length; index += 1) {
        setLoadMessage(`Loading public profile ${index + 1} of 3…`);
        profiles.push(await fetchCodeforcesProfile(normalizedHandles[index] ?? ""));
      }
      const score = calculateTeamScore(profiles);
      setCandidates(
        profiles.map((profile) => {
          const bestTopic =
            Object.entries(profile.topics).sort(([, a], [, b]) => b.solved - a.solved)[0]?.[0] ??
            "implementation";
          return {
            initials: profile.handle.slice(0, 2).toUpperCase(),
            name: profile.handle,
            detail: `${formatTopic(bestTopic)} · Rating ${profile.rating ?? "—"}`,
          };
        }),
      );
      setSelected([true, true, true]);
      setUsesRealProfiles(true);
      setTeamScore(score.score);
      setTeamMessage(
        `Strongest: ${formatTopic(score.strongestTag)}. Add depth in ${formatTopic(score.focusTag)}.`,
      );
      setLoadMessage(
        "Loaded from Codeforces · scored with topic coverage, skill overlap, and rating balance.",
      );
    } catch (requestError: unknown) {
      setLoadMessage(
        requestError instanceof CodeforcesRequestError && requestError.code === "notfound"
          ? "One of the handles wasn’t found. Check the spelling and try again."
          : "Couldn’t reach Codeforces. The example profiles above still work.",
      );
    } finally {
      setLoadingTeam(false);
    }
  };

  return (
    <div className="builder-demo">
      <div className="builder-stage">
        <div className="builder-mark-wrap">
          <TrioMark3D variant="builder" connectedPieces={selected} />
        </div>
        <div className="formation-status" role="status" aria-live="polite">
          <span className="formation-count">{selectedCount} / 3</span>
          <span>{FORMATION_MESSAGES[selectedCount]}</span>
        </div>
      </div>

      <div className="builder-controls">
        <div className="builder-intro-block">
          <h3>Build your Trio</h3>
          <p className="builder-intro">
            Each member brings a different strength. Select them one by one.
          </p>
          <p className="builder-note">
            {usesRealProfiles ? "Live public profiles" : "Example profiles"} · no Trio account
            needed
          </p>
        </div>
        <div className="builder-form">
          <div className="candidate-list" role="group" aria-label="Example team candidates">
            {candidates.map((candidate, index) => (
              <button
                className="candidate"
                type="button"
                aria-pressed={selected[index] ?? false}
                disabled={suggesting || loadingTeam}
                onClick={() => toggleCandidate(index)}
                key={`${candidate.name}-${index}`}
              >
                <span className="candidate-avatar" aria-hidden="true">
                  {candidate.initials}
                </span>
                <span className="candidate-info">
                  <strong>{candidate.name}</strong>
                  <span>{candidate.detail}</span>
                </span>
                <span className="candidate-check" aria-hidden="true">
                  <Check size={13} strokeWidth={2.6} />
                </span>
              </button>
            ))}
          </div>
          <div className="builder-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={suggestTeam}
              disabled={suggesting || loadingTeam}
            >
              {suggesting ? (
                <LoaderCircle className="landing-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              {suggesting ? "Building your Trio…" : "Suggest a team"}
            </button>
            <button
              className="button button-ghost reset-button"
              type="button"
              aria-label="Reset selected team"
              title="Reset team"
              disabled={suggesting || loadingTeam || selectedCount === 0}
              onClick={() => {
                clearSuggestion();
                setSelected([false, false, false]);
              }}
            >
              <RotateCcw aria-hidden="true" size={18} />
            </button>
          </div>
          {selectedCount === 3 && !suggesting ? (
            <div className="team-result">
              <div className="result-score">
                <strong>{teamScore.toFixed(1)}</strong>
                <span>Team score</span>
              </div>
              <div className="result-copy">
                <strong>Your Trio is complete</strong>
                <span>{teamMessage}</span>
              </div>
            </div>
          ) : null}
          <details className="real-handles">
            <summary>Use real Codeforces handles</summary>
            <form onSubmit={(event) => void loadTeam(event)}>
              {[0, 1, 2].map((index) => (
                <label className="real-handle-field" key={index}>
                  <span className="landing-sr">{["First", "Second", "Third"][index]} handle</span>
                  <input
                    value={handles[index]}
                    onChange={(event) =>
                      setHandles((current) =>
                        current.map((value, itemIndex) =>
                          itemIndex === index ? event.target.value : value,
                        ),
                      )
                    }
                    placeholder={`Handle ${index + 1}`}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={64}
                    disabled={loadingTeam}
                  />
                </label>
              ))}
              <button className="button button-ghost" type="submit" disabled={loadingTeam}>
                {loadingTeam ? <LoaderCircle className="landing-spin" aria-hidden="true" /> : null}
                {loadingTeam ? "Loading team…" : "Load team"}
              </button>
            </form>
            <p className="hs-msg" role="status">
              {loadMessage}
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
