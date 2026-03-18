import type { Metadata } from "next";
import "./globals.css";
import "../../node_modules/frappe-gantt/dist/frappe-gantt.css";
import "@xyflow/react/dist/style.css";
import { AppProviders } from "@/components/providers/app-providers";

export const metadata: Metadata = {
  title: "Pulse Projects",
  description: "Sistema SaaS de gestao de projetos com Supabase, dashboard e boards Kanban.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html data-theme="dark" lang="pt-BR">
      <body className="antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
