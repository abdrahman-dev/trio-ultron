import type { ReactNode } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";

type FormAlertTone = "error" | "success";

interface FormAlertProps {
  tone: FormAlertTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<FormAlertTone, string> = {
  error: "border-danger bg-surface text-danger",
  success: "border-success bg-success-bg text-success",
};

export function FormAlert({ tone, children }: FormAlertProps) {
  const Icon = tone === "error" ? CircleAlert : CircleCheck;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex gap-2.5 rounded-[12px] border p-3.5 text-sm font-medium leading-relaxed ${TONE_CLASSES[tone]}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 shrink-0" size={18} strokeWidth={1.65} />
      <div>{children}</div>
    </div>
  );
}
