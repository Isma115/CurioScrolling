import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Curi — pequeñas cosas, bien guardadas",
  description:
    "Un lector continuo para guardar historias, imágenes, vídeos y sonidos sin perder el hilo.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
