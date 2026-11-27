"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/context/AuthContext"
import { useState } from "react"

export function Navbar() {
    const { user, status, logout } = useAuth()
    const pathname = usePathname()
    const router = useRouter()
    const [mobileOpen, setMobileOpen] = useState(false)
    const [loggingOut, setLoggingOut] = useState(false)

    const handleLogout = async () => {
        setLoggingOut(true)
        try {
            await logout()
            router.push("/")
        } finally {
            setLoggingOut(false)
        }
    }

    const navLink = (href: string, label: string) => {
        const active = pathname === href || pathname.startsWith(href + "/")
        return (
            <Link
                href={href}
                className={`text-sm font-medium transition-colors hover:text-accent ${
                    active ? "text-accent" : "text-muted"
                }`}
                onClick={() => setMobileOpen(false)}
            >
                {label}
            </Link>
        )
    }

    return (
        <header className="sticky top-0 z-40 border-b border-border bg-surface/80 backdrop-blur supports-[backdrop-filter]:bg-surface/60">
            <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
                {/* Logo */}
                <Link href="/" className="text-lg font-bold tracking-tight text-foreground">
                    URL Shortener
                </Link>

                {/* Desktop nav */}
                <div className="hidden items-center gap-6 sm:flex">
                    {status === "loading" ? (
                        /* Skeleton placeholder to avoid flash */
                        <div className="h-4 w-32 animate-pulse rounded bg-border" />
                    ) : status === "authenticated" ? (
                        <>
                            {navLink("/dashboard", "Dashboard")}
                            <span className="text-sm text-muted">{user?.email}</span>
                            <button
                                onClick={handleLogout}
                                disabled={loggingOut}
                                className="text-sm font-medium text-muted transition-colors hover:text-danger disabled:opacity-50"
                            >
                                {loggingOut ? "Logging out…" : "Log out"}
                            </button>
                        </>
                    ) : (
                        <>
                            {navLink("/login", "Log in")}
                            <Link
                                href="/register"
                                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
                            >
                                Sign up
                            </Link>
                        </>
                    )}
                </div>

                {/* Mobile hamburger */}
                <button
                    className="inline-flex items-center justify-center rounded-md p-2 text-muted hover:text-foreground sm:hidden"
                    onClick={() => setMobileOpen(!mobileOpen)}
                    aria-label="Toggle menu"
                    aria-expanded={mobileOpen}
                >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        {mobileOpen ? (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                        )}
                    </svg>
                </button>
            </nav>

            {/* Mobile menu */}
            {mobileOpen && (
                <div className="border-t border-border px-4 pb-4 pt-2 sm:hidden">
                    <div className="flex flex-col gap-3">
                        {status === "authenticated" ? (
                            <>
                                {navLink("/dashboard", "Dashboard")}
                                <span className="text-sm text-muted">{user?.email}</span>
                                <button
                                    onClick={handleLogout}
                                    disabled={loggingOut}
                                    className="text-left text-sm font-medium text-muted transition-colors hover:text-danger disabled:opacity-50"
                                >
                                    {loggingOut ? "Logging out…" : "Log out"}
                                </button>
                            </>
                        ) : status === "anonymous" ? (
                            <>
                                {navLink("/login", "Log in")}
                                {navLink("/register", "Sign up")}
                            </>
                        ) : null}
                    </div>
                </div>
            )}
        </header>
    )
}
