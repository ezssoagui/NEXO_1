/**
 * Classificação automática DETERMINÍSTICA (sem IA) de questões na taxonomia controlada (3.9, 3.10).
 * Usada no acervo provisório decidido pelos sócios: o resultado é gravado com origin="automatica" e
 * confidence="inferida"; a curadoria humana substitui depois. Puro e testável.
 */
export type NodeLite = { skillId: string; slug: string; name: string; topicName: string; disciplineSlug: string; areaCode: string; relevance: string };
export type ClassifyInput = { areaCode: string; language: string | null; text: string };
export type ClassifyResult = { skillId: string; disciplineSlug: string; score: number; confidence: "alta" | "media" | "baixa"; via: "palavras_chave" | "padrao_disciplina" | "padrao_area" };

const STOP = new Set("para pela pelo pelos pelas como mais menos entre sobre esse essa este esta isso aquele aquela suas seus uma umas uns com sem por dos das nos nas aos que qual quais quando onde todos todas cada outro outra muito pouco ainda tambem apenas texto textos acordo segundo partir maior menor sendo sera foram teoria completa geral basica principais tipos estudo conceitos fundamentos relacoes cultura corpo identidade praticas pratica sociedade social vida mundo brasil brasileiro brasileira problemas problema aspectos processo processos formacao producao sistema sistemas seres humano humana historico elementos".split(" "));

export function normalize(s: string): string {
  return ` ${s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9%/ ]+/g, " ").replace(/\s+/g, " ").trim()} `;
}

function tokens(s: string): string[] {
  return normalize(s).trim().split(" ").filter((t) => t.length >= 4 && !STOP.has(t));
}

/** prefixo de até 7 letras cobre plurais e derivações (fotossintese/fotossintetico) */
function stem(t: string): string {
  return t.length > 7 ? t.slice(0, 7) : t;
}

function hits(text: string, keyword: string): number {
  const k = normalize(keyword).trim();
  if (!k) return 0;
  if (k.includes(" ")) return Math.min(3, text.split(` ${k}`).length - 1);
  let n = 0;
  let i = text.indexOf(` ${stem(k)}`);
  while (i !== -1 && n < 3) {
    n += 1;
    i = text.indexOf(` ${stem(k)}`, i + 1);
  }
  return n;
}

/** termos típicos de cada disciplina no ENEM */
const DISCIPLINE_KEYWORDS: Record<string, string[]> = {
  matematica: ["calcul", "valor", "numero", "porcent", "total", "medida", "metros", "area", "volume", "grafico", "tabela", "media", "probabilidade", "funcao", "razao", "reais", "quantidade", "angulo", "triangulo", "equacao"],
  biologia: ["celula", "organismo", "especie", "gene", "dna", "doenca", "planta", "animal", "ecossistema", "populacao", "evolucao", "bacteria", "virus", "sangue", "hormonio", "vacina", "proteina", "enzima"],
  fisica: ["energia", "velocidade", "forca", "corrente", "tensao", "potencia", "onda", "frequencia", "temperatura", "calor", "luz", "lente", "espelho", "pressao", "aceleracao", "massa", "campo", "eletric", "magnet"],
  quimica: ["reacao", "molecula", "atomo", "mol", "solucao", "concentracao", "acido", "base", "ph", "composto", "elemento", "ligacao", "organic", "combust", "oxida", "quimic", "substancia", "polimero"],
  historia: ["seculo", "colonial", "imperio", "republica", "revolucao", "guerra", "escrav", "ditadura", "governo", "rei", "historic", "medieval", "feudal", "independencia", "vargas", "civiliz", "antiguidade"],
  geografia: ["clima", "relevo", "territorio", "urban", "cidade", "rural", "agricult", "agronegocio", "migracao", "populacao", "espaco geografico", "regiao", "economia", "industria", "globaliz", "mapa", "bacia", "solo", "vegetacao", "energia"],
  sociologia: ["sociedade", "social", "cultura", "trabalho", "desigualdade", "cidadania", "movimento social", "durkheim", "weber", "marx", "consumo", "identidade", "genero", "violencia"],
  filosofia: ["filosof", "razao", "etica", "moral", "conhecimento", "verdade", "platao", "aristoteles", "kant", "descartes", "socrates", "hobbes", "locke", "rousseau", "nietzsche", "liberdade", "virtude"],
  "lingua-portuguesa": ["texto", "autor", "leitor", "linguagem", "palavra", "expressao", "sentido", "genero", "variedade", "norma", "argument", "coesao", "trecho"],
  literatura: ["poema", "poeta", "romance", "narrador", "narradora", "conto", "novela", "poesia", "eu lirico", "lirico", "escritor", "verso", "estrofe", "narrador", "personagem", "literari", "modernis", "romantis", "barroco", "realis", "cronica", "conto"],
  artes: ["arte", "artista", "obra", "pintura", "escultura", "museu", "exposicao", "estetic", "musica", "teatro", "danca", "fotografia", "cinema"],
  "educacao-fisica": ["esporte", "corpo", "corporal", "atividade fisica", "exercicio", "jogo", "danca", "luta", "saude", "atleta", "pratica corporal"],
  "tecnologias-comunicacao": ["internet", "digital", "rede social", "tecnologia", "virtual", "aplicativo", "online", "midia", "informacao"],
};

/** termos típicos por subtópico (disciplina + prefixo do nome no currículo v1) */
const SUBTOPIC_KEYWORDS: Array<{ d: string; s: string; k: string[] }> = [
  { d: "matematica", s: "Porcentagem", k: ["%", "porcent", "percentual"] },
  { d: "matematica", s: "Desconto", k: ["desconto", "abatimento", "promocao"] },
  { d: "matematica", s: "Juros", k: ["juros", "montante", "capital", "aplicacao financeira", "parcela"] },
  { d: "matematica", s: "Escala", k: ["escala", "maquete", "planta baixa", "mapa"] },
  { d: "matematica", s: "Razões e proporções", k: ["razao", "proporc", "densidade demografica", "consumo medio"] },
  { d: "matematica", s: "Regra de três", k: ["diretamente proporcional", "inversamente proporcional"] },
  { d: "matematica", s: "Frações", k: ["fracao", "fracoes", "metade", "terco"] },
  { d: "matematica", s: "MMC", k: ["mmc", "mdc", "multiplo", "divisor", "simultaneamente"] },
  { d: "matematica", s: "Notação científica", k: ["notacao cientifica", "potencia de 10", "ordem de grandeza"] },
  { d: "matematica", s: "Medidas de tendência central", k: ["media", "mediana", "moda", "desvio padrao", "variancia"] },
  { d: "matematica", s: "Gráficos e tabelas", k: ["grafico", "tabela", "infografico", "eixo"] },
  { d: "matematica", s: "Probabilidade", k: ["probabilidade", "chance", "sorteio", "aleatori", "sorteado"] },
  { d: "matematica", s: "Princípio fundamental da contagem", k: ["maneiras", "possibilidades", "senha", "placa", "codigo"] },
  { d: "matematica", s: "Combinação", k: ["combinac", "comissao", "grupo de"] },
  { d: "matematica", s: "Permutação", k: ["anagrama", "permuta", "fila", "ordem"] },
  { d: "matematica", s: "Funções do 1º grau", k: ["funcao afim", "taxa fixa", "valor fixo", "linear", "reta"] },
  { d: "matematica", s: "Função quadrática", k: ["parabola", "quadratic", "vertice", "valor maximo", "valor minimo", "segundo grau"] },
  { d: "matematica", s: "Função exponencial", k: ["exponencial", "dobra", "triplica", "crescimento", "decaimento"] },
  { d: "matematica", s: "Logaritmo", k: ["logaritmo", "log"] },
  { d: "matematica", s: "Progressão Aritmética", k: ["progressao aritmetica", "sequencia", "termo", "razao constante"] },
  { d: "matematica", s: "Progressão Geométrica", k: ["progressao geometrica"] },
  { d: "matematica", s: "Teorema de pitágoras", k: ["pitagoras", "hipotenusa", "cateto", "diagonal"] },
  { d: "matematica", s: "Área de todas as figuras planas", k: ["area", "metros quadrados", "m2", "terreno", "piso", "retangul", "quadrado"] },
  { d: "matematica", s: "Estudo do Circulo", k: ["circunferencia", "circulo", "raio", "diametro", "circular"] },
  { d: "matematica", s: "Ângulos", k: ["angulo", "graus"] },
  { d: "matematica", s: "Semelhança de triângulos", k: ["semelhan", "sombra", "proporcionais"] },
  { d: "matematica", s: "Trigonometria no triângulo retângulo", k: ["seno", "cosseno", "tangente", "inclinacao", "rampa"] },
  { d: "matematica", s: "Prismas", k: ["prisma", "paralelepipedo", "cubo", "caixa"] },
  { d: "matematica", s: "Pirâmides", k: ["piramide"] },
  { d: "matematica", s: "Cilindros", k: ["cilindr", "reservatorio", "tanque", "lata"] },
  { d: "matematica", s: "Cones", k: ["cone", "conico"] },
  { d: "matematica", s: "Esferas", k: ["esfera", "esferic"] },
  { d: "matematica", s: "Poliedros", k: ["poliedro", "vertices", "arestas", "faces"] },
  { d: "matematica", s: "Geometria analítica", k: ["plano cartesiano", "coordenad", "ponto"] },
  { d: "matematica", s: "Sistemas Lineares", k: ["sistema", "equacoes"] },
  { d: "matematica", s: "Tipos de matrizes", k: ["matriz"] },
  { d: "fisica", s: "Eletrodinâmica I", k: ["corrente", "resistor", "resistencia", "voltagem", "tensao", "potencia", "kwh", "lampada", "chuveiro", "circuito", "watt"] },
  { d: "fisica", s: "Eletrodinâmica II", k: ["associacao", "serie", "paralelo", "capacitor"] },
  { d: "fisica", s: "Eletrostática I", k: ["carga eletrica", "eletriza", "coulomb", "campo eletrico"] },
  { d: "fisica", s: "Campo magnético", k: ["magnet", "ima", "bussola", "campo magnetico"] },
  { d: "fisica", s: "Indução eletromagnética", k: ["inducao", "bobina", "gerador", "dinamo", "espira"] },
  { d: "fisica", s: "Transformadores", k: ["transformador"] },
  { d: "fisica", s: "Equação fundamental da ondulatória", k: ["onda", "frequencia", "comprimento de onda", "hertz"] },
  { d: "fisica", s: "Acústica", k: ["som", "sonor", "ruido", "decibel", "eco"] },
  { d: "fisica", s: "Ressonância", k: ["ressonancia", "vibrac"] },
  { d: "fisica", s: "Efeito Doppler", k: ["doppler"] },
  { d: "fisica", s: "Lentes esféricas", k: ["lente", "oculos", "miopia", "hipermetropia", "foco"] },
  { d: "fisica", s: "Espelhos", k: ["espelho"] },
  { d: "fisica", s: "Refração", k: ["refrac", "indice de refracao"] },
  { d: "fisica", s: "Calor específico", k: ["calor especifico", "caloria", "aquecimento", "aquecer"] },
  { d: "fisica", s: "Propagação de calor", k: ["conducao", "conveccao", "irradiacao", "isolante", "condutor termico"] },
  { d: "fisica", s: "Mudança de estado físico", k: ["fusao", "vaporizacao", "ebulicao", "condensacao", "evaporacao"] },
  { d: "fisica", s: "Dilatação térmica", k: ["dilata"] },
  { d: "fisica", s: "Maquinas térmicas", k: ["maquina termica", "motor", "rendimento", "combustao"] },
  { d: "fisica", s: "Transformações gasosas", k: ["gas", "pressao", "volume", "isotermic"] },
  { d: "fisica", s: "Movimento uniforme", k: ["velocidade media", "km/h", "distancia", "tempo de percurso"] },
  { d: "fisica", s: "Movimento uniforme variado", k: ["aceleracao", "freia", "frenagem"] },
  { d: "fisica", s: "Leis de Newton", k: ["forca", "newton", "inercia", "acao e reacao"] },
  { d: "fisica", s: "Força de atrito", k: ["atrito", "derrapa"] },
  { d: "fisica", s: "Energia cinética", k: ["energia cinetica"] },
  { d: "fisica", s: "Energia potencial", k: ["energia potencial", "altura", "queda"] },
  { d: "fisica", s: "Trabalho", k: ["trabalho realizado"] },
  { d: "fisica", s: "Hidrostática", k: ["empuxo", "flutua", "pressao hidrostatica", "densidade", "submerso"] },
  { d: "fisica", s: "Gravitação", k: ["gravitac", "orbita", "satelite", "planeta", "kepler"] },
  { d: "fisica", s: "Estática", k: ["equilibrio", "alavanca", "torque", "momento"] },
  { d: "quimica", s: "Cálculo estequiométrico", k: ["estequiom", "mol", "massa molar", "rendimento", "reagente", "produzid"] },
  { d: "quimica", s: "Tipos e cálculos de concentração", k: ["concentracao", "mg/l", "g/l", "ppm", "solucao"] },
  { d: "quimica", s: "Diluição", k: ["diluic", "diluir"] },
  { d: "quimica", s: "pH", k: ["ph", "acidez", "basicidade", "alcalin"] },
  { d: "quimica", s: "Ácidos", k: ["acido"] },
  { d: "quimica", s: "Pilhas eletroquímicas", k: ["pilha", "bateria", "eletrodo", "potencial de reducao", "anodo", "catodo"] },
  { d: "quimica", s: "Eletrólise", k: ["eletrolise", "galvaniz"] },
  { d: "quimica", s: "Reações de oxirredução", k: ["oxirreduc", "oxida", "reduz", "corrosao", "ferrugem"] },
  { d: "quimica", s: "Entalpia", k: ["entalpia", "endotermic", "exotermic", "calor liberado", "kj"] },
  { d: "quimica", s: "Constante de equilíbrio", k: ["equilibrio quimico", "constante de equilibrio"] },
  { d: "quimica", s: "Deslocamento de equilíbrio", k: ["le chatelier", "deslocamento"] },
  { d: "quimica", s: "Fatores que afetam a velocidade", k: ["velocidade da reacao", "catalis", "cinetica"] },
  { d: "quimica", s: "Leis da radioatividade", k: ["radioativ", "radiacao", "nuclear", "isotopo"] },
  { d: "quimica", s: "Meia vida", k: ["meia vida", "meia-vida"] },
  { d: "quimica", s: "Hidrocarbonetos", k: ["hidrocarboneto", "petroleo", "metano", "gasolina"] },
  { d: "quimica", s: "Funções oxigenadas", k: ["alcool", "etanol", "aldeido", "cetona", "acido carboxilico", "ester", "eter"] },
  { d: "quimica", s: "Funções Nitrogenadas", k: ["amina", "amida", "nitrogenad"] },
  { d: "quimica", s: "Polímeros", k: ["polimero", "plastico", "monomero", "polietileno", "pet"] },
  { d: "quimica", s: "Isomeria", k: ["isomer"] },
  { d: "quimica", s: "Saponificação", k: ["sabao", "detergente", "saponifica", "tensoativo"] },
  { d: "quimica", s: "Métodos de separação de misturas", k: ["destilac", "filtrac", "decantac", "separacao", "centrifuga"] },
  { d: "quimica", s: "Forças e ligações Intermoleculares", k: ["intermolecular", "ponte de hidrogenio", "polaridade", "solubilidade"] },
  { d: "quimica", s: "Ligações químicas", k: ["ligacao ionica", "ligacao covalente", "ligacao quimica"] },
  { d: "quimica", s: "Estudo da Tabela Periódica", k: ["tabela periodica", "elemento quimico", "familia"] },
  { d: "biologia", s: "Matéria e Energia nos Ecossistemas", k: ["cadeia alimentar", "teia alimentar", "nivel trofico", "produtor", "consumidor", "decompositor"] },
  { d: "biologia", s: "Dinâmica das Populações", k: ["populac", "crescimento populacional", "densidade"] },
  { d: "biologia", s: "Dinâmica das Comunidades", k: ["mutualismo", "parasitismo", "competicao", "predacao", "comensalismo", "relacao ecologica"] },
  { d: "biologia", s: "Ciclo do nitrogênio", k: ["nitrogenio", "nitrificac", "fixacao"] },
  { d: "biologia", s: "Ciclo da água", k: ["ciclo da agua", "transpiracao"] },
  { d: "biologia", s: "Bioacumulação", k: ["bioacumul", "magnificac", "mercurio", "metal pesado", "pesticida", "agrotoxico"] },
  { d: "biologia", s: "Biomas Terrestres e Aquáticos", k: ["bioma", "cerrado", "caatinga", "amazonia", "mata atlantica", "pantanal", "manguezal"] },
  { d: "biologia", s: "Desmatamento e extinção", k: ["desmatamento", "extincao", "biodiversidade", "fragmentac"] },
  { d: "biologia", s: "Poluição da água", k: ["eutrofiz", "esgoto", "poluicao da agua"] },
  { d: "biologia", s: "Poluição do ar", k: ["poluicao do ar", "efeito estufa", "chuva acida", "camada de ozonio"] },
  { d: "biologia", s: "Fotossíntese", k: ["fotossintese", "clorofila", "cloroplasto"] },
  { d: "biologia", s: "Respiração Celular", k: ["respiracao celular", "mitocondria", "atp", "glicose"] },
  { d: "biologia", s: "Fermentação", k: ["fermentac", "levedura"] },
  { d: "biologia", s: "Organelas citoplasmáticas", k: ["organela", "lisossomo", "ribossomo", "complexo golgiense", "reticulo"] },
  { d: "biologia", s: "Envoltórios Celulares", k: ["membrana plasmatica", "parede celular", "osmose", "transporte ativo"] },
  { d: "biologia", s: "Mitose", k: ["mitose", "divisao celular"] },
  { d: "biologia", s: "Meiose", k: ["meiose", "gameta"] },
  { d: "biologia", s: "Primeira Lei de Mendel", k: ["mendel", "alelo", "dominante", "recessiv", "heterozig", "homozig", "genotipo", "fenotipo"] },
  { d: "biologia", s: "Grupos Sanguíneos", k: ["sanguineo", "abo", "fator rh", "transfusao"] },
  { d: "biologia", s: "Herança sexual", k: ["ligada ao x", "daltonismo", "hemofilia", "cromossomo x"] },
  { d: "biologia", s: "Evolução", k: ["evoluc", "selecao natural", "darwin", "lamarck", "adaptac", "especiac"] },
  { d: "biologia", s: "Origem da vida", k: ["origem da vida", "abiogenese", "biogenese"] },
  { d: "biologia", s: "Vírus e Príons", k: ["virus", "viral"] },
  { d: "biologia", s: "Principais viroses", k: ["dengue", "zika", "chikungunya", "febre amarela", "covid", "coronavirus", "hiv", "aids", "sarampo", "gripe"] },
  { d: "biologia", s: "Bactérias", k: ["bacteria", "bacteriano", "antibiotico"] },
  { d: "biologia", s: "Principais bacterioses", k: ["tuberculose", "colera", "leptospirose", "hanseniase", "tetano"] },
  { d: "biologia", s: "Principais protozooses", k: ["malaria", "chagas", "toxoplasmose", "protozoario", "leishmaniose"] },
  { d: "biologia", s: "Fungos", k: ["fungo", "cogumelo", "micose"] },
  { d: "biologia", s: "Sistema Imune", k: ["vacina", "anticorpo", "antigeno", "imunidade", "soro", "imunologic"] },
  { d: "biologia", s: "Sistema Endócrino", k: ["hormonio", "insulina", "glandula", "diabetes", "tireoide"] },
  { d: "biologia", s: "Sistema Digestório", k: ["digest", "estomago", "intestino", "figado"] },
  { d: "biologia", s: "Sistema Nervoso", k: ["neuronio", "sinapse", "cerebro", "nervos"] },
  { d: "biologia", s: "Sistema Cardiovascular", k: ["coracao", "sangue", "arteria", "veia", "circulac"] },
  { d: "biologia", s: "Sistema Respiratório", k: ["pulmao", "pulmoes", "alveolo", "respiratori"] },
  { d: "biologia", s: "Sistema Excretor", k: ["rim", "rins", "urina", "nefron"] },
  { d: "biologia", s: "Hormônios Vegetais", k: ["auxina", "giberelina", "etileno", "fitormonio"] },
  { d: "biologia", s: "Angiospermas", k: ["flor", "fruto", "semente", "polinizac", "angiosperma"] },
  { d: "biologia", s: "Artrópodes", k: ["inseto", "artropode", "aracnideo", "crustaceo", "abelha"] },
  { d: "biologia", s: "Biotecnologia e engenharia genética", k: ["transgenic", "clonagem", "biotecnolog", "engenharia genetica", "crispr", "dna recombinante"] },
  { d: "biologia", s: "Células tronco", k: ["celula tronco", "celulas tronco"] },
  { d: "historia", s: "Escravidão no Brasil", k: ["escrav", "quilombo", "abolic", "africanos", "senzala"] },
  { d: "historia", s: "Colonização", k: ["colonia", "colonial", "colonizac", "metropole", "portugal", "capitania"] },
  { d: "historia", s: "Indígenas", k: ["indigena", "indio", "povos originarios", "aldeia", "tupi"] },
  { d: "historia", s: "Economia açucareira", k: ["acucar", "engenho", "canavial"] },
  { d: "historia", s: "Economia mineradora", k: ["mineracao", "ouro", "minas gerais", "diamante"] },
  { d: "historia", s: "Independência do Brasil", k: ["independencia do brasil", "dom pedro i"] },
  { d: "historia", s: "Segundo reinado", k: ["segundo reinado", "dom pedro ii", "imperio do brasil"] },
  { d: "historia", s: "Imigração Europeia", k: ["imigrante", "imigracao", "colonos italianos"] },
  { d: "historia", s: "República das oligarquias", k: ["oligarquia", "coronelismo", "cafe com leite", "republica velha", "canudos"] },
  { d: "historia", s: "Era Vargas", k: ["vargas", "estado novo", "clt", "trabalhismo", "getulio"] },
  { d: "historia", s: "Governo JK", k: ["juscelino", "brasilia", "desenvolvimentismo", "plano de metas"] },
  { d: "historia", s: "Regime Militar", k: ["ditadura", "militar", "ai 5", "censura", "golpe de 1964", "tortura"] },
  { d: "historia", s: "Nova República", k: ["redemocratiz", "diretas ja", "constituicao de 1988", "nova republica"] },
  { d: "historia", s: "Constituições brasileiras principais", k: ["constituicao", "constituinte", "carta magna"] },
  { d: "historia", s: "Grécia", k: ["grecia", "grego", "atenas", "esparta", "polis", "democracia ateniense"] },
  { d: "historia", s: "Roma", k: ["roma", "romano", "imperio romano", "patricio", "plebeu"] },
  { d: "historia", s: "Feudalismo", k: ["feudal", "feudo", "suserano", "vassalo", "servo"] },
  { d: "historia", s: "Igreja Medieval", k: ["igreja", "medieval", "idade media", "clero", "papa"] },
  { d: "historia", s: "Absolutismo", k: ["absolutis", "monarquia absoluta", "luis xiv"] },
  { d: "historia", s: "Iluminismo", k: ["iluminis", "voltaire", "montesquieu", "rousseau"] },
  { d: "historia", s: "Revolução Industrial", k: ["revolucao industrial", "fabrica", "operario", "maquina a vapor", "industrializac"] },
  { d: "historia", s: "Revolução Francesa", k: ["revolucao francesa", "jacobino", "bastilha", "girondino"] },
  { d: "historia", s: "1ª Guerra mundial", k: ["primeira guerra", "1914"] },
  { d: "historia", s: "2ª Guerra mundial", k: ["segunda guerra", "holocausto", "1939", "1945"] },
  { d: "historia", s: "Nazifascismo", k: ["nazis", "fascis", "hitler", "mussolini", "totalitar"] },
  { d: "historia", s: "Guerra Fria", k: ["guerra fria", "urss", "socialis", "capitalis", "muro de berlim", "sovietic"] },
  { d: "historia", s: "Ditaduras na America Latina", k: ["america latina", "pinochet", "argentina", "chile"] },
  { d: "historia", s: "Expansão marítima", k: ["navegac", "grandes navegacoes", "expansao maritima", "descobrimento"] },
  { d: "geografia", s: "Fuso horário", k: ["fuso", "horario", "greenwich", "meridiano"] },
  { d: "geografia", s: "Escala", k: ["escala cartografica"] },
  { d: "geografia", s: "Projeções cartográficas", k: ["projecao", "cartograf", "mapa", "mercator"] },
  { d: "geografia", s: "Tipos de clima no Brasil", k: ["clima", "climatic", "chuva", "precipitac", "massa de ar", "seca"] },
  { d: "geografia", s: "Problemas ambientais relacionados ao clima", k: ["aquecimento global", "ilha de calor", "inversao termica", "efeito estufa"] },
  { d: "geografia", s: "Tipos de relevo no Brasil", k: ["relevo", "planalto", "planicie", "erosao", "intemperismo", "placa tectonica"] },
  { d: "geografia", s: "Tipos de solo no Brasil", k: ["solo", "lixiviac", "assoreamento", "voçoroca"] },
  { d: "geografia", s: "Hidrografia Brasileira", k: ["rio", "bacia hidrografica", "aquifero", "hidrograf"] },
  { d: "geografia", s: "Utilização dos recursos hídricos", k: ["agua", "hidreletric", "irrigac", "recursos hidricos"] },
  { d: "geografia", s: "Fontes de energia no Brasil", k: ["energia", "matriz energetica", "eolica", "solar", "petroleo", "biocombustivel", "pre-sal"] },
  { d: "geografia", s: "Ecossistemas e vegetações brasileiras", k: ["vegetacao", "floresta", "cerrado", "caatinga", "dominio morfoclimatico"] },
  { d: "geografia", s: "Agronegócio brasileiro", k: ["agronegocio", "soja", "monocultura", "commodit", "latifundio", "fronteira agricola"] },
  { d: "geografia", s: "Técnicas de cultivo", k: ["agricultura", "cultivo", "plantio", "agroecolog", "agricultura familiar"] },
  { d: "geografia", s: "Pecuária no Brasil", k: ["pecuaria", "gado", "rebanho", "pastagem"] },
  { d: "geografia", s: "Distribuição populacional no Brasil", k: ["populac", "demograf", "migracao", "exodo rural", "urbanizac"] },
  { d: "geografia", s: "Transição demográfica", k: ["natalidade", "mortalidade", "envelhecimento", "piramide etaria", "fecundidade"] },
  { d: "geografia", s: "Indicadores sociais", k: ["idh", "indicador social", "pobreza", "renda per capita"] },
  { d: "geografia", s: "Concentração da atividade Industrial", k: ["industria", "industrial", "desconcentrac"] },
  { d: "geografia", s: "Brasil no comercio internacional", k: ["globaliz", "comercio internacional", "exportac", "importac", "blocos economicos", "mercosul"] },
  { d: "geografia", s: "Meios de transporte", k: ["transporte", "rodovi", "ferrovi", "hidrovi", "logistica"] },
  { d: "sociologia", s: "Comte e Durkheim", k: ["durkheim", "fato social", "comte", "positivis", "anomia"] },
  { d: "sociologia", s: "Max Weber", k: ["weber", "acao social", "burocracia", "dominacao"] },
  { d: "sociologia", s: "Marxismo", k: ["marx", "mais valia", "luta de classes", "proletariado", "burguesia", "alienac"] },
  { d: "sociologia", s: "Cultura", k: ["cultura", "cultural", "etnocentris", "diversidade cultural", "patrimonio"] },
  { d: "sociologia", s: "Consumo na sociedade", k: ["consumo", "consumis", "publicidade", "industria cultural"] },
  { d: "sociologia", s: "Identidade de gênero", k: ["genero", "feminis", "mulher", "machis", "lgbt"] },
  { d: "sociologia", s: "Cidadania", k: ["cidadania", "direitos", "democracia", "participac"] },
  { d: "sociologia", s: "Desigualdades sociais", k: ["desigualdade", "racismo", "exclusao", "segregac", "discriminac"] },
  { d: "sociologia", s: "Direitos trabalhistas", k: ["trabalhador", "trabalhista", "sindicato", "emprego", "precarizac", "uberizac"] },
  { d: "sociologia", s: "Conflitos de terra", k: ["reforma agraria", "mst", "conflito agrario", "terra"] },
  { d: "filosofia", s: "Moral e Ética", k: ["etica", "moral", "virtude", "dever", "felicidade"] },
  { d: "filosofia", s: "Política Grega", k: ["platao", "aristoteles", "socrates", "polis", "republica de platao"] },
  { d: "filosofia", s: "Relações de poder", k: ["poder", "foucault", "hobbes", "maquiavel", "contrato social", "estado de natureza", "locke"] },
  { d: "filosofia", s: "Democracia e Liberdade", k: ["liberdade", "democracia", "autonomia", "sartre", "existencialis"] },
  { d: "filosofia", s: "Empirismo e Racionalismo", k: ["empiris", "racionalis", "descartes", "hume", "locke", "experiencia sensivel"] },
  { d: "filosofia", s: "Kant", k: ["kant", "imperativo categorico", "esclarecimento"] },
  { d: "filosofia", s: "Pensamento científico", k: ["ciencia", "metodo cientifico", "bacon", "galileu", "conhecimento cientifico"] },
  { d: "lingua-portuguesa", s: "Funções da linguagem", k: ["funcao da linguagem", "metalinguagem", "metalinguistic", "conativa", "fatica", "referencial"] },
  { d: "lingua-portuguesa", s: "Variante linguística", k: ["variedade linguistica", "variacao linguistica", "norma padrao", "preconceito linguistico", "regionalismo", "girias", "oralidade"] },
  { d: "lingua-portuguesa", s: "Gêneros textuais", k: ["genero textual", "anuncio", "propaganda", "charge", "tirinha", "cartum", "reportagem", "noticia", "campanha"] },
  { d: "lingua-portuguesa", s: "Gêneros digitais", k: ["meme", "post", "blog", "rede social", "hashtag", "tuite"] },
  { d: "lingua-portuguesa", s: "Coesão e coerência", k: ["coesao", "coerencia", "conectivo", "retomada", "referenciac"] },
  { d: "lingua-portuguesa", s: "Figuras de linguagem", k: ["metafora", "ironia", "hiperbole", "metonimia", "antitese", "figura de linguagem", "personificac"] },
  { d: "lingua-portuguesa", s: "Relação entre textos", k: ["intertextual", "parodia", "parafrase", "dialoga com"] },
  { d: "lingua-portuguesa", s: "Elementos verbais e não verbais", k: ["imagem", "verbal e nao verbal", "nao verbal"] },
  { d: "lingua-portuguesa", s: "Pontuação", k: ["pontuacao", "virgula", "travessao"] },
  { d: "literatura", s: "Modernismo 1º Fase", k: ["semana de arte moderna", "1922", "oswald", "mario de andrade", "antropofag"] },
  { d: "literatura", s: "Modernismo 2º Fase", k: ["drummond", "graciliano", "rachel de queiroz", "jorge amado", "cecilia meireles", "vinicius"] },
  { d: "literatura", s: "Modernismo 3º Fase", k: ["guimaraes rosa", "clarice", "joao cabral"] },
  { d: "literatura", s: "Romantismo", k: ["romantis", "jose de alencar", "gonçalves dias", "castro alves", "indianis"] },
  { d: "literatura", s: "Realismo", k: ["realis", "machado de assis", "naturalis", "aluisio"] },
  { d: "literatura", s: "Barroco", k: ["barroco", "gregorio de matos", "padre antonio vieira"] },
  { d: "literatura", s: "Arcadismo", k: ["arcadis", "arcade", "bucolis"] },
  { d: "literatura", s: "Poesia Marginal", k: ["poesia marginal", "contemporane", "leminski"] },
  { d: "artes", s: "Cultura africana", k: ["africana", "afro", "matriz africana", "candomble", "capoeira"] },
  { d: "artes", s: "Surrealismo", k: ["surreal", "dali", "magritte"] },
  { d: "artes", s: "Pop art", k: ["pop art", "warhol"] },
  { d: "artes", s: "Cubismo", k: ["cubis", "picasso"] },
];

const LANGUAGE_FALLBACK = "lingua-estrangeira";
const AREA_FALLBACK: Record<string, { d: string; s: string }> = {
  LC: { d: "lingua-portuguesa", s: "Prática de interpretação de textos" },
  MT: { d: "matematica", s: "Razões e proporções" },
  CN: { d: "biologia", s: "Conceitos da Ecologia" },
  CH: { d: "sociologia", s: "Cidadania" },
};

function find(nodes: NodeLite[], d: string, s: string) {
  const ns = normalize(s).trim();
  return nodes.find((n) => n.disciplineSlug === d && normalize(n.name).trim().startsWith(ns));
}

export function buildClassifier(nodes: NodeLite[]) {
  const extras = new Map<string, string[]>();
  for (const e of SUBTOPIC_KEYWORDS) {
    const n = find(nodes, e.d, e.s);
    if (n) extras.set(n.skillId, [...(extras.get(n.skillId) ?? []), ...e.k]);
  }
  const prepared = nodes.map((n) => ({ n, own: tokens(n.name), topic: tokens(n.topicName), extra: extras.get(n.skillId) ?? [] }));

  return function classify(q: ClassifyInput): ClassifyResult | null {
    const inArea = prepared.filter((p) => p.n.areaCode === q.areaCode);
    if (!inArea.length) return null;
    if (q.language) {
      const lem = inArea.find((p) => p.n.disciplineSlug === LANGUAGE_FALLBACK);
      if (lem) return { skillId: lem.n.skillId, disciplineSlug: LANGUAGE_FALLBACK, score: 10, confidence: "alta", via: "palavras_chave" };
    }
    const text = normalize(q.text);
    const scored = inArea
      .filter((p) => p.n.disciplineSlug !== LANGUAGE_FALLBACK)
      .map((p) => ({ p, score: p.extra.reduce((s, k) => s + 3 * hits(text, k), 0) + p.own.reduce((s, k) => s + 2 * hits(text, k), 0) + p.topic.reduce((s, k) => s + hits(text, k), 0) }));
    const disciplines = [...new Set(scored.map((s) => s.p.n.disciplineSlug))];
    const discScore = disciplines.map((d) => {
      const kw = (DISCIPLINE_KEYWORDS[d] ?? []).reduce((s, k) => s + hits(text, k), 0);
      const best = Math.max(0, ...scored.filter((s) => s.p.n.disciplineSlug === d).map((s) => s.score));
      return { d, score: kw * 2 + best };
    }).sort((a, b) => b.score - a.score || a.d.localeCompare(b.d));
    const topDisc = discScore[0];
    if (!topDisc || topDisc.score === 0) {
      const fb = AREA_FALLBACK[q.areaCode];
      const n = fb && find(nodes, fb.d, fb.s);
      return n ? { skillId: n.skillId, disciplineSlug: n.disciplineSlug, score: 0, confidence: "baixa", via: "padrao_area" } : null;
    }
    const inDisc = scored.filter((s) => s.p.n.disciplineSlug === topDisc.d).sort((a, b) => b.score - a.score || (a.p.n.relevance === "alta" ? -1 : 1));
    const best = inDisc[0];
    if (!best || best.score === 0) {
      const fallback = inDisc.find((s) => s.p.n.relevance === "alta") ?? inDisc[0];
      return { skillId: fallback.p.n.skillId, disciplineSlug: topDisc.d, score: 0, confidence: "baixa", via: "padrao_disciplina" };
    }
    const second = inDisc[1]?.score ?? 0;
    const confidence = best.score >= 6 && best.score >= second * 1.5 ? "alta" : best.score >= 3 ? "media" : "baixa";
    return { skillId: best.p.n.skillId, disciplineSlug: topDisc.d, score: best.score, confidence, via: "palavras_chave" };
  };
}
