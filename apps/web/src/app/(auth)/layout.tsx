"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/context/AuthContext"
import { PageSpinner } from "@/components/PageSpinner"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    const { status } = useAuth()
    const router = useRouter()

    useEffect(() => {
        if (status === "authenticated") {
            router.replace("/dashboard")
        }
    }, [status, router])

    // Show spinner while checking auth, or while redirecting an authenticated user
    if (status !== "anonymous") return <PageSpinner />
    return children
}
