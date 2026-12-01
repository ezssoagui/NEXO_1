/**
 * AMOSTRA SINTÉTICA DE DESENVOLVIMENTO — NÃO SÃO QUESTÕES OFICIAIS DO ENEM.
 * Itens originais escritos pela equipe para testar o motor, a interface e os fluxos
 * (síntese STUDY_AI: "desenvolva o motor com amostras sintéticas claramente identificadas").
 * O banco oficial é construído pelo pipeline scripts/import-enem a partir de provas e microdados do Inep.
 * Todos os itens ficam marcados is_synthetic_sample=true e edition_type="amostra_sintetica".
 */
export type SeedQuestion = {
  ref: string;
  area: "LC" | "MT" | "CN" | "CH";
  subtopic: string; // nome do subtópico no currículo v1 (disciplina::nome)
  secondary?: string[];
  difficulty: "facil" | "media" | "dificil";
  language?: "ingles" | "espanhol";
  support?: string;
  supportSource?: string;
  stem: string;
  alternatives: [string, string, string, string, string];
  key: "A" | "B" | "C" | "D" | "E";
  solution: string;
  official?: string;
  cpe?: { command: string; commandOptions: string[]; evidence: string; evidenceOptions: string[]; distractors: Partial<Record<"A" | "B" | "C" | "D" | "E", string>> };
};

const REASONS = ["Contradiz o texto", "Extrapola o que o texto afirma", "Reduz ou generaliza indevidamente", "Não responde ao comando", "Confunde causa e consequência"];

export const SEED_QUESTIONS: SeedQuestion[] = [
  /* ------------------------------ Matemática ------------------------------ */
  {
    ref: "mt-01", area: "MT", subtopic: "matematica::Razões e proporções", difficulty: "facil", official: "MT-H16",
    stem: "Em uma cozinha comunitária, a receita de um pão usa 3 xícaras de farinha para cada 2 xícaras de leite. Para aproveitar um pacote com 9 xícaras de farinha, mantendo a mesma proporção, a quantidade de leite necessária é",
    alternatives: ["4,5 xícaras.", "5 xícaras.", "6 xícaras.", "7 xícaras.", "8 xícaras."], key: "C",
    solution: "A razão farinha:leite é 3:2. Como 9 = 3 × 3, multiplicamos o leite pelo mesmo fator: 2 × 3 = 6 xícaras. Grandezas diretamente proporcionais mantêm a razão constante: 3/2 = 9/x ⇒ x = 6.",
  },
  {
    ref: "mt-02", area: "MT", subtopic: "matematica::Porcentagem", difficulty: "media", official: "MT-H3",
    stem: "Uma loja aumentou em 25% o preço de uma mochila que custava R$ 80,00. Semanas depois, anunciou um desconto de 20% sobre o novo preço. Após o desconto, a mochila passou a custar",
    alternatives: ["R$ 76,00.", "R$ 78,00.", "R$ 79,00.", "R$ 80,00.", "R$ 84,00."], key: "D",
    solution: "Aumentos e descontos sucessivos se compõem por multiplicação: 80 × 1,25 = 100; 100 × 0,80 = 80. O fator total é 1,25 × 0,80 = 1, ou seja, o preço volta a R$ 80,00. Somar +25% e −20% (resultado +5%) é o erro mais comum.",
  },
  {
    ref: "mt-03", area: "MT", subtopic: "matematica::Regra de três", difficulty: "media", official: "MT-H16",
    stem: "Uma equipe de 6 voluntários conclui a pintura de uma escola em 10 dias, trabalhando no mesmo ritmo. Se apenas 4 voluntários, com o mesmo ritmo individual, fizerem o serviço, o tempo necessário será de",
    alternatives: ["6,7 dias.", "12 dias.", "14 dias.", "15 dias.", "18 dias."], key: "D",
    solution: "Número de pessoas e tempo são inversamente proporcionais (o produto pessoas × dias é constante): 6 × 10 = 4 × x ⇒ x = 15 dias.",
  },
  {
    ref: "mt-04", area: "MT", subtopic: "matematica::Escala", difficulty: "facil", official: "MT-H11",
    stem: "Em um mapa turístico com escala 1 : 50 000, a distância em linha reta entre dois mirantes é de 4 cm. A distância real correspondente é",
    alternatives: ["20 m.", "200 m.", "2 km.", "20 km.", "200 km."], key: "C",
    solution: "Cada 1 cm no mapa representa 50 000 cm reais. 4 cm ⇒ 200 000 cm = 2 000 m = 2 km.",
  },
  {
    ref: "mt-05", area: "MT", subtopic: "matematica::Função Afim", difficulty: "media", official: "MT-H21",
    stem: "Um aplicativo de transporte cobra uma tarifa fixa de R$ 5,00 mais R$ 2,50 por quilômetro rodado. O valor de uma corrida de 12 km é",
    alternatives: ["R$ 30,00.", "R$ 32,50.", "R$ 35,00.", "R$ 37,50.", "R$ 40,00."], key: "C",
    solution: "O preço é uma função afim P(x) = 5 + 2,5x. Para x = 12: P = 5 + 30 = R$ 35,00. A parte fixa é o coeficiente linear; o valor por km é a taxa de variação.",
  },
  {
    ref: "mt-06", area: "MT", subtopic: "matematica::Juros simples e composto", difficulty: "dificil", official: "MT-H5",
    stem: "Uma pessoa deixou de pagar uma conta de R$ 1 000,00, sobre a qual incidem juros compostos de 10% ao mês. Se a dívida for quitada após 2 meses, sem outros encargos, o valor pago será",
    alternatives: ["R$ 1 100,00.", "R$ 1 200,00.", "R$ 1 210,00.", "R$ 1 220,00.", "R$ 1 331,00."], key: "C",
    solution: "Em juros compostos, M = C(1 + i)^t = 1000 × 1,1² = 1000 × 1,21 = R$ 1 210,00. Em juros simples seriam R$ 1 200,00 — a diferença vem dos juros sobre juros do segundo mês.",
  },
  {
    ref: "mt-07", area: "MT", subtopic: "matematica::Probabilidade", difficulty: "media", official: "MT-H28",
    stem: "Em um jogo de tabuleiro, lançam-se dois dados comuns, não viciados, e o jogador avança uma casa especial apenas se a soma das faces for 7. A probabilidade de isso ocorrer em um lançamento é",
    alternatives: ["1/12.", "1/9.", "1/6.", "1/4.", "7/36."], key: "C",
    solution: "Há 6 × 6 = 36 resultados igualmente prováveis. Somam 7: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1) — 6 casos. P = 6/36 = 1/6.",
  },
  {
    ref: "mt-08", area: "MT", subtopic: "matematica::Medidas de tendência central", difficulty: "facil", official: "MT-H27",
    stem: "As notas de um estudante em cinco simulados foram 6, 7, 7, 8 e 10. A mediana dessas notas é",
    alternatives: ["6.", "7.", "7,6.", "8.", "10."], key: "B",
    solution: "Com os dados ordenados (6, 7, 7, 8, 10), a mediana é o valor central: 7. A média seria 38/5 = 7,6 — cuidado para não confundir as medidas.",
  },
  {
    ref: "mt-09", area: "MT", subtopic: "matematica::Trigonometria no triângulo retângulo", difficulty: "media", official: "MT-H8",
    stem: "Uma rampa de acessibilidade forma um ângulo de 30° com o solo horizontal e vence um desnível de 3 m. O comprimento da rampa, medido sobre sua superfície, é",
    alternatives: ["3 m.", "3√3 m.", "6 m.", "6√3 m.", "9 m."], key: "C",
    solution: "O desnível é o cateto oposto ao ângulo de 30° e a rampa é a hipotenusa: sen 30° = 3/L ⇒ 1/2 = 3/L ⇒ L = 6 m.",
  },
  {
    ref: "mt-10", area: "MT", subtopic: "matematica::Cilindros", difficulty: "media", official: "MT-H12",
    stem: "Um reservatório cilíndrico tem raio interno de 2 m e altura de 5 m. Considerando π = 3, a capacidade máxima do reservatório, em litros, é",
    alternatives: ["30 000.", "60 000.", "90 000.", "120 000.", "180 000."], key: "B",
    solution: "V = πr²h = 3 × 2² × 5 = 60 m³. Como 1 m³ = 1 000 L, a capacidade é 60 000 L.",
  },
  {
    ref: "mt-11", area: "MT", subtopic: "matematica::Trigonometria em uma circunferência", difficulty: "media", official: "MT-H21",
    stem: "No ciclo trigonométrico, o arco de 210° tem extremidade no 3º quadrante. Reduzindo-o ao 1º quadrante, conclui-se que sen 210° é igual a",
    alternatives: ["−1.", "−√3/2.", "−1/2.", "1/2.", "√3/2."], key: "C",
    solution: "No 3º quadrante, o arco correspondente no 1º é 210° − 180° = 30°. O módulo do seno é o de 30° (1/2), e no 3º quadrante o seno (eixo vertical) é negativo: sen 210° = −1/2.",
  },
  /* ------------------------------ Natureza ------------------------------ */
  {
    ref: "cn-01", area: "CN", subtopic: "biologia::Matéria e Energia nos Ecossistemas", difficulty: "media", official: "CN-H9",
    stem: "Em uma cadeia alimentar de um lago, os produtores fixam 10 000 kcal de energia. Considerando que apenas cerca de 10% da energia de um nível trófico é transferida ao seguinte, a energia disponível para os consumidores terciários é de aproximadamente",
    alternatives: ["1 000 kcal.", "100 kcal.", "10 kcal.", "1 kcal.", "0,1 kcal."], key: "C",
    solution: "Produtores (10 000) → consumidores primários (1 000) → secundários (100) → terciários (10 kcal). A energia diminui a cada nível porque grande parte é dissipada como calor na respiração celular; por isso as cadeias raramente têm muitos níveis.",
  },
  {
    ref: "cn-02", area: "CN", subtopic: "biologia::Bioacumulação", difficulty: "facil", official: "CN-H10",
    support: "Um pesticida pouco biodegradável e solúvel em gordura foi usado durante anos nas lavouras próximas a um estuário, onde vivem fitoplâncton, pequenos crustáceos, peixes e aves que se alimentam desses peixes.",
    stem: "Considerando o efeito de bioacumulação ao longo da cadeia alimentar, a maior concentração do pesticida por grama de tecido deve ser encontrada",
    alternatives: ["no fitoplâncton.", "nos pequenos crustáceos.", "nos peixes que comem crustáceos.", "nas aves que se alimentam dos peixes.", "na água do estuário."], key: "D",
    solution: "Substâncias lipossolúveis e persistentes não são eliminadas e se acumulam nos tecidos. Como cada nível consome grande biomassa do anterior, a concentração aumenta ao longo da cadeia (magnificação trófica), atingindo o máximo no predador de topo — as aves.",
  },
  {
    ref: "cn-03", area: "CN", subtopic: "biologia::Primeira Lei de Mendel", difficulty: "media", official: "CN-H13",
    stem: "Em uma espécie de planta, a cor púrpura das flores (A) é dominante sobre a branca (a). Do cruzamento entre duas plantas heterozigotas, a probabilidade de nascer uma planta de flores brancas é",
    alternatives: ["0.", "1/4.", "1/2.", "3/4.", "1."], key: "B",
    solution: "Aa × Aa produz AA, Aa, Aa, aa na proporção 1:2:1. Apenas aa (1 em 4) manifesta o fenótipo recessivo branco: P = 1/4.",
  },
  {
    ref: "cn-04", area: "CN", subtopic: "biologia::Fotossíntese", difficulty: "facil", official: "CN-H9",
    stem: "Durante a fase clara da fotossíntese, a quebra das moléculas de água (fotólise) libera para o ambiente",
    alternatives: ["gás carbônico.", "gás oxigênio.", "glicose.", "gás nitrogênio.", "amido."], key: "B",
    solution: "Na fase clara, a energia luminosa quebra a água; os elétrons repõem a clorofila e o oxigênio é liberado como O₂. O CO₂ é consumido na fase escura (ciclo de Calvin), onde se forma a glicose.",
  },
  {
    ref: "cn-05", area: "CN", subtopic: "fisica::Eletrodinâmica I - Corrente, potência, resistores e lâmpadas", difficulty: "media", official: "CN-H5",
    stem: "Um chuveiro elétrico com potência de 5 500 W é ligado a uma rede de 220 V. A intensidade da corrente elétrica que percorre o chuveiro em funcionamento é",
    alternatives: ["5 A.", "12,5 A.", "25 A.", "40 A.", "50 A."], key: "C",
    solution: "P = U · i ⇒ i = P/U = 5 500/220 = 25 A. Esse valor orienta a escolha do disjuntor e da bitola dos fios.",
  },
  {
    ref: "cn-06", area: "CN", subtopic: "fisica::Leis de Newton", difficulty: "facil", official: "CN-H20",
    stem: "Um carrinho de 2 kg, sobre uma superfície horizontal sem atrito, é empurrado e adquire aceleração de 3 m/s². A força resultante sobre o carrinho tem módulo de",
    alternatives: ["0,67 N.", "1,5 N.", "5 N.", "6 N.", "12 N."], key: "D",
    solution: "Pela 2ª Lei de Newton, F = m · a = 2 × 3 = 6 N.",
  },
  {
    ref: "cn-07", area: "CN", subtopic: "fisica::Equação fundamental da ondulatória", difficulty: "media", official: "CN-H1",
    stem: "Uma rádio FM transmite na frequência de 100 MHz. Sabendo que as ondas de rádio se propagam a 3 × 10⁸ m/s, o comprimento de onda dessa transmissão é",
    alternatives: ["0,3 m.", "3 m.", "30 m.", "300 m.", "3 000 m."], key: "B",
    solution: "v = λ · f ⇒ λ = v/f = 3 × 10⁸ / 1 × 10⁸ = 3 m.",
  },
  {
    ref: "cn-08", area: "CN", subtopic: "quimica::Cálculo estequiométrico", difficulty: "media", official: "CN-H24",
    stem: "Na combustão completa do metano, CH₄ + 2 O₂ → CO₂ + 2 H₂O, cada 16 g de metano produzem 44 g de gás carbônico. A queima de 32 g de metano produz",
    alternatives: ["22 g de CO₂.", "44 g de CO₂.", "66 g de CO₂.", "88 g de CO₂.", "176 g de CO₂."], key: "D",
    solution: "A proporção em massa é constante (Lei de Proust): 16 g → 44 g; 32 g (o dobro) → 88 g de CO₂.",
  },
  {
    ref: "cn-09", area: "CN", subtopic: "quimica::pH", difficulty: "facil", official: "CN-H24",
    stem: "Uma amostra de água de chuva tem pH 3 e outra tem pH 5. Em relação à concentração de íons H⁺, a primeira amostra é",
    alternatives: ["2 vezes mais ácida.", "10 vezes mais ácida.", "100 vezes mais ácida.", "1 000 vezes mais ácida.", "0,4 vez mais ácida."], key: "C",
    solution: "pH = −log[H⁺]. Cada unidade a menos multiplica [H⁺] por 10. Diferença de 2 unidades ⇒ 10² = 100 vezes mais íons H⁺.",
  },
  {
    ref: "cn-10", area: "CN", subtopic: "quimica::Tipos e cálculos de concentração", difficulty: "media", official: "CN-H25",
    stem: "Um técnico dissolve 20 g de cloreto de sódio em água suficiente para obter 500 mL de solução. A concentração comum dessa solução é",
    alternatives: ["4 g/L.", "10 g/L.", "25 g/L.", "40 g/L.", "100 g/L."], key: "D",
    solution: "C = massa do soluto / volume da solução = 20 g / 0,5 L = 40 g/L.",
  },
  /* ------------------------------ Humanas ------------------------------ */
  {
    ref: "ch-01", area: "CH", subtopic: "historia::Era Vargas", difficulty: "media", official: "CH-H22",
    support: "Em 1943, o governo reuniu em um único código as leis sobre jornada, férias, salário mínimo e organização sindical. Os sindicatos precisavam do reconhecimento do Ministério do Trabalho para funcionar, e o imposto sindical era recolhido de forma obrigatória.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "As medidas descritas expressam uma característica do governo Vargas, que foi",
    alternatives: [
      "a eliminação de qualquer controle estatal sobre a organização dos trabalhadores.",
      "a incorporação dos trabalhadores urbanos por meio de direitos trabalhistas e de sindicatos vinculados ao Estado.",
      "a extensão imediata e integral dos direitos trabalhistas aos trabalhadores rurais.",
      "a adoção de um modelo liberal que deixava salários e jornadas à negociação livre.",
      "a proibição da existência de sindicatos em todo o território nacional.",
    ],
    key: "B",
    solution: "O texto associa a concessão de direitos (jornada, férias, salário mínimo) ao controle estatal dos sindicatos (reconhecimento ministerial e imposto obrigatório). Essa combinação caracteriza o trabalhismo varguista: inclusão dos trabalhadores urbanos sob tutela do Estado.",
    cpe: {
      command: "Identificar a característica do governo expressa pelas medidas",
      commandOptions: ["Identificar a característica do governo expressa pelas medidas", "Apontar a data de criação das leis trabalhistas", "Comparar o governo Vargas com governos posteriores", "Explicar a origem do salário mínimo no mundo"],
      evidence: "Os sindicatos precisavam do reconhecimento do Ministério do Trabalho para funcionar",
      evidenceOptions: ["Os sindicatos precisavam do reconhecimento do Ministério do Trabalho para funcionar", "Em 1943, o governo reuniu em um único código as leis", "o imposto sindical era recolhido de forma obrigatória", "leis sobre jornada, férias, salário mínimo"],
      distractors: { A: "Contradiz o texto", C: "Extrapola o que o texto afirma", D: "Contradiz o texto", E: "Contradiz o texto" },
    },
  },
  {
    ref: "ch-02", area: "CH", subtopic: "historia::Revolução Industrial", difficulty: "media", official: "CH-H16",
    support: "Na Inglaterra do final do século XVIII, a mecanização da produção têxtil concentrou o trabalho em fábricas movidas a vapor. Cidades como Manchester cresceram rapidamente, recebendo famílias vindas do campo em busca de salário.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "Uma consequência social do processo descrito foi",
    alternatives: [
      "o retorno da população urbana às atividades agrícolas tradicionais.",
      "a formação de um proletariado urbano submetido a longas jornadas fabris.",
      "o fim imediato da desigualdade entre proprietários e trabalhadores.",
      "a redução do ritmo de crescimento das cidades industriais.",
      "a substituição do trabalho assalariado pelo trabalho servil.",
    ],
    key: "B",
    solution: "A concentração da produção em fábricas e o êxodo rural formaram uma classe de trabalhadores assalariados urbanos (proletariado), com jornadas extensas e condições precárias — o oposto das alternativas que falam em retorno ao campo ou fim da desigualdade.",
    cpe: {
      command: "Reconhecer uma consequência social do processo",
      commandOptions: ["Reconhecer uma consequência social do processo", "Identificar a invenção que iniciou o processo", "Localizar a cidade onde o processo começou", "Explicar o funcionamento da máquina a vapor"],
      evidence: "recebendo famílias vindas do campo em busca de salário",
      evidenceOptions: ["recebendo famílias vindas do campo em busca de salário", "a mecanização da produção têxtil", "movidas a vapor", "final do século XVIII"],
      distractors: { A: "Contradiz o texto", C: "Extrapola o que o texto afirma", D: "Contradiz o texto", E: "Confunde causa e consequência" },
    },
  },
  {
    ref: "ch-03", area: "CH", subtopic: "historia::Escravidão no Brasil", difficulty: "dificil", official: "CH-H15",
    support: "A lei de 1850 determinou que as terras devolutas só poderiam ser adquiridas por compra, e não mais por simples ocupação. No mesmo ano, o tráfico atlântico de africanos escravizados foi proibido.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "A relação entre as duas medidas de 1850 indica que a elite agrária buscava",
    alternatives: [
      "garantir terras gratuitas aos libertos e aos futuros imigrantes.",
      "dificultar o acesso à terra por parte de trabalhadores pobres, preservando a mão de obra para as fazendas.",
      "promover a reforma agrária como forma de compensar o fim do tráfico.",
      "estimular a ocupação livre do interior por pequenos agricultores.",
      "extinguir de imediato a escravidão em todo o Império.",
    ],
    key: "B",
    solution: "Com o fim do tráfico, a mão de obra escravizada tenderia a escassear. Ao exigir compra para o acesso à terra, a lei impedia que libertos, pobres e imigrantes se tornassem pequenos proprietários, mantendo-os disponíveis como trabalhadores para os grandes proprietários.",
    cpe: {
      command: "Inferir o objetivo da elite a partir da relação entre as medidas",
      commandOptions: ["Inferir o objetivo da elite a partir da relação entre as medidas", "Descrever o funcionamento do tráfico atlântico", "Datar a abolição da escravidão", "Listar as regiões produtoras de café"],
      evidence: "só poderiam ser adquiridas por compra, e não mais por simples ocupação",
      evidenceOptions: ["só poderiam ser adquiridas por compra, e não mais por simples ocupação", "o tráfico atlântico de africanos escravizados foi proibido", "No mesmo ano", "terras devolutas"],
      distractors: { A: "Contradiz o texto", C: "Extrapola o que o texto afirma", D: "Contradiz o texto", E: "Extrapola o que o texto afirma" },
    },
  },
  {
    ref: "ch-04", area: "CH", subtopic: "geografia::Fuso horário", difficulty: "media", official: "CH-H6",
    stem: "Uma videochamada foi marcada para as 10 h no horário de Brasília (UTC−3). Um participante em Tóquio (UTC+9) entrará na chamada, em seu horário local, às",
    alternatives: ["7 h do mesmo dia.", "13 h do mesmo dia.", "19 h do mesmo dia.", "22 h do mesmo dia.", "10 h do dia seguinte."], key: "D",
    solution: "A diferença entre UTC+9 e UTC−3 é de 12 horas, com Tóquio adiantada. 10 h + 12 h = 22 h do mesmo dia.",
  },
  {
    ref: "ch-05", area: "CH", subtopic: "geografia::Transição demográfica", difficulty: "media", official: "CH-H8",
    support: "Nas últimas décadas, a taxa de fecundidade no Brasil caiu para menos de dois filhos por mulher, enquanto a expectativa de vida aumentou de forma contínua.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "A combinação de fenômenos descrita tem como tendência para a estrutura etária do país",
    alternatives: ["o alargamento da base da pirâmide etária.", "o envelhecimento da população, com aumento da proporção de idosos.", "o aumento da proporção de crianças na população.", "a estabilização definitiva do número de habitantes jovens.", "o crescimento acelerado da natalidade."], key: "B",
    solution: "Menos nascimentos estreitam a base da pirâmide; maior longevidade alarga o topo. O resultado é o envelhecimento populacional, com impactos na previdência, na saúde e no mercado de trabalho.",
    cpe: {
      command: "Identificar a tendência da estrutura etária",
      commandOptions: ["Identificar a tendência da estrutura etária", "Calcular a taxa de fecundidade", "Explicar as causas da queda da natalidade", "Comparar o Brasil com outros países"],
      evidence: "a taxa de fecundidade no Brasil caiu para menos de dois filhos por mulher",
      evidenceOptions: ["a taxa de fecundidade no Brasil caiu para menos de dois filhos por mulher", "Nas últimas décadas", "de forma contínua", "no Brasil"],
      distractors: { A: "Contradiz o texto", C: "Contradiz o texto", D: "Extrapola o que o texto afirma", E: "Contradiz o texto" },
    },
  },
  {
    ref: "ch-06", area: "CH", subtopic: "sociologia::Max Weber", difficulty: "media", official: "CH-H23",
    support: "Em uma repartição pública, os cargos são ocupados por concurso, as decisões seguem regulamentos escritos e cada servidor responde a uma hierarquia definida, independentemente de laços pessoais.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "Na sociologia de Max Weber, a situação descrita exemplifica a dominação",
    alternatives: ["tradicional, baseada nos costumes herdados.", "carismática, baseada nas qualidades extraordinárias de um líder.", "racional-legal, baseada em regras impessoais e na burocracia.", "patrimonial, baseada na confusão entre público e privado.", "religiosa, baseada na autoridade sagrada."], key: "C",
    solution: "Concurso, regulamentos escritos e hierarquia impessoal são marcas da burocracia, forma típica da dominação racional-legal: obedece-se à regra e ao cargo, não à pessoa.",
    cpe: {
      command: "Classificar o tipo de dominação descrito",
      commandOptions: ["Classificar o tipo de dominação descrito", "Criticar o funcionamento do serviço público", "Explicar o conceito de ação social", "Identificar o autor da teoria"],
      evidence: "as decisões seguem regulamentos escritos",
      evidenceOptions: ["as decisões seguem regulamentos escritos", "Em uma repartição pública", "cada servidor responde", "laços pessoais"],
      distractors: { A: "Não responde ao comando", B: "Contradiz o texto", D: "Contradiz o texto", E: "Não responde ao comando" },
    },
  },
  {
    ref: "ch-07", area: "CH", subtopic: "filosofia::Empirismo e Racionalismo", difficulty: "dificil", official: "CH-H14",
    support: "Um filósofo afirma que a mente, ao nascer, é como uma folha em branco, e que todas as ideias provêm da experiência sensível e da reflexão sobre ela.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "A posição apresentada opõe-se diretamente à tese de que",
    alternatives: ["o conhecimento depende dos sentidos.", "existem ideias inatas, presentes na razão independentemente da experiência.", "a experiência é a origem das ideias simples.", "a reflexão atua sobre as impressões sensíveis.", "a observação é importante para a ciência."], key: "B",
    solution: "A imagem da folha em branco (tábula rasa) é empirista: nega ideias inatas. A tese oposta é a racionalista do inatismo, defendida por Descartes, segundo a qual certas ideias estão na razão desde o nascimento.",
    cpe: {
      command: "Identificar a tese contrária à posição apresentada",
      commandOptions: ["Identificar a tese contrária à posição apresentada", "Resumir a posição do filósofo", "Nomear o filósofo citado", "Explicar o que é reflexão"],
      evidence: "a mente, ao nascer, é como uma folha em branco",
      evidenceOptions: ["a mente, ao nascer, é como uma folha em branco", "todas as ideias provêm da experiência sensível", "Um filósofo afirma", "da reflexão sobre ela"],
      distractors: { A: "Não responde ao comando", C: "Não responde ao comando", D: "Não responde ao comando", E: "Reduz ou generaliza indevidamente" },
    },
  },
  {
    ref: "ch-08", area: "CH", subtopic: "geografia::Problemas ambientais gerais", difficulty: "facil", official: "CH-H27",
    stem: "Nas grandes cidades, a substituição da vegetação por asfalto e concreto, somada à concentração de veículos e edifícios, eleva a temperatura das áreas centrais em relação à periferia. Esse fenômeno é chamado de",
    alternatives: ["inversão térmica.", "chuva ácida.", "ilha de calor.", "efeito Doppler.", "eutrofização."], key: "C",
    solution: "Superfícies impermeáveis absorvem e reemitem calor, e há menos evapotranspiração. O resultado é a ilha de calor urbana. A inversão térmica é outro fenômeno (camada de ar frio presa sob ar quente).",
  },
  /* ------------------------------ Linguagens ------------------------------ */
  {
    ref: "lc-01", area: "LC", subtopic: "lingua-portuguesa::Funções da linguagem", difficulty: "media", official: "LC-H19",
    support: "Poema é palavra que pensa a própria palavra: cada verso pergunta o que é um verso, e a rima discute por que precisa rimar.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "No texto, predomina a função da linguagem",
    alternatives: ["referencial, centrada na informação objetiva.", "emotiva, centrada nos sentimentos do emissor.", "conativa, centrada no convencimento do leitor.", "metalinguística, centrada no próprio código.", "fática, centrada na manutenção do contato."], key: "D",
    solution: "O texto usa a linguagem poética para falar da própria poesia (verso, rima): é a linguagem tratando do código, característica da função metalinguística.",
    cpe: {
      command: "Identificar a função da linguagem predominante",
      commandOptions: ["Identificar a função da linguagem predominante", "Interpretar o sentimento do poeta", "Classificar o gênero textual", "Analisar a métrica dos versos"],
      evidence: "palavra que pensa a própria palavra",
      evidenceOptions: ["palavra que pensa a própria palavra", "cada verso pergunta", "por que precisa rimar", "Poema é"],
      distractors: { A: "Não responde ao comando", B: "Extrapola o que o texto afirma", C: "Contradiz o texto", E: "Não responde ao comando" },
    },
  },
  {
    ref: "lc-02", area: "LC", subtopic: "lingua-portuguesa::Variante linguística", difficulty: "media", official: "LC-H26",
    support: "— Ô, sô, ocê vai no arraiá amanhã? — perguntou o rapaz, com o sotaque típico do interior de Minas, à prima recém-chegada da capital.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "As marcas linguísticas do trecho evidenciam",
    alternatives: ["um erro gramatical que deve ser corrigido para que haja comunicação.", "uma variedade regional legítima, adequada à situação informal.", "o uso da norma-padrão exigida em qualquer situação.", "a incapacidade de o falante compreender a prima.", "um registro técnico próprio de documentos oficiais."], key: "B",
    solution: "“Sô”, “ocê” e “arraiá” são marcas de uma variedade regional, plenamente funcional em uma conversa informal entre parentes. Tratá-las como erro expressa preconceito linguístico.",
    cpe: {
      command: "Reconhecer o que as marcas linguísticas evidenciam",
      commandOptions: ["Reconhecer o que as marcas linguísticas evidenciam", "Corrigir a fala do rapaz", "Identificar a festa citada", "Classificar o tipo de narrador"],
      evidence: "com o sotaque típico do interior de Minas",
      evidenceOptions: ["com o sotaque típico do interior de Minas", "perguntou o rapaz", "recém-chegada da capital", "amanhã"],
      distractors: { A: "Reduz ou generaliza indevidamente", C: "Contradiz o texto", D: "Extrapola o que o texto afirma", E: "Contradiz o texto" },
    },
  },
  {
    ref: "lc-03", area: "LC", subtopic: "lingua-portuguesa::Gêneros textuais", difficulty: "facil", official: "LC-H18",
    support: "Ingredientes: 2 xícaras de arroz, 1 cebola picada, sal a gosto. Modo de preparo: refogue a cebola, acrescente o arroz e cubra com água quente. Cozinhe em fogo baixo por 15 minutos.",
    stem: "O texto pertence ao gênero receita culinária, o que se comprova sobretudo pela",
    alternatives: ["presença de personagens e conflito.", "organização em lista de ingredientes e instruções com verbos no imperativo.", "defesa de uma opinião sobre alimentação saudável.", "narração de fatos ocorridos no passado.", "rima entre as palavras finais das frases."], key: "B",
    solution: "A receita é um gênero instrucional: apresenta ingredientes em lista e passos com verbos no imperativo (refogue, acrescente, cozinhe), visando orientar uma ação.",
  },
  {
    ref: "lc-04", area: "LC", subtopic: "lingua-portuguesa::Coesão e coerência", difficulty: "media", official: "LC-H18",
    support: "O número de leitores de livros digitais cresceu na última década; entretanto, as vendas de livros impressos permaneceram estáveis em várias regiões.",
    supportSource: "Texto elaborado pela equipe NEXO (amostra sintética).",
    stem: "No período, o conector “entretanto” estabelece entre as orações uma relação de",
    alternatives: ["causa.", "conclusão.", "oposição.", "adição.", "finalidade."], key: "C",
    solution: "“Entretanto” é conjunção adversativa: apresenta um fato que contrasta com a expectativa criada pela primeira oração (crescimento do digital vs. estabilidade do impresso).",
    cpe: {
      command: "Identificar a relação estabelecida pelo conector",
      commandOptions: ["Identificar a relação estabelecida pelo conector", "Resumir as ideias do texto", "Interpretar o motivo do crescimento", "Classificar o gênero do texto"],
      evidence: "as vendas de livros impressos permaneceram estáveis",
      evidenceOptions: ["as vendas de livros impressos permaneceram estáveis", "cresceu na última década", "em várias regiões", "O número de leitores"],
      distractors: { A: "Confunde causa e consequência", B: "Não responde ao comando", D: "Reduz ou generaliza indevidamente", E: "Não responde ao comando" },
    },
  },
  {
    ref: "lc-05", area: "LC", subtopic: "lingua-portuguesa::Figuras de linguagem ligadas ao aspecto semântico", difficulty: "media", official: "LC-H16",
    support: "A cidade é um formigueiro às seis da tarde.",
    stem: "No verso, a construção de sentido baseia-se em uma",
    alternatives: ["comparação explícita, marcada pelo conectivo “como”.", "metáfora, que aproxima a cidade e o formigueiro sem conectivo comparativo.", "hipérbole, que exagera o número exato de pessoas.", "ironia, que afirma o contrário do que se pensa.", "onomatopeia, que imita sons da cidade."], key: "B",
    solution: "Não há conectivo comparativo: a cidade É um formigueiro. A aproximação implícita (movimento intenso de pessoas) caracteriza a metáfora.",
  },
  {
    ref: "lc-06", area: "LC", subtopic: "literatura::Modernismo 1º Fase", difficulty: "dificil", official: "LC-H15",
    support: "Fora o soneto de regras rígidas, fora a palavra empoeirada dos salões! Queremos o verso livre, a fala das ruas e o Brasil sem retoque.",
    supportSource: "Manifesto fictício elaborado pela equipe NEXO (amostra sintética).",
    stem: "O manifesto dialoga com o projeto da primeira geração modernista brasileira ao defender",
    alternatives: ["o retorno às formas fixas e ao vocabulário erudito.", "a ruptura com o academicismo e a valorização da linguagem coloquial e da identidade nacional.", "a idealização do indígena nos moldes românticos.", "a objetividade científica do Naturalismo.", "a religiosidade e o rebuscamento barrocos."], key: "B",
    solution: "Rejeição do soneto e da linguagem acadêmica, defesa do verso livre, da fala cotidiana e de um Brasil sem idealização: são bandeiras da fase heroica do Modernismo (Semana de 1922).",
    cpe: {
      command: "Relacionar o manifesto ao projeto da 1ª geração modernista",
      commandOptions: ["Relacionar o manifesto ao projeto da 1ª geração modernista", "Identificar o autor do manifesto", "Classificar a métrica do texto", "Datar a publicação do manifesto"],
      evidence: "Queremos o verso livre, a fala das ruas",
      evidenceOptions: ["Queremos o verso livre, a fala das ruas", "Fora o soneto", "dos salões", "sem retoque"],
      distractors: { A: "Contradiz o texto", C: "Não responde ao comando", D: "Não responde ao comando", E: "Contradiz o texto" },
    },
  },
  {
    ref: "lc-07", area: "LC", subtopic: "lingua-estrangeira::Vocabulário e tema do texto", difficulty: "media", language: "ingles", official: "LC-H5",
    support: "Community gardens are turning empty city lots into green spaces. Neighbors grow vegetables together, share tools and teach children where food comes from.",
    supportSource: "Text written by the NEXO team (synthetic sample).",
    stem: "O tema central do texto é",
    alternatives: ["a venda de terrenos urbanos vazios.", "o cultivo coletivo de hortas em espaços urbanos e seus benefícios sociais.", "a proibição de crianças em jardins públicos.", "o aumento do preço dos vegetais nas cidades.", "a construção de prédios em áreas verdes."], key: "B",
    solution: "“Community gardens”, “grow vegetables together” e “share tools” indicam hortas comunitárias em terrenos urbanos, com benefícios sociais e educativos.",
  },
  {
    ref: "lc-08", area: "LC", subtopic: "lingua-estrangeira::Vocabulário e tema do texto", difficulty: "facil", language: "espanhol", official: "LC-H5",
    support: "La biblioteca del barrio abre los sábados por la tarde con talleres gratuitos de lectura para niños y adultos mayores.",
    supportSource: "Texto escrito por el equipo NEXO (muestra sintética).",
    stem: "O texto informa que a biblioteca do bairro",
    alternatives: ["fecha aos sábados.", "oferece oficinas gratuitas de leitura aos sábados à tarde.", "cobra pelas oficinas de leitura.", "atende apenas crianças.", "funciona somente pela manhã."], key: "B",
    solution: "“Abre los sábados por la tarde con talleres gratuitos de lectura para niños y adultos mayores”: abre aos sábados à tarde, com oficinas gratuitas para crianças e idosos.",
  },
];

export { REASONS as CPE_REASONS };
