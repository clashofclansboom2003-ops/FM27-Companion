export default function HomePage() {
  return (
    <main className="landing">
      <div className="landing__content">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <p className="eyebrow">YOUR FOOTBALL MANAGER COMPANION</p>
        <h1>
          FM27 <span>Space</span>
        </h1>
        <p className="intro">
          Your save. Your squad. Your next move.
        </p>

        <div className="status">
          <span className="status__dot" />
          <span>Something good is taking shape.</span>
        </div>
      </div>

      <footer className="landing__footer">
        BUILT FOR THE LONG GAME
      </footer>
    </main>
  );
}
