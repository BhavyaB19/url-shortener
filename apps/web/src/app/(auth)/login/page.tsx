import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { PageSpinner } from "@/components/PageSpinner";

export default function LoginPage() {
    return (
        <Suspense fallback={<PageSpinner />}>
            <AuthForm mode="login" />
        </Suspense>
    );
}
