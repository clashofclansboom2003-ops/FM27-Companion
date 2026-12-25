"use client";
export default function ErrorPage({reset}: {reset: () => void}) {
  return <main className="page__main" role="alert"><p>Couldn’t load this page.</p>
    <button className="button" onClick={reset}>Try again</button></main>;
}
