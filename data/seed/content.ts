/**
 * Acervo inicial de desenvolvimento, escrito pela equipe NEXO (rights_status = "proprio").
 * Amostra para validar fluxos; o acervo completo é produzido em lote e validado (12.5, 14.2).
 * Temas oficiais: apenas títulos e anos (fato público); textos motivadores oficiais só com autorização.
 */
export type SeedLesson = { subtopic: string; kind: "aula" | "microaula" | "resumo" | "exemplo_resolvido" | "visual"; title: string; minutes: number; tier: "gratuito" | "completo"; body: string };

export const SEED_LESSONS: SeedLesson[] = [
  {
    subtopic: "matematica::Razões e proporções", kind: "aula", title: "Razões e proporções: a base da Matemática do ENEM", minutes: 14, tier: "gratuito",
    body: `## O que é uma razão
Uma **razão** compara duas grandezas por divisão: \`a : b\` ou \`a/b\`. Ela responde "quanto de A existe para cada unidade de B".

- 3 xícaras de farinha para 2 de leite → razão **3/2**.
- 120 km em 2 h → razão **60 km/h** (velocidade média).

> A razão só faz sentido com unidades coerentes. Antes de dividir, converta.

## Proporção
Uma **proporção** é a igualdade entre duas razões: \`a/b = c/d\`. A propriedade fundamental diz que o produto dos meios é igual ao produto dos extremos: \`a · d = b · c\`.

## Grandezas diretamente proporcionais
Quando uma dobra, a outra também dobra. A **razão** entre elas é constante.

| Farinha (xícaras) | Leite (xícaras) |
|---|---|
| 3 | 2 |
| 6 | 4 |
| 9 | 6 |

## Grandezas inversamente proporcionais
Quando uma dobra, a outra cai pela metade. O **produto** entre elas é constante: mais pessoas trabalhando → menos dias de obra.

## Como o ENEM cobra
O tema aparece em escalas, receitas, misturas, consumo de energia, velocidade e porcentagem. O desafio raramente é a conta: é **identificar se a relação é direta ou inversa** e manter as unidades.

### Roteiro de resolução
1. Liste as grandezas e suas unidades.
2. Pergunte: se uma aumenta, a outra aumenta ou diminui?
3. Direta → iguale razões. Inversa → iguale produtos.
4. Confira se o resultado é razoável.`,
  },
  {
    subtopic: "matematica::Razões e proporções", kind: "microaula", title: "Direta ou inversa? Teste rápido de 3 perguntas", minutes: 6, tier: "gratuito",
    body: `## O teste
Diante de duas grandezas, faça três perguntas:

1. **Se uma dobra, o que acontece com a outra?** Dobra → direta. Cai à metade → inversa.
2. **O que é constante?** A razão (direta) ou o produto (inversa).
3. **Existe uma parte fixa?** Se sim, a relação NÃO é proporcional (ex.: tarifa fixa + valor por km é função afim).

## Exemplos
- Velocidade × tempo para percorrer a mesma distância → **inversa**.
- Quantidade comprada × valor pago (preço unitário fixo) → **direta**.
- Valor da conta de luz × consumo, com taxa mínima → **não proporcional**.`,
  },
  {
    subtopic: "matematica::Regra de três", kind: "exemplo_resolvido", title: "Regra de três simples e composta, passo a passo", minutes: 9, tier: "completo",
    body: `## Exemplo 1 — simples e inversa
6 voluntários pintam uma escola em 10 dias. Quanto tempo levam 4 voluntários?

- Menos pessoas → mais dias: **inversa**.
- Produto constante: 6 · 10 = 4 · x ⇒ **x = 15 dias**.

## Exemplo 2 — composta
5 máquinas produzem 400 peças em 8 h. Quantas peças 3 máquinas produzem em 10 h?

| Máquinas | Horas | Peças |
|---|---|---|
| 5 | 8 | 400 |
| 3 | 10 | x |

Peças são diretamente proporcionais a máquinas e a horas:
x = 400 · (3/5) · (10/8) = **300 peças**.

> Na composta, analise cada grandeza **isoladamente** em relação à incógnita, mantendo as demais fixas.`,
  },
  {
    subtopic: "matematica::Porcentagem", kind: "aula", title: "Porcentagem e fatores multiplicativos", minutes: 15, tier: "completo",
    body: `## Porcentagem é razão com denominador 100
25% = 25/100 = 0,25.

## O atalho dos fatores
- Aumentar p% → multiplicar por **(1 + p/100)**.
- Diminuir p% → multiplicar por **(1 − p/100)**.

| Operação | Fator |
|---|---|
| +25% | 1,25 |
| −20% | 0,80 |
| +10% duas vezes | 1,1 × 1,1 = 1,21 |

## Variações sucessivas
Variações **não se somam**: multiplicam-se os fatores. +25% e depois −20% → 1,25 × 0,8 = 1,00 → **sem variação**.

## Variação percentual
\`variação = (final − inicial) / inicial × 100\`. A base é sempre o valor **inicial**.

## Armadilhas do ENEM
- Desconto sobre o preço já aumentado.
- "Pontos percentuais" × "por cento": juros de 10% para 12% subiram **2 pontos percentuais**, que equivalem a **20%** de aumento relativo.`,
  },
  {
    subtopic: "matematica::Trigonometria em uma circunferência", kind: "aula", title: "Ciclo trigonométrico e redução ao 1º quadrante", minutes: 18, tier: "completo",
    body: `## O ciclo trigonométrico
Circunferência de raio 1 centrada na origem. Um arco de medida θ tem extremidade P = (cos θ, sen θ):

- **Cosseno**: eixo horizontal (x).
- **Seno**: eixo vertical (y).
- **Tangente**: sen θ / cos θ.

## Sinais por quadrante
| Quadrante | Intervalo | sen | cos | tg |
|---|---|---|---|---|
| 1º | 0° a 90° | + | + | + |
| 2º | 90° a 180° | + | − | − |
| 3º | 180° a 270° | − | − | + |
| 4º | 270° a 360° | − | + | − |

## Redução ao 1º quadrante
Encontre o arco correspondente no 1º quadrante e aplique o sinal do quadrante original:

- 2º quadrante: **180° − x**
- 3º quadrante: **x − 180°**
- 4º quadrante: **360° − x**

**Exemplo:** sen 210° → 210° − 180° = 30° → |sen| = 1/2; no 3º quadrante o seno é negativo → **sen 210° = −1/2**.

> Fixe o sinal **antes** de calcular o valor numérico: isso evita a maioria dos erros por distração.`,
  },
  {
    subtopic: "matematica::Trigonometria no triângulo retângulo", kind: "microaula", title: "Seno, cosseno e tangente no triângulo retângulo", minutes: 8, tier: "gratuito",
    body: `## As três razões
Para um ângulo agudo α:
- **sen α** = cateto oposto / hipotenusa
- **cos α** = cateto adjacente / hipotenusa
- **tg α** = cateto oposto / cateto adjacente

## Ângulos notáveis
| | 30° | 45° | 60° |
|---|---|---|---|
| sen | 1/2 | √2/2 | √3/2 |
| cos | √3/2 | √2/2 | 1/2 |
| tg | √3/3 | 1 | √3 |

## Contextos do ENEM
Rampas, telhados, sombras e alturas inacessíveis. Desenhe o triângulo, marque o ângulo e identifique **qual lado você tem** e **qual procura**.`,
  },
  {
    subtopic: "biologia::Matéria e Energia nos Ecossistemas", kind: "aula", title: "Fluxo de energia e ciclo da matéria", minutes: 16, tier: "gratuito",
    body: `## Níveis tróficos
- **Produtores**: fixam energia (fotossíntese ou quimiossíntese).
- **Consumidores** primários, secundários, terciários.
- **Decompositores**: reciclam a matéria orgânica de todos os níveis.

## Energia flui, matéria circula
A energia entra como luz e sai como calor: o fluxo é **unidirecional**. A matéria (C, N, P…) é **reciclada** pelos decompositores.

## A regra dos ~10%
Em média, só cerca de 10% da energia de um nível passa ao seguinte; o restante é gasto na respiração e dissipado como calor.

| Nível | Energia |
|---|---|
| Produtores | 10 000 kcal |
| Consumidor 1º | 1 000 kcal |
| Consumidor 2º | 100 kcal |
| Consumidor 3º | 10 kcal |

## Pirâmides ecológicas
- **Energia**: nunca invertida.
- **Biomassa** e **números**: podem se inverter (ex.: uma árvore sustentando milhares de insetos).

## Conexões cobradas
Bioacumulação de poluentes, impactos da caça de predadores de topo e eficiência de dietas com menos níveis tróficos.`,
  },
  {
    subtopic: "biologia::Bioacumulação", kind: "microaula", title: "Bioacumulação e magnificação trófica", minutes: 6, tier: "completo",
    body: `## Por que alguns poluentes se acumulam
Substâncias **persistentes** (pouco biodegradáveis) e **lipossolúveis** (dissolvem-se em gordura) não são excretadas: ficam nos tecidos.

## Magnificação trófica
Como cada predador consome grande quantidade de presas, a concentração **aumenta a cada nível**. O predador de topo é o mais afetado.

## Exemplos
Mercúrio em peixes carnívoros, pesticidas organoclorados em aves de rapina, microplásticos e aditivos em cadeias marinhas.`,
  },
  {
    subtopic: "fisica::Eletrodinâmica I - Corrente, potência, resistores e lâmpadas", kind: "aula", title: "Corrente, tensão, potência e consumo de energia", minutes: 17, tier: "gratuito",
    body: `## Grandezas essenciais
- **Corrente (i)**: carga por tempo, em ampères (A).
- **Tensão (U)**: energia por carga, em volts (V).
- **Resistência (R)**: oposição à corrente, em ohms (Ω).

## Leis e fórmulas
- 1ª Lei de Ohm: **U = R · i**
- Potência: **P = U · i = R · i² = U²/R**
- Energia: **E = P · Δt** (kWh na conta de luz)

## Leitura de aparelhos
Um chuveiro de 5 500 W em 220 V: i = 5 500/220 = **25 A**. Em 30 min por dia, durante 30 dias: E = 5,5 kW × 15 h = **82,5 kWh**.

> Potência maior com a mesma tensão exige corrente maior — por isso chuveiros pedem fios mais grossos e disjuntores específicos.`,
  },
  {
    subtopic: "lingua-portuguesa::Funções da linguagem", kind: "aula", title: "As seis funções da linguagem", minutes: 12, tier: "gratuito",
    body: `## Elementos da comunicação e funções
| Foco | Função | Marcas |
|---|---|---|
| Referente (assunto) | Referencial | objetividade, 3ª pessoa |
| Emissor | Emotiva | 1ª pessoa, subjetividade |
| Receptor | Conativa | imperativo, vocativo, persuasão |
| Canal | Fática | testar/manter contato ("alô?") |
| Mensagem | Poética | ritmo, sonoridade, figuras |
| Código | Metalinguística | linguagem falando de si |

## Predominância
Um texto pode ter várias funções; o ENEM pede a **predominante**. Pergunte: qual elemento da comunicação está em destaque?

## Exemplo
Um poema sobre "o que é escrever um poema" é **metalinguístico**, ainda que tenha função poética.`,
  },
  {
    subtopic: "historia::Era Vargas", kind: "resumo", title: "Era Vargas (1930–1945) em uma página", minutes: 10, tier: "completo",
    body: `## Fases
1. **Governo Provisório (1930–1934)**: centralização, interventores nos estados, Revolução Constitucionalista (1932).
2. **Governo Constitucional (1934–1937)**: Constituição de 1934 (voto secreto e feminino), polarização entre ANL e AIB.
3. **Estado Novo (1937–1945)**: ditadura, censura (DIP), centralização e repressão.

## Trabalhismo
Direitos trabalhistas (CLT, 1943; salário mínimo) combinados com **sindicatos atrelados ao Estado** e imposto sindical: inclusão dos trabalhadores urbanos sob controle estatal.

## Economia
Industrialização de base: CSN (1941), Vale (1942); intervenção estatal na economia.`,
  },
  {
    subtopic: "quimica::Cálculo estequiométrico", kind: "aula", title: "Estequiometria sem decoreba", minutes: 15, tier: "completo",
    body: `## A ideia
Uma equação balanceada é uma **receita**: os coeficientes dão a proporção em mols.

CH₄ + 2 O₂ → CO₂ + 2 H₂O → 1 mol de CH₄ reage com 2 mols de O₂ e produz 1 mol de CO₂.

## Passo a passo
1. Balanceie a equação.
2. Converta o dado para mol (massa ÷ massa molar).
3. Use a proporção dos coeficientes.
4. Converta para a unidade pedida (massa, volume, moléculas).

## Exemplo
32 g de CH₄ (M = 16 g/mol) = 2 mol → produzem 2 mol de CO₂ (M = 44 g/mol) = **88 g**.

## Casos especiais
Reagente limitante, pureza e rendimento: ajuste o valor **antes** da proporção (pureza) ou **depois** (rendimento).`,
  },
];

export type SeedActivity = { subtopic: string; kind: "definicao" | "comparacao" | "causa_consequencia" | "justificativa" | "aplicacao"; prompt: string; expected: string[] };
export const SEED_ACTIVITIES: SeedActivity[] = [
  { subtopic: "matematica::Razões e proporções", kind: "comparacao", prompt: "Explique, com suas palavras, a diferença entre grandezas diretamente e inversamente proporcionais e dê um exemplo de cada.", expected: ["na direta a razão é constante", "na inversa o produto é constante", "exemplo coerente de proporção direta", "exemplo coerente de proporção inversa"] },
  { subtopic: "matematica::Porcentagem", kind: "justificativa", prompt: "Por que um aumento de 25% seguido de um desconto de 20% faz um preço voltar ao valor inicial? Justifique sem apenas fazer a conta.", expected: ["variações sucessivas se multiplicam", "fatores 1,25 e 0,80", "o desconto incide sobre o valor já aumentado", "produto dos fatores igual a 1"] },
  { subtopic: "matematica::Trigonometria em uma circunferência", kind: "justificativa", prompt: "Explique por que, ao reduzir um arco de 210° ao 1º quadrante, o valor numérico do seno é o mesmo de 30°, mas o sinal muda para negativo.", expected: ["arco correspondente 210 − 180 = 30", "simetria em relação à origem", "seno no eixo vertical", "no 3º quadrante o seno é negativo"] },
  { subtopic: "matematica::Trigonometria no triângulo retângulo", kind: "aplicacao", prompt: "Como você usaria a trigonometria para estimar a altura de um prédio conhecendo sua distância até ele e o ângulo de visão do topo?", expected: ["distância é o cateto adjacente", "altura é o cateto oposto", "usar tangente do ângulo", "somar altura dos olhos quando pertinente"] },
  { subtopic: "biologia::Matéria e Energia nos Ecossistemas", kind: "causa_consequencia", prompt: "Explique por que a energia diminui ao longo dos níveis tróficos, enquanto a matéria pode ser reciclada no ecossistema.", expected: ["energia dissipada como calor na respiração", "fluxo de energia unidirecional", "decompositores reciclam a matéria", "ciclos biogeoquímicos"] },
  { subtopic: "biologia::Bioacumulação", kind: "causa_consequencia", prompt: "Por que predadores de topo costumam ter maior concentração de poluentes persistentes do que organismos de níveis inferiores?", expected: ["substância persistente e lipossolúvel", "não é excretada e se acumula nos tecidos", "predador consome grande quantidade de presas", "concentração aumenta a cada nível"] },
  { subtopic: "biologia::Primeira Lei de Mendel", kind: "definicao", prompt: "Explique o que a Primeira Lei de Mendel afirma sobre a separação dos fatores hereditários e como isso leva à proporção 3:1.", expected: ["cada característica é determinada por um par de fatores", "os fatores se separam na formação dos gametas", "cada gameta recebe um fator", "cruzamento Aa × Aa gera 3 dominantes para 1 recessivo"] },
  { subtopic: "fisica::Eletrodinâmica I - Corrente, potência, resistores e lâmpadas", kind: "aplicacao", prompt: "Por que um chuveiro de maior potência, ligado na mesma tensão, exige fios mais grossos e um disjuntor adequado?", expected: ["P = U · i", "maior potência implica maior corrente", "corrente alta aquece fios finos (efeito Joule)", "disjuntor protege contra sobrecorrente"] },
  { subtopic: "fisica::Leis de Newton", kind: "definicao", prompt: "Explique a Primeira Lei de Newton (inércia) e dê um exemplo do cotidiano.", expected: ["corpo mantém repouso ou movimento retilíneo uniforme", "na ausência de força resultante", "exemplo do passageiro em freada ou similar"] },
  { subtopic: "quimica::Cálculo estequiométrico", kind: "justificativa", prompt: "Por que os coeficientes de uma equação balanceada permitem prever quantidades de produtos formados?", expected: ["coeficientes indicam proporção em mols", "conservação da massa", "proporção constante (Lei de Proust)", "conversão massa–mol pela massa molar"] },
  { subtopic: "historia::Era Vargas", kind: "causa_consequencia", prompt: "Explique como o governo Vargas combinou concessão de direitos trabalhistas e controle sobre os sindicatos.", expected: ["CLT e salário mínimo", "sindicatos reconhecidos pelo Ministério do Trabalho", "imposto sindical", "incorporação dos trabalhadores sob tutela do Estado"] },
  { subtopic: "lingua-portuguesa::Funções da linguagem", kind: "comparacao", prompt: "Diferencie a função metalinguística da função poética e explique por que um poema sobre a escrita pode ter as duas.", expected: ["metalinguística foca no código", "poética foca na própria mensagem/forma", "podem coexistir", "predominância depende do foco"] },
  { subtopic: "lingua-portuguesa::Variante linguística", kind: "justificativa", prompt: "Por que tratar variedades regionais como 'erro' é considerado preconceito linguístico?", expected: ["variedades são sistemas legítimos", "adequação à situação comunicativa", "norma-padrão é uma das variedades", "julgamento social e não linguístico"] },
  { subtopic: "geografia::Transição demográfica", kind: "causa_consequencia", prompt: "Explique como a queda da fecundidade e o aumento da expectativa de vida alteram a pirâmide etária e quais desafios isso traz.", expected: ["base da pirâmide se estreita", "topo se alarga", "envelhecimento populacional", "previdência e saúde"] },
];

export type SeedCard = { deck: string; discipline: string; subtopic?: string; front: string; back: string };
export const SEED_CARDS: SeedCard[] = [
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Porcentagem", front: "Fator de aumento de 15%", back: "1,15" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Porcentagem", front: "Fator de desconto de 30%", back: "0,70" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Porcentagem", front: "+10% e depois +10% equivale a quanto?", back: "+21% (1,1 × 1,1 = 1,21)" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Razões e proporções", front: "Em grandezas inversamente proporcionais, o que é constante?", back: "O produto entre elas." },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Trigonometria no triângulo retângulo", front: "sen 30°", back: "1/2" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Trigonometria no triângulo retângulo", front: "cos 60°", back: "1/2" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Trigonometria no triângulo retângulo", front: "tg 45°", back: "1" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Trigonometria em uma circunferência", front: "Em quais quadrantes o cosseno é positivo?", back: "1º e 4º." },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Trigonometria em uma circunferência", front: "Redução do 2º quadrante ao 1º", back: "180° − x" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Medidas de tendência central", front: "Mediana de um conjunto com quantidade par de dados", back: "Média dos dois valores centrais (dados ordenados)." },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Cilindros", front: "Volume do cilindro", back: "V = π · r² · h" },
  { deck: "Matemática essencial", discipline: "matematica", subtopic: "matematica::Juros simples e composto", front: "Montante em juros compostos", back: "M = C · (1 + i)^t" },
  { deck: "Biologia — Ecologia e Genética", discipline: "biologia", subtopic: "biologia::Matéria e Energia nos Ecossistemas", front: "Por que a pirâmide de energia nunca é invertida?", back: "Porque a energia diminui a cada nível trófico (dissipação como calor)." },
  { deck: "Biologia — Ecologia e Genética", discipline: "biologia", subtopic: "biologia::Bioacumulação", front: "Que tipo de substância sofre magnificação trófica?", back: "Persistente e lipossolúvel (não excretada)." },
  { deck: "Biologia — Ecologia e Genética", discipline: "biologia", subtopic: "biologia::Primeira Lei de Mendel", front: "Proporção fenotípica de Aa × Aa", back: "3 : 1 (dominante : recessivo)" },
  { deck: "Biologia — Ecologia e Genética", discipline: "biologia", subtopic: "biologia::Fotossíntese", front: "Origem do O₂ liberado na fotossíntese", back: "Da fotólise da água, na fase clara." },
  { deck: "Biologia — Ecologia e Genética", discipline: "biologia", subtopic: "biologia::Fotossíntese", front: "Onde ocorre o ciclo de Calvin?", back: "No estroma do cloroplasto (fase escura/química)." },
  { deck: "Física — fórmulas e conceitos", discipline: "fisica", subtopic: "fisica::Eletrodinâmica I - Corrente, potência, resistores e lâmpadas", front: "Potência elétrica em função de U e i", back: "P = U · i" },
  { deck: "Física — fórmulas e conceitos", discipline: "fisica", subtopic: "fisica::Eletrodinâmica I - Corrente, potência, resistores e lâmpadas", front: "1 kWh equivale a quantos joules?", back: "3,6 × 10⁶ J" },
  { deck: "Física — fórmulas e conceitos", discipline: "fisica", subtopic: "fisica::Leis de Newton", front: "2ª Lei de Newton", back: "F resultante = m · a" },
  { deck: "Física — fórmulas e conceitos", discipline: "fisica", subtopic: "fisica::Equação fundamental da ondulatória", front: "Equação fundamental da ondulatória", back: "v = λ · f" },
  { deck: "Química — essenciais", discipline: "quimica", subtopic: "quimica::pH", front: "pH 4 em relação ao pH 6", back: "100 vezes mais [H⁺]" },
  { deck: "Química — essenciais", discipline: "quimica", subtopic: "quimica::Cálculo estequiométrico", front: "O que os coeficientes de uma equação balanceada indicam?", back: "A proporção em mols entre reagentes e produtos." },
  { deck: "Química — essenciais", discipline: "quimica", front: "Concentração comum", back: "C = massa do soluto (g) / volume da solução (L)" },
  { deck: "História do Brasil", discipline: "historia", subtopic: "historia::Era Vargas", front: "Ano da CLT", back: "1943" },
  { deck: "História do Brasil", discipline: "historia", subtopic: "historia::Era Vargas", front: "Órgão de propaganda e censura do Estado Novo", back: "DIP — Departamento de Imprensa e Propaganda" },
  { deck: "História do Brasil", discipline: "historia", subtopic: "historia::Escravidão no Brasil", front: "Lei de 1850 que proibiu o tráfico atlântico", back: "Lei Eusébio de Queirós" },
  { deck: "História do Brasil", discipline: "historia", subtopic: "historia::Escravidão no Brasil", front: "Lei de Terras (1850): regra principal", back: "Terras devolutas só por compra, não por ocupação." },
  { deck: "Linguagens — leitura e língua", discipline: "lingua-portuguesa", subtopic: "lingua-portuguesa::Funções da linguagem", front: "Função centrada no código", back: "Metalinguística" },
  { deck: "Linguagens — leitura e língua", discipline: "lingua-portuguesa", subtopic: "lingua-portuguesa::Funções da linguagem", front: "Função centrada no receptor", back: "Conativa (apelativa)" },
  { deck: "Linguagens — leitura e língua", discipline: "lingua-portuguesa", subtopic: "lingua-portuguesa::Coesão e coerência", front: "Relação expressa por “entretanto”", back: "Oposição (adversativa)" },
  { deck: "Linguagens — leitura e língua", discipline: "lingua-portuguesa", subtopic: "lingua-portuguesa::Coesão e coerência", front: "Relação expressa por “portanto”", back: "Conclusão" },
  { deck: "Linguagens — leitura e língua", discipline: "lingua-portuguesa", subtopic: "lingua-portuguesa::Figuras de linguagem ligadas ao aspecto semântico", front: "Metáfora × comparação", back: "A comparação usa conectivo (como, tal qual); a metáfora não." },
];

/** Temas oficiais de redação (aplicação regular) — títulos públicos; textos motivadores oficiais não incluídos (13.9) */
export const OFFICIAL_THEMES: Array<{ year: number; title: string; edition?: string }> = [
  { year: 2009, title: "O indivíduo frente à ética nacional" },
  { year: 2010, title: "O trabalho na construção da dignidade humana" },
  { year: 2011, title: "Viver em rede no século XXI: os limites entre o público e o privado" },
  { year: 2012, title: "O movimento imigratório para o Brasil no século XXI" },
  { year: 2013, title: "Efeitos da implantação da Lei Seca no Brasil" },
  { year: 2014, title: "Publicidade infantil em questão no Brasil" },
  { year: 2015, title: "A persistência da violência contra a mulher na sociedade brasileira" },
  { year: 2016, title: "Caminhos para combater a intolerância religiosa no Brasil" },
  { year: 2016, title: "Caminhos para combater o racismo no Brasil", edition: "segunda_aplicacao" },
  { year: 2017, title: "Desafios para a formação educacional de surdos no Brasil" },
  { year: 2018, title: "Manipulação do comportamento do usuário pelo controle de dados na internet" },
  { year: 2019, title: "Democratização do acesso ao cinema no Brasil" },
  { year: 2020, title: "O estigma associado às doenças mentais na sociedade brasileira" },
  { year: 2021, title: "Invisibilidade e registro civil: garantia de acesso à cidadania no Brasil" },
  { year: 2022, title: "Desafios para a valorização de comunidades e povos tradicionais no Brasil" },
  { year: 2023, title: "Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil" },
  { year: 2024, title: "Desafios para a valorização da herança africana no Brasil" },
  { year: 2025, title: "Perspectivas acerca do envelhecimento na sociedade brasileira" },
];

export const UNPUBLISHED_THEMES = [
  {
    title: "Caminhos para ampliar o acesso à internet de qualidade nas escolas públicas brasileiras", axis: "Educação e tecnologia",
    texts: [
      { title: "Texto I", body: "A conectividade é hoje condição para atividades escolares básicas: pesquisar, acessar plataformas e participar de avaliações digitais. Onde a rede é lenta ou inexistente, o planejamento pedagógico precisa contornar a falta de infraestrutura." },
      { title: "Texto II", body: "Programas de conexão escolar esbarram em desafios como manutenção de equipamentos, formação de professores e custos permanentes de banda, que não se resolvem com a simples instalação de antenas." },
    ],
  },
  {
    title: "O desafio de reduzir o desperdício de alimentos no Brasil", axis: "Meio ambiente e sociedade",
    texts: [
      { title: "Texto I", body: "Perdas ocorrem em toda a cadeia: na colheita, no transporte, no varejo e nas casas. Alimentos fora do padrão estético costumam ser descartados mesmo quando estão próprios para consumo." },
      { title: "Texto II", body: "Bancos de alimentos e acordos de doação mostram que parte do desperdício pode virar segurança alimentar, desde que haja logística, regras sanitárias claras e incentivo aos doadores." },
    ],
  },
  {
    title: "Saúde mental de jovens e o uso intensivo das redes sociais", axis: "Saúde e tecnologia",
    texts: [
      { title: "Texto I", body: "Pesquisadores discutem a relação entre o tempo de tela, a comparação social constante e sintomas de ansiedade entre adolescentes, ressaltando que o efeito depende do tipo de uso e do contexto." },
      { title: "Texto II", body: "Escolas e famílias experimentam acordos de uso consciente, enquanto especialistas defendem também a responsabilidade das plataformas no desenho de recursos que estimulam o uso compulsivo." },
    ],
  },
];

export const SEED_EXERCISES = [
  { competency: 1, kind: "norma", title: "Revisão de desvios", prompt: "Reescreva o período corrigindo os desvios da norma-padrão: \"Fazem dois anos que a gente vimos discutindo esse problema, onde ninguém resolvem.\"", guidance: "Observe concordância verbal, uso de 'fazer' impessoal, registro informal e emprego do pronome relativo 'onde'." },
  { competency: 1, kind: "norma", title: "Registro formal", prompt: "Transforme em registro formal: \"Tipo assim, o governo tem que dar um jeito nisso logo, senão vai ficar pior pra todo mundo.\"", guidance: "Elimine marcas de oralidade e gírias, mantendo a ideia central com vocabulário preciso." },
  { competency: 2, kind: "tese", title: "Formulando a tese", prompt: "Para o tema \"O desafio de reduzir o desperdício de alimentos no Brasil\", escreva uma introdução de até 5 linhas com contextualização e tese explícita.", guidance: "Aborde o tema completo (desperdício + Brasil), apresente seu ponto de vista e indique os eixos que desenvolverá." },
  { competency: 2, kind: "repertorio", title: "Repertório produtivo", prompt: "Escolha um repertório sociocultural e explique, em um parágrafo, como ele se relaciona ao tema \"Saúde mental de jovens e o uso intensivo das redes sociais\".", guidance: "Repertório produtivo é pertinente ao tema, legitimado e articulado ao argumento — não apenas citado." },
  { competency: 3, kind: "argumentacao", title: "Desenvolvendo um argumento", prompt: "Escreva um parágrafo de desenvolvimento defendendo que a falta de manutenção é um obstáculo à conectividade nas escolas públicas.", guidance: "Apresente tópico frasal, explicação, evidência (dado, fato ou exemplo) e fechamento ligado à tese." },
  { competency: 3, kind: "argumentacao", title: "Projeto de texto", prompt: "Elabore um projeto de texto (tese + dois argumentos + proposta) para o tema de 2019, \"Democratização do acesso ao cinema no Brasil\".", guidance: "Os argumentos devem ser distintos, progressivos e coerentes com a tese." },
  { competency: 4, kind: "coesao", title: "Articulação entre parágrafos", prompt: "Escreva duas frases que liguem o fim de um parágrafo sobre causas econômicas ao início de outro sobre causas culturais, usando recursos coesivos variados.", guidance: "Use conectivos interparágrafos e retomadas referenciais sem repetir palavras." },
  { competency: 4, kind: "coesao", title: "Conectivos com sentido", prompt: "Reescreva o trecho substituindo os conectivos inadequados: \"A desigualdade cresceu, portanto alguns programas tiveram bons resultados. Contudo, é preciso ampliar o acesso.\"", guidance: "Verifique se cada conectivo expressa a relação lógica real entre as ideias." },
  { competency: 5, kind: "proposta_intervencao", title: "Proposta completa", prompt: "Elabore uma proposta de intervenção para o tema \"O desafio de reduzir o desperdício de alimentos no Brasil\" com agente, ação, modo/meio, finalidade e detalhamento.", guidance: "A proposta deve se articular à discussão, ser exequível e respeitar os direitos humanos." },
  { competency: 5, kind: "proposta_intervencao", title: "Detalhando a proposta", prompt: "Melhore a proposta: \"O governo deve criar campanhas para resolver o problema.\"", guidance: "Especifique qual órgão, que tipo de campanha, por qual meio, com qual finalidade, e acrescente um detalhamento." },
];

export const SEED_REPERTOIRES = [
  { title: "Constituição Federal de 1988 — direitos sociais (art. 6º)", concept: "Educação, saúde, alimentação, trabalho, moradia, transporte, lazer, segurança, previdência e assistência são direitos sociais.", source: "Constituição da República Federativa do Brasil, 1988, art. 6º.", context: "Marco da redemocratização, conhecida como 'Constituição Cidadã'.", applications: ["Contrastar o direito garantido com a realidade", "Fundamentar responsabilidade do Estado na proposta"], axes: ["educação", "saúde", "cidadania", "alimentação"] },
  { title: "Modernidade líquida — Zygmunt Bauman", concept: "Relações, vínculos e instituições tornam-se frágeis, fluidas e temporárias na sociedade contemporânea.", source: "BAUMAN, Z. Modernidade líquida, 2000.", context: "Sociologia contemporânea sobre consumo e individualismo.", applications: ["Redes sociais e vínculos superficiais", "Consumo e descarte"], axes: ["tecnologia", "consumo", "relações sociais"] },
  { title: "Educação como prática da liberdade — Paulo Freire", concept: "A educação deve formar sujeitos críticos, capazes de compreender e transformar sua realidade.", source: "FREIRE, P. Pedagogia do oprimido, 1968.", context: "Pensamento pedagógico brasileiro de alcance mundial.", applications: ["Educação inclusiva", "Formação crítica para o uso de mídias"], axes: ["educação", "cidadania"] },
  { title: "Estatuto da Pessoa Idosa (Lei 10.741/2003)", concept: "Assegura direitos às pessoas com 60 anos ou mais e atribui deveres à família, à sociedade e ao Estado.", source: "Lei nº 10.741/2003 (redação atualizada pela Lei 14.423/2022).", context: "Legislação de proteção à população idosa.", applications: ["Envelhecimento e cuidado", "Etarismo"], axes: ["envelhecimento", "direitos humanos"] },
  { title: "Racismo estrutural — Silvio Almeida", concept: "O racismo integra a organização econômica e política da sociedade, reproduzindo-se nas instituições e no cotidiano.", source: "ALMEIDA, S. Racismo estrutural, 2019.", context: "Debate contemporâneo sobre desigualdade racial no Brasil.", applications: ["Herança africana e desigualdade", "Políticas afirmativas"], axes: ["desigualdade", "cultura", "direitos humanos"] },
  { title: "Lei 10.639/2003 — ensino de história e cultura afro-brasileira", concept: "Torna obrigatório o ensino de história e cultura afro-brasileira nas escolas.", source: "Lei nº 10.639/2003 (alterada pela Lei 11.645/2008).", context: "Política educacional de valorização da diversidade.", applications: ["Valorização cultural", "Combate ao preconceito na escola"], axes: ["educação", "cultura"] },
  { title: "Sociedade do cansaço — Byung-Chul Han", concept: "A pressão por desempenho e autoexploração gera esgotamento e adoecimento psíquico.", source: "HAN, B.-C. Sociedade do cansaço, 2010.", context: "Filosofia contemporânea sobre trabalho e saúde mental.", applications: ["Saúde mental de jovens", "Trabalho e produtividade"], axes: ["saúde mental", "trabalho", "tecnologia"] },
  { title: "Objetivos de Desenvolvimento Sustentável (ONU, Agenda 2030)", concept: "17 objetivos globais, como erradicação da fome (ODS 2) e consumo responsável (ODS 12).", source: "Organização das Nações Unidas, Agenda 2030, 2015.", context: "Compromisso internacional assinado pelo Brasil.", applications: ["Desperdício de alimentos", "Meio ambiente e consumo"], axes: ["meio ambiente", "alimentação", "desigualdade"] },
  { title: "Marco Civil da Internet (Lei 12.965/2014)", concept: "Estabelece princípios, garantias, direitos e deveres para o uso da internet no Brasil, incluindo privacidade e neutralidade.", source: "Lei nº 12.965/2014.", context: "Regulação do ambiente digital no Brasil.", applications: ["Dados pessoais e privacidade", "Acesso à internet"], axes: ["tecnologia", "cidadania"] },
  { title: "Vigilância e controle — Michel Foucault", concept: "Dispositivos de vigilância moldam comportamentos; a sensação de ser observado produz autocontrole.", source: "FOUCAULT, M. Vigiar e punir, 1975.", context: "Filosofia sobre poder e instituições.", applications: ["Controle de dados na internet", "Monitoramento e privacidade"], axes: ["tecnologia", "poder"] },
];

export const LEGAL_DRAFTS: Array<{ kind: string; title: string; body: string }> = [
  { kind: "termos", title: "Termos de Uso", body: "RASCUNHO — modelo inicial a ser adaptado e revisado juridicamente antes do piloto e do lançamento (13.10). Regula o uso da plataforma NEXO, as responsabilidades das partes, as regras de conduta, a propriedade intelectual do acervo e a natureza estimada das notas de redação, que não são avaliação oficial do Inep. O NEXO não promete aprovação, nota ou ganho de desempenho." },
  { kind: "privacidade", title: "Política de Privacidade", body: "RASCUNHO — a redação definitiva depende dos fornecedores e fluxos confirmados (13.10). Coletamos apenas os dados necessários (13.1): cadastro (nome, e-mail, ano do ENEM, informação de idade), dados pedagógicos de uso e, quando houver assinatura, dados de pagamento processados pelo gateway. Não vendemos dados, não exibimos anúncios e não monitoramos câmera, microfone ou outras abas. Dados enviados a fornecedores de IA são minimizados e sem identificadores pessoais. Você pode consultar, copiar, corrigir e excluir seus dados em Configurações." },
  { kind: "assinaturas", title: "Assinaturas, cancelamento e reembolso", body: "RASCUNHO. Cancelar a assinatura interrompe a renovação e mantém o acesso até o fim do período pago; o histórico é preservado no plano Gratuito. Pagamento recusado tem tolerância de três dias. Direito de arrependimento em até sete dias nas contratações a distância (CDC, art. 49). Franquias não acumulam." },
  { kind: "cookies", title: "Política de Cookies", body: "RASCUNHO. Utilizamos apenas cookies estritamente necessários à autenticação e às preferências de interface. Não utilizamos cookies de publicidade." },
  { kind: "responsaveis", title: "Informações para pais e responsáveis", body: "RASCUNHO. O NEXO atende estudantes menores de 18 anos com privacidade protetiva por padrão: ranking desativado por padrão, nome público neutro, sem publicidade e sem perfilamento comercial (LGPD art. 14; ECA Digital, Lei 15.211/2025). O cadastro de menores exige e-mail e autorização do responsável. Mecanismos adicionais de verificação de idade serão definidos conforme regulamentação." },
];
