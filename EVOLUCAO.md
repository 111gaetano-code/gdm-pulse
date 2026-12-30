# Evolução do GDM Pulse

Diário do app. Ler antes de começar, continuar de onde parou e atualizar no fim. Nada de dado de saúde, chave ou identificador aqui: o repositório é público.

## Feito

- **0.11.0** (30/12/2026): cópia de segurança automática, com restauração.
  - Uma cópia por dia dentro do app, sozinha, e outra numa pasta que ele escolhe uma vez (por exemplo no iCloud Drive). A de fora continua lá se o app for apagado.
  - Tela nova em Pulseira > Seus dados > Cópia de segurança: estado, onde ficam, lista das cópias, o que cada uma traz e Restaurar. App vazio mostra "Trazer meus dados de uma cópia".
  - Restaurar só junta: nada é apagado e, no mesmo dado, vence o que está no iPhone. Cópia com defeito é recusada antes de mexer em qualquer coisa.
  - "Trazer cópia" (arquivo) deixou de trocar um dia do iPhone pelo dia do arquivo.
- **0.10.0** (30/12/2026): feito para o iPhone Duo.
  - Compilação com o SDK do iOS 27.1 ou 27.2 (máquina `xcode-27`), o que faz o app ir até a borda das duas telas.
  - O iPhone conta à página as margens dos 4 lados, o lado dos menus e a dobra (`Tela.swift`, `mede()`), na abertura e a cada mudança.
  - Aberto deitado: duas páginas, instrumento à esquerda e detalhe à direita, cada uma rolando sozinha, com o vão sempre em cima da dobra.
  - Aberto em pé ou meio dobrado na mesa: instrumento na metade de cima e controles na de baixo.
  - Fechado e em Split View: menu em coluna de ícones na faixa da câmera e do relógio, do lado que o iPhone pedir. Segurar o menu mostra os nomes.
  - Folhas viram cartão na página do detalhe. Abrir e fechar mantém tela, aba, rolagem, sessão, ECG, HRV, respiração e texto digitado.
  - Testes em 10 posições, no claro e no escuro, e comparação ponto por ponto com a 0.9.0 no iPhone comum.
- **0.9.0** (29/12/2026): telas Hoje, Sono, Treino, Saúde e Pulseira; agenda do sono, pergunta da noite, temperatura ao vivo, pressão e 6 temas.

## Ideias, da melhor para a pior

1. Modo corrida: marcar o horário da sessão e usar os batimentos guardados na pulseira, mesmo com o celular longe do carro.
2. Aviso quando temperatura, batimento de repouso e HRV saem juntos do normal.
3. Modo viagem, para troca de fuso.
4. Resumo da semana.

Do estudo de 30/12/2026, esperando ele escolher, em ordem:

- A. Avisar se o histórico da pulseira parar de chegar e guardar o batimento ao vivo como reserva.
- B. Página da sessão com volta a volta e comparação com outras sessões.
- C. Visual: botão Começar sempre à vista, frases que não brigam entre si, ícone novo.
- D. Despertador que toca no silencioso e no Foco (AlarmKit, iOS 26 ou mais novo).
- E. Dia de corrida sem nota, e "Como você acordou?" antes de mostrar a nota.
- F. Cartão da corrida para postar, com fundo transparente.
- G. Preparação para o calor: sessão de sauna, batimento e pele.
- H. Teste de reação com luzes de largada.
- I. Widget e tela bloqueada.
- J. Histórico da posição do pulso (muda os dados guardados, só com ok dele).
- K. Limite do café pela hora de deitar.

## Próximo

- Modo corrida, ou a ideia que ele escolher entre A e K.
- Pequeno: o alerta de firmware só conhece a 50.43. Incluir a 50.44.

## Esperando teste na pulseira

- Conexão, vibração, alarme, ECG, bateria do carregador e temperatura.

## Esperando teste no iPhone Duo de verdade

- Abrir e fechar com o app aberto, em cada tela. O simulador passou por todas, falta sentir na mão.
- Meio dobrado como livro e como notebook, principalmente no Treino ao vivo.
- Split View dos dois lados: só foi visto no navegador, com medidas imitadas.

## Esperando teste no iPhone de verdade: cópia de segurança

- Escolher a pasta no seletor do iPhone e ver a cópia aparecer no iCloud Drive (o simulador usou uma pasta de teste, sem iCloud).
- Conferir, no dia seguinte, se a cópia de fora saiu sozinha com a tela apagada.
- Reinstalar o app e trazer os dados só depois de ver a cópia na pasta pelo app Arquivos.

## Esperando ok dele

- Cópia no iCloud sem escolher pasta: exige ligar o recurso iCloud no identificador do app, na conta da Apple. Hoje não é preciso mexer na conta.
- Quais das ideias A a K entram, e qual ícone.

## Descartadas (não trazer de novo)

- Pelo estudo de 30/12/2026, porque o dado não chega ou não é confiável: oxigênio, pressão pela pulseira, GPS, VO2, contar repetições, temperatura interna estimada.

## Como conferir os testes aqui (sem encher o e-mail dele)

- Cada execução do GitHub que falha ou é cancelada manda um e-mail para ele. Rode antes, no computador, tudo o que der: `node ios/testa-motor.mjs`, `node ios/testa-apple.mjs`, `node build.mjs`. Junte as mudanças e envie poucas vezes.
- **Verde nem sempre é aprovado.** Fora da main, o fluxo `telas` termina verde mesmo com falha, e o trabalho do Duo no "app iPhone" também, em qualquer ramo. Leia sempre a primeira linha do `resultado.txt` (PASSOU ou FALHOU): no resumo da execução, no anexo, no ramo `telas` ou em `duo/` no ramo `prova`. Sem esse arquivo, conta como não testado.
- Na main, `telas`, o trabalho `app` do "app iPhone" e o `testflight` falham de verdade. Só lance com o `telas` e o Duo em PASSOU.
- Faltou máquina `xcode-27`: espere pelo menos meia hora entre uma tentativa e outra.

## Como o Duo funciona aqui

- `src/pagina.html`: cada tela tem `c1` (instrumento) e `c2` (detalhe). Numa página só, os dois somem com `display:contents`.
- `src/app.js`, `espaco()`: decide 1 página, 2 colunas ou 2 metades só pelo espaço e pela dobra, nunca pelo nome do aparelho.
- `ios/fotos.sh`, `ios/abre.sh` e `ios.yml`: fotos no simulador. O hinge (código de fora, commit fixo e conferido) dobra o simulador num trabalho separado, sem segredos e só com leitura.
- A Apple às vezes leva quase meia hora para mostrar a versão nova, e o trabalho "liberar" desiste antes: rodar de novo só o que falhou (não envia outra vez).
- Às vezes falta máquina `xcode-27` no GitHub e o fluxo é cancelado depois de 15 minutos na fila: rodar de novo.

## Como a cópia de segurança funciona aqui

- `ios/web/copia.js` decide tudo (o que copiar, quais guardar, como juntar); `ios/Fontes/Copia.swift` só lê e grava, numa fila separada da do Bluetooth.
- Cada cópia é um índice (`.gdmcopia`) que aponta para pacotes comprimidos em `partes/`, um por dia de registros e um por mês do resto. O nome do pacote leva a impressão digital do conteúdo: pacote igual não é regravado, e cópia pela metade não encosta na boa. O índice é gravado por último.
- Ficam a última de cada um dos 7 dias mais novos, a mais completa e a última de cada instalação antiga.
- Dado novo guardado no app: pôr na lista `KV` ou nos pacotes do `copia.js`, e em `aplica()` dizer como juntar.
- Testes: `node ios/testa-copia.mjs` (também roda no `testa-motor.mjs`), `testes_tela.py` e, no simulador, `-simular -provar-copia`.
