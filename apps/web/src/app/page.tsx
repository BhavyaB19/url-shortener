import { ShortenForm } from "@/components/ShortenForm";

export default function Home() {
    return (
        <section className="mx-auto max-w-2xl py-10 sm:py-16">
            <div className="mb-8 space-y-2">
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    Shorten your links
                </h1>
                <p className="text-base text-muted">
                    Paste a long URL to get a short, shareable link with optional custom aliases and expiry.
                </p>
            </div>

            <ShortenForm />
        </section>
    );
}
