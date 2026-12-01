# Produção de acervo em lote (administrativa)

Etapas 5.11, 7.1, 12.5 e 14.2. A criação administrativa em lote **não** se confunde com geração dinâmica durante o uso: nenhum material novo é gerado para o estudante em tempo real.

## Princípios

- Profundidade conforme relevância: baixa = essencial; média = completa; alta = aprofundamento, exemplos e variedade (14.2).
- Todo item gerado entra como `rascunho` com `rights_status = "proprio"` e passa pela fila de validação do painel (integridade, qualidade, classificação, direitos) antes de publicar.
- Materiais privados de referência (Checklist 160+, 250 Macetes, Hackeando as Competências, dossiês) servem de **orientação pedagógica**, nunca de texto a reproduzir (13.9). A Cartilha Redação a Mil e a cartilha UFES ficam fora de RAG e de produto sem autorização.
- Gêmeas não são produzidas em volume arbitrário: somente sob demanda, com segunda validação independente (5.5, 14.2).
- Custos de API registrados em `ai_usage` com função `geracao_admin`; orçamento separado do uso por aluno (11.6).

## Uso previsto

```
npm run content:batch -- --tipo microaula --relevancia alta --disciplina matematica --limite 20
```

O script `batch.ts` percorre o currículo publicado, identifica subtópicos sem o tipo de material pedido e cria rascunhos a partir do prompt administrativo versionado. Sem `OPENAI_API_KEY`, ele apenas lista as lacunas de acervo (útil para planejar a produção humana).
