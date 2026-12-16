import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { headInitScript } from "@/components/shell/themeInit";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  title: "TeamHub",
  description: "Tasks, plans and progress for the dev team.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={manrope.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: headInitScript }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
