import { Tabs } from "@/components/ui";

export function EssayTabs({ active }: { active: "inicio" | "competencias" | "exercicios" | "repertorios" }) {
  return (
    <Tabs
      active={active}
      items={[
        { key: "inicio", label: "Redações", href: "/redacao" },
        { key: "competencias", label: "Competências", href: "/redacao/competencias" },
        { key: "exercicios", label: "Exercícios", href: "/redacao/exercicios" },
        { key: "repertorios", label: "Repertórios", href: "/redacao/repertorios" },
      ]}
    />
  );
}
