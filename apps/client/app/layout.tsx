import "@repo/ui/styles.css";
import "./globals.css";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AuthGate } from "../components/AuthGate";

export const metadata: Metadata = {
  title: "Hotel Bill Studio",
  description:
    "Premium guest billing with personalization and IEP-led experiences.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${GeistSans.className} antialiased`}>
        <AuthGate title="Hotel POS Terminal">{children}</AuthGate>
      </body>
    </html>
  );
}
