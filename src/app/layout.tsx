import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "StudentHub — PIET Jaipur",
    template: "%s | StudentHub PIET",
  },
  description:
    "Academic workspace for Poornima Institute of Engineering & Technology (PIET), Jaipur — B.Tech 2nd Year CS & CS(R).",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1b2e52",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}
