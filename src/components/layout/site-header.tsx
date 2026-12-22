import Link from "next/link";

type SiteHeaderProps = {
  /** Show an "All tools" link back to the home screen (used on section pages). */
  showBack?: boolean;
  /** Show the Sign out button. Turned off on the sign-in page itself. */
  showSignOut?: boolean;
  activeAppTab?: "squad" | "targets" | "database" | "import";
};

export default function SiteHeader({
  showBack = false,
  showSignOut = true,
  activeAppTab,
}: SiteHeaderProps) {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="FM27 Space home">
        <svg
          width="35"
          height="40"
          viewBox="0 0 36 40"
          fill="none"
          aria-hidden="true"
        >
          <path fill="#9879ff" d="M1 2h34v15q0 13-17 22Q1 30 1 17Z" />
          <path fill="#101429" d="M5 6h26v11q0 11-13 17Q5 28 5 17Z" />
          <path
            fill="white"
            d="M9 10h18l-2 4H15l-1 3h9l-2 4h-8l-2 5-3-4 3-8H9Z"
          />
          <path fill="#54edb1" d="M18 23h6l-6 7-2-2Z" />
        </svg>
        <span className="brand__name">
          FM27 <b>Space</b>
        </span>
      </Link>

      {showSignOut && <nav className="app-nav" aria-label="Player tools">
        <Link href="/squad/viewer" aria-current={activeAppTab === "squad" ? "page" : undefined}>Squad Viewer</Link>
        <Link href="/squad/viewer?tab=targets" aria-current={activeAppTab === "targets" ? "page" : undefined}>Transfer Targets</Link>
        <Link href="/database" aria-current={activeAppTab === "database" ? "page" : undefined}>Player Database</Link>
        <Link href="/import" aria-current={activeAppTab === "import" ? "page" : undefined}>Import</Link>
      </nav>}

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
