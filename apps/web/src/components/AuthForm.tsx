"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError, errorMessage, fieldErrors } from "@/lib/api";
import { loginSchema, registerSchema } from "@/lib/schemas";

interface AuthFormProps {
    mode: "login" | "register";
}

export function AuthForm({ mode }: AuthFormProps) {
    const isRegister = mode === "register";
    const { login, register } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [conflictEmail, setConflictEmail] = useState(false);

    const next = searchParams.get("next");
    // Only allow paths on this site. "//evil.com" would be an open redirect.
    const safeNext =
        next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    const target = safeNext ?? "/dashboard";

    const switchHref = isRegister
        ? safeNext
            ? `/login?next=${encodeURIComponent(safeNext)}`
            : "/login"
        : safeNext
          ? `/register?next=${encodeURIComponent(safeNext)}`
          : "/register";

    const clearFieldError = (field: string) => {
        setErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrors({});
        setFormError(null);
        setConflictEmail(false);

        const formData = new FormData(e.currentTarget);
        const submittedEmail = String(formData.get("email") ?? email);
        const submittedPassword = String(formData.get("password") ?? password);
        const submittedConfirmPassword = String(
            formData.get("confirmPassword") ?? confirmPassword,
        );

        const parsed = isRegister
            ? registerSchema.safeParse({
                  email: submittedEmail,
                  password: submittedPassword,
                  confirmPassword: submittedConfirmPassword,
              })
            : loginSchema.safeParse({
                  email: submittedEmail,
                  password: submittedPassword,
              });

        if (!parsed.success) {
            const nextErrors: Record<string, string> = {};
            for (const issue of parsed.error.issues) {
                const key = String(issue.path[0] ?? "");
                if (key && !nextErrors[key]) {
                    nextErrors[key] = issue.message;
                }
            }
            setErrors(nextErrors);
            return;
        }

        setSubmitting(true);
        try {
            if (isRegister) {
                await register(parsed.data.email, parsed.data.password);
            } else {
                await login(parsed.data.email, parsed.data.password);
            }
            router.replace(target);
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.code === "VALIDATION_ERROR") {
                    setErrors(fieldErrors(err));
                } else if (!isRegister && err.status === 401) {
                    setFormError("Incorrect email or password.");
                } else if (isRegister && err.code === "CONFLICT") {
                    setFormError("An account with this email already exists.");
                    setConflictEmail(true);
                } else {
                    setFormError(errorMessage(err));
                }
            } else {
                setFormError(errorMessage(err));
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="mx-auto max-w-md py-10 sm:py-16">
            <div className="mb-6 space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    {isRegister ? "Create an account" : "Welcome back"}
                </h1>
                <p className="text-sm text-muted">
                    {isRegister
                        ? "Sign up to manage your links and view click analytics."
                        : "Log in to manage your shortened links."}
                </p>
            </div>

            <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4 rounded-xl border border-border bg-surface p-6 shadow-xs"
            >
                <div>
                    <label
                        htmlFor="email"
                        className="mb-1 block text-sm font-medium text-foreground"
                    >
                        Email
                    </label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => {
                            setEmail(e.target.value);
                            clearFieldError("email");
                        }}
                        aria-invalid={Boolean(errors.email)}
                        className="w-full rounded-lg border border-input bg-surface px-3.5 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                    />
                    {errors.email && (
                        <p className="mt-1 text-sm text-danger">{errors.email}</p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="password"
                        className="mb-1 block text-sm font-medium text-foreground"
                    >
                        Password
                    </label>
                    <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete={isRegister ? "new-password" : "current-password"}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError("password");
                        }}
                        aria-invalid={Boolean(errors.password)}
                        className="w-full rounded-lg border border-input bg-surface px-3.5 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                    />
                    {errors.password && (
                        <p className="mt-1 text-sm text-danger">{errors.password}</p>
                    )}
                </div>

                {isRegister && (
                    <div>
                        <label
                            htmlFor="confirmPassword"
                            className="mb-1 block text-sm font-medium text-foreground"
                        >
                            Confirm password
                        </label>
                        <input
                            id="confirmPassword"
                            name="confirmPassword"
                            type="password"
                            autoComplete="new-password"
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                clearFieldError("confirmPassword");
                            }}
                            aria-invalid={Boolean(errors.confirmPassword)}
                            className="w-full rounded-lg border border-input bg-surface px-3.5 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                        />
                        {errors.confirmPassword && (
                            <p className="mt-1 text-sm text-danger">
                                {errors.confirmPassword}
                            </p>
                        )}
                    </div>
                )}

                {formError && (
                    <p className="rounded-lg bg-danger-soft px-3.5 py-2 text-sm text-danger">
                        {formError}{" "}
                        {conflictEmail && (
                            <Link
                                href={switchHref}
                                className="font-semibold underline hover:opacity-80"
                            >
                                Log in
                            </Link>
                        )}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
                >
                    {submitting
                        ? isRegister
                            ? "Creating account…"
                            : "Logging in…"
                        : isRegister
                          ? "Sign up"
                          : "Log in"}
                </button>
            </form>

            <p className="mt-4 text-center text-sm text-muted">
                {isRegister ? "Already have an account?" : "No account?"}{" "}
                <Link
                    href={switchHref}
                    className="font-medium text-accent hover:underline"
                >
                    {isRegister ? "Log in" : "Sign up"}
                </Link>
            </p>
        </div>
    );
}
