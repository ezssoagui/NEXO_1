# Design system

Base: pasta `Design/` (telas Stitch "paleta verde petróleo" e `message.txt`). A paleta azul preliminar de 10.3 foi substituída pela proposta verde-petróleo dessas telas; identidade definitiva ainda depende dos sócios.

## Tokens (`src/app/globals.css`)
| Token | Claro | Escuro | Uso |
|---|---|---|---|
| primary | #395950 | #4D7064 | menus, botões principais |
| primary-2 | #4D7064 | #5F8676 | ações e seleções |
| bg | #F7F6F2 | #121816 | fundo |
| surface | #FFFFFF | #1A221F | cards, folha de redação |
| soft | #E1EAE4 | #263430 | badges e trilhas |
| accent | #F2DC65 | #E8D35C | destaques e gamificação (uso seletivo) |
| text | #202824 | #E6EEEA | texto |

Tipografia: Inter (interface e leitura) + Epilogue (títulos e números de destaque). Ícones: Lucide. Raios 12–24 px; sombras suaves.

## Fidelidade às telas e desvios intencionais
Mantidos: sidebar petróleo com logo "nexo•", topo com busca Ctrl+K, tema e chips de sequência/XP, hero em gradiente petróleo, cards de recomendação, módulos da trilha, folha de 30 linhas numeradas, barra de cronômetro/linhas/palavras, avaliação por competência com trechos destacados, banco com chips de área e alternativas em cartões, prova com descarte por tesoura.

Removidos/alterados por regra do Documento Mestre (A.1 prevalece sobre o design):
- "TRI estimado", "Algoritmo TRI", "pontuação TRI projetada" → acertos e domínio (8.8, 15.6).
- Módulos "Bloqueado / pré-requisito pendente" → sem bloqueios (1.7).
- "Tutor IA", "Perguntar ao Tutor", "Plantão 24h", foto de exercício → removidos (2.13, 6.8).
- "Salvar filtro"/ícone de favorito → removidos (5.13).
- Anéis de progresso do mapa → recipientes líquidos com % de habilidades consolidadas (10.1).
- "Taxa de acerto global" de terceiros → omitida (não há dado oficial confiável no MVP).
- Avatar com foto e "Medicina • USP" → iniciais e dados do próprio usuário.

## Acessibilidade (10.9)
Foco visível, rótulos ARIA, `role` em grupos de alternativas e abas, números sempre visíveis (não só cor), contraste nos dois temas, `prefers-reduced-motion` desliga a animação do líquido.
