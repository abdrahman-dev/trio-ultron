import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextAreaField } from "../../components/ui/TextAreaField";
import { TextField } from "../../components/ui/TextField";
import { createGroup } from "./api";
import { coachingKeys } from "./coachingKeys";
import { coachingErrorMessage } from "./coachingErrorMessage";

export function CreateGroupForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: createGroup,
    onSuccess: (group) => {
      void queryClient.invalidateQueries({ queryKey: coachingKeys.groups });
      navigate(`/groups/${group.id}`);
    },
    onError: (error) => setFormError(coachingErrorMessage(error)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmedName = name.trim();

    if (!trimmedName) {
      setNameError("Group name is required");
      nameRef.current?.focus();
      return;
    }

    setNameError(undefined);
    setFormError(null);
    createMutation.mutate({
      name: trimmedName,
      description: description.trim() || undefined,
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <TextField
        id="group-name"
        label="Group name"
        required
        maxLength={100}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setNameError(undefined);
        }}
        error={nameError}
        inputRef={nameRef}
      />
      <TextAreaField
        id="group-description"
        label="Description (optional)"
        maxLength={500}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Button type="submit" disabled={createMutation.isPending} aria-busy={createMutation.isPending}>
        <Plus aria-hidden="true" size={16} strokeWidth={1.65} />
        {createMutation.isPending ? "Creating..." : "Create group"}
      </Button>
    </form>
  );
}
