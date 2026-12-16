export function formatDate(iso: string | null): string {
  if (!iso) {
    return "No deadline";
  }

  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(iso));
}
