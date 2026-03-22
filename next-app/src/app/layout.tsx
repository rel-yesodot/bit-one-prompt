import type { Metadata } from "next";
import RecoilProvider from "@/providers/RecoilProvider";
import "./globals.scss";

export const metadata: Metadata = {
  title: "Apollo1 — Money Transfer",
  description: "Local money transfer system — Bit Clone",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <RecoilProvider>{children}</RecoilProvider>
      </body>
    </html>
  );
}
