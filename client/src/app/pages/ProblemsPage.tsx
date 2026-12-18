import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Lightbulb,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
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

const DEFAULT_RATING_MIN = "800";
const DEFAULT_RATING_MAX = "1600";
const TAGS_VISIBLE_LIMIT = 12;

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
    <li className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-sm font-semibold text-brand">
            {problem.cfContestId}
            {problem.cfIndex}
          </p>
          <h3 className="mt-1 font-heading text-lg font-extrabold tracking-[-0.02em] text-ink">
            {problem.name}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {problem.rating === null ? "New" : `Rating ${problem.rating}`}
            {"score" in problem ? ` · Score ${problem.score.toFixed(2)}` : ""}
          </p>
        </div>
        <a
          href={problem.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] px-3 text-sm font-semibold text-brand transition-colors duration-150 ease-out hover:bg-soft"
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
    ratingMin: DEFAULT_RATING_MIN,
    ratingMax: DEFAULT_RATING_MAX,
  }));
  const [filters, setFilters] = useState<ProblemFilters>(() => ({
    ...EMPTY_FILTERS,
    tags: initialTags,
    ratingMin: DEFAULT_RATING_MIN,
    ratingMax: DEFAULT_RATING_MAX,
  }));
  const [page, setPage] = useState(1);
  const [tagSearch, setTagSearch] = useState("");
  const [showAllTags, setShowAllTags] = useState(false);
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
    draftFilters.search ||
    draftFilters.tags.length ||
    draftFilters.ratingMin ||
    draftFilters.ratingMax,
  );
  const totalPages = problemsQuery.data
    ? Math.max(1, Math.ceil(problemsQuery.data.total / problemsQuery.data.pageSize))
    : 1;
  const normalizedTagSearch = tagSearch.trim().toLowerCase();
  const visibleTags = (tagsQuery.data ?? []).filter((tag) =>
    tag.toLowerCase().includes(normalizedTagSearch),
  );
  const displayedTags = showAllTags ? visibleTags : visibleTags.slice(0, TAGS_VISIBLE_LIMIT);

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
    setTagSearch("");
    setRatingError("");
    setPage(1);
    updateTagParams([]);
  }

  function toggleTag(tag: string) {
    setDraftFilters((current) => ({
      ...current,
      tags: current.tags.includes(tag)
        ? current.tags.filter((selectedTag) => selectedTag !== tag)
        : [...current.tags, tag],
    }));
  }

  const normalizedDraft: ProblemFilters = {
    ...draftFilters,
    search: draftFilters.search.trim(),
  };
  const invalidRatingRange = Boolean(
    normalizedDraft.ratingMin &&
    normalizedDraft.ratingMax &&
    Number(normalizedDraft.ratingMin) > Number(normalizedDraft.ratingMax),
  );

  // Apply filter changes shortly after typing stops; an invalid rating range waits for Apply.
  useEffect(() => {
    if (invalidRatingRange) {
      return;
    }

    const handle = window.setTimeout(() => {
      setFilters((current) =>
        JSON.stringify(current) === JSON.stringify(normalizedDraft) ? current : normalizedDraft,
      );
      setPage(1);
      updateTagParams(normalizedDraft.tags);
    }, 400);

    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedDraft.search, normalizedDraft.ratingMin, normalizedDraft.ratingMax, normalizedDraft.tags, search]);

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Problem Hub</h1>
        <p className="page-lede">
          Find Codeforces problems and practice topics that need more work.
        </p>
      </header>

      <section aria-labelledby="recommended-heading" className="section-block">
        <div className="flex items-center gap-2">
          <Lightbulb aria-hidden="true" size={18} strokeWidth={1.75} className="text-brand" />
          <h2 id="recommended-heading" className="section-title">
            Recommended for you
          </h2>
        </div>
        {recommendationsQuery.isPending ? (
          <div className="grid gap-2" aria-label="Loading recommendations">
            <div className="skeleton h-28" />
            <div className="skeleton h-28" />
          </div>
        ) : recommendationsQuery.isError ? (
          <div className="panel">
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
          <div className="empty-state">
            <span className="empty-state-icon">
              <Lightbulb aria-hidden="true" size={24} strokeWidth={1.65} />
            </span>
            <p className="empty-state-title">No recommendations yet</p>
            <p className="empty-state-text">
              Sync your submissions to build your weak-topic profile, then check again.
            </p>
            <Link to="/codeforces" className="link-button empty-state-action">
              Connect Codeforces
            </Link>
          </div>
        ) : (
          <ul className="grid gap-2 lg:grid-cols-2">
            {recommendationsQuery.data.map((problem) => (
              <ProblemCard key={problem.id} problem={problem} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="catalogue-heading" className="section-block">
        <h2 id="catalogue-heading" className="section-title">
          Browse problems
        </h2>
        <form onSubmit={applyFilters} className="panel problem-filters">
          <div className="problem-filter-head">
            <div>
              <h3 className="problem-filter-title">
                <SlidersHorizontal aria-hidden="true" size={18} strokeWidth={1.75} />
                Filter the catalogue
              </h3>
              <p className="panel-note">Search by name, narrow the rating, or choose topics.</p>
            </div>
            {hasFilters ? (
              <Button variant="ghost" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>

          <div className="problem-filter-grid">
            <TextField
              id="problem-search"
              label="Search by name"
              className="problem-search-field"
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
              placeholder="800"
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
              placeholder="1600"
            />
          </div>

          <div className="problem-tags" role="group" aria-labelledby="problem-tags-heading">
            <div className="problem-tags-head">
              <div>
                <span id="problem-tags-heading" className="problem-tags-title">
                  Tags
                </span>
                <p>Select any number of topics. No keyboard shortcut needed.</p>
              </div>
              <span className="problem-tags-count" aria-live="polite">
                {draftFilters.tags.length} selected
              </span>
            </div>

            {draftFilters.tags.length > 0 ? (
              <ul className="problem-selected-tags" aria-label="Selected tags">
                {draftFilters.tags.map((tag) => (
                  <li key={tag}>
                    <button
                      type="button"
                      className="problem-selected-tag"
                      onClick={() => toggleTag(tag)}
                      aria-label={`Remove ${tag} tag`}
                    >
                      {tag}
                      <X aria-hidden="true" size={13} strokeWidth={2} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="problem-tag-search">
              <Search aria-hidden="true" size={16} strokeWidth={1.75} />
              <label htmlFor="problem-tag-search" className="sr-only">
                Search tags
              </label>
              <input
                id="problem-tag-search"
                type="search"
                value={tagSearch}
                onChange={(event) => {
                  setTagSearch(event.target.value);
                  setShowAllTags(false);
                }}
                placeholder="Find a tag..."
                autoComplete="off"
              />
              {tagSearch ? (
                <button
                  type="button"
                  onClick={() => setTagSearch("")}
                  aria-label="Clear tag search"
                >
                  <X aria-hidden="true" size={15} strokeWidth={1.75} />
                </button>
              ) : null}
            </div>

            <div role="group" aria-label="Problem tag options">
              {tagsQuery.isPending ? (
                <div className="problem-tag-options" role="status" aria-live="polite">
                  <span className="sr-only">Loading tags</span>
                  {Array.from({ length: 9 }, (_, index) => (
                    <div key={index} aria-hidden="true" className="skeleton h-11" />
                  ))}
                </div>
              ) : tagsQuery.isError ? (
                <div className="problem-tags-message">
                  <p>Tags couldn&apos;t be loaded. You can still search by name and rating.</p>
                  <Button variant="secondary" onClick={() => void tagsQuery.refetch()}>
                    Try again
                  </Button>
                </div>
              ) : visibleTags.length === 0 ? (
                <div className="problem-tags-message">
                  <p>No tags match &quot;{tagSearch.trim()}&quot;.</p>
                  <Button variant="ghost" onClick={() => setTagSearch("")}>
                    Clear tag search
                  </Button>
                </div>
              ) : (
                <ul className="problem-tag-options">
                  {displayedTags.map((tag) => {
                    const selected = draftFilters.tags.includes(tag);
                    return (
                      <li key={tag}>
                        <label className={`problem-tag-option${selected ? " is-selected" : ""}`}>
                          <input
                            type="checkbox"
                            value={tag}
                            checked={selected}
                            onChange={() => toggleTag(tag)}
                          />
                          <span>{tag}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {visibleTags.length > TAGS_VISIBLE_LIMIT ? (
              <Button variant="ghost" onClick={() => setShowAllTags((current) => !current)}>
                {showAllTags ? "Show fewer topics" : `Show all topics (${visibleTags.length})`}
              </Button>
            ) : null}
          </div>

          <div className="problem-filter-actions">
            <Button type="submit">
              <Search aria-hidden="true" size={16} strokeWidth={1.65} />
              Apply filters
            </Button>
            <span>
              {draftFilters.tags.length > 0
                ? `${draftFilters.tags.length} topic${draftFilters.tags.length === 1 ? "" : "s"} in this search`
                : "All topics included"}
            </span>
          </div>
        </form>

        <div aria-live="polite" className="min-h-6 text-sm text-muted">
          {problemsQuery.isFetching && !problemsQuery.isPending ? "Updating problems..." : null}
        </div>
        {problemsQuery.isPending ? (
          <div className="grid gap-2" aria-label="Loading problems">
            <div className="skeleton h-28" />
            <div className="skeleton h-28" />
            <div className="skeleton h-28" />
          </div>
        ) : problemsQuery.isError ? (
          <div className="panel">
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
          <div className="empty-state">
            <span className="empty-state-icon">
              <Search aria-hidden="true" size={24} strokeWidth={1.65} />
            </span>
            <p className="empty-state-title">No problems found</p>
            <p className="empty-state-text">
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
