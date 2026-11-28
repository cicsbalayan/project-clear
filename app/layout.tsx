import type { Metadata, Viewport } from "next"
import { Saira } from "next/font/google"

import "./globals.css"

const saira = Saira({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-saira",
})

export const metadata: Metadata = {
  title: {
    default: "Project C.L.E.A.R · CICS Balayan",
    template: "%s · Project C.L.E.A.R",
  },
  description:
    "Every peso the CICS Student Council of BatStateU Balayan collects and spends, recorded by date and open to everyone.",
  icons: { icon: "/cics-logo.png" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0f24" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${saira.variable} antialiased`}>
      <body className="min-h-svh">{children}</body>
    </html>
  )
}
