import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { formatDate } from "../../lib/format";
import { addGroupMember, removeGroupMember, type GroupMember, type GroupRole } from "./api";
import { coachingKeys } from "./coachingKeys";
import { coachingErrorMessage } from "./coachingErrorMessage";

interface GroupMembersPanelProps {
  groupId: string;
  role: GroupRole;
  ownerId: string;
  members?: GroupMember[];
}

export function GroupMembersPanel({ groupId, role, ownerId, members }: GroupMembersPanelProps) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<GroupMember | null>(null);

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: coachingKeys.group(groupId) });
  }

  const addMutation = useMutation({
    mutationFn: (value: string) => addGroupMember(groupId, value),
    onSuccess: () => {
      setEmail("");
      setFormError(null);
      void refresh();
    },
    onError: (error) => setFormError(coachingErrorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => removeGroupMember(groupId, userId),
    onSuccess: () => {
      setMemberToRemove(null);
      void refresh();
    },
  });

  function handleAdd(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = email.trim();

    if (!trimmed) {
      setFormError("Enter the email of a registered user");
      return;
    }

    setFormError(null);
    addMutation.mutate(trimmed);
  }

  if (role !== "COACH") {
    return (
      <p className="text-sm text-muted">
        Members are managed by the group owner. You can still see your plans below.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <form noValidate onSubmit={handleAdd} className="space-y-3">
        {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
        {removeMutation.isError ? (
          <FormAlert tone="error">{coachingErrorMessage(removeMutation.error)}</FormAlert>
        ) : null}
        <div className="flex flex-wrap items-end gap-3">
          <TextField
            id="member-email"
            label="Add member by email"
            type="email"
            autoComplete="off"
            className="min-w-64 flex-1"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" disabled={addMutation.isPending} aria-busy={addMutation.isPending}>
            <UserPlus aria-hidden="true" size={16} strokeWidth={1.65} />
            {addMutation.isPending ? "Adding..." : "Add member"}
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-edge text-left text-muted">
              <th scope="col" className="p-1.5 font-semibold">Name</th>
              <th scope="col" className="p-1.5 font-semibold">Handle</th>
              <th scope="col" className="p-1.5 font-semibold">Rating</th>
              <th scope="col" className="p-1.5 font-semibold">Last synced</th>
              <th scope="col" className="p-1.5 font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(members ?? []).map((member) => (
              <tr key={member.id} className="border-b border-edge last:border-0 hover:bg-soft">
                <td className="p-1.5 font-medium text-ink">{member.displayName}</td>
                <td className="p-1.5">
                  {member.verified ? (
                    <span className="font-mono text-ink">{member.cfHandle}</span>
                  ) : (
                    <span className="text-muted">Not verified</span>
                  )}
                </td>
                <td className="p-1.5 text-ink">
                  {member.verified ? (member.cfRating ?? "Unrated") : "—"}
                </td>
                <td className="p-1.5 text-muted">
                  {member.verified && member.lastSyncedAt
                    ? formatDate(member.lastSyncedAt)
                    : "—"}
                </td>
                <td className="p-1.5 text-right">
                  {member.id === ownerId ? (
                    <Badge tone="brand">Owner</Badge>
                  ) : (
                    <Button
                      variant="ghost"
                      className="text-danger hover:bg-raised"
                      onClick={() => setMemberToRemove(member)}
                    >
                      Remove
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={memberToRemove !== null}
        title="Remove member"
        description={`Remove ${memberToRemove?.displayName ?? "this member"} from this group? Their submissions stay on their account.`}
        confirmLabel="Remove member"
        pending={removeMutation.isPending}
        onConfirm={() => {
          if (memberToRemove) {
            removeMutation.mutate(memberToRemove.id);
          }
        }}
        onCancel={() => setMemberToRemove(null)}
      />
    </div>
  );
}
