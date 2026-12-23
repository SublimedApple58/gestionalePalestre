import type { Metadata, Viewport } from "next";

import { AntdProvider } from "@/components/providers/antd-provider";
import { UiProviders } from "@/components/providers/ui-providers";
import { archivo } from "./fonts";
import "@/styles/index.css";

export const metadata: Metadata = {
  title: "House of Muscle · Gestionale",
  description: "Gestionale palestre role-based con admin, istruttori e iscritti",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-192.png", type: "image/png", sizes: "192x192" }
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }]
  },
  openGraph: {
    title: "House of Muscle · Gestionale",
    description: "Gestionale palestre role-based: admin, istruttori e iscritti in un unico posto.",
    images: [{ url: "/og-image.png", width: 1200, height: 1950, alt: "House of Muscle" }],
    locale: "it_IT",
    type: "website"
  }
};

export const viewport: Viewport = {
  themeColor: "#0a0a0b"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it" className={archivo.variable}>
      <body>
        <AntdProvider>
          <UiProviders>{children}</UiProviders>
        </AntdProvider>
      </body>
    </html>
  );
}
