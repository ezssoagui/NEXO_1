import { Tabs } from "@/components/ui";

/** Questões reúne banco, listas e caderno de erros (10.7) */
export function QuestionsTabs({ active }: { active: "banco" | "listas" | "erros" }) {
  return (
    <Tabs
      active={active}
      items={[
        { key: "banco", label: "Banco de questões", href: "/questoes" },
        { key: "listas", label: "Minhas listas", href: "/questoes/listas" },
        { key: "erros", label: "Caderno de erros", href: "/questoes/caderno-de-erros" },
      ]}
    />
  );
}
