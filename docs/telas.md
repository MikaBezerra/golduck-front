# Telas

Todas as telas, menos o login, ficam dentro da moldura (`core/layout/shell`): menu, seletor de mês no topo e
rodapé ([visual-e-layout.md](visual-e-layout.md)). As telas mensais usam o **mês selecionado no topo**
(`SelectedMonthService`): trocar o mês ali atualiza a tela aberta, e o mês escolhido sobrevive a um F5.

**Mês padrão = ciclo atual**, não o mês do calendário: antes de abrir a moldura, o resolver
`core/month/reference-month.resolver.ts` busca `GET /credit-cards/bills/reference-month` (`ReferenceMonthService`).
É o mês das faturas que acabaram de fechar enquanto alguma não foi paga; quando todas foram pagas, o das faturas
abertas (regra no back, `regras-de-negocio.md`). Ex.: em 28/11, com as faturas de dezembro fechadas, abre em
dezembro até todas serem pagas, depois em janeiro; nunca em novembro.

- Se o usuário já escolheu um mês nesta aba, o ciclo atual não passa por cima. O mês automático não é guardado
  na aba: um F5 busca o ciclo de novo.
- Fora do ciclo atual, o botão **"Ciclo atual"** do seletor volta para ele (o texto de ajuda diz qual mês é).
- Marcar ou desmarcar uma fatura como paga (Faturas) atualiza o ciclo atual sem mudar o mês da tela.
- Se a busca falhar ou passar de 5 s, a tela abre no mês do calendário.

| Rota | Tela | Pasta |
| --- | --- | --- |
| `/login` | Login | `features/auth` |
| `/` | Visão geral (abre pelo logo) | `features/summary` |
| `/resumo` | Resumo do mês em tabela | `features/summary` |
| `/despesas` | Despesas fora do cartão | `features/manual-expenses` |
| `/faturas` | Despesas do cartão: sincronização, adicionar compra, mudar de fatura e envio de fatura | `features/card-expenses` + `features/card-sync` + `features/card-imports` |
| `/entradas` | Entradas e reservas do ano | `features/incomes` + `features/reserves` |
| `/cartoes` | Cartões | `features/credit-cards` |
| `/categorias` | Categorias | `features/categories` |
| `/pessoas` | Pessoas | `features/people` |

## Login (`/login`)

- E-mail e senha. O e-mail vai em minúsculas e sem espaços.
- Credenciais erradas mostram "E-mail ou senha incorretos."; outros erros mostram a mensagem do back (por
  exemplo, o limite de tentativas, com o tempo de espera).
- Depois de entrar, volta para a página que o usuário tentou abrir (`?redirect=`). Só aceita caminhos
  internos: um link para outro site ou de volta ao login cai na página inicial.
- Quem já tem sessão e abre `/login` vai para a página inicial.
- Back: `POST /auth/login` e `GET /auth/me` ([autenticacao.md](autenticacao.md)).

## De quem é a despesa (pessoa)

Toda despesa tem `split` (`shared/expense-split/`): `PERSONAL` (de uma pessoa, `personId`), `SHARED`
(compartilhada) ou `PENDING` (compra do cartão que chegou pela sincronização ou pelo upload e ninguém
classificou ainda). Nos formulários, um select só guarda a escolha: **"Compartilhada" primeiro, depois as
pessoas**; o front converte para `{ split: 'SHARED' }` ou `{ split: 'PERSONAL', personId }`.

- Lançar despesa ou "Adicionar compra": escolher a pessoa (ou Compartilhada) é obrigatório.
- Compra pendente: linha destacada em laranja com a etiqueta "Sem pessoa" em Faturas, aviso com a quantidade e
  "Mostrar só elas". Editar sem escolher a pessoa mantém a compra pendente.
- Pendentes contam como compartilhadas no resumo, mas a Visão geral e o Resumo mostram um aviso, e o envio do
  resumo por e-mail fica bloqueado até não sobrar nenhuma no mês.

## Visão geral (`/`)

- Números do mês escolhido (ou do ano inteiro): entrada, despesas, reserva e saldo, com comparação com o mês
  anterior.
- Gráfico do ano por mês, compras do cartão por categoria ("Cartão por categoria", com a parte de cada uma
  sobre o total do cartão), despesas por pessoa, e o líquido de cada pessoa com um medidor de
  quanto da parte dela já foi gasto.
- Aviso de compras do cartão sem pessoa (`pending` do resumo, do mês ou do ano), com link para Faturas.
- Back: `GET /summary?month=` e `GET /summary/annual?year=`.
- Ainda faz contas (comparação, percentuais e medidores): veja "Front burro" em
  [arquitetura.md](arquitetura.md).

## Resumo (`/resumo`)

- Duas tabelas (`components/summary-statement-table`), lado a lado em telas largas:
  - **Entrada e Compartilhado** (fixos, cartões, reserva): **só o total**, sem coluna por pessoa, porque a
    divisão é sempre igual entre as pessoas ativas (seções com `perPerson: false`).
  - **Individual e Resultado**: uma coluna por pessoa. O Resultado lê de cima para baixo:
    **Entrada** (a parte de cada um) **(−) Gastos** (a parte do compartilhado + os individuais) **(=) Líquido**.
- Linhas com seta abrem os detalhes (cada despesa, cada cartão); "Abrir detalhes" vale para as duas tabelas.
- Pessoas inativas aparecem só se tiverem gasto individual no mês (e não entram na divisão).
- A tabela vem pronta do back (linhas, valores e estilos); o front só formata e mostra.
- Com compras do cartão sem pessoa no mês (`pending`), mostra o aviso acima da tabela.
- Back: `GET /summary/statement?month=`.

### Enviar por e-mail (só ADMIN)

Cada pessoa ativa recebe por e-mail o próprio resumo do mês (regras e configuração do Gmail em
`docs/envio-de-resumos.md` do back). Código em `features/summary-dispatch/`.

- Botão "Enviar por e-mail" no cabeçalho (no celular, só o ícone). Com o envio desligado no back
  (`enabled: false`), fica desabilitado com o aviso "Envio de e-mail desligado".
- Abaixo do cabeçalho: "Último envio: dd/mm hh:mm · N de M entregues".
- O diálogo busca a prévia ao abrir e lista cada pessoa: com e-mail (mascarado) ou "sem e-mail: não vai
  receber", com link para Pessoas. Se o mês já foi enviado: "Último envio em dd/mm às hh:mm. Enviar de novo?".
  "Ver e-mail" mostra o e-mail da pessoa num iframe com `sandbox` (sem scripts).
- Com compras do cartão sem pessoa no mês (`pending.count > 0` na prévia), o diálogo explica, mostra o link
  para Faturas e o botão Enviar fica desligado (o back recusaria com `409 SUMMARY_DISPATCH_PENDING_EXPENSES`).
- **Sem envio duplicado:** cada abertura do diálogo gera uma `Idempotency-Key` (`crypto.randomUUID()`). Clicar
  de novo ou repetir depois de um erro de rede reaproveita a chave, e o back devolve o resultado gravado em vez
  de enviar outra vez. Enquanto envia, o botão fica em "Enviando…" e cliques extras são ignorados.
- Resultado: aviso "X de Y enviados" e a situação de cada pessoa (enviado, sem e-mail, falhou) com a mensagem
  do back. Com falhas, "Tentar de novo para quem falhou" envia só para elas, com uma chave nova.
- Erros do envio (409 `SUMMARY_DISPATCH_PENDING_EXPENSES` / `SUMMARY_DISPATCH_IN_PROGRESS`, 503 `MAIL_DISABLED` / `MAIL_UNAVAILABLE`) aparecem com
  a mensagem do back.
- Back: `GET /summary/dispatches/preview`, `POST /summary/dispatches`, `GET /summary/dispatches/email`.

## Despesas (`/despesas`)

- Despesas fora do cartão do mês selecionado, com a pessoa (ou "Compartilhada"). **Despesa não tem
  categoria**: categorias são só das compras do cartão.
- Nova despesa: título, valor, pessoa (obrigatória) e "repetir até dezembro", que
  cria uma despesa independente em cada mês até o fim do ano (o diálogo mostra quantas).
- **Valor negativo** (acerto entre pessoas): se a Ana deve 150,00 ao Bruno, lança-se 150,00 para a Ana e
  −150,00 para o Bruno. Zero é recusado. Na lista, valores negativos aparecem com o sinal e na cor de negativo
  (`signedMoneyValidators` em `shared/money/money-input.ts`; a edição em lote aceita o mesmo).
- Editar: o mês fica travado e só o que mudou é enviado. Pessoa desativada continua visível
  na despesa antiga, marcada como "(desativada)".
- Seleção de várias linhas: editar em lote (campo vazio = manter; "Compartilhada" ou uma pessoa vale para
  todas) ou excluir.
  Trocar de mês limpa a seleção.
- Excluir pede confirmação e não pode ser desfeito.
- **Resumo do mês** no topo (`GET /manual-expenses/summary?month`, pronto do back): total, pago e a pagar,
  com a barra do quanto já foi pago. Recarrega depois de qualquer mudança na lista.
- **Paga**: o botão ✓ de cada linha marca a despesa como paga (ou desmarca); a linha paga fica com o texto
  apagado e a etiqueta verde "Paga". Na seleção, "Marcar como pagas" e "Desmarcar pagas" (só aparecem quando
  cabem). Qualquer mês pode ser marcado (`PATCH /manual-expenses` com `changes.paid`).
- Back: `GET/POST/PATCH/DELETE /manual-expenses`, mais `GET /people?includeInactive=true` para os nomes
  (a tela não busca categorias: `ExpenseLookupsService.load({ categories: false })`).

## Faturas (`/faturas`)

Despesas do cartão escolhido no mês selecionado. A fatura leva o nome do **mês em que vence**. As compras
chegam pela **sincronização com o Meu Pluggy** (botão "Atualizar"), por **"Adicionar compra"** ou, como plano
B, pelo **envio do arquivo da fatura** (menu ⋮). Cada linha tem a origem (`origin`: `SYNC`, `UPLOAD` ou
`MANUAL`; as adicionadas à mão aparecem com a etiqueta "À mão").

- **Resumo das faturas** no topo (`GET /credit-cards/bills/summary?month`, pronto do back): total geral e um
  bloco por cartão (ativos e os inativos com compras no mês) com o total, a situação e o **limite
  disponível** — medidor verde, ou "Limite estourado em R$ X" em vermelho; "Sem limite cadastrado" quando o
  cartão não tem limite. O disponível é o de hoje (limite menos as faturas não pagas deste mês em diante),
  não muda com o mês. Clicar num cartão ativo mostra as compras dele logo abaixo (o mesmo que escolher no
  campo Cartão).
- **Período da fatura**: com o vencimento e o melhor dia do cartão preenchidos, um bloco mostra as compras
  que entram na fatura do mês (início e fechamento), o melhor dia de compra e o vencimento
  (`GET /credit-cards/{id}/bills?from=M&to=M`), com a origem do melhor dia: padrão do cartão, ajustado pelo
  usuário ou **informado pelo banco** (depois que a fatura fecha; aí ele vale sobre qualquer ajuste e o botão
  de ajuste some). "Ajustar melhor dia" abre um diálogo com a data (do início do mês anterior ao fim do mês
  da fatura) e "Voltar ao padrão" (`PUT /credit-cards/{id}/bills/{month}`, `null` volta ao padrão); depois
  do ajuste, o cartão é sincronizado para as compras irem para a fatura certa.
- **Pagamento da fatura** (todo cartão, com ou sem ciclo): etiqueta da situação — *Aberta* (azul),
  *Fechada · a pagar* (laranja), *Vencida* (vermelha) ou *Paga* (verde, com a data e o valor pago) — vinda de
  `GET /credit-cards/bills/summary?month`. Fechada ou vencida tem "Marcar como paga"; paga tem "Desmarcar";
  aberta explica que só dá depois do fechamento (`PUT`/`DELETE /credit-cards/{id}/bills/{month}/payment`).
  O total da tabela ganha a etiqueta "Paga". Se o total mudou depois do pagamento (compra que chegou
  atrasada), um aviso mostra o valor pago e o atual, com "Confirmar novo valor" (marca de novo). Cartão sem
  ciclo conta como fechada a partir do mês do vencimento (regra do back).
- **Situação da sincronização**: dados do banco de quando, última sincronização, situação do item no Meu
  Pluggy, erro da última tentativa e aviso quando a autorização do Open Finance vence em até 30 dias (ou já
  venceu). Cartão sem item do Meu Pluggy mostra como ligar.
- **Atualizar** (só em cartão com a sincronização configurada): `POST /credit-cards/{id}/sync`. **Atualizar
  todos os cartões** fica no menu ⋮ (`POST /card-sync`). Um painel mostra o resumo de cada cartão (linhas
  criadas, alteradas, removidas, compras à mão substituídas pelas do banco, lançamentos ignorados) ou o erro,
  com uma dica do que fazer (configurar o cartão, usar o envio de fatura...). O painel fecha no "x".
- **Adicionar compra**: fatura (sugere a da tela), data, descrição, valor, parcela opcional (`n/total`: as
  parcelas seguintes são lançadas sozinhas), apelido, categoria (padrão "Outros") e pessoa, obrigatória
  (`POST /card-expenses`). Se a compra entrou em outra fatura, a tela vai até ela. Nem a sincronização nem o
  upload a apagam; quando o banco trouxer a mesma compra, a do banco a substitui e herda apelido, categoria e
  pessoa.
- **Enviar fatura** (plano B, no menu ⋮; diálogo em 3 etapas):
  1. *Arquivo*: mês da fatura e arquivo do banco (`.csv` para Nubank e C6, `.pdf` com senha para Neon; até
     2 MB). Extensão, arquivo vazio e tamanho são conferidos antes de enviar.
  2. *Revisão*: o back lê o arquivo sem gravar nada (`POST /card-imports/preview`) e devolve cada compra com
     a sugestão de apelido, categoria e pessoa (compra nova vem "Sem pessoa (decidir depois)"). O usuário pode mudar essas escolhas e excluir compras (com
     escopo de parcelas e "não perguntar de novo"). Mostra também o que será removido do mês.
  3. *Salvar*: o arquivo é enviado de novo com as escolhas (`POST /card-imports`). Só vão as compras em que o
     usuário mudou algo e as decisões de exclusão que mudam algo. Ao final, um resumo do que aconteceu.
  - Senha errada aparece no campo da senha; arquivo recusado volta para a primeira etapa; se a fatura mudou
    desde a pré-visualização, pede uma nova.
- **Envios de fatura** (menu ⋮): lista os envios do cartão; excluir um envio apaga as despesas gravadas por ele e
  **não** restaura a situação anterior.
- **Editar** uma ou várias despesas: apelido, categoria e pessoa. Em compras parceladas, a mudança vale também
  para as próximas parcelas (o aviso diz quantas foram atualizadas).
- **Compras sem pessoa** (`PENDING`): veja "De quem é a despesa" acima.
- **Mudar de fatura** (no diálogo de edição de uma despesa): fatura e, opcionalmente, parcela e total
  (`POST /card-expenses/{id}/move`; só vai o que mudou). A compra inteira muda: as outras parcelas seguem a
  partir desta, e a correção vale para as próximas sincronizações. Compras de upload não mudam (o botão fica
  desligado com a explicação; o back responderia `409 CARD_EXPENSE_MOVE_NOT_ALLOWED`).
- **Excluir / restaurar**: exclusão suave, com escopo (`month`, `forward`, `backward` ou `all`); despesas
  excluídas saem dos totais e os próximos envios as mantêm excluídas.
- Back: `/card-expenses`, `/card-imports`, `/credit-cards/{id}/bills`, `/credit-cards/{id}/sync` e `/card-sync`
  ([api-e-tipos.md](api-e-tipos.md)). Como a sincronização funciona está no back, em
  `docs/sincronizacao-de-cartoes.md`.

## Entradas (`/entradas`)

- Os 12 meses do ano do mês selecionado, cada um com a entrada e a reserva (o mês selecionado fica
  destacado). Setas trocam o ano.
- Nova entrada ou reserva: o mesmo valor em vários meses de uma vez; meses que já têm valor ficam bloqueados.
  Editar só muda o valor; excluir pede confirmação.
- Mostra também quanto já foi guardado no total (todos os anos).
- Back: `/incomes`, `/reserves` e `GET /reserves/totals`.

## Cartões, Categorias e Pessoas (`/cartoes`, `/categorias`, `/pessoas`)

Telas de cadastro com o mesmo jeito de funcionar:

- lista em ordem alfabética, com "Mostrar inativas" (categorias e pessoas) para reativar;
- cadastrar e editar num diálogo; desativar pede confirmação (o que já foi lançado continua ligado ao item);
- **Cartões**: nome e banco (não muda depois de cadastrado: define o tradutor da sincronização e o formato do
  arquivo da fatura), **limite** (opcional, em reais; apagar envia `null`; usado no limite disponível de
  Faturas), **ciclo da fatura** (dia do vencimento e melhor dia de compra, de 1 a 31; depois de
  informados não podem ser apagados, só trocados) e **sincronização** (id do item no Meu Pluggy e primeira
  fatura sincronizada; apagar o item envia `null` e desliga a sincronização). Com o item preenchido, o
  formulário exige também vencimento, melhor dia e primeira fatura. Na edição, mostra a situação da
  sincronização (como na tela de Faturas). A lista tem a coluna "Sincronização" (desligada, Meu Pluggy,
  configuração incompleta ou "Precisa de atenção" com erro, item com problema ou autorização perto do fim);
- **Categorias** (só das compras do cartão): só o nome; nome repetido aparece embaixo do campo; a categoria
  padrão ("Outros") é usada quando nenhuma é escolhida e não pode ser alterada nem excluída. **Excluir**
  (ativa ou inativa) pede confirmação: as compras do cartão dela passam para "Outros" e o aviso diz quantas
  (`DELETE /categories/{id}`). Desativar continua existindo para só tirar a categoria das escolhas;
- **Pessoas**: nome, e-mail e celular (opcionais; apagar o campo apaga o valor no back).
- Back: `/credit-cards`, `/categories` e `/people`.
