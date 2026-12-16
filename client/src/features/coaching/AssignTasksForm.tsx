import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ListPlus } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextAreaField } from "../../components/ui/TextAreaField";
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
  const [problemIds, setProblemIds] = useState("");
  const [assignedToUserId, setAssignedToUserId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const students = members.filter((member) => member.id !== ownerId);

  const assignMutation = useMutation({
    mutationFn: () =>
      assignTasks(planId, {
        problemIds: problemIds
          .split(/[\s,]+/)
          .map((value) => value.trim())
          .filter(Boolean),
        assignedToUserId: assignedToUserId || null,
      }),
    onSuccess: () => {
      setProblemIds("");
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: coachingKeys.progress(planId) });
    },
    onError: (error) => setFormError(coachingErrorMessage(error)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);
    assignMutation.mutate();
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <TextAreaField
        id="assign-problem-ids"
        label="Problem ids (one per line)"
        hint="Paste problem ids from the catalogue. A picker arrives with the Problem Hub."
        value={problemIds}
        onChange={(event) => setProblemIds(event.target.value)}
      />
      <div>
        <label htmlFor="assign-student" className="block text-sm font-semibold text-ink">
          Assign to
        </label>
        <select
          id="assign-student"
          value={assignedToUserId}
          onChange={(event) => setAssignedToUserId(event.target.value)}
          className="mt-1 min-h-[44px] w-full rounded-md border border-control-edge bg-surface px-2.5 py-1.5 text-base text-ink transition-colors duration-150 ease-out hover:border-brand"
        >
          <option value="">Whole group (group task)</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.displayName}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={assignMutation.isPending} aria-busy={assignMutation.isPending}>
        <ListPlus aria-hidden="true" size={16} strokeWidth={1.65} />
        {assignMutation.isPending ? "Assigning..." : "Assign problems"}
      </Button>
    </form>
  );
}
