"use client"

import { Suspense } from "react"
import { AuthProvider } from "@/context/AuthContext"
import { Navbar } from "@/components/Navbar"

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <AuthProvider>
            <Suspense fallback={<div className="h-14 border-b border-border bg-surface/80" />}>
                <Navbar />
            </Suspense>
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
                {children}
            </main>
        </AuthProvider>
    )
}
