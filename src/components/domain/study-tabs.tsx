import { Tabs } from "@/components/ui";

/** Estudar: acesso por currículo e por abas Conteúdos, Flashcards, Revisões e Materiais (10.7) */
export function StudyTabs({ active }: { active: "conteudos" | "flashcards" | "revisoes" | "materiais" }) {
  return (
    <Tabs
      active={active}
      items={[
        { key: "conteudos", label: "Conteúdos", href: "/estudar" },
        { key: "flashcards", label: "Flashcards", href: "/estudar/flashcards" },
        { key: "revisoes", label: "Revisões", href: "/estudar/revisoes" },
        { key: "materiais", label: "Materiais", href: "/estudar/materiais" },
      ]}
    />
  );
}
