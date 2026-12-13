import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Marka — A clearer way to mark",
  description:
    "A teacher-led examination review studio. Bring together scanned answers, clear rubrics, thoughtful feedback and final teacher approval.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
