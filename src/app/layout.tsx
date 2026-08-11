import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Our Wedding",
  description: "You are invited to celebrate with us.",
};

// The real <html lang/dir> is set in app/[locale]/layout.tsx. This root
// layout only exists because Next requires one file that renders <html>;
// route groups can't fully replace it while keeping a locale-less root.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
