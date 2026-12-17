import { CircleCheck, Clock, TriangleAlert } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import type { TaskStudentStatus } from "./api";

export function TaskStatusBadge({ status }: { status: TaskStudentStatus }) {
  if (status === "SOLVED") {
    return (
      <Badge tone="success" icon={<CircleCheck aria-hidden="true" size={16} strokeWidth={1.65} />}>
        Solved
      </Badge>
    );
  }

  if (status === "OVERDUE") {
    return (
      <Badge tone="danger" icon={<TriangleAlert aria-hidden="true" size={16} strokeWidth={1.65} />}>
        Overdue
      </Badge>
    );
  }

  return (
    <Badge tone="neutral" icon={<Clock aria-hidden="true" size={16} strokeWidth={1.65} />}>
      Pending
    </Badge>
  );
}
