import { ExternalLink } from "lucide-react";
import type { Problem } from "./api";

export function ProblemLink({ problem }: { problem: Problem }) {
  return (
    <a
      href={problem.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-brand hover:underline"
    >
      <span>
        {problem.cfContestId}
        {problem.cfIndex} · {problem.name}
        <span className="font-normal text-muted">
          {" "}· {problem.rating === null ? "Unrated" : `Rating ${problem.rating}`}
        </span>
      </span>
      <ExternalLink aria-hidden="true" className="shrink-0" size={16} strokeWidth={1.65} />
    </a>
  );
}
