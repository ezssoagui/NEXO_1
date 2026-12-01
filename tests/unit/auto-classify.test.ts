import { describe, expect, it } from "vitest";
import { buildClassifier, type NodeLite } from "@/modules/questions/auto-classify";

const N = (skillId: string, disciplineSlug: string, name: string, topicName: string, areaCode: string, relevance = "alta"): NodeLite => ({ skillId, slug: skillId, name, topicName, disciplineSlug, areaCode, relevance });
const nodes: NodeLite[] = [
  N("mt-pct", "matematica", "Porcentagem", "Porcentagem", "MT"),
  N("mt-prob", "matematica", "Probabilidade", "Análise Combinatória e Probabilidade", "MT"),
  N("mt-razao", "matematica", "Razões e proporções", "Matemática Básica", "MT"),
  N("fi-ele", "fisica", "Eletrodinâmica I - Corrente, potência, resistores e lâmpadas", "Eletricidade", "CN"),
  N("bi-eco", "biologia", "Conceitos da Ecologia", "Ecologia", "CN"),
  N("bi-cad", "biologia", "Matéria e Energia nos Ecossistemas", "Ecologia", "CN"),
  N("qu-ph", "quimica", "pH", "Química Inorgânica", "CN"),
  N("lc-int", "lingua-portuguesa", "Prática de interpretação de textos", "Interpretação de Textos", "LC"),
  N("lc-lem", "lingua-estrangeira", "Vocabulário e tema do texto", "Compreensão em LEM", "LC", "media"),
  N("ch-cid", "sociologia", "Cidadania", "Sociologia", "CH"),
];
const classify = buildClassifier(nodes);

describe("classificação automática determinística (acervo provisório)", () => {
  it("identifica disciplina e subtópico por termos típicos", () => {
    expect(classify({ areaCode: "MT", language: null, text: "A probabilidade de ser sorteado um número par é" })?.skillId).toBe("mt-prob");
    expect(classify({ areaCode: "CN", language: null, text: "O chuveiro de 5 500 W tem corrente elétrica e resistência" })?.skillId).toBe("fi-ele");
    expect(classify({ areaCode: "CN", language: null, text: "Na cadeia alimentar, o consumidor secundário e o decompositor" })?.skillId).toBe("bi-cad");
    expect(classify({ areaCode: "CN", language: null, text: "A acidez da chuva, com pH baixo" })?.skillId).toBe("qu-ph");
  });
  it("questão de língua estrangeira vai para LEM", () => {
    expect(classify({ areaCode: "LC", language: "ingles", text: "The text" })?.skillId).toBe("lc-lem");
  });
  it("sem sinal claro usa o padrão da área com confiança baixa", () => {
    const r = classify({ areaCode: "LC", language: null, text: "zzzz qqqq" });
    expect(r?.skillId).toBe("lc-int");
    expect(r?.confidence).toBe("baixa");
  });
  it("é determinística", () => {
    const t = { areaCode: "MT", language: null, text: "desconto de 20% e aumento percentual" };
    expect(classify(t)).toEqual(classify(t));
  });
});
