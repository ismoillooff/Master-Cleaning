"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { adminApi } from "@/lib/api/admin";
import { ApiError, setUnauthorisedHandler } from "@/lib/api/client";
import { hasRole, type Capability, type Me, type UserRole } from "@/lib/api/types";

/**
 * Who is signed in, according to Django.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * ── SESSION RESTORATION (§6) ─────────────────────────────────────────────
 * The session lives in an HttpOnly cookie, so JavaScript cannot read it and
 * must not try to cache a copy. On mount the panel asks `auth/me/` once: a
 * 200 restores the operator where they were, a 401 sends them to the login.
 * That is the whole mechanism, and it is why a refresh does not log anyone
 * out — there is no client-side token to lose.
 *
 * Nothing about the user is written to localStorage. A role kept there is a
 * role an operator can edit in devtools, and a panel that trusts it is a
 * panel that shows the delete button to a viewer (§98).
 *
 * ── THE UI IS NOT THE BOUNDARY (§61) ─────────────────────────────────────
 * `can()` and `atLeast()` decide what is DRAWN. Django decides what is
 * ALLOWED, and re-checks on every request. Hiding a button is a courtesy to
 * an operator who cannot use it, never a control — which is why this file
 * contains no logic that would be dangerous if a user flipped it.
 */

type AuthState = {
  user: Me | null;
  /** True until the first `auth/me/` settles — not "no user". */
  loading: boolean;
  /** Django was unreachable, as opposed to refusing us (§106). */
  offline: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (capability: Capability) => boolean;
  atLeast: (role: UserRole) => boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const redirecting = useRef(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const me = await adminApi.auth.me(signal);
      setUser(me);
      setOffline(false);
      setLoading(false);
    } catch (error) {
      // An aborted request answers nothing, so it must not end the loading
      // state.
      //
      // This was a real bug, and a subtle one: `setLoading(false)` used to sit
      // in a `finally`, which runs for an abort too. React's StrictMode mounts
      // effects twice in development, so the first `auth/me` was always
      // aborted — clearing `loading` while `user` was still null, which is
      // precisely the condition the gate below reads as "not signed in". Every
      // hard navigation therefore bounced through the login screen before the
      // real answer arrived. The same thing would happen in production
      // whenever a navigation cancelled the request in flight.
      if (error instanceof DOMException && error.name === "AbortError") return;

      // Unreachable is NOT unauthenticated: bouncing an operator to the login
      // screen because the server restarted would lose their work and teach
      // them the panel is unreliable.
      if (error instanceof ApiError && error.isOffline) {
        setOffline(true);
      } else {
        setUser(null);
        setOffline(false);
      }
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // Deliberately an async IIFE rather than `void load(signal)`: every state
    // update inside `load` happens after an `await`, and writing the await
    // boundary out here is what makes that visible to a reader — and to the
    // lint rule that (correctly) refuses synchronous setState in an effect.
    void (async () => {
      await load(controller.signal);
    })();
    return () => controller.abort();
  }, [load]);

  /* Any request, anywhere, that comes back 401 lands here — so an expired
     session is noticed on whatever screen the operator happens to be on
     rather than only on the next full page load. */
  useEffect(() => {
    setUnauthorisedHandler(() => {
      setUser(null);
      setLoading(false);
    });
    return () => setUnauthorisedHandler(null);
  }, []);

  /* The guard. Rendered here rather than in a middleware because the session
     cookie is checked by asking Django, and middleware would have to forward
     the cookie and duplicate that call on every navigation. Django refuses
     unauthorised requests regardless of what this does. */
  useEffect(() => {
    if (loading || offline) return;
    const onLogin = pathname?.startsWith("/admin/login") ?? false;

    if (!user && !onLogin && !redirecting.current) {
      redirecting.current = true;
      const next = pathname && pathname !== "/admin" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/admin/login${next}`);
    }
    if (user && onLogin) {
      redirecting.current = true;
      router.replace("/admin");
    }
    if (user && !onLogin) redirecting.current = false;
  }, [user, loading, offline, pathname, router]);

  const login = useCallback(
    async (email: string, password: string) => {
      // No explicit CSRF priming here: `apiRequest` does it for any unsafe
      // request that finds no token, so calling it as well only bought a
      // second round trip on every sign-in.
      const me = await adminApi.auth.login({ email, password });
      setUser(me);
      setOffline(false);
      redirecting.current = false;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await adminApi.auth.logout();
    } finally {
      // Cleared even if the call failed: the operator asked to be signed out,
      // and leaving them looking at a panel that says otherwise is worse than
      // a server-side session that expires on its own.
      setUser(null);
      router.replace("/admin/login");
    }
  }, [router]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      offline,
      login,
      logout,
      refresh: () => load(),
      can: (capability) => Boolean(user?.permissions?.[capability]),
      atLeast: (role) => hasRole(user?.role, role),
    }),
    [user, loading, offline, login, logout, load],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
