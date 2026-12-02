import "@repo/ui/styles.css";
import "./globals.css";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AuthGate } from "../components/AuthGate";

export const metadata: Metadata = {
  title: "Hotel Bill Admin",
  description: "Admin console for personalization and IEP billing control.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${GeistSans.className} antialiased`}>
        <AuthGate title="Hotel Admin Console">{children}</AuthGate>
      </body>
    </html>
  );
}
