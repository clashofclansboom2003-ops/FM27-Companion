import type { Metadata } from "next";
import LoginForm from "@/components/auth/login-form";
import SiteFooter from "@/components/layout/site-footer";
import SiteHeader from "@/components/layout/site-header";
import { safeNextPath } from "@/lib/authentication/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in | FM27 Space",
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next, error } = await searchParams;

  return (
    <div className="page login">
      <SiteHeader showSignOut={false} />

      <main className="page__main">
        <section className="welcome">
          <p className="eyebrow">Player database</p>
          <h1>
            Find a player.
            <br />
            <em>See every rating.</em>
          </h1>
        </section>
        <LoginForm
          next={safeNextPath(next)}
          initialError={
            error ? "Sign-in didn't finish. Please try again." : undefined
          }
        />
      </main>

      <SiteFooter />
    </div>
  );
}
