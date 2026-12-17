"use client";

import { useState, type FormEvent } from "react";

import { SubmitButton, TextField } from "@/components/admin/ui";
import { useAuth } from "@/components/admin/AuthProvider";
import { ApiError, errorMessage } from "@/lib/api/client";

/**
 * Sign in, against Django.
 *
 * ── WHAT CHANGED, AND WHY IT HAD TO ──────────────────────────────────────
 * This was a `useActionState` form posting to a Next server action, which
 * verified a password with scrypt, wrote a row to the Prisma `Session` table
 * and set a `cm_session` cookie. All of that now happens in Django — password
 * hashing, throttling, the session, the audit entry — so the action is gone
 * rather than kept in step with a second implementation of the same thing.
 *
 * The cost is that the form now needs JavaScript, which the server action did
 * not. That is acceptable here and only here: the session cookie is issued by
 * a different origin and the CSRF token has to be read from a cookie and
 * echoed in a header, neither of which a plain HTML form can do. Every other
 * consideration — one error region, a live announcement, no enumeration of
 * which addresses exist — is preserved exactly.
 *
 * ── "MENI ESLAB QOL" IS GONE ─────────────────────────────────────────────
 * Deliberately, not by oversight. Session lifetime is `SESSION_COOKIE_AGE` on
 * the server; there is no remember-me parameter on `auth/login/`, and a
 * checkbox that silently does nothing is worse than no checkbox. If a longer
 * session is wanted it belongs in Django's settings, where it applies to
 * every client rather than to whoever remembered to tick a box.
 */
export function LoginForm() {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");

    setPending(true);
    setError(null);
    try {
      await login(email, password);
      // No redirect here: `AuthProvider` moves off the login route as soon as
      // it holds a user, so there is one place that decides where a signed-in
      // operator belongs.
    } catch (cause) {
      // Django answers a bad password and an unknown address identically, so
      // this message cannot enumerate accounts even if it wanted to. A
      // throttle (429) arrives with its own wording from the backend.
      setError(
        cause instanceof ApiError && cause.status === 401
          ? "Login yoki parol noto'g'ri."
          : errorMessage(cause),
      );
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <h1 className="a-h2">Tizimga kirish</h1>
        <p className="a-hint mt-1">Kontentni tahrirlash uchun hisobingizga kiring.</p>
      </div>

      <div role="alert" aria-live="polite">
        {error && (
          <p className="rounded-[8px] border border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_7%,transparent)] px-3 py-2.5 text-[13px] text-[var(--color-danger)]">
            {error}
          </p>
        )}
      </div>

      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        required
        autoFocus
        placeholder="admin@cleanmaster.uz"
      />

      <TextField
        label="Parol"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />

      <SubmitButton className="w-full" pending={pending} pendingLabel="Tekshirilmoqda…">
        Kirish
      </SubmitButton>
    </form>
  );
}
