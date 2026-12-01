import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

export const metadata: Metadata = {
  title: "Binary Brew",
};

// The logo's monospace (docs/04 §4.3), bundled so it loads from the app
// itself on the shop LAN. Variable weight 300–700, upright and italic.
const robotoMono = localFont({
  src: [
    { path: "./fonts/roboto-mono-latin.woff2", style: "normal" },
    { path: "./fonts/roboto-mono-latin-italic.woff2", style: "italic" },
  ],
  weight: "300 700",
  variable: "--font-roboto-mono",
  display: "swap",
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`h-full antialiased ${robotoMono.variable}`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
