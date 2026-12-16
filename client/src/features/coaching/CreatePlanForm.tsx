import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextAreaField } from "../../components/ui/TextAreaField";
import { TextField } from "../../components/ui/TextField";
import { createPlan } from "./api";
import { coachingKeys } from "./coachingKeys";
import { coachingErrorMessage } from "./coachingErrorMessage";

export function CreatePlanForm({ groupId }: { groupId: string }) {
  const queryClient = useQueryClient();
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [titleError, setTitleError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: createPlan.bind(null, groupId),
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setDeadline("");
      void queryClient.invalidateQueries({ queryKey: coachingKeys.plans(groupId) });
    },
    onError: (error) => setFormError(coachingErrorMessage(error)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setTitleError("Plan title is required");
      titleRef.current?.focus();
      return;
    }

    setTitleError(undefined);
    setFormError(null);
    createMutation.mutate({
      title: trimmedTitle,
      description: description.trim() || undefined,
      deadline: deadline ? new Date(`${deadline}T23:59:59`).toISOString() : undefined,
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <TextField
        id="plan-title"
        label="Plan title"
        required
        maxLength={150}
        value={title}
        onChange={(event) => {
          setTitle(event.target.value);
          setTitleError(undefined);
        }}
        error={titleError}
        inputRef={titleRef}
      />
      <TextAreaField
        id="plan-description"
        label="Description (optional)"
        maxLength={1000}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <TextField
        id="plan-deadline"
        label="Deadline (optional)"
        type="date"
        value={deadline}
        onChange={(event) => setDeadline(event.target.value)}
      />
      <Button type="submit" disabled={createMutation.isPending} aria-busy={createMutation.isPending}>
        <Plus aria-hidden="true" size={16} strokeWidth={1.65} />
        {createMutation.isPending ? "Creating..." : "Create plan"}
      </Button>
    </form>
  );
}
