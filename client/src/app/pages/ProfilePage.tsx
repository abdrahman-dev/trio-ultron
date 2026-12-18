import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CalendarDays,
  CircleCheck,
  CircleDashed,
  KeyRound,
  Link2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { useAuth } from "../../features/auth/AuthContext";
import { updateLookingForTeam, updateProfile, type AuthUser } from "../../features/auth/api";
import { authErrorMessage } from "../../features/auth/authErrorMessage";
import { authKeys } from "../../features/auth/authKeys";
import { DISPLAY_NAME_MAX_LENGTH } from "../../features/auth/validation";
import { teamKeys } from "../../features/teams/teamKeys";
import { formatDate, formatRelativeTime } from "../../lib/format";

function ProfileContent({ user }: { user: AuthUser }) {
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [nameError, setNameError] = useState<string>();
  const [saved, setSaved] = useState(false);

  const profileMutation = useMutation({
    mutationFn: (nextDisplayName: string) => updateProfile({ displayName: nextDisplayName }),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authKeys.me, updatedUser);
      setDisplayName(updatedUser.displayName);
      setNameError(undefined);
      setSaved(true);
    },
  });
  const teamMutation = useMutation({
    mutationFn: updateLookingForTeam,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authKeys.me, updatedUser);
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });

  const initial = user.displayName.trim().charAt(0).toUpperCase() || "T";
  const hasNameChanges = displayName !== user.displayName;

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = displayName.trim();

    if (!normalizedName) {
      setNameError("Display name is required");
      return;
    }
    if (/\p{Cc}/u.test(normalizedName)) {
      setNameError("Display name must not contain control characters");
      return;
    }

    setNameError(undefined);
    setSaved(false);
    profileMutation.mutate(normalizedName);
  }

  function resetProfile() {
    setDisplayName(user.displayName);
    setNameError(undefined);
    setSaved(false);
    profileMutation.reset();
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Profile</h1>
        <p className="page-lede">
          Your identity, Codeforces account, and team preferences in one place.
        </p>
      </header>

      <section className="panel profile-summary" aria-label="Account summary">
        <div className="profile-identity">
          <span className="profile-avatar" aria-hidden="true">
            {initial}
          </span>
          <div className="min-w-0">
            <h2 className="profile-name">{user.displayName}</h2>
            <p className="profile-email">{user.email}</p>
          </div>
          <Badge tone={user.cfVerified ? "success" : "neutral"}>
            {user.cfVerified ? "Codeforces verified" : "Codeforces not connected"}
          </Badge>
        </div>
        <p className="profile-joined">
          <CalendarDays aria-hidden="true" size={16} strokeWidth={1.75} />
          Joined {formatDate(user.createdAt)}
        </p>
      </section>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="panel" aria-labelledby="profile-details-heading">
            <h2 id="profile-details-heading" className="panel-title">
              Account details
            </h2>
            <p className="panel-note">Choose the name your coaches and teammates see.</p>

            <form onSubmit={saveProfile} className="mt-5 space-y-4" noValidate>
              {saved ? <FormAlert tone="success">Profile updated.</FormAlert> : null}
              {profileMutation.isError ? (
                <FormAlert tone="error">
                  {authErrorMessage(
                    profileMutation.error,
                    "Unable to update your profile. Try again.",
                  )}
                </FormAlert>
              ) : null}

              <TextField
                id="profile-display-name"
                label="Display name"
                value={displayName}
                onChange={(event) => {
                  setDisplayName(event.target.value);
                  setNameError(undefined);
                  setSaved(false);
                  if (profileMutation.isError) profileMutation.reset();
                }}
                error={nameError}
                hint="Use your real name or the name your ICPC community knows."
                maxLength={DISPLAY_NAME_MAX_LENGTH}
                autoComplete="name"
                required
              />
              <div className="profile-email-field">
                <TextField
                  id="profile-email"
                  label="Email"
                  type="email"
                  value={user.email}
                  hint="Used to sign in to your Trio account."
                  readOnly
                  aria-readonly="true"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  disabled={!hasNameChanges || profileMutation.isPending}
                  aria-busy={profileMutation.isPending}
                >
                  {profileMutation.isPending ? "Saving..." : "Save changes"}
                </Button>
                {hasNameChanges ? (
                  <Button
                    variant="secondary"
                    onClick={resetProfile}
                    disabled={profileMutation.isPending}
                  >
                    Cancel
                  </Button>
                ) : null}
              </div>
            </form>
          </section>

          <section className="panel" aria-labelledby="profile-team-heading">
            <div className="panel-head">
              <h2 id="profile-team-heading" className="panel-title">
                Team preferences
              </h2>
              <Users aria-hidden="true" size={20} strokeWidth={1.75} className="text-brand" />
            </div>
            <p className="panel-note">Control whether coaches can include you in Team Builder.</p>

            <label className="profile-preference">
              <input
                type="checkbox"
                checked={user.lookingForTeam}
                disabled={teamMutation.isPending}
                onChange={(event) => teamMutation.mutate(event.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-brand"
              />
              <span>
                <strong>Looking for a team</strong>
                <span>
                  Opt in as a student. You also need a verified handle and a completed sync to be
                  eligible.
                </span>
              </span>
            </label>

            {teamMutation.isError ? (
              <div className="mt-3">
                <FormAlert tone="error">
                  {authErrorMessage(teamMutation.error, "Unable to update your team preference.")}
                </FormAlert>
              </div>
            ) : null}

            <ul className="profile-readiness" aria-label="Team Builder eligibility">
              <li>
                {user.cfVerified ? (
                  <CircleCheck aria-hidden="true" size={17} strokeWidth={1.75} />
                ) : (
                  <CircleDashed aria-hidden="true" size={17} strokeWidth={1.75} />
                )}
                <span>Handle {user.cfVerified ? "verified" : "verification needed"}</span>
              </li>
              <li>
                {user.lastSyncedAt ? (
                  <CircleCheck aria-hidden="true" size={17} strokeWidth={1.75} />
                ) : (
                  <CircleDashed aria-hidden="true" size={17} strokeWidth={1.75} />
                )}
                <span>
                  {user.lastSyncedAt
                    ? `Synced ${formatRelativeTime(user.lastSyncedAt).toLowerCase()}`
                    : "Submission sync needed"}
                </span>
              </li>
            </ul>

            <Link to="/team-builder" className="link-button mt-4">
              Open Team Builder
            </Link>
          </section>
        </div>

        <aside className="profile-side" aria-label="Connected account and security">
          <section className="panel" aria-labelledby="profile-cf-heading">
            <div className="panel-head">
              <h2 id="profile-cf-heading" className="panel-title">
                Codeforces
              </h2>
              <Link2 aria-hidden="true" size={19} strokeWidth={1.75} className="text-brand" />
            </div>

            {user.cfVerified && user.cfHandle ? (
              <>
                <p className="profile-cf-handle">{user.cfHandle}</p>
                <div className="profile-metrics">
                  <div>
                    <span>Rating</span>
                    <strong>{user.cfRating ?? "Unrated"}</strong>
                  </div>
                  <div>
                    <span>Max rating</span>
                    <strong>{user.cfMaxRating ?? "—"}</strong>
                  </div>
                  <div>
                    <span>Rank</span>
                    <strong>{user.cfRank ?? "Unrated"}</strong>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">
                  Last synced: {formatRelativeTime(user.lastSyncedAt)}
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Connect and verify your handle to unlock analytics, recommendations, and team
                matching.
              </p>
            )}

            <Link to="/codeforces" className="link-button mt-4">
              {user.cfVerified ? "Manage Codeforces" : "Connect handle"}
            </Link>
          </section>

          <section className="panel" aria-labelledby="profile-security-heading">
            <div className="panel-head">
              <h2 id="profile-security-heading" className="panel-title">
                Security
              </h2>
              <ShieldCheck aria-hidden="true" size={20} strokeWidth={1.75} className="text-brand" />
            </div>
            <div className="profile-security-row">
              <span className="profile-security-icon">
                <KeyRound aria-hidden="true" size={18} strokeWidth={1.75} />
              </span>
              <div>
                <strong>Password</strong>
                <p>Choose a new password for your account.</p>
              </div>
            </div>
            <Link to="/change-password" className="link-button mt-4">
              Change password
            </Link>
          </section>

          {user.cfVerified ? (
            <div className="profile-trust-note">
              <BadgeCheck aria-hidden="true" size={18} strokeWidth={1.75} />
              <p>Your handle is verified. Trio uses only your synced Codeforces data.</p>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { user } = useAuth();

  if (!user) return null;

  return <ProfileContent key={user.id} user={user} />;
}
