"use client";

import { useState } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { readApiResponse } from "@/lib/read-api-response";
import { syncUserProfile } from "@/lib/sync-user-profile";

type AuthFormValues = {
  name?: string;
  email: string;
  password: string;
  confirmPassword?: string;
};

type AuthMode = "signup" | "login";

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("signup");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  const {
    register,
    handleSubmit,
    getValues,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    shouldUnregister: true,
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const isSignup = mode === "signup";

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    clearErrors();
    reset();
  }

  const router = useRouter();

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  function getAuthErrorMessage(error: unknown) {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string"
        ? error.code
        : "";

    switch (code) {
      case "auth/email-already-in-use":
        return "An account already exists with this email. Try logging in.";
      case "auth/invalid-credential":
        return "Invalid email or password.";
      case "auth/invalid-email":
        return "Please enter a valid email address.";
      case "auth/weak-password":
        return "Please choose a stronger password.";
      case "auth/popup-closed-by-user":
        return "Google sign-in was cancelled.";
      case "auth/popup-blocked":
        return "Your browser blocked the Google sign-in popup.";
      case "auth/operation-not-allowed":
        return "This sign-in method is not enabled in Firebase.";
      case "auth/network-request-failed":
        return "Network error. Check your internet connection.";
      default:
        return error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";
    }
  }

  async function createUserSession(firebaseUser: FirebaseUser) {
    // Get a fresh Firebase ID token.
    const idToken = await firebaseUser.getIdToken(true);

    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ idToken }),
    });

    const result = await readApiResponse<{ role: "admin" | "user" }>(response, "Session creation");

    if (result.role !== "admin" && result.role !== "user") {
      throw new Error("Your account has an invalid role.");
    }

    return result.role as "admin" | "user";
  }
  async function onSubmit(data: AuthFormValues) {
    setMessage("");

    try {
      let firebaseUser: FirebaseUser;

      if (mode === "signup") {
        const credential = await createUserWithEmailAndPassword(
          auth,
          data.email.trim(),
          data.password,
        );

        firebaseUser = credential.user;

        await updateProfile(firebaseUser, {
          displayName: data.name?.trim() || "",
        });
      } else {
        const credential = await signInWithEmailAndPassword(
          auth,
          data.email.trim(),
          data.password,
        );

        firebaseUser = credential.user;
      }

      await syncUserProfile(
        firebaseUser,
        mode === "signup" ? data.name?.trim() : undefined,
      );

      const role = await createUserSession(firebaseUser);

      router.replace(role === "admin" ? "/admin/dashboard" : "/dashboard");

      router.refresh();
    } catch (error) {
      console.error("Authentication failed:", error);
      setMessage(getAuthErrorMessage(error));
    }
  }

  async function handleGoogleSignIn() {
    setMessage("");
    setIsGoogleLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(auth, provider);

      await syncUserProfile(credential.user);

      const role = await createUserSession(credential.user);

      router.replace(role === "admin" ? "/admin/dashboard" : "/dashboard");

      router.refresh();
    } catch (error) {
      console.error("Google sign-in failed:", error);
      setMessage(getAuthErrorMessage(error));
    } finally {
      setIsGoogleLoading(false);
    }
  }

  const inputClass =
    "min-h-12 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15";

  const errorClass = "mt-1.5 text-xs font-medium text-error";

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-8 text-foreground sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute -left-28 -top-36 h-80 w-80 rounded-full bg-soft-green/70 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-soft-orange/60 blur-3xl" />
      <section className="relative w-full max-w-[440px]">
        {/* Brand */}
        <div className="mb-6 text-center sm:mb-8">
          <Image src="/logo-kairos-trimmed.png" alt="KAIROS" width={853} height={207} priority sizes="(max-width: 640px) 160px, 176px" className="mx-auto mb-3 h-auto w-40 object-contain sm:mb-4 sm:w-44" />

          <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-primary">KAIROS Vocabulary</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
            Words that stay with you.
          </h1>

          <p className="mt-2 text-sm text-muted">
            Build a vocabulary that stays with you.
          </p>
        </div>

        {/* Form card */}
        <div className="rounded-[1.6rem] border border-border bg-card/95 p-5 shadow-[0_24px_70px_-48px_var(--primary)] backdrop-blur sm:rounded-3xl sm:p-8">
          {/* Mode switch */}
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-sage/70 p-1 sm:mb-7">
            <button
              type="button"
              onClick={() => switchMode("signup")}
              aria-pressed={isSignup}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isSignup
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Create account
            </button>

            <button
              type="button"
              onClick={() => switchMode("login")}
              aria-pressed={!isSignup}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                !isSignup
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Log in
            </button>
          </div>

          <div className="mb-5 sm:mb-6">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              {isSignup ? "Get started for free" : "Welcome back"}
            </h2>

            <p className="mt-1.5 text-sm text-muted">
              {isSignup
                ? "Create your account and start learning."
                : "Pick up where your learning left off."}
            </p>
          </div>

          {/* Google button: UI only */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isGoogleLoading}
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg viewBox="0 0 48 48" aria-hidden="true" className="h-5 w-5">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
                transform="translate(0 4)"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.72 5.99c4.51-4.17 7.08-10.31 7.08-17.64Z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.12.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"
                transform="translate(0 4)"
              />
              <path
                fill="#34A853"
                d="M24 48c6.47 0 11.92-2.13 15.9-5.81l-7.72-5.99c-2.14 1.45-4.88 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
              />
            </svg>

            {isGoogleLoading
              ? "Connecting to Google..."
              : "Continue with Google"}
          </button>

          <div className="my-5 flex items-center gap-3 sm:my-6 sm:gap-4">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[0.65rem] font-semibold tracking-wide text-muted">OR WITH EMAIL</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
          >
            {isSignup && (
              <div>
                <label
                  htmlFor="name"
                  className="mb-1.5 block text-sm font-semibold text-foreground"
                >
                  Your name
                </label>

                <input
                  id="name"
                  autoComplete="name"
                  placeholder="Enter your name"
                  className={inputClass}
                  {...register("name", {
                    required: isSignup ? "Please enter your name." : false,
                    minLength: {
                      value: 2,
                      message: "Name must be at least 2 characters.",
                    },
                  })}
                  aria-invalid={Boolean(errors.name)}
                />

                {errors.name && (
                  <p className={errorClass} role="alert">
                    {errors.name.message}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-semibold text-foreground"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className={inputClass}
                {...register("email", {
                  required: "Please enter your email.",
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "Please enter a valid email address.",
                  },
                })}
                aria-invalid={Boolean(errors.email)}
              />

              {errors.email && (
                <p className={errorClass} role="alert">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-semibold text-foreground"
              >
                Password
              </label>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  placeholder="At least 8 characters"
                  className={`${inputClass} pr-16`}
                  {...register("password", {
                    required: "Please enter your password.",
                    minLength: {
                      value: 8,
                      message: "Password must be at least 8 characters.",
                    },
                  })}
                  aria-invalid={Boolean(errors.password)}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-3 text-xs font-semibold text-primary hover:text-foreground"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              {errors.password && (
                <p className={errorClass} role="alert">
                  {errors.password.message}
                </p>
              )}
            </div>

            {isSignup && (
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1.5 block text-sm font-semibold text-foreground"
                >
                  Confirm password
                </label>

                <input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  className={inputClass}
                  {...register("confirmPassword", {
                    required: "Please confirm your password.",
                    validate: (value) =>
                      value === getValues("password") ||
                      "Passwords do not match.",
                  })}
                  aria-invalid={Boolean(errors.confirmPassword)}
                />

                {errors.confirmPassword && (
                  <p className={errorClass} role="alert">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            )}

            {!isSignup && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setMessage("Password reset will be added later.")
                  }
                  className="text-sm font-semibold text-primary hover:text-foreground"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-12 w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white shadow-sm shadow-primary/15 transition hover:bg-primary/90 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSignup ? "Create account" : "Log in"}
              <span aria-hidden="true" className="ml-2">
                →
              </span>
            </button>
          </form>

          {message && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-border bg-background p-3 text-sm text-foreground"
            >
              {message}
            </p>
          )}

          <p className="mt-5 text-center text-xs leading-5 text-muted sm:mt-6">
            By continuing, you agree to our{" "}
            <a
              href="/terms"
              className="font-semibold text-primary underline underline-offset-2"
            >
              Terms
            </a>{" "}
            and{" "}
            <a
              href="/privacy"
              className="font-semibold text-primary underline underline-offset-2"
            >
              Privacy Policy
            </a>
            .
          </p>
        </div>

        <p className="mt-5 text-center text-xs text-muted sm:mt-6">
          Make every word count.
        </p>
      </section>
    </main>
  );
}
