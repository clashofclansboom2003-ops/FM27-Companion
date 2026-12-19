import Link from "next/link";

type ToolPlaceholderProps = {
  title: string;
  description: string;
};

export default function ToolPlaceholder({
  title,
  description,
}: ToolPlaceholderProps) {
  return (
    <main className="placeholder-page">
      <header className="site-header">
        <Link className="site-brand" href="/" aria-label="FM27 Space home">
          <span className="brand-mark brand-mark--small" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>FM27 <strong>Space</strong></span>
        </Link>
        <Link className="back-link" href="/">← Back to home</Link>
      </header>

      <section className="placeholder-content">
        <p className="eyebrow">FM27 SPACE / YOUR TOOLS</p>
        <h1>{title}</h1>
        <p className="placeholder-description">{description}</p>
        <div className="placeholder-panel">
          <span className="placeholder-panel__dot" />
          <div>
            <h2>This section is taking shape.</h2>
            <p>We’ll build this tool here next. Your other sections are just a click away from the home page.</p>
          </div>
        </div>
        <Link className="primary-link" href="/">Return to home <span aria-hidden="true">↗</span></Link>
      </section>

      <footer className="site-footer">
        <span>FM27 SPACE</span>
        <span>BUILT FOR THE LONG GAME</span>
      </footer>
    </main>
  );
}
