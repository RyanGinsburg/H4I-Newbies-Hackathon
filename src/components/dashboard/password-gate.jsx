import { useId, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { inputClass } from "@/components/feedback/styles";
import { login } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

/**
 * Shown in place of the dashboard until this browser logs in with the shared
 * password. The backend checks the password and sets a login cookie, so the
 * data itself stays locked, not just this screen.
 */
export function PasswordGate({ onUnlock }) {
  const id = useId();
  const [status, setStatus] = useState("idle"); // idle | checking | error
  const [error, setError] = useState("");

  const onSubmit = async (event) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setStatus("checking");
    try {
      await login(password);
    } catch (err) {
      setError(err.message);
      setStatus("error");
      event.target.elements.password?.select();
      return;
    }
    onUnlock();
  };

  return (
    <div className="dash-rise mx-auto max-w-[460px] rounded-[10px] border border-rule bg-ivory px-6 py-9 sm:px-10 sm:py-11">
      <span
        aria-hidden="true"
        className="mx-auto grid size-11 place-items-center rounded-full border border-rule bg-halo text-brand"
      >
        <LockKeyhole size={18} strokeWidth={1.75} />
      </span>
      <h2 className="title mt-5 text-center text-ink">This dashboard is for chapter admins</h2>
      <p className="mt-2 text-center text-[15px] text-slate">
        Enter the dashboard password to see ratings, reports and reflections.
      </p>

      <form onSubmit={onSubmit} className="mt-7" noValidate>
        <label htmlFor={id} className="mb-[7px] block text-base leading-tight font-medium text-ink">
          Password
        </label>
        <input
          id={id}
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={status === "error"}
          aria-describedby={status === "error" ? `${id}-error` : undefined}
          onChange={() => status === "error" && setStatus("idle")}
          className={cn(inputClass, status === "error" && "border-destructive")}
        />
        <div className="min-h-[26px] pt-2">
          {status === "error" && (
            <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
              {error}. Please try again.
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={status === "checking"}
          className="mt-2 h-[46px] w-full cursor-pointer rounded-[10px] bg-brand px-6 text-[15px] text-ivory transition-[background-color,transform] duration-150 hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
        >
          {status === "checking" ? "Checking…" : "Open dashboard"}
        </button>
      </form>
    </div>
  );
}
