"use client"

import { AuthProvider } from "@/context/AuthContext"
import { Navbar } from "@/components/Navbar"

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <AuthProvider>
            <Navbar />
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
                {children}
            </main>
        </AuthProvider>
    )
}
