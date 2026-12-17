import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ExternalLink, Lightbulb, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import {
  getRecommendedProblems,
  listProblems,
  listProblemTags,
  type Problem,
  type ProblemFilters,
  type RecommendedProblem,
} from "../../features/problems/api";
import { problemKeys } from "../../features/problems/problemKeys";

const EMPTY_FILTERS: ProblemFilters = {
  search: "",
  tags: [],
  ratingMin: "",
  ratingMax: "",
};

const TAG_QUERY_PARAM = "tag";

function tagsFromSearchParams(searchParams: URLSearchParams): string[] {
  return Array.from(new Set(searchParams.getAll(TAG_QUERY_PARAM)));
}

function sameTags(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((tag, index) => tag === right[index]);
}

function ProblemCard({ problem }: { problem: Problem | RecommendedProblem }) {
  const matchingTags = "matchingTags" in problem ? problem.matchingTags : [];

  return (
    <li className="rounded-md border border-edge bg-raised p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-sm font-semibold text-brand">
            {problem.cfContestId}{problem.cfIndex}
          </p>
          <h3 className="mt-1 font-heading text-lg font-bold text-ink">{problem.name}</h3>
          <p className="mt-1 text-sm text-muted">
            {problem.rating === null ? "Unrated" : `Rating ${problem.rating}`}
            {"score" in problem ? ` · Score ${problem.score.toFixed(2)}` : ""}
          </p>
        </div>
        <a
          href={problem.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-brand transition-colors duration-150 ease-out hover:bg-soft"
        >
          Open on Codeforces
          <ExternalLink aria-hidden="true" size={16} strokeWidth={1.65} />
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {matchingTags.map((tag) => (
          <Badge key={`weak-${tag}`} tone="warning">
            Weak: {tag}
          </Badge>
        ))}
        {problem.tags.slice(0, 3).map((tag) => (
          <Badge key={tag} tone="neutral">
            {tag}
          </Badge>
        ))}
        {problem.tags.length > 3 ? <Badge tone="neutral">+{problem.tags.length - 3}</Badge> : null}
      </div>
    </li>
  );
}

export function ProblemsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  const initialTags = tagsFromSearchParams(searchParams);
  const [draftFilters, setDraftFilters] = useState<ProblemFilters>(() => ({
    ...EMPTY_FILTERS,
    tags: initialTags,
  }));
  const [filters, setFilters] = useState<ProblemFilters>(() => ({
    ...EMPTY_FILTERS,
    tags: initialTags,
  }));
  const [page, setPage] = useState(1);
  const [ratingError, setRatingError] = useState("");
  const ratingMinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urlTags = tagsFromSearchParams(new URLSearchParams(search));
    setDraftFilters((current) =>
      sameTags(current.tags, urlTags) ? current : { ...current, tags: urlTags },
    );
    setFilters((current) =>
      sameTags(current.tags, urlTags) ? current : { ...current, tags: urlTags },
    );
    setPage(1);
  }, [search]);

  const problemsQuery = useQuery({
    queryKey: problemKeys.list(filters, page),
    queryFn: ({ signal }) => listProblems(filters, page, signal),
    placeholderData: keepPreviousData,
  });
  const tagsQuery = useQuery({
    queryKey: problemKeys.tags,
    queryFn: ({ signal }) => listProblemTags(signal),
  });
  const recommendationsQuery = useQuery({
    queryKey: problemKeys.recommended,
    queryFn: ({ signal }) => getRecommendedProblems(signal),
  });

  const hasFilters = Boolean(
    draftFilters.search || draftFilters.tags.length || draftFilters.ratingMin || draftFilters.ratingMax,
  );
  const totalPages = problemsQuery.data
    ? Math.max(1, Math.ceil(problemsQuery.data.total / problemsQuery.data.pageSize))
    : 1;

  function updateTagParams(tags: string[]) {
    const nextParams = new URLSearchParams(search);
    nextParams.delete(TAG_QUERY_PARAM);

    for (const tag of tags) {
      nextParams.append(TAG_QUERY_PARAM, tag);
    }

    if (nextParams.toString() !== search) {
      setSearchParams(nextParams, { replace: true });
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      draftFilters.ratingMin &&
      draftFilters.ratingMax &&
      Number(draftFilters.ratingMin) > Number(draftFilters.ratingMax)
    ) {
      setRatingError("Minimum rating must not exceed maximum rating.");
      ratingMinRef.current?.focus();
      return;
    }

    setRatingError("");
    const nextFilters = { ...draftFilters, search: draftFilters.search.trim() };
    setFilters(nextFilters);
    setPage(1);
    updateTagParams(nextFilters.tags);
  }

  function clearFilters() {
    setDraftFilters(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setRatingError("");
    setPage(1);
    updateTagParams([]);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-bold">Problem Hub</h1>
        <p className="mt-2 text-muted">
          Find Codeforces problems and practice topics that need more work.
        </p>
      </div>

      <section aria-labelledby="recommended-heading">
        <div className="flex items-center gap-2">
          <Lightbulb aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <h2 id="recommended-heading" className="font-heading text-xl font-bold">
            Recommended for you
          </h2>
        </div>
        {recommendationsQuery.isPending ? (
          <div className="mt-3 grid gap-2" aria-label="Loading recommendations">
            <div className="h-28 rounded-md border border-edge bg-raised" />
            <div className="h-28 rounded-md border border-edge bg-raised" />
          </div>
        ) : recommendationsQuery.isError ? (
          <div className="mt-3 rounded-md border border-edge bg-raised p-4">
            <p className="text-sm text-muted">We couldn't load your recommendations.</p>
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => void recommendationsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : recommendationsQuery.data.length === 0 ? (
          <div className="mt-3 rounded-md border border-edge bg-raised p-5">
            <p className="font-semibold">No recommendations yet</p>
            <p className="mt-1 text-sm text-muted">
              Sync your submissions to build your weak-topic profile, then check again.
            </p>
          </div>
        ) : (
          <ul className="mt-3 grid gap-2 lg:grid-cols-2">
            {recommendationsQuery.data.map((problem) => (
              <ProblemCard key={problem.id} problem={problem} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="catalogue-heading" className="space-y-4">
        <h2 id="catalogue-heading" className="font-heading text-xl font-bold">
          Browse problems
        </h2>
        <form
          onSubmit={applyFilters}
          className="rounded-md border border-edge bg-raised p-4 sm:p-5"
        >
          <div className="grid gap-4 md:grid-cols-3">
            <TextField
              id="problem-search"
              label="Search by name"
              value={draftFilters.search}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, search: event.target.value }))
              }
              maxLength={200}
              placeholder="For example, binary search"
            />
            <TextField
              id="problem-rating-min"
              label="Minimum rating"
              type="number"
              min={0}
              max={10000}
              inputMode="numeric"
              inputRef={ratingMinRef}
              value={draftFilters.ratingMin}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, ratingMin: event.target.value }))
              }
              error={ratingError || undefined}
            />
            <TextField
              id="problem-rating-max"
              label="Maximum rating"
              type="number"
              min={0}
              max={10000}
              inputMode="numeric"
              value={draftFilters.ratingMax}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, ratingMax: event.target.value }))
              }
            />
          </div>
          <div className="mt-4 max-w-xl">
            <label htmlFor="problem-tags" className="block text-sm font-semibold text-ink">
              Tags
            </label>
            <select
              id="problem-tags"
              multiple
              size={5}
              value={draftFilters.tags}
              onChange={(event) =>
                setDraftFilters((current) => ({
                  ...current,
                  tags: Array.from(event.target.selectedOptions, (option) => option.value),
                }))
              }
              className="mt-1 w-full rounded-md border border-control-edge bg-surface px-2.5 py-1.5 text-base text-ink"
            >
              {(tagsQuery.data ?? []).map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
            <p className="mt-1 text-sm text-muted">
              {tagsQuery.isPending
                ? "Loading tags..."
                : tagsQuery.isError
                  ? "Tags couldn't be loaded. You can still search by name and rating."
                  : "Use Ctrl or Cmd to select more than one tag."}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="submit">
              <Search aria-hidden="true" size={16} strokeWidth={1.65} />
              Apply filters
            </Button>
            {hasFilters ? (
              <Button variant="ghost" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>
        </form>

        <div aria-live="polite" className="min-h-6 text-sm text-muted">
          {problemsQuery.isFetching && !problemsQuery.isPending ? "Updating problems..." : null}
        </div>
        {problemsQuery.isPending ? (
          <div className="grid gap-2" aria-label="Loading problems">
            <div className="h-28 rounded-md border border-edge bg-raised" />
            <div className="h-28 rounded-md border border-edge bg-raised" />
            <div className="h-28 rounded-md border border-edge bg-raised" />
          </div>
        ) : problemsQuery.isError ? (
          <div className="rounded-md border border-edge bg-raised p-4">
            <p className="text-sm text-muted">We couldn't load the problem catalogue.</p>
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => void problemsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : problemsQuery.data.data.length === 0 ? (
          <div className="rounded-md border border-edge bg-raised p-6 text-center">
            <p className="font-semibold">No problems found</p>
            <p className="mt-1 text-sm text-muted">
              Try different filters, or sync a Codeforces account to add problems.
            </p>
          </div>
        ) : (
          <>
            <ul className="grid gap-2 lg:grid-cols-2">
              {problemsQuery.data.data.map((problem) => (
                <ProblemCard key={problem.id} problem={problem} />
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Page {problemsQuery.data.page} of {totalPages} · {problemsQuery.data.total} problems
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft aria-hidden="true" size={16} strokeWidth={1.65} />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={page >= totalPages || page >= 1000 || problemsQuery.isFetching}
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight aria-hidden="true" size={16} strokeWidth={1.65} />
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
