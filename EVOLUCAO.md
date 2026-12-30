# Evolução do GDM Pulse

Diário do app. Ler antes de começar, continuar de onde parou e atualizar no fim. Nada de dado de saúde, chave ou identificador aqui: o repositório é público.

## Feito

- **0.10.0** (30/12/2026): feito para o iPhone Duo.
  - Compilação com o SDK iOS 27 (máquina `xcode-27`), o que faz o app ir até a borda das duas telas.
  - O iPhone conta à página as margens dos 4 lados, o lado dos menus e a dobra (`Tela.swift`, `mede()`), na abertura e a cada mudança.
  - Aberto deitado: duas páginas, instrumento à esquerda e detalhe à direita, cada uma rolando sozinha, com o vão sempre em cima da dobra.
  - Aberto em pé ou meio dobrado na mesa: instrumento na metade de cima e controles na de baixo.
  - Fechado e em Split View: menu em coluna de ícones na faixa da câmera e do relógio, do lado que o iPhone pedir. Segurar o menu mostra os nomes.
  - Folhas viram cartão na página do detalhe. Abrir e fechar mantém tela, aba, rolagem, sessão, ECG, HRV, respiração e texto digitado.
  - Testes em 10 posições, no claro e no escuro, e comparação ponto por ponto com a 0.9.0 no iPhone comum.
- **0.9.0** (29/12/2026): telas Hoje, Sono, Treino, Saúde e Pulseira; agenda do sono, pergunta da noite, temperatura ao vivo, pressão e 6 temas.

## Ideias, da melhor para a pior

1. Cópia de segurança automática no iPhone, com restauração (começada no ramo `claude/project-thread-n7oi4q`, pausada para o Duo).
2. Modo corrida: marcar o horário da sessão e usar os batimentos guardados na pulseira, mesmo com o celular longe do carro.
3. Aviso quando temperatura, batimento de repouso e HRV saem juntos do normal.
4. Modo viagem, para troca de fuso.
5. Resumo da semana.

## Próximo

- Retomar a cópia de segurança automática.

## Esperando teste na pulseira

- Conexão, vibração, alarme, ECG, bateria do carregador e temperatura.

## Esperando teste no iPhone Duo de verdade

- Abrir e fechar com o app aberto, em cada tela.
- Meio dobrado como livro e como notebook, principalmente no Treino ao vivo.
- Split View dos dois lados.

## Esperando ok dele

- Nada agora.

## Descartadas (não trazer de novo)

- Nenhuma ainda.

## Como o Duo funciona aqui

- `src/pagina.html`: cada tela tem `c1` (instrumento) e `c2` (detalhe). Numa página só, os dois somem com `display:contents`.
- `src/app.js`, `espaco()`: decide 1 página, 2 colunas ou 2 metades só pelo espaço e pela dobra, nunca pelo nome do aparelho.
- `ios/fotos.sh`, `ios/abre.sh` e `ios.yml`: fotos no simulador. O hinge (código de fora, commit fixo e conferido) dobra o simulador num trabalho separado, sem segredos e só com leitura.
- Às vezes falta máquina `xcode-27` no GitHub e o fluxo é cancelado depois de 15 minutos na fila: rodar de novo.
