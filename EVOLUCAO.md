# Evolução do GDM Pulse

Diário do app. Ler antes de começar, continuar de onde parou e atualizar no fim. Nada de dado de saúde, chave ou identificador aqui: o repositório é público.

## Feito

- **0.21.0** (2/1/2027): aviso quando o histórico da pulseira para de chegar, e reserva do batimento ao vivo. Ideia A do estudo de 30/12.
  - Defeito: se a pulseira conectava e o histórico parava, a tela dizia "Em dia, nada novo", e noites e atividades sumiam sem aviso. Só havia aviso se nunca tivesse chegado nada.
  - Agora Hoje diz desde quando parou. O toque abre o que fazer, com "Buscar agora". Em Pulseira o texto e um botão dizem o mesmo. No iPhone sai um aviso só por parada, entre 8h e 23h. Tudo some sozinho quando chega registro novo.
  - Critério: 1h30 provada no pulso sem registro (fora os últimos 20 minutos), 4 pedidos seguidos sem nada novo e 1 hora entre o primeiro e o último. Na prática, umas 2 horas depois de parar.
  - Por que tempo no pulso, e não hora do relógio: fora do pulso, carregando, sem bateria ou longe do iPhone é normal não chegar nada. A prova é o batimento ao vivo chegando ou a própria pulseira dizendo que está no pulso. Baixar dias atrasados também não conta, porque cada pedaço que chega zera a conta.
  - Reconhece quando a culpa é do iPhone (sem espaço para gravar) e diz isso.
  - Reserva: enquanto o histórico não vem, o batimento ao vivo fica guardado à parte, um valor a cada 10 segundos. Não entra em sono, nota, prontidão, carga nem atividade. Quando a pulseira entrega, a reserva some; se um trecho nunca vier, ela continua em Pulseira > Seus dados, com planilha e apagar. Vai na cópia de segurança.
  - Formato: o que já estava guardado não mudou. Entraram `kv/parado` e `kv/reserva`. Conexão e comandos são os mesmos.
  - Os passos (Bluetooth, carregador) vêm de relatos de usuários na comunidade da WHOOP e do projeto NOOP. Nenhum é garantido, e a tela diz. Os 14 dias de memória vêm de resposta da WHOOP na comunidade.
  - Conserto de teste: `testa-corrida.mjs` falhava à tarde, porque baixar o dia todo passava do tempo da sessão de mentira.
- **0.20.0** (1/1/2027): modo viagem, com o fuso guardado em cada noite. Ideia dele, e o conserto R do estudo de 31/12.
  - Defeito: o app lia toda noite, mesmo antiga, no fuso em que o iPhone estava agora. Depois de um voo, o costume, a nota (parte do horário), a hora de deitar, a semana e os gráficos mudavam sozinhos. Agora cada noite é lida no relógio do lugar em que ele dormiu, e a tela diz quando é de outro fuso.
  - Entrou também no mesmo conserto: batimento mais baixo, "Como você acordou?", telas à noite, pressão pela hora do dia, limite do café, a data de cada dia e a hora dos pontos no arquivo de noites.
  - Uma linha em Hoje (e em Sono > Agenda) diz quanto o sono já se ajustou, como "1 h de 3 h". O toque mostra noite a noite. Aparece a partir de 2 horas de diferença, ao chegar e enquanto ajusta, no máximo 15 dias. Na volta também, se ele ficou 3 dias ou mais fora.
  - A medida é o meio do sono no relógio local (média das 2 últimas noites) contra o costume de casa (5 noites ou mais). É a hora em que ele dorme, não o relógio do corpo, e a página diz isso.
  - Viagem de até 2 dias: o app não pede ajuste e diz para ficar no horário de casa.
  - Nota do sono: o horário vale pelo que estiver mais perto, o relógio daqui ou o de antes. Trocar de fuso não tira ponto.
  - Despertador, avisos e alarme da pulseira continuam na mesma hora do relógio, agora a do lugar. Refazem-se assim que o app percebe a mudança.
  - Formato: o que já estava guardado não mudou. Entraram `kv/fusos` (a lista de mudanças de fuso) e `fz` na noite (nome do fuso e minutos à frente do UTC no começo e no fim). Noite de antes desta versão não tem `fz` e não foi regravada: é lida no fuso em que o iPhone estava ao atualizar. Se alguma delas foi em viagem, a hora dela continua errada como já era.
  - Em 1.980 contas com noites inventadas, sem troca de fuso, nota, prontidão, plano, café e semana deram igual à 0.19.0.
  - Fontes: Willoughby e outros, Sleep 2025 (doi.org/10.1093/sleep/zsaf077; só o resumo; 64.847 viagens de 57.240 pessoas com Oura): a duração volta em uns 2 dias, o horário não tinha voltado todo em 15, pior para o leste. CDC, Yellow Book, jet lag: conta a partir de 2 fusos; viagem curta, de até 2 dias, ficar no horário de casa; uns 1 h por dia para o leste e 1h30 para o oeste. São médias de grupos.
- **0.19.0** (1/1/2027): até que horas tomar café, e a hora em que o batimento ficou mais baixo na noite. Ideia K.
  - Café: uma linha em Hoje, das 5h até o limite, e em Sono > Agenda o dia todo. O toque explica, com o limite de uma dose forte e o que os estudos dizem. Nenhum aviso novo no iPhone.
  - A conta é a hora de deitar do plano menos 8h48 (café comum, uns 100 mg) ou 13h12 (uns 200 mg de uma vez), arredondada para mais cedo de 15 em 15 minutos. Treino e cochilo do dia não mexem nela, para o limite não andar depois que ele já tomou o café. Sem despertador vale o horário de costume; sem os dois, a linha não aparece.
  - A pergunta da noite deixou de ser "depois das 14h" e usa o limite daquele dia. A resposta guarda a hora junto (`cafeA`, campo novo; o que já estava guardado não muda). Resposta antiga continua sendo sobre as 14h, e as duas contam como "café tarde".
  - Batimento: a hora aparece na montanha de Sono > Noite, com um ponto no gráfico e uma linha embaixo. Só compara com as noites dele, depois de 7, e só chama de mais cedo ou mais tarde o que passa de 1 hora e do dobro da variação comum. Não mexe na nota nem na prontidão.
  - Por que não há "hora certa": a Oura diz preferir a primeira metade da noite, mas em 20 mil noites de 599 universitários com Oura (Fudolig e outros, 2024, doi.org/10.1159/000539487) 64% tiveram o ponto mais baixo perto de 66% do sono. O mesmo estudo liga ponto tardio a saúde mental pior no grupo; isso não vale para uma pessoa e não aparece no app.
  - Fontes do café: Gardiner e outros, 2023 (doi.org/10.1016/j.smrv.2023.101764; só o resumo; 24 estudos; 8,8 h e 13,2 h). Contraponto do mesmo grupo, 2025 (doi.org/10.1093/sleep/zsae230; texto completo; 23 homens jovens): 100 mg não mexeu no sono nem 4 h antes, 400 mg mexeu até 12 h antes. Por isso a tela diz que o limite é folgado. Drake 2013 (doi.org/10.5664/jcsm.3170; só o resumo): 400 mg 6 h antes ainda atrapalha.
  - Fontes de "bebida e treino forte à noite seguram o batimento": Pietilä 2018 (doi.org/10.2196/mental.9519; 4.098 pessoas) e Myllymäki 2011 (doi.org/10.1111/j.1365-2869.2010.00874.x; 11 pessoas), só os resumos.
  - Defeito antigo: treino que atravessa a meia-noite só entrava 2 horas depois do fim. Agora entra quando acaba (`vesperas` em `motor.js`: registro das 3 primeiras horas do dia faz olhar a véspera de novo).
  - A frase "tirei o tempo em que você só estava parado" só sai nas noites conferidas na atualização (`kv/confere`).
  - Testes e simulação não dependem mais da meia-noite: relógio de mentira em `testa-ativ.mjs`, noite simulada que começa mais cedo de madrugada, e a máquina das fotos finge que são 10h (`ios/fotos.sh`).
- **0.18.1** (1/1/2027): ficar parado e acordado não conta mais como sono. Ele avisou de madrugada que o app marcava a noite sem ele ter dormido.
  - Antes, pouco movimento e batimento calmo bastavam, mesmo com a pulseira dizendo que ele estava acordado. Agora cada trecho precisa de prova de sono: a marca da própria pulseira ali ou em volta. Se ela marcou pouco a noite toda, vale também o batimento no nível do sono dele.
  - O app continua achando o sono sozinho. Filme, simulador ou celular na cama antes de dormir ficam fora da noite, e o tempo acordado e parado no meio dela conta como acordado.
  - Sem sono não há nota, prontidão, aviso da manhã nem "Como você acordou?". Hoje e Sono dizem que ele ficou parado, de que horas a que horas, e que a noite aparece quando ele dormir.
  - Ao atualizar, as noites da pulseira que ainda têm registros são conferidas de novo. A falsa sai sozinha, com a resposta e o aviso que nasceram dela. Noite em que só o começo ou o fim estava errado muda, e a tela diz "tirei o tempo em que você só estava parado". Horário corrigido por ele e noite trazida da WHOOP não mudam.
  - Se a própria pulseira marcar sono por engano: o sono maior que vier depois toma o lugar do errado, e em Sono > "O horário está errado?" entrou "Não dormi nesse horário".
  - Dormir até depois das 15h não corta mais a noite: ela vai até as 18h, quando começa a seguinte.
  - O formato do que já estava guardado não mudou. Entraram `quieto` no dia (trecho parado sem sono), `pul.mk` (a pulseira já marcou sono neste aparelho) e `kv/calc` passou a 6.
  - Em 300 noites inventadas e normais, a diferença para a conta antiga foi de no máximo 5 minutos. Em 5 madrugadas inventadas, parado e acordado, a conta antiga dava 4h26 de sono e a nova dá nenhum.
- **0.18.0** (31/12/2026): resumo da semana. Ideia dele.
  - Domingo às 19h o iPhone avisa, já com a lição da semana. Um toque abre a página.
  - A página mostra a semana de segunda a domingo contra a anterior: uma lição só, o gráfico dia a dia com as duas semanas e as médias de sono, nota, HRV, repouso, horário, carga e treinos. As setas voltam às semanas de antes.
  - Entradas: Saúde > Tendências (no Duo aberto, Saúde também mostra) e um recado em Hoje, de domingo às 19h até o fim da segunda, enquanto ele não abrir.
  - Só compara com 4 noites inteiras em cada semana. Com menos, diz quantas tem e não tira lição. Noite cortada não entra, e noite trazida da WHOOP não se mistura com as da pulseira.
  - "Melhorou" e "piorou" só quando a mudança passa do que as noites dele já variam. Em semanas inventadas sem nada de diferente, HRV ou repouso deram mudança clara em 5% delas. O preço é não falar de mudança pequena.
  - Nunca diz o motivo. A lição diz o número e uma coisa para fazer na semana seguinte. Se seria a mesma da semana anterior e há outra, vai a outra.
  - Liga e desliga o aviso em Sono > Agenda > Perguntas e avisos.
  - O formato do que já estava guardado não mudou. Entraram `cfg.semana` (aviso ligado), `kv/semana` (a última que ele abriu) e dois campos em `kv/pul`.
  - Junto: em Saúde, "Sua semana" virou "Últimos 7 dias" e usa a mesma régua; antes, 2% de diferença já saía como "melhorou" ou "piorou". Com os três sinais juntos hoje, o recado deles vem antes de "sessão montada".
- **0.17.0** (31/12/2026): aviso quando HRV, batimento de repouso e temperatura da pele saem juntos do normal dele, na mesma noite. Ideia dele.
  - Em Hoje, o recado diz os sinais e pede para aliviar o treino. Um toque abre cada sinal contra o costume dele, há quantas noites está assim, o que ele marcou na véspera e o que costuma mexer nisso. Nunca diz o motivo.
  - Vale para o lado do cansaço: HRV baixa, repouso alto e pele mais quente, cada um a 1,5 desvio ou mais. Ao contrário, não avisa.
  - No iPhone sai um aviso só, no lugar do aviso da manhã. Com "Como você acordou?" esperando resposta, o aviso da manhã continua sem entregar nada, e o dos sinais fica para 8 horas depois de acordar, quando a pergunta já não vale. Se ele abrir a nota antes, não sai.
  - Liga e desliga o aviso do iPhone em Sono > Agenda > Perguntas e avisos. O recado em Hoje continua.
  - Só fala com 14 noites da própria pulseira nos últimos 45 dias, e com a noite inteira. Noite cortada sobe o repouso e baixa a HRV sem motivo, e noite trazida da WHOOP usa outra conta. O ajuste diz quantas noites já tem.
  - O recado que já existia, para dois sinais ou mais, virou o mesmo: segue a mesma regra de noites, ficou mais curto e abre a mesma página.
  - O formato do que já estava guardado não mudou. Entrou só `cfg.sinais`.
  - Por que os três juntos: em noites inventadas sem nada de diferente, exigir os três deu perto de 2 avisos por ano, e dois sinais quaisquer, uns 15. O preço é deixar passar casos leves: noite com os três a 2,2 desvios foi pega em metade das vezes.
  - Fontes (PubMed, resumos): com pulseira em 1.163 pessoas, na covid com sintoma subiram pele, respiração e batimento, e a HRV caiu (Grossmann e outros, 2024, doi.org/10.1371/journal.pone.0292203). Num estudo com 3.318 pessoas, o alerta pelo batimento também tocou por estresse, álcool e viagem (Alavi e outros, 2022, doi.org/10.1038/s41591-021-01593-2). Por isso o app não fala em doença. Revisão de 2026 com 5 ensaios diz que a prova ainda é pouca (Kukreti e outros, doi.org/10.1177/20552076261493246).
- **0.16.0** (31/12/2026): "Como você acordou?" antes da nota do sono. Era parte da ideia E.
  - De manhã, a pergunta fica no lugar do número, em Hoje e em Sono. São cinco respostas, de "Muito mal" a "Muito bem", com o sol em cinco alturas. Um toque responde e a nota aparece.
  - Até ele responder, nada entrega a noite: nem HRV, repouso, horas de sono, gráficos, Histórico ou a luz do céu. O aviso da manhã no iPhone também pergunta em vez de dar o número.
  - "Ver a nota sem responder" pula, e naquele dia não pergunta mais. Também não pergunta 8 horas depois de acordar, nem se a nota já apareceu.
  - Depois, Hoje diz como ele acordou, e avisa quando isso não combina com a nota. A resposta não muda a nota nem a prontidão.
  - Em Sono dá para ver, mudar ou apagar. Resposta mudada depois de ver a nota sai da comparação, porque o número já influenciou.
  - Em Sono > Histórico, manhãs ruins, normais e boas contra a nota. Com 5 boas e 5 ruins, diz se a nota combina com o que ele sente, ou o que separa mais: horas, HRV ou repouso.
  - Liga e desliga em Sono > Agenda > Perguntas e avisos. É separada da pergunta da noite, que é sobre o dia.
  - Entra na cópia de segurança. O formato do que já estava guardado não mudou.
  - Por que antes da nota: num teste com 63 pessoas com insônia, quem recebeu nota falsa ruim do relógio de manhã terminou o dia com mais sono e cansaço do que quem recebeu nota falsa boa (Gavriloff e outros, 2018, doi.org/10.1111/jsr.12726, resumo no PubMed). E em atletas o que a pessoa relata acompanhou melhor a carga de treino do que as medidas do corpo (Saw e outros, 2016, 56 estudos, doi.org/10.1136/bjsports-2015-094758, resumo no PubMed).
  - Consertos junto: gráfico que ficava com letras pequenas logo ao virar o Duo agora se refaz sozinho; em Sono, "Noite de hoje" não fica mais em cima da lua quando a noite não tem curva; o teste "queda de sinal" não falha mais por um batimento atrasado; o `testes_luz.py` espera a troca de cena acabar antes da foto, que era a causa do contraste baixo visto uma vez em Sono.
- **0.15.0** (30/12/2026): despertador do iPhone que toca no silencioso e com Foco ligado. Era a ideia D.
  - Fica em Sono > Agenda, numa parte nova chamada Despertador, junto da vibração da pulseira. Começa desligado: ele liga e o iPhone pede a permissão de alarmes uma vez.
  - Usa o alarme do próprio iPhone (AlarmKit): toca com o app fechado, com a pulseira longe ou sem bateria. Antes era um aviso comum, que o silencioso calava.
  - Pode tocar junto com a pulseira, ou 5 ou 10 minutos depois dela. Dois toques na pulseira param o som ou, se ele ainda não tocou, cancelam o de hoje. Quem abre o app nesse intervalo vê "Já levantei".
  - Segue a rotina, o "só esta noite" e o "dormir sem despertador". As próximas 7 manhãs ficam marcadas no iPhone, e a tela só diz "Marcado" quando ele confirma. Se recusar ou faltar permissão, a tela diz e o aviso comum continua.
  - O cochilo não encosta nele: mesmo que a pulseira não receba de volta o alarme da manhã, o iPhone toca.
  - Botão para testar o som em 10 segundos, com a tela travada.
  - Mudou de fuso: despertadores e avisos se refazem quando o app percebe. Antes, só na próxima conferida.
  - Conserto junto: a Agenda agora mostra na hora quando a pulseira arma ou desarma.
  - Provado no simulador com o alarme de verdade da Apple: tocou e parou com a tela travada, com o app aberto e na tela de início, e o iPhone confirmou as 7 manhãs.
  - Dois testes antigos falhavam conforme a hora do dia (`testa-corrida` perto da meia-noite, `testa-relogio` por arredondamento). Consertados.
- **0.14.1** (30/12/2026): só consertos.
  - Duo aberto em pé: o eclipse do Treino volta a ficar em volta do número depois de virar. O iPhone avisa a largura nova com a página ainda na velha, e a cena ficava medida nela. Agora a cena olha o lugar de verdade do número e se mede de novo quando ele muda, sem depender da ordem dos avisos. Vinha da 0.13.0. `testes_tela.py` agora vira o aparelho em três ordens e mede o disco e o número, e as fotos do simulador falham sozinhas se o eclipse sair do lugar.
  - Em "Foi treino?", os números não ficam mais colados nos botões.
  - As fotos "trajeto" do simulador abrem a última atividade com mapa, e o fluxo "app iPhone" passa também por algumas telas claras no Duo.
- **0.14.0** (30/12/2026): Apple Watch e pulseira juntos, pelo app Saúde, e o cochilo que conta a partir do sono.
  - O treino gravado no Apple Watch entra sozinho na atividade, com o trajeto e o batimento da pulseira casados pelo horário. O mesmo treino visto pelos dois é uma atividade só. Pedido dele, que treina só com o relógio, sem o iPhone.
  - Página da atividade: mapa colorido pelo batimento, ponto que anda no trajeto junto com o gráfico, esforço de cada quilômetro (tempo, batimento, subida) e a comparação da pulseira com o relógio.
  - O fundo do mapa vem da Apple: o iPhone pede só a região, e a linha do trajeto é desenhada nele. Dá para desligar o fundo. Trajeto e saúde não saem do aparelho.
  - Liga em Pulseira > Funcionamento > Apple Watch. O app só lê do Saúde, nunca escreve. Desligar não apaga; apagar é outro botão.
  - O trajeto fica num lugar novo e entra na cópia de segurança. O formato do que já estava guardado não mudou.
  - Conserto: restaurar a cópia de dentro do app feita no mesmo dia dava "arquivo não existe", porque a cópia de garantia feita antes de restaurar apagava a escolhida. Nada do app se perdia. Vinha da 0.11.0.
  - Cochilo que conta a partir do sono. Pedido dele: "Faz".
  - Em Sono > Tirar um cochilo (e em Hoje, durante o dia) ele escolhe 10 ou 30 minutos e um tempo máximo deitado. A conta só começa quando a pulseira mostra que ele dormiu; se não dormir, ela vibra no tempo máximo.
  - Dá para cancelar, dizer "Já acordei" e, na hora de levantar, encerrar com dois toques na pulseira. Depois aparece quanto dormiu, quanto demorou e o que mostrou o sono.
  - O cochilo iniciado por ele entra no dia mesmo curto e sai do sono da noite, como os outros. Apagar um cochilo tira ele do dia e o app não acha de novo. Entra na cópia de segurança.
  - O despertador da manhã volta sozinho para a pulseira. Se não voltou, Hoje e a tela do cochilo dizem.
  - Conserto junto: conferir o alarme no último minuto antes do despertar podia trocar o de hoje pelo de amanhã. Não troca mais, com ou sem cochilo.
  - Se a pulseira tocar antes de confirmar o alarme, o app espera a vibração acabar antes de mandar o da manhã. Se o da manhã vier logo depois do cochilo, os dois tocam.
- **0.13.0** (30/12/2026): estilo Fotográfico e ícone novo, atividades reconhecidas sozinhas e nota do sono com a noite inteira. Leva junto o modo corrida (0.12.0), a pedido dele.
  - Estilo escolhido por ele entre seis versões, com páginas reorganizadas.
  - Cada aba tem uma cena com luz de verdade, desenhada pelo próprio iPhone (`src/cena.js`): Hoje é céu e mar, Sono é noite com montanhas, Treino é eclipse, Saúde é água, Pulseira é a mesa onde ela fica. A imagem é desenhada uma vez por tela e fica parada, para não gastar bateria. Sem WebGL entra um degradê parecido.
  - Em Hoje, a nota abre ou fecha o céu e a hora muda só a luz. A tela diz "vale o dia todo", e tocar na nota mostra de onde ela vem.
  - Sono: a montanha é o batimento da noite. Treino: a luz do eclipse muda com a zona. Saúde: a onda bate no ritmo do coração.
  - Sem cartões: número grande, linhas finas e um assunto por trecho, o mais usado em cima. Fonte Hanken Grotesk.
  - "Estresse no sono" virou "Calma no sono": agora 100% é bom, como nas outras partes da nota.
  - O antigo tema virou "Cor da luz", com os mesmos seis nomes. Claro e escuro mudam o fundo dos detalhes.
  - Ícone do app: Linha de luz, em claro, escuro e tingido. Ícones novos dentro do app: Hoje, atividades, cronômetro e taças que enchem com as doses.
  - `testes_luz.py` é novo: mede se cada texto se lê sobre a cena em várias horas, notas e cores. `testes_igual.py` saiu, porque comparava o iPhone comum com a cara da 0.9.0.
  - A pulseira é uma imagem calculada por `ferramentas/pulseira.c` (caminho da luz sobre um modelo em fórmulas), com tricô, moldura de aço e sem tela, como a de verdade, e sem logotipo. A luz verde por dentro acende quando ela está conectada. Pedido dele: "Foto da pulseira não ta muito realista".
  - Treino: Começar aparece inteiro sem rolar. No Duo aberto, Saúde mostra a semana ao lado da tensão, e os tipos de sessão quebram linha. O que passa embaixo da barra some aos poucos.
  - Custo medido aqui: com a tela parada a cena não é redesenhada. A onda do batimento anda por 12 segundos depois de um toque e para; com movimento reduzido, não anda.
  - Falta ver no iPhone de verdade: velocidade ao trocar de aba, bateria e a cor do relógio do iPhone sobre a foto. O Swift mudou pouco (`Tela.swift`) e só compila no fluxo "app iPhone".
  - Quando o alto da tela é refeito sem trocar de página, a folga abaixo da cena volta sozinha: na atividade, no modo claro, os números caíam em cima da cena. `testes_luz.py` agora mede essa página também.
  - Duo aberto em pé: as letras dos dias em Hoje não saem mais cortadas com a pulseira conectada.
  - Gráfico da sessão se refaz quando a folha muda de largura: ficava pequeno ao fechar o Duo.
  - Atualização por cima da 0.11.0 conferida aqui: dados gravados pela 0.11.0 (tela e motor antigos) abertos pela 0.13.0, nada sumiu nem mudou; só entrou o registro novo das atividades.
  - Atividades reconhecidas sozinhas:
  - O app acha o treino pelo batimento e pelo movimento guardados na pulseira e registra com começo, fim, média, pico, carga e passos. Treinos antigos, dos dias já guardados, também entram.
  - Só dá nome quando os passos mostram: corrida a pé e caminhada. O resto entra como "Atividade" e ele diz o que foi com um toque; o app aprende com as escolhas dele.
  - Batimento alto e parado (calor, tensão, café, mas também simulador) não vira treino: o app pergunta "Foi treino?".
  - Página da atividade: gráfico, zonas, queda do batimento depois do esforço e comparação com as outras do mesmo tipo.
  - Corrigir: tipo, horário, dividir, juntar, apagar e desfazer. A apagada não volta. Dá para pôr uma à mão.
  - Nota do sono só com a noite inteira. Antes, abrir o app com o histórico pela metade dava nota a uma noite cortada, e ela mudava com a hora. Agora a tela diz até que horas já veio, e a nota fechada não muda mais, a não ser que ele corrija o horário, volte a dormir ou o resto da noite apareça depois, e aí a tela diz o motivo.
  - A aba Sessões do Treino virou Atividades. Sessão gravada à mão e modo corrida mandam: o app não repete o que elas já têm. Liga e desliga em Pulseira > Funcionamento.
- **0.12.0** (30/12/2026): modo corrida. Não foi lançada em separado: entrou na 0.13.0.
  - Em Treino > Modo corrida ele marca tipo, dia e horário. O iPhone pode ficar no box: a pulseira guarda o batimento, e a sessão é montada sozinha quando ela volta para perto.
  - Sessão montada: média, pico, gráfico com o antes e o depois, zonas, onde faltou batimento e CSV. Só entra segundo que a pulseira mediu.
  - Largada atrasou: muda o horário e monta de novo com o que já está no iPhone. Vale para sessões de outros dias.
  - Antes da sessão a tela confere histórico, bateria e pulso. Depois, diz se está esperando, baixando, com falhas, sem batimento ou se o histórico não veio.
  - Avisos: 15 minutos antes, 10 depois do fim se ainda faltar baixar, e quando a sessão fica pronta. Hoje mostra a sessão do momento.
  - O alerta de versão da pulseira agora conhece a 50.43 e a 50.44.
  - Ao voltar para o app, a tela pega o que o motor fez com ela apagada.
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

Ordem de 30/12/2026, depois que ele pediu para fazer o que foi estudado e focar na evolução interna do app.

1. I. Widget e tela bloqueada (espera o ok dele: pede registro novo na conta da Apple).
2. J. Histórico da posição do pulso (muda os dados guardados, só com ok dele).

Pequena, do modo corrida: trazer os horários da agenda do iPhone (pede permissão nova; digitar à mão continua sendo o principal).

Guardado: app do GDM Pulse no próprio Apple Watch. Ele respondeu "Ainda não" em 30/12; só voltar se ele pedir (ver "App no relógio", no fim).

## Pausadas por ele (voltar só quando pedir)

- Volta a volta e comparação com o simulador (parte da B).
- Dia de corrida sem nota (parte da E).
- F. Cartão da corrida para postar.
- G. Preparação para o calor.
- H. Teste de reação com luzes de largada.
- Ícone de luzes.

## Próximo

- A primeira da lista de ideias que não espera o ok dele.

## Esperando teste na pulseira

- Conexão, vibração, alarme, ECG, bateria do carregador e temperatura.

## Esperando teste no iPhone de verdade: despertador

- Se o som sai com a chave no silencioso e com Foco ligado, e se o volume basta para acordar. O volume é o do toque do iPhone, e a Apple não deixa o app mudar. O simulador não tem som.
- Se toca na hora de manhã, com a tela travada a noite toda. Há relatos no fórum da Apple de atraso de segundos a minutos em apps que marcam muitos alarmes seguidos; aqui é um por dia.
- Se dois toques na pulseira param o iPhone, e se ela vibra junto.
- Até ele confirmar, a tela pede outro despertador ligado em dia de corrida.

## Esperando teste na pulseira: cochilo

- Atraso de verdade entre dormir e o registro chegar. Cada cochilo mede e guarda (`atr`); com mais de 2 minutos a tela do resumo mostra. Com até uns 8 minutos o de 10 ainda sai perto da hora; acima disso ele passa do pedido, nunca do máximo.
- Se a pulseira marca sono em cochilo curto. Sem a marca vale o batimento, com limites escolhidos em dado simulado.
- O alarme trocado três vezes seguidas (máximo, hora certa, manhã), se ele toca com o app fechado e se os dois toques encerram. Ele confirmou que ela vibra.

## Esperando teste na pulseira: modo corrida

- Sessão de verdade com o celular longe: ver se o histórico chega sozinho ao voltar para perto, também com a tela apagada.
- Quanto a vibração do carro atrapalha a leitura (falhas no gráfico).
- Os três avisos no iPhone.

## Esperando teste na pulseira: nota do sono

- Em quanto tempo a nota sai depois de levantar, com o iPhone na mesa de cabeceira.

- Se uma madrugada acordado, no sofá ou na cama, continua sem virar sono. Se virar, foi a pulseira que marcou: anotar a hora.
- Se noite de verdade aparece sozinha, com o começo e o fim certos. Se vier "Ficou parado, mas a pulseira não mostrou sono" numa noite dormida, mexer em `prova()` no `core.js`.

## Esperando teste na pulseira: pergunta da manhã

- Se a pergunta aparece na primeira abertura da manhã, junto do aviso, e se a nota sai logo depois do toque.
- Se ele abrir antes de a noite fechar (uns 20 minutos depois de levantar), a tela diz que a noite ainda não acabou, como antes. A pergunta vem quando a nota ficar pronta, ou quando ele pedir a nota.
- A comparação com a nota só vale com semanas de resposta.

## Esperando teste na pulseira: três sinais juntos

- Quantas noites por mês dão aviso de verdade, e se ele concorda com elas. Se forem demais ou de menos, mexer no 1,5 de `signals()` ou no `JUNTAS`, no `core.js`.
- Quanto a pele dele sobe em noite de quarto quente. A pergunta "O quarto estava quente?" espera a resposta dele.
- A HRV e a respiração com falhas de leitura ainda entram na conta (outra ideia que espera resposta).

## Esperando teste na pulseira: resumo da semana

- O primeiro aviso de domingo às 19h, com o app fechado, e se a lição faz sentido para ele.
- Quanto as noites dele variam de verdade. Se nunca aparecer mudança clara, ou se aparecer demais, mexer no `CLARO` do `core.js`.
- Semana com troca de fuso de 1 hora ou mais, ou com "Viagem" marcada na pergunta da noite, não dá lição de horário.

## Esperando teste na pulseira: histórico parado

- Nunca vi o histórico parar de verdade neste app: a parada foi só simulada. Falta saber como a pulseira responde nessa hora e se algum passo resolve.
- Se aparecer aviso com o histórico em dia, anotar a hora e o que ele estava fazendo, e mexer em `PARADO` no `core.js`.
- Se a pulseira disser "fora do pulso" por engano, o aviso não sai: há relato disso na comunidade.

## Esperando teste numa viagem de verdade

- Se a mudança de fuso é notada com o app fechado. Ele só percebe quando acorda (pulseira por perto ou app aberto); se ficou fechado à força durante o voo, a mudança entra com a hora em que abrir.
- Noite no avião: o sono conta no fuso em que começou, e a pulseira sozinha pode marcar menos do que ele dormiu.
- Se o "1 h de 3 h" combina com o que ele sente, e se a linha em Hoje ajuda ou sobra.
- O alarme da pulseira depois da troca de fuso, na primeira manhã.

## Esperando teste na pulseira: café e batimento mais baixo

- Se a hora do café faz sentido na rotina dele, e se a linha em Hoje ajuda ou sobra.
- Quanto a hora do ponto mais baixo varia nas noites de verdade. Se quase toda noite sair "mais tarde" ou "mais cedo", subir o corte em `fundoDe()`. Se sair demais "em vários momentos", rever o `largo`.
- Um treino de verdade que passe da meia-noite.

## Esperando teste na pulseira: atividades

- O significado do campo de movimento (0 parado, 1 andando, 2 correndo) vem de outros apps abertos, não da WHOOP. Conferir com uma corrida e uma caminhada de verdade.
- Nível de movimento e contagem de passos na academia, na bicicleta, no kart e no carro: os limites foram escolhidos com dado simulado.
- Quantas perguntas "Foi treino?" aparecem num dia quente ou tenso. Se forem demais, subir o limite de 45% da reserva em `core.js`.

## Esperando teste no iPhone e no Apple Watch: trajeto

- Quanto tempo o trajeto leva para aparecer depois de terminar o treino no relógio, e se chega com a tela apagada. Com o iPhone bloqueado o Saúde não abre: o app busca de novo quando ele desbloqueia ou abre o app.
- A diferença entre o batimento da pulseira e o do relógio num treino de verdade, e se os dois relógios internos batem no segundo.
- O app nunca leu um treino real do Saúde: no simulador os dados são inventados.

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
- J (muda os dados guardados).

## Descartadas (não trazer de novo)

- Pelo estudo de 30/12/2026, porque o dado não chega ou não é confiável: oxigênio, pressão pela pulseira, GPS da pulseira (ela não tem; o do Apple Watch entrou na 0.14.0), VO2, contar repetições, temperatura interna estimada.

## Como conferir os testes aqui

- Os e-mails do GitHub Actions foram desligados na conta dele em 30/12/2026. Os fluxos voltaram a falhar de verdade em qualquer ramo: vermelho é falha, verde é aprovado.
- Rode antes, no computador, tudo o que der: `node ios/testa-motor.mjs`, `node ios/testa-apple.mjs`, `node build.mjs` e os testes de tela com `roda_aqui.py` (o começo do arquivo diz como preparar). Junte as mudanças e envie poucas vezes.
- O motivo de uma falha sai no resumo da execução (o `telas` tem três partes) e no `resultado.txt`: ramo `telas`, ou `duo/` no ramo `prova`.
- A noite simulada só fecha a partir das 4h, como no app de verdade. Nas fotos do GitHub o relógio da máquina é acertado para 10h antes de ligar o simulador.
- De 0h às 5h (São Paulo) os testes de tela andam o relógio da página até as 14h: antes, falhavam porque o treino simulado caía no dia anterior.
- Faltou máquina `xcode-27`: espere pelo menos meia hora entre uma tentativa e outra.

## Como o Duo funciona aqui

- `src/pagina.html`: cada tela tem `c1` (instrumento) e `c2` (detalhe). Numa página só, os dois somem com `display:contents`.
- `src/app.js`, `espaco()`: decide 1 página, 2 colunas ou 2 metades só pelo espaço e pela dobra, nunca pelo nome do aparelho.
- `ios/fotos.sh`, `ios/abre.sh` e `ios.yml`: fotos no simulador. O hinge (código de fora, commit fixo e conferido) dobra o simulador num trabalho separado, sem segredos e só com leitura.
- A Apple às vezes leva quase meia hora para mostrar a versão nova, e o trabalho "liberar" desiste antes: rodar de novo só o que falhou (não envia outra vez).
- Às vezes falta máquina `xcode-27` no GitHub e o fluxo é cancelado depois de 15 minutos na fila: rodar de novo.

## Como o modo corrida funciona aqui

- Horários em `kv/marcas`, e só o motor grava ali (`mcSalva`, `mcApaga`, `mcJunta` em `ios/web/motor.js`). Cada marca é `{ id, t0, t1, tipo, r, ses }`; `r` diz quantos segundos têm batimento, se não há mais o que esperar (`fim`) e se a pulseira respondeu sem entregar o horário (`hist`).
- `P.montar(registros, t0, t1)` no `core.js` monta qualquer janela: dados no formato das sessões e furos `[de, até, 1 se registrou sem ler]`. `montaMc()` roda no fim de cada sincronização e grava em `sessions`, com `marca`, `cob` e `furos` a mais.
- A pulseira entrega do mais antigo para o mais novo. Se o último registro passou do fim da sessão, está completa; se ela respondeu 20 minutos depois do fim e nada chegou, o histórico não veio, e continua tentando por 14 dias.
- Só existe no app de iPhone: na página web a entrada fica escondida.
- Testes: `ios/testa-corrida.mjs` (roda no `testa-motor.mjs`), `corrida()` no `testes_tela.py` e, no simulador, `-simular -corrida`.

## Como o despertador do iPhone funciona aqui

- `ios/Fontes/Despertador.swift` só faz o que o motor manda. `acerta` recebe a lista de horários, põe o que falta, só depois tira o que sobrou, e devolve o que o iPhone diz que tem. O horário faz parte do identificador de cada alarme, então não há anotação para ficar velha.
- No `ios/web/motor.js`: `querD` diz as próximas 7 manhãs, `acertaD` manda, `tq` guarda a resposta. Só o que está em `tq.marc` tira o aviso comum "Hora de acordar". Ajuste em `cfg.toca` `{ on, mais }`.
- É separado do alarme da pulseira (`querAl` e `arma`). Dois toques passam por `toqueD`.
- Precisa do iOS 26.1. Não usa contagem regressiva nem soneca, porque isso exige uma extensão de widget; se entrar o widget (ideia I), dá para pensar em soneca.
- Só pede a chave `NSAlarmKitUsageDescription` e a permissão no aparelho. Nada na conta da Apple.
- O simulador do iOS 27 nega a permissão de alarmes sem perguntar. No aparelho a pergunta aparece. Por isso o `ios/Toque` permite pelos Ajustes.
- Testes: `ios/testa-despertador.mjs` (roda no `testa-motor.mjs`), `testes_despertador.py` e, no simulador, `ios/toque.sh`: um dedo de mentira (`ios/Toque`) liga, permite, trava a tela, espera tocar e para; depois `-simular -provar-despertador` confere a lista no iPhone. No `ios.yml`, `so_despertador` roda só isso.
- `node ios/testa-motor.mjs cochilo` (ou outra parte) roda só ela, para fazer várias lado a lado.

## Como a pergunta da manhã funciona aqui

- `tapa()` no `src/app.js` tira da tela os dados da noite de hoje enquanto `pedeAc()` for verdade, e deixa o dia inteiro em `vez`. O que está guardado não muda. Tela nova que leia `days` já fica protegida; quem ler os dias direto do banco precisa passar por `tapa()`.
- Respostas em `kv/acordou`: `{ dia em que acordou: { v: 1 a 5, t, dv } }`; `dv` é resposta mudada depois de ver a nota. Só a página grava. `P.acordar()` faz a comparação.
- O aviso da manhã sai de `manha()` no `motor.js`.
- Testes: `testes_acordou.py` (`PARTE=comum|duo|copia`), `testes_luz.py` e, no simulador, `-simular -acordou`. Sem `-acordou` a pergunta fica desligada nos testes e nas fotos, para as outras telas mostrarem a nota.

## Como o aviso dos três sinais funciona aqui

- `P.juntos(dia, dias, cfg)` no `core.js` decide tudo: `out` são os sinais fora do normal, `tres` diz se são os três da ideia, `seq` conta as noites seguidas e `falta` quantas noites faltam. Tela e motor usam a mesma conta.
- Tela: `recado()` e `folhaSinais()` no `src/app.js`. Aviso: `manha()`, `tresDe()` e `sinais()` no `ios/web/motor.js`. `pul.sinais` é o dia já avisado ou marcado, e `viuNota` tira o marcado.
- Testes: `ios/testa-sinais.mjs` (roda no `testa-motor.mjs`), `testes_sinais.py` (`PARTE=comum|duo`) e, no simulador, `-simular -sinais -aba sinais`. As 20 noites de antes são inventadas a partir da noite simulada e somem quando o app abre sem `-sinais`.

## Como o resumo da semana funciona aqui

- `P.resumo()` no `core.js` junta as duas semanas, `P.licao()` escolhe uma lição e `P.falaLicao()` escreve. A página (`telaSemana` em `src/app.js`) e o aviso (`avisoSemana` no `motor.js`) usam as mesmas.
- Ordem das lições: HRV ou repouso piores de forma clara, carga 50% maior, sono que faltou, horário que variou, dormiu mais, HRV ou repouso melhores, semana parecida.
- `difere()` diz se a mudança é clara: diferença das médias contra o desvio das últimas 6 semanas, com corte `CLARO` e um mínimo em `PISO`. `P.week()` (os últimos 7 dias) usa a mesma.
- A carga de hoje só entra a partir das 18h. Ficam fora dias com pouca pulseira e dias com treino gravado só no Apple Watch.
- O aviso fica marcado assim que a semana tem 4 noites, com texto geral, e no domingo ganha a lição. Pulseira que só chega perto domingo à noite: sai na hora, até 21h30. `pul.semana` e `pul.semT` não deixam repetir.
- Com "Como você acordou?" esperando resposta, a noite de hoje não entra na página nem no aviso.
- Testes: `ios/testa-semana.mjs` (roda no `testa-motor.mjs`), `testes_semana.py` e, no simulador, `-simular -semana -aba semana`. As noites são inventadas.
- `ios/erros.sh` agora derruba o fluxo quando a página diz um erro. Antes o `! grep` não derrubava. "Script error." sozinho só aparece no resultado: é o iPhone escondendo o motivo, e a causa do que apareceu uma vez na 0.17.0 não foi achada.

## Como o limite do café e o ponto mais baixo funcionam aqui

- `P.cafe(cfg, dias, dia)` no `core.js`: `ate`, `forte` e `prova` (4 horas antes de deitar) em segundos, ou nulo. `dia` é o da tarde do café, mesmo quando ele deita depois da meia-noite (`P.diaDaNoite`).
- `P.fundo(dia)` acha os 10 minutos seguidos mais calmos, os mesmos do batimento de repouso; `P.fundoDe(dia, dias)` compara com as últimas noites inteiras da pulseira. `jeito`: igual, tarde, cedo, largo (noite plana) ou parte (noite que não veio inteira).
- Tela: `linhaCafe()`, `folhaCafe()`, `perCafe()`, `linhaFundo()` e `folhaFundo()` no `src/app.js`. Nada é guardado além do `cafeA` na resposta.
- Testes: `ios/testa-cafe.mjs` (roda no `testa-motor.mjs`) e `testes_cafe.py` (`PARTE=comum|duo`).

## Como o histórico parado funciona aqui

- `P.histParado(e, r, ult, agora)` no `core.js` decide, com os números em `PARADO`. `e` é o que fica em `kv/parado`, só deste aparelho.
- No `motor.js`: `noPulso()` junta o tempo provado no pulso, `olhaHist()` roda depois de cada resposta da pulseira, `avisaPa()` avisa. `pa.como`: vazio (respondeu sem nada), mudo (não respondeu), outro (formato que o app não lê), disco (o iPhone não gravou).
- Reserva: `RV` na memória, 360 valores por hora. Só vai para `kv/reserva` com mais de 30 minutos sem registro; `rvLimpa()` tira o que a pulseira entregou. Ninguém além da folha lê isso, e deve continuar assim: reserva nunca vira sono.
- Tela: `cartaoH()`, `linhaPa()` e `folhaPar()` no `src/app.js`.
- Testes: `ios/testa-parado.mjs` (no `testa-motor.mjs`; aceita conta, volta, falso ou aviso), `testes_parado.py` (`PARTE=comum|duo`) e, no simulador, `-simular -parado -aba parado`.

## Como o fuso e a viagem funcionam aqui

- `core.js` guarda a lista `FUSOS` (segundo em que foi visto, nome, minutos à frente do UTC). O `motor.js` põe uma linha nova quando o iPhone muda (`olhaFuso()`), grava em `kv/fusos` e avisa a tela. `veFuso()` refaz agenda, alarme e os 3 últimos dias.
- Hora e data de qualquer instante: `P.diaEm(s)`, `P.minDia(s)`, `P.naHora(dia, minutos)`. Hora de uma noite: `P.horaN(d, 'start')` e `P.meioN(d)`. Não use `new Date(x).getHours()` nem `toLocaleDateString` para noite guardada: isso lê no fuso de agora.
- Na ida para o oeste o relógio repete horas: `naHora` usa a última. Para o leste pula horas: usa o instante da mudança. Assim os dias ficam grudados, sem buraco nem sobra, e um dia pode ter mais ou menos de 24 horas.
- `P.carimbo(d)` põe o `fz` só em noite que acabou depois da primeira linha da lista. Cópia: `fusos` está na lista `KV`, e a restauração junta as duas listas (`P.juntaFusos`). Cópia antiga, sem ela, continua abrindo.
- `P.viagem(dias, agora)` faz a conta do ajuste. Casa é o fuso em que ele passou mais tempo nos últimos 60 dias. Parada de menos de um dia não conta como lugar.
- Simulação: `-simular -viagem` (`GDMSimulaViagem`: ajuste, chegou, pronto, sem, volta). Testes: `ios/testa-viagem.mjs` (no `testa-motor.mjs`) e `testes_viagem.py` (`PARTE=comum|duo`).

## Como o cochilo funciona aqui

- Ao vivo só chega batimento. Movimento e a marca de sono vêm no histórico, então durante o cochilo o motor pede o histórico a cada minuto (`passoC` e `veC` em `ios/web/motor.js`). Nenhum comando novo: histórico, alarme e vibração já existiam.
- `P.cochilo(minutos, t0, { rhr, ate })` no `core.js` refaz a conta do começo a cada leitura. Sono vale com 3 minutos marcados pela pulseira, ou 5 minutos parado com o batimento 7% (e pelo menos 4 bpm) abaixo do que era deitado e acordado. Só ficar parado não vale. Três minutos acordado pausam a conta.
- O batimento cai na passagem para o sono: Burgess, Kleiman e Trinder, 1999, 6 pessoas (doi.org/10.1017/s0048577299980198). Os números 7% e 5 minutos são nossos.
- A pulseira guarda um alarme só. `querAl()` decide qual, sempre pelo que está guardado: o que vier primeiro entre o despertar e o cochilo. `arma()` manda. `pul.alInc` diz que um comando saiu sem confirmação e precisa ir de novo. Quem for mexer em alarme passa por aí.
- O alarme do tempo máximo entra no começo e é adiantado quando o sono aparece. App fechado ou iPhone longe: ela vibra no último horário que recebeu, e dois avisos já marcados no iPhone lembram de abrir o app para o despertador voltar.
- Em andamento: `kv/cochilo`. Terminados: `kv/cochilos`. Só o motor grava ali.
- Testes: `ios/testa-cochilo.mjs` (roda no `testa-motor.mjs`; sozinho aceita `conta`, `falhas` ou `sorteio`, e `SEMENTE=` muda o sorteio) e `testes_cochilo.py`.

## Como as atividades funcionam aqui

- `P.atividades(registros, { rhr, max, sono, fora })` no `core.js` só olha os registros e devolve trechos `{ t0, t1, tipo, duv }`. Entra batimento acima de 40% da reserva; corrida e caminhada saem da cadência; sem nome, precisa de 15 min e carga 8.
- `P.encaixa()` junta o que achou com o que está guardado: o que ele mexeu (`ed`, `sim`, `por: 'voce'`) não muda, e a apagada fica como marca (`del`) para não voltar.
- Guardadas em `kv/ativ`, e só o motor grava ali (`at...` em `ios/web/motor.js`). Roda no cálculo de cada dia tocado e uma vez no histórico antigo.
- `P.parecida()` aprende: 2 ou mais parecidas com o mesmo nome dão o nome; 2 apagadas parecidas viram pergunta, 3 deixam de entrar.
- Só existe no app de iPhone, como o modo corrida.
- Testes: `ios/testa-ativ.mjs` (roda no `testa-motor.mjs`), `testes_ativ.py` e, no simulador, `-simular -ativ`.
- No `ios.yml`, o campo `telas` escolhe quais telas fotografar no Duo; aí as fotos saem no registro, nas linhas `FOTO:` (tar de webp em base64), e o ramo `prova` não muda.

## O que conta como sono

- `prova()` no `core.js`: um minuto parado só vale se a pulseira marcou sono em 30% dos minutos em volta (meia hora antes e meia depois). Com menos da metade da noite marcada, bastam 8% em volta e o batimento até 12% acima do dos minutos marcados.
- O estado vem no byte 81 do registro: 0 acordado, 1 parado, 2 dormindo, 3 levantou. O sentido é o de quem estudou a pulseira 5.0 e a MG, não da WHOOP (github.com/OpenStrap/analytics/pull/80). Eles dizem que ele demora a entrar no sono e não separa fases. Só o 2 conta como marca.
- Se a pulseira nunca marcou sono neste aparelho (`pul.mk` vazio), vale o batimento contra o repouso das últimas noites. Se ela já marcou e nesta noite não marcou nada, não há noite: o dia leva `quieto` e a tela explica.
- `desfazNoite()` no `motor.js` tira a resposta da manhã e os avisos de uma noite que deixou de existir. `fixes[dia] = [t, t]` quer dizer "até t eu não dormi".
- Dormir depois das 18h ainda corta a noite às 18h. Noite com mais de 30 minutos acordado e mexendo no meio fica só com a parte maior, como antes.
- Testes: `ios/testa-acordado.mjs` (roda no `testa-motor.mjs`) e `testes_acordado.py`.

## Como a nota do sono fecha

- `P.noite()` no `core.js` fecha a noite no primeiro momento, a partir das 4h, em que os registros mostram 20 minutos acordado. Esse horário fica no dia (`f`), e a noite é sempre calculada só com o que veio até ali: por isso a nota não depende da hora em que ele abre.
- Antes de fechar, o dia tem `ab` (até onde veio) e nenhum dado de sono, então nada mais do app usa uma noite cortada.
- `resumeDia()` e `fechaNoite()` no `motor.js`: se a pulseira respondeu 20 minutos depois do último registro sem mandar mais nada, ou se passaram 12 horas, a noite fecha com o que tem (`parc`). Ele também pode pedir a nota antes (`mao`).
- Dias de antes da 0.13.0 seguem calculados como eram. Testes: `ios/testa-noite.mjs` e `noite()` no `testes_ativ.py`.

## Como a cópia de segurança funciona aqui

- `ios/web/copia.js` decide tudo (o que copiar, quais guardar, como juntar); `ios/Fontes/Copia.swift` só lê e grava, numa fila separada da do Bluetooth.
- Cada cópia é um índice (`.gdmcopia`) que aponta para pacotes comprimidos em `partes/`, um por dia de registros e um por mês do resto. O nome do pacote leva a impressão digital do conteúdo: pacote igual não é regravado, e cópia pela metade não encosta na boa. O índice é gravado por último.
- Ficam a última de cada um dos 7 dias mais novos, a mais completa e a última de cada instalação antiga.
- Dado novo guardado no app: pôr na lista `KV` ou nos pacotes do `copia.js`, e em `aplica()` dizer como juntar.
- Testes: `node ios/testa-copia.mjs` (também roda no `testa-motor.mjs`), `testes_tela.py` e, no simulador, `-simular -provar-copia`.

## Como o Apple Watch funciona aqui

- `ios/Fontes/Saude.swift` só lê do app Saúde: treinos, trajeto e batimento do relógio. O iPhone avisa o app quando entra treino novo. O trajeto pode chegar depois do treino, então treino recente é relido.
- `Pulse.casaRel()`, `trechos()`, `compara()` e `empacota()` no `core.js` fazem a conta; a parte "Apple Watch" do `ios/web/motor.js` guarda. Lista em `kv/relogio`, trajetos em `gps/<início>`.
- `ios/Fontes/Mapa.swift` pede à Apple a foto da região; a linha é desenhada na página (`src/app.js`, `desenhaMapa`).
- As permissões do Saúde exigem assinatura. O app é compilado sem assinar, então `ios/assina.sh` põe as permissões antes de exportar, e o `testflight.yml` confere dentro do arquivo final. `ios/apple.mjs` para antes de tudo se o HealthKit estiver desligado na conta. O campo `ligar_saude` liga, e só roda com o sim dele; `so_provar` assina e confere sem enviar.
- Testes: `ios/testa-relogio.mjs` (roda no `testa-motor.mjs`), `testes_relogio.py` e, no simulador, `-simular -ativ -aba trajeto` e `-provar-saude`. O trajeto dos testes é inventado.

## App no relógio (estudo de 30/12/2026, nada construído)

- Pelo app Saúde não dá para ver ao vivo: a Apple só guarda o trajeto depois que o treino é salvo. Ao vivo, só com um app rodando no relógio.
- Exige um segundo app no projeto, que vai dentro do app do iPhone e chega pelo mesmo TestFlight, um identificador novo na conta da Apple com HealthKit ligado (só com o sim dele) e telas próprias.
- O relógio só roda um treino por vez: o do GDM Pulse ficaria no lugar do app Exercício.
- Batimento ao vivo: o do próprio relógio. A pulseira está pareada com o iPhone, a WHOOP não documenta uma segunda ligação ao mesmo tempo e a Apple limita o Bluetooth do relógio. O da pulseira continua guardado nela e entra depois, sem perder nada.
- Sem o iPhone, o fundo do mapa depende de o relógio ter internet própria (a Apple não diz se os mapas baixados do app Mapas servem a outros apps). Sem internet, dá para mostrar a linha do trajeto sobre fundo liso.
