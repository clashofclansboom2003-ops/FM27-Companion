import Link from "next/link";

type SiteHeaderProps = {
  /** Show an "All tools" link back to the home screen (used on section pages). */
  showBack?: boolean;
  /** Show the Sign out button. Turned off on the sign-in page itself. */
  showSignOut?: boolean;
};

export default function SiteHeader({
  showBack = false,
  showSignOut = true,
}: SiteHeaderProps) {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="FM27 Space home">
        {/* The centre circle and halfway line, with the kick-off spot in magenta */}
        <svg
          className="brand__mark"
          viewBox="0 0 32 32"
          width="32"
          height="32"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.6" />
          <path d="M16 2v28" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="16" cy="16" r="3.2" fill="var(--magenta-bright)" />
        </svg>
        <span className="brand__name">FM27 Space</span>
      </Link>

      <div className="header-actions">
        {showBack ? (
          <Link className="header-link" href="/">
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />
            </svg>
            All tools
          </Link>
        ) : (
          <span className="header-note">Football Manager 2027 Touch</span>
        )}

        {showSignOut ? (
          <form action="/auth/signout" method="post">
            <button className="signout" type="submit" aria-label="Sign out">
              {/* A door with an arrow leaving it */}
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M9.5 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h3" />
                <path d="M14 8l4 4-4 4" />
                <path d="M18 12H9.5" />
              </svg>
              <span className="signout__label">Sign out</span>
            </button>
          </form>
        ) : null}
      </div>
    </header>
  );
}
