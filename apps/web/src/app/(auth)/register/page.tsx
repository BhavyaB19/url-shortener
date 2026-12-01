import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { PageSpinner } from "@/components/PageSpinner";

export default function RegisterPage() {
    return (
        <Suspense fallback={<PageSpinner />}>
            <AuthForm mode="register" />
        </Suspense>
    );
}
