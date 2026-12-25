import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const figtree = localFont({
  src: "./figtree.woff2",
  variable: "--font-body",
  weight: "300 900",
});

const display = localFont({
  src: "./display.woff2",
  variable: "--font-display",
  weight: "800",
  style: "italic",
});

export const metadata: Metadata = {
  title: "Player Database | FM27 Space",
  description: "Search Football Manager player profiles, abilities and hidden attributes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09101a",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${figtree.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
