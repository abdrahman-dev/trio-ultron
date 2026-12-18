import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ListPlus, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { listProblems, type Problem, type ProblemFilters } from "../problems/api";
import { problemKeys } from "../problems/problemKeys";
import { ProblemLink } from "../problems/ProblemLink";
import { assignTasks, type GroupMember } from "./api";
import { coachingKeys } from "./coachingKeys";
import { coachingErrorMessage } from "./coachingErrorMessage";

interface AssignTasksFormProps {
  planId: string;
  ownerId: string;
  members: GroupMember[];
}

export function AssignTasksForm({ planId, ownerId, members }: AssignTasksFormProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedProblems, setSelectedProblems] = useState<Problem[]>([]);
  const [assignedToUserId, setAssignedToUserId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const filters: ProblemFilters = { search, tags: [], ratingMin: "", ratingMax: "" };
  const problemsQuery = useQuery({
    queryKey: problemKeys.list(filters, 1),
    queryFn: () => listProblems(filters, 1),
  });

  const students = members.filter((member) => member.id !== ownerId);

  const assignMutation = useMutation({
    mutationFn: () =>
      assignTasks(planId, {
        problemIds: selectedProblems.map((problem) => problem.id),
        assignedToUserId: assignedToUserId || null,
      }),
    onSuccess: () => {
      setSelectedProblems([]);
      setSearch("");
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: coachingKeys.progress(planId) });
      void queryClient.invalidateQueries({ queryKey: coachingKeys.plan(planId) });
    },
    onError: (error) => setFormError(coachingErrorMessage(error)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    if (selectedProblems.length === 0) {
      setFormError("Select at least one problem.");
      return;
    }

    assignMutation.mutate();
  }

  function selectProblem(problem: Problem): void {
    setSelectedProblems((current) =>
      current.some((item) => item.id === problem.id) ? current : [...current, problem],
    );
    setFormError(null);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <TextField
        id="assign-problem-search"
        label="Search problems"
        hint="Search the Problem Hub catalogue by name, then select one or more problems."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <div aria-live="polite">
        {problemsQuery.isPending ? (
          <p className="text-sm text-muted">Loading problems...</p>
        ) : problemsQuery.isError ? (
          <p className="text-sm text-danger">Problems couldn't be loaded. Try changing your search.</p>
        ) : problemsQuery.data.data.length === 0 ? (
          <p className="text-sm text-muted">No problems match this search.</p>
        ) : (
          <ul className="divide-y divide-edge rounded-[14px] border border-[var(--edge-soft)] bg-surface" aria-label="Problem search results">
            {problemsQuery.data.data.map((problem) => {
              const selected = selectedProblems.some((item) => item.id === problem.id);
              return (
                <li key={problem.id} className="flex flex-wrap items-center gap-2 p-3">
                  <span className="min-w-0 flex-1 text-sm text-ink">
                    {problem.cfContestId}
                    {problem.cfIndex} · {problem.name}
                    <span className="text-muted">
                      {" "}· {problem.rating === null ? "Unrated" : `Rating ${problem.rating}`}
                    </span>
                  </span>
                  <Button
                    variant="secondary"
                    onClick={() => selectProblem(problem)}
                    disabled={selected}
                    aria-pressed={selected}
                  >
                    {selected ? "Selected" : "Select"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selectedProblems.length > 0 ? (
        <div>
          <p className="text-sm font-semibold text-ink">Selected problems</p>
          <ul className="mt-2 space-y-2">
            {selectedProblems.map((problem) => (
              <li key={problem.id} className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[var(--edge-soft)] bg-raised px-3 py-1">
                <span className="min-w-0 flex-1">
                  <ProblemLink problem={problem} />
                </span>
                <Button
                  variant="ghost"
                  onClick={() =>
                    setSelectedProblems((current) => current.filter((item) => item.id !== problem.id))
                  }
                  aria-label={`Remove ${problem.name}`}
                >
                  <X aria-hidden="true" size={16} strokeWidth={1.65} />
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <label htmlFor="assign-student" className="block text-sm font-semibold text-ink">
          Assign to
        </label>
        <select
          id="assign-student"
          value={assignedToUserId}
          onChange={(event) => setAssignedToUserId(event.target.value)}
          className="mt-1.5 min-h-[46px] w-full rounded-[10px] border border-control-edge bg-surface px-3 py-2 text-[15px] text-ink transition-colors duration-150 ease-out hover:border-brand"
        >
          <option value="">Whole group (group task)</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.displayName}
            </option>
          ))}
        </select>
      </div>
      <Button
        type="submit"
        disabled={assignMutation.isPending || selectedProblems.length === 0}
        aria-busy={assignMutation.isPending}
      >
        <ListPlus aria-hidden="true" size={16} strokeWidth={1.65} />
        {assignMutation.isPending ? "Assigning..." : "Assign problems"}
      </Button>
    </form>
  );
}
