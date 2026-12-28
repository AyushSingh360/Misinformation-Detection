import type React from "react"
import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"

const figtree = localFont({
  src: "./fonts/figtree-latin.woff2",
  variable: "--font-figtree",
  weight: "300 900",
  display: "swap",
})

export const metadata: Metadata = {
  title: "TruthGuard — Check a story before you share it",
  description:
    "Paste a news article, post or claim to get a credibility score, claim checks and source reliability signals.",
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ea" },
    { media: "(prefers-color-scheme: dark)", color: "#14161d" },
  ],
}

const themeScript = `(function(){try{var t=localStorage.getItem("ui-theme");if(t==="dark"||t==="light"){document.documentElement.classList.add(t)}else{document.documentElement.classList.add("light")}}catch(e){document.documentElement.classList.add("light")}})();`

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={figtree.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">
        <ThemeProvider defaultTheme="light">{children}</ThemeProvider>
      </body>
    </html>
  )
}
