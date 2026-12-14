import "@fontsource/inter/latin-400.css";
import "@fontsource/space-grotesk/latin-600.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "./globals.css";
import type { ReactNode } from "react";
export const metadata = {
  icons: { apple: "/app-icon/192" },
  appleWebApp: { capable: true, title: "Orbit" },
  title: "Orbit • Keep your squad in orbit",
  description: "Your personal launchpad for Orbit.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
