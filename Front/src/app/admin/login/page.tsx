import { LoginForm } from "./LoginForm";

/**
 * Sign in.
 *
 * Outside the `(protected)` group, so the gate that guards every other admin
 * route does not redirect this page to itself.
 *
 * No server-side session check any more: the session belongs to Django and
 * lives in a cookie scoped to its host, which this render cannot see.
 * `AuthProvider` performs the same courtesy from the browser — an operator who
 * is already signed in is moved to /admin instead of being shown a form that
 * would only tell them so.
 */
export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-[380px]">
        <div className="mb-7 flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-blue)] text-[12px] font-semibold text-white">
            CM
          </span>
          <div>
            <p className="text-[15px] font-semibold tracking-[-0.015em]">Clean Master</p>
            <p className="text-[12px] text-[var(--a-faint)]">Boshqaruv paneli</p>
          </div>
        </div>

        <div className="a-card a-card-pad">
          <LoginForm />
        </div>

        <p className="mt-5 text-center text-[12px] leading-[1.5] text-[var(--a-faint)]">
          Parolni unutdingizmi? Super admin uni panel orqali qayta tiklaydi.
        </p>
      </div>
    </main>
  );
}
