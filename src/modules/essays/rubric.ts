/**
 * Rubrica oficial das cinco competências — "A redação do Enem 2026: Cartilha do(a) Participante" (Inep).
 * Fonte de precedência para o corretor (6.1, 6.3). Descritores de nível transcritos dos quadros oficiais;
 * nota estimada pela IA é de UM avaliador (passos de 40); a nota oficial é média de dois avaliadores
 * (passos de 20) e só serve ao benchmark (síntese FONTES_PRIVADAS).
 */
export const RUBRIC_SOURCE = {
  title: "A redação do Enem 2026 — Cartilha do(a) Participante",
  publisher: "Inep/MEC",
  file: "referencias/inep/cartilha_redacao_enem_2026.pdf",
  rightsStatus: "documento_publico_oficial",
  version: "cartilha-2026",
} as const;

export type CompetencyDef = { n: 1 | 2 | 3 | 4 | 5; short: string; title: string; focus: string[]; levels: Record<0 | 40 | 80 | 120 | 160 | 200, string> };

export const COMPETENCIES: CompetencyDef[] = [
  {
    n: 1,
    short: "Norma padrão",
    title: "Demonstrar domínio da modalidade escrita formal da língua portuguesa",
    focus: ["convenções da escrita", "gramática", "escolha de registro", "escolha vocabular", "estrutura sintática"],
    levels: {
      200: "Excelente domínio da modalidade escrita formal e de escolha de registro; desvios aceitos somente como excepcionalidade e sem reincidência.",
      160: "Bom domínio da modalidade escrita formal e de escolha de registro, com poucos desvios gramaticais e de convenções da escrita.",
      120: "Domínio mediano da modalidade escrita formal e de escolha de registro, com alguns desvios gramaticais e de convenções da escrita.",
      80: "Domínio insuficiente da modalidade escrita formal, com muitos desvios gramaticais, de escolha de registro e de convenções da escrita.",
      40: "Domínio precário da modalidade escrita formal, de forma sistemática, com diversificados e frequentes desvios.",
      0: "Desconhecimento da modalidade escrita formal da língua portuguesa.",
    },
  },
  {
    n: 2,
    short: "Tema e repertório",
    title: "Compreender a proposta e aplicar conceitos das várias áreas para desenvolver o tema nos limites estruturais do texto dissertativo-argumentativo em prosa",
    focus: ["abordagem completa do tema", "repertório sociocultural produtivo", "estrutura dissertativo-argumentativa (proposição, argumentação, conclusão)"],
    levels: {
      200: "Desenvolve o tema por meio de argumentação consistente, a partir de repertório sociocultural produtivo, e apresenta excelente domínio do texto dissertativo-argumentativo.",
      160: "Desenvolve o tema por meio de argumentação consistente e apresenta bom domínio do texto dissertativo-argumentativo, com proposição, argumentação e conclusão.",
      120: "Desenvolve o tema por meio de argumentação previsível e apresenta domínio mediano do texto dissertativo-argumentativo, com proposição, argumentação e conclusão.",
      80: "Desenvolve o tema recorrendo à cópia de trechos dos textos motivadores ou apresenta domínio insuficiente do texto dissertativo-argumentativo, sem atender à estrutura com proposição, argumentação e conclusão.",
      40: "Apresenta o assunto, tangenciando o tema, ou demonstra domínio precário do texto dissertativo-argumentativo, com traços constantes de outros tipos textuais.",
      0: "Fuga ao tema/não atendimento à estrutura dissertativo-argumentativa: a redação recebe nota 0 e é anulada.",
    },
  },
  {
    n: 3,
    short: "Argumentação",
    title: "Selecionar, relacionar, organizar e interpretar informações, fatos, opiniões e argumentos em defesa de um ponto de vista",
    focus: ["projeto de texto", "seleção e organização de argumentos", "autoria", "coerência"],
    levels: {
      200: "Apresenta informações, fatos e opiniões relacionados ao tema, de forma consistente e organizada, configurando autoria, em defesa de um ponto de vista.",
      160: "Apresenta informações, fatos e opiniões relacionados ao tema, de forma organizada, com indícios de autoria, em defesa de um ponto de vista.",
      120: "Apresenta informações, fatos e opiniões relacionados ao tema, limitados aos argumentos dos textos motivadores e pouco organizados, em defesa de um ponto de vista.",
      80: "Apresenta informações, fatos e opiniões relacionados ao tema, mas desorganizados ou contraditórios e limitados aos argumentos dos textos motivadores, em defesa de um ponto de vista.",
      40: "Apresenta informações, fatos e opiniões pouco relacionados ao tema ou incoerentes e sem defesa de um ponto de vista.",
      0: "Apresenta informações, fatos e opiniões não relacionados ao tema e sem defesa de um ponto de vista.",
    },
  },
  {
    n: 4,
    short: "Coesão",
    title: "Demonstrar conhecimento dos mecanismos linguísticos necessários para a construção da argumentação",
    focus: ["articulação entre partes do texto", "conectivos e referenciação", "estruturação de parágrafos e períodos"],
    levels: {
      200: "Articula bem as partes do texto e apresenta repertório diversificado de recursos coesivos.",
      160: "Articula as partes do texto, com poucas inadequações, e apresenta repertório diversificado de recursos coesivos.",
      120: "Articula as partes do texto, de forma mediana, com inadequações, e apresenta repertório pouco diversificado de recursos coesivos.",
      80: "Articula as partes do texto, de forma insuficiente, com muitas inadequações, e apresenta repertório limitado de recursos coesivos.",
      40: "Articula as partes do texto de forma precária.",
      0: "Não articula as informações.",
    },
  },
  {
    n: 5,
    short: "Proposta de intervenção",
    title: "Elaborar proposta de intervenção para o problema abordado, respeitando os direitos humanos",
    focus: ["agente", "ação", "modo/meio", "efeito/finalidade", "detalhamento", "articulação com a discussão", "respeito aos direitos humanos"],
    levels: {
      200: "Elabora muito bem proposta de intervenção, detalhada, relacionada ao tema e articulada à discussão desenvolvida no texto.",
      160: "Elabora bem proposta de intervenção relacionada ao tema e articulada à discussão desenvolvida no texto.",
      120: "Elabora, de forma mediana, proposta de intervenção relacionada ao tema e articulada à discussão desenvolvida no texto.",
      80: "Elabora, de forma insuficiente, proposta de intervenção relacionada ao tema, ou não articulada com a discussão desenvolvida no texto.",
      40: "Apresenta proposta de intervenção vaga, precária ou relacionada apenas ao assunto.",
      0: "Não apresenta proposta de intervenção ou apresenta proposta não relacionada ao tema ou ao assunto; propostas que desrespeitam direitos humanos recebem 0 nesta competência.",
    },
  },
];

/** Situações de nota zero na redação (Cartilha 2026, p. 7–8) */
export const ZERO_REASONS = {
  fuga_tema: "Fuga total ao tema",
  tipo_textual: "Não obediência ao tipo dissertativo-argumentativo",
  em_branco: "Ausência de texto escrito (em branco)",
  texto_insuficiente: "Extensão de até 7 linhas (texto insuficiente)",
  anulada_improperio: "Impropérios ou formas propositais de anulação",
  parte_desconectada: "Parte deliberadamente desconectada do tema proposto",
  identificacao: "Identificação do participante fora do espaço destinado",
  lingua_estrangeira: "Texto predominantemente em língua estrangeira",
} as const;
export type ZeroReason = keyof typeof ZERO_REASONS;

/** Critério de discrepância do Inep — usado no benchmark IA × humano (ADR-019): >100 no total ou >80 numa competência */
export const DISCREPANCY = { total: 100, competency: 80 } as const;

export const HUMAN_RIGHTS_PRINCIPLES = [
  "dignidade humana", "igualdade de direitos", "reconhecimento e valorização das diferenças e diversidades",
  "laicidade do Estado", "democracia na educação", "transversalidade, vivência e globalidade", "sustentabilidade socioambiental",
];
