import React from "react"
import type { Metadata, Viewport } from "next"
import { Roboto_Slab, Outfit } from "next/font/google"

import "./globals.css"
import { Providers } from "./providers"

const _robotoSlab = Roboto_Slab({
  subsets: ["latin"],
  variable: "--font-roboto-slab",
  display: "swap",
})

const _outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
})

export const metadata: Metadata = {
  title: "LEIA Workbench",
  description: "Plataforma de treinamento conversacional com IA",
}

export const viewport: Viewport = {
  themeColor: "#fcfcfc",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${_robotoSlab.variable} ${_outfit.variable}`}
    >
      <body className="font-sans antialiased overflow-hidden">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
