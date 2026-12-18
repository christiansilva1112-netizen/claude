import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ServiceWorkerRegistrar from "@/components/ServiceWorkerRegistrar";
import { VALOR_CONTA, VALOR_INDICACAO, brl } from "@/lib/commission";

export const viewport = {
  themeColor: "#06b6d4",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Esmeris Milhas | Programa de Afiliados",
  description: `Faça seu cadastro na Esmeris Milhas e ganhe ${brl(VALOR_CONTA)} no Pix após a validação. Indique amigos e ganhe ${brl(VALOR_INDICACAO)} por indicação aprovada!`,
  metadataBase: new URL("https://app.esmerismilhas.com.br"),
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Esmeris Milhas",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/icon-152x152.png", sizes: "152x152", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
  },
  openGraph: {
    title: "Esmeris Milhas | Programa de Afiliados",
    description: `Faça seu cadastro na Esmeris Milhas e ganhe ${brl(VALOR_CONTA)} no Pix após a validação. Indique amigos e ganhe ${brl(VALOR_INDICACAO)} por indicação aprovada!`,
    url: "https://app.esmerismilhas.com.br",
    siteName: "Esmeris Milhas",
    images: [
      {
        url: "/esmeris_milhas_og.png",
        width: 1200,
        height: 630,
        alt: "Esmeris Milhas",
      },
    ],
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Esmeris Milhas | Programa de Afiliados",
    description: `Faça seu cadastro na Esmeris Milhas e ganhe ${brl(VALOR_CONTA)} no Pix após a validação. Indique amigos e ganhe ${brl(VALOR_INDICACAO)} por indicação aprovada!`,
    images: ["/esmeris_milhas_og.png"],
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
