import type { Metadata } from "next";
import { Inter, Noto_Sans_Bengali, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  variable: "--font-noto-bengali",
  subsets: ["bengali"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KAIROS - Words that stays with you",
  description: "Learn and master vocabulary efficiently",
  applicationName: "KAIROS",
  manifest: "/favicon_io/site.webmanifest",
  appleWebApp: {
    capable: true,
    title: "KAIROS",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon_io/favicon.ico", type: "image/x-icon", sizes: "any" },
      { url: "/favicon_io/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon_io/favicon-16x16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: [{ url: "/favicon_io/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoBengali.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children} </Providers>
      </body>
    </html>
  );
}
