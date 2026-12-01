import type { Metadata, Viewport } from "next";
import { Epilogue, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const epilogue = Epilogue({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-epilogue", display: "swap" });

export const metadata: Metadata = {
  title: { default: "NEXO — preparação adaptativa para o ENEM", template: "%s · NEXO" },
  description: "Plataforma de preparação adaptativa exclusivamente para o ENEM: rota individual de aprendizagem, questões oficiais, explicações ativas, revisões e redação.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#395950" };

/** aplica tema salvo (claro/escuro/automático) antes da pintura para evitar flash (10.4) */
const themeScript = `(function(){try{var p=localStorage.getItem('nexo-theme')||'auto';var d=p==='escuro'||(p==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.dataset.themePref=p;}catch(e){document.documentElement.dataset.theme='light';}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${inter.variable} ${epilogue.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
