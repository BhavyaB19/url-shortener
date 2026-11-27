"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { api, refreshSession, setAccessToken, setSessionExpiredHandler } from "@/lib/api"
import { AuthResponse, User } from "@/types/api"

type AuthStatus = "loading" | "authenticated" | "anonymous"

interface AuthContextValue {
    user: User | null
    status: AuthStatus
    login: (email: string, password: string) => Promise<void>
    register: (email: string, password: string) => Promise<void>
    logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [status, setStatus] = useState<AuthStatus>("loading")

    // Restore session on mount by trying to refresh the access token
    useEffect(() => {
        refreshSession().then((session) => {
            if (session) {
                setUser(session.user)
                setStatus("authenticated")
            } else {
                setStatus("anonymous")
            }
        })
    }, [])

    // Register the session-expired callback so the api client can log us out
    // when a token refresh fails mid-session
    useEffect(() => {
        setSessionExpiredHandler(() => {
            setAccessToken(null)
            setUser(null)
            setStatus("anonymous")
        })
        return () => setSessionExpiredHandler(null)
    }, [])

    const login = async (email: string, password: string) => {
        const res = await api<AuthResponse>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
        })
        setAccessToken(res.accessToken)
        setUser(res.user)
        setStatus("authenticated")
    }

    const register = async (email: string, password: string) => {
        const res = await api<AuthResponse>("/api/auth/register", {
            method: "POST",
            body: JSON.stringify({ email, password }),
        })
        setAccessToken(res.accessToken)
        setUser(res.user)
        setStatus("authenticated")
    }

    const logout = async () => {
        try {
            await api("/api/auth/logout", { method: "POST" })
        } finally {
            setAccessToken(null)
            setUser(null)
            setStatus("anonymous")
        }
    }

    return (
        <AuthContext.Provider value={{ user, status, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const ctx = useContext(AuthContext)
    if (!ctx) {
        throw new Error("useAuth must be used inside <AuthProvider>")
    }
    return ctx
}
