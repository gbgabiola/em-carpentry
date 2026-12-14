"use client";
import { useActionState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/validation/schemas";
export function ActionForm({
  action,
  children,
  label = "Save",
  tone = "primary",
}: {
  action: (state: ActionResult, data: FormData) => Promise<ActionResult>;
  children: ReactNode;
  label?: string;
  // Danger marks permanent deletion so it never looks like a routine save.
  tone?: "primary" | "danger";
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="owner-form" aria-busy={pending}>
      <fieldset disabled={pending}>
        {children}
        <button className={`button button-${tone}`} type="submit">
          {pending ? "Saving…" : label}
        </button>
      </fieldset>
      <div aria-live="polite" role="status">
        {state.error && <p className="form-message">{state.error}</p>}
        {state.success && <p className="form-message">{state.success}</p>}
      </div>
    </form>
  );
}
