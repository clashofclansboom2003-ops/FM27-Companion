"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/authentication/supabase-browser";

type Mode = "sign-in" | "sign-up";

type LoginFormProps = {
  /** The page to open after signing in (already checked by safeNextPath). */
  next: string;
  /** A message to show straight away, for example after a failed Google sign-in. */
  initialError?: string;
};

// Google's "G" mark, in Google's own colours, as their brand guidelines ask.
function GoogleLogo() {
  return (
    <svg
      viewBox="0 0 48 48"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function LoginForm({ next, initialError }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const isSignIn = mode === "sign-in";

  // Where Google (or a confirmation email) sends the person back to.
  function callbackUrl() {
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  }

  function switchMode() {
    setVisible(false);
    setMode(isSignIn ? "sign-up" : "sign-in");
    setError(null);
    setNotice(null);
  }

  async function handleGoogle() {
    setBusy(true);
    setError(null);
    setNotice(null);

    const supabase = createSupabaseBrowserClient();
    const { error: googleError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });

    // When this works the browser is sent to Google, so nothing more to do.
    if (googleError) {
      setError(googleError.message);
      setBusy(false);
    }
  }

  async function handleEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    const supabase = createSupabaseBrowserClient();

    if (isSignIn) {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setBusy(false);
        return;
      }

      router.replace(next);
      router.refresh();
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: callbackUrl() },
    });

    if (signUpError) {
      setError(signUpError.message);
      setBusy(false);
      return;
    }

    if (data.session) {
      // Email confirmation is switched off in Supabase, so they are already in.
      router.replace(next);
      router.refresh();
      return;
    }

    setNotice(
      "Check your email for a confirmation link. Open it in this same browser, then come back and sign in.",
    );
    setVisible(false);
    setPassword("");
    setMode("sign-in");
    setBusy(false);
  }

  return (
    <div className="auth">
      <h2 className="auth__title" id="auth-title">
        {isSignIn ? "Welcome back" : "Create your account"}
      </h2>
      <p className="auth__lead">
        {isSignIn
          ? "Sign in to open your saves."
          : "Make an account to keep your saves together."}
      </p>

      <button
        className="button button--google"
        type="button"
        onClick={handleGoogle}
        disabled={busy}
      >
        <GoogleLogo />
        Continue with Google
      </button>

      <p className="auth__divider">or use your email</p>

      <form className="auth__form" onSubmit={handleEmail}>
        <div className="field">
          <label className="field__label" htmlFor="email">
            Email
          </label>
          <input
            className="field__input"
            id="email"
            name="email"
            placeholder="you@example.com"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="password">
            Password
          </label>
          <input
            className="field__input"
            id="password"
            name="password"
            placeholder={
              isSignIn ? "Enter your password" : "At least 6 characters"
            }
            type={visible ? "text" : "password"}
            autoComplete={isSignIn ? "current-password" : "new-password"}
            minLength={6}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            className="reveal"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M2 12Q12-3 22 12Q12 27 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {visible && <path d="M3 3l18 18" />}
            </svg>
          </button>
        </div>

        {error ? (
          <p className="auth__message auth__message--error" role="alert">
            {error}
          </p>
        ) : null}

        {notice ? (
          <p className="auth__message" role="status">
            {notice}
          </p>
        ) : null}

        <button
          className="button button--primary"
          type="submit"
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? "Please wait…" : isSignIn ? "Sign in" : "Create account"}
        </button>
      </form>

      <p className="auth__switch">
        {isSignIn ? "New here?" : "Already have an account?"}{" "}
        <button
          className="link-button"
          type="button"
          disabled={busy}
          onClick={switchMode}
        >
          {isSignIn ? "Create an account" : "Sign in"}
        </button>
      </p>
    </div>
  );
}
