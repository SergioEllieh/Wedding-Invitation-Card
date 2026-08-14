import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Fraunces, Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600"],
});

const script = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-script",
  weight: ["400", "500", "600"],
  style: ["italic", "normal"],
});

const body = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nemer-thouraya.vercel.app"),

  title: "Nemer & Thouraya",
  description: "You are invited to celebrate with us.",

  openGraph: {
    title: "Nemer & Thouraya",
    description: "You are invited to celebrate with us.",
    type: "website",
    siteName: "Nemer & Thouraya",
    images: [
  {
    url: "/wedding-preview.jpg",
    width: 1200,
    height: 630,
    alt: "Nemer & Thouraya Wedding Invitation",
  },
],
  },

  twitter: {
    card: "summary_large_image",
    title: "Nemer & Thouraya",
    description: "You are invited to celebrate with us.",
    images: ["/wedding-preview.jpg"],
  },
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${display.variable} ${script.variable} ${body.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}