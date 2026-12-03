"use client"

import { Suspense, useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/context/AuthContext"
import { PageSpinner } from "@/components/PageSpinner"

function DashboardGuard({ children }: { children: React.ReactNode }) {
    const { status } = useAuth()
    const router = useRouter()
    const pathname = usePathname()

    useEffect(() => {
        if (status === "anonymous") {
            router.replace(`/login?next=${encodeURIComponent(pathname)}`)
        }
    }, [status, pathname, router])

    // Render nothing protected until we know who the user is
    if (status !== "authenticated") return <PageSpinner />
    return children
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <Suspense fallback={<PageSpinner />}>
            <DashboardGuard>{children}</DashboardGuard>
        </Suspense>
    )
}
