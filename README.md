# LIFE PLANNER 4.1

Organizar para conquistar.

O aplicativo mantém o calendário, as tarefas, as notas, o checklist diário, a wishlist, o painel profissional, as áreas pessoais, o acompanhamento fitness, os projetos e o backup da versão 3.6. Continua sendo um site estático, hospedável no GitHub Pages, com conta Google e sincronização opcional pelo Supabase.

## Instalar

Abra o [LIFE PLANNER](https://karolinemonteiro66-lgtm.github.io/Karol-os/). Use **Instalar aplicativo** no cabeçalho ou siga o menu do seu navegador.

| Aparelho | Como instalar |
| --- | --- |
| iPhone | No **Safari**, toque em **Compartilhar → Adicionar à Tela de Início**. Ative **Abrir como App Web** se a opção for exibida e toque em **Adicionar**. |
| Samsung Galaxy Tab S9 FE Plus | No **Chrome**, toque em **⋮ → Adicionar à tela inicial → Instalar**. A opção também pode aparecer como **Instalar app**. |
| Windows | No **Chrome**, use o ícone de instalação na barra de endereço. No **Edge**, abra **⋯ → Aplicativos → Instalar este site como aplicativo**. Abra o LIFE PLANNER pelo menu Iniciar depois da instalação. |

O modo independente e a tela de inicialização seguem o suporte de cada sistema. O projeto inclui imagens de abertura em retrato para resoluções comuns de iPhone. Abra uma primeira vez com internet para salvar a interface no cache. Depois disso, o app pode abrir, exibir e editar os registros que já estiverem salvos na instalação. Entrar com Google, baixar dados novos da nuvem e abrir links externos exigem internet. Uma instalação nova pode começar com armazenamento separado do navegador, especialmente no iPhone.

## Sincronização entre dispositivos

Entre com a mesma conta Google em todos os aparelhos. O LIFE PLANNER envia e recebe as alterações automaticamente após editar, reconectar ou voltar ao app. Enquanto a página estiver visível, o app também consulta alterações a cada 20 segundos. App fechado ou suspenso sincroniza ao reabrir.

Na primeira conexão, registros locais e da nuvem são reunidos por identificador. Registros iguais entram uma vez. Se o mesmo identificador tiver duas versões incompatíveis e o app ainda não conhecer a versão comum, aparece uma revisão individual. Registros que simplesmente estiverem ausentes de um backup ou aparelho recém-vinculado não serão apagados da nuvem por isso.

Alterações em registros diferentes seguem separadamente. No mesmo registro, campos diferentes são mesclados automaticamente. O checklist diário mescla alterações feitas em datas diferentes e os projetos mesclam etapas pelo ID. Alterações incompatíveis no mesmo campo e exclusão concorrente com edição ficam em **Backup → Minha conta e sincronização**, com as duas versões para revisar. Os demais registros continuam sincronizando. Uma exclusão já sincronizada deixa uma marca no banco para impedir que uma cópia desatualizada ressuscite o registro.

Em Backup, confira a conta conectada, a última leitura confirmada e use **Sincronizar agora** quando quiser verificar imediatamente. O dispositivo guarda a fila de alterações e os registros locais no mesmo armazenamento do navegador. Sair preserva ambos. No momento, uma instalação já vinculada fica associada a essa conta para que os registros locais não sejam enviados a outra conta. Use perfis do navegador separados para contas diferentes. Limpar o armazenamento do app apaga o que ainda não tiver sido enviado. Exporte um backup dos registros locais antes de reinstalar ou restaurar.

Em uma instalação vinculada, importar backup adiciona registros sem apagar os ausentes. Se o backup traz outra versão do mesmo registro, o app pede revisão individual. No modo local, a importação mantém o comportamento de substituição com confirmação.

## Arquitetura e manutenção

- O cliente é estático e pode ser hospedado no GitHub Pages. Para desenvolver localmente, execute `python -m http.server 3000` e abra `http://localhost:3000/`. Prévia e localhost usam o modo local.
- `app.js` mantém as funções de organização e o armazenamento usado pelas versões anteriores. `sync-model.js` produz operações e mescla alterações. `cloud.js` cuida da autenticação, do envio e da leitura incremental. O SDK Supabase 2.120.0 está em `vendor/`, acompanhado de sua licença. O navegador usa a chave publicável. O service worker armazena arquivos estáticos, com escopo limitado ao caminho do app.
- Cada registro tem um ID estável e uma revisão no servidor. Uma gravação compara revisão e conteúdo de origem. O RPC usa um UUID por operação e registra seu recebimento na mesma transação, inclusive quando a resposta se perde. O cursor de leitura usa a sequência das alterações já concluídas. A autenticação e RLS isolam contas, e o RPC rejeita uma fila vinculada a outra sessão.
- Alterações só chegam ao servidor enquanto a aplicação puder executar. Consultas incrementais substituem assinaturas Realtime contínuas. A solução usa GitHub Pages e os recursos de banco e autenticação do plano gratuito do Supabase, com custo previsto de R$ 0 enquanto o uso couber nas cotas. Marcas de exclusão e recibos são conservados para permitir a reconexão após períodos longos.
- Ao publicar arquivos novos, altere a revisão em `sw.js` e publique o conjunto completo. A instalação aberta passa a usar a revisão nova ao ser reaberta depois de fechar todas as janelas.

## Migração em produção

A migração está em `supabase/01_granular.sql`. Ela requer aprovação antes de ser executada no projeto ativo.

1. Confirme o backup da tabela `karol_os_data` e exporte o JSON das instalações que tenham dados locais ou alterações pendentes. Peça que os aparelhos fechem as janelas da versão 3.6 durante a troca.
2. Aplique a migração em uma transação. Ela verifica a estrutura conhecida, preserva a tabela legada, converte suas coleções por ID e restringe gravações antigas. IDs ausentes ou repetidos em uma coleção abortam a transação. O histórico local do app continua disponível e é reconciliado após o login.
3. Publique a revisão aprovada. Teste com uma conta de teste em dois perfis, criando uma tarefa, editando um compromisso e excluindo um registro, incluindo uma edição durante perda de conectividade. Confirme a separação entre contas com uma segunda conta de teste.
4. Só depois reencontre a conta principal no app e valide que todos os aparelhos sincronizam. Uma primeira leitura pode demorar mais enquanto os registros locais forem enviados individualmente.

## Retorno à versão anterior

Exporte os registros em todos os aparelhos que possam ter alterações pendentes e resolva conflitos ainda abertos. Com aprovação, `supabase/02_rollback.sql` desativa o novo RPC e reconstrói os snapshots a partir dos registros confirmados, respeitando as exclusões e preservando campos legados fora das coleções. As tabelas granulares e seus recibos são conservados. Alterações que ainda estiverem apenas no dispositivo dependem do backup local.

Em seguida, republique a versão anterior com `supabase/rollback/sw.js` na raiz do site como `sw.js`. Esse worker de transição limpa os caches do LIFE PLANNER e cancela o próprio registro. A migração inicial é de uso único. Após um retorno à 3.6, uma futura reativação exige uma nova migração que reconcilie os snapshots gravados nesse intervalo. Reaplicar o script inicial sobre as tabelas preservadas é recusado.

## Verificação

A auditoria autenticada no Supabase de produção confirmou RLS com `auth.uid() = user_id` na tabela legada, chave primária por conta e zero snapshots no momento da consulta. Nenhuma migração foi executada nesse ambiente. Os scripts foram exercitados em PostgreSQL local com dados fictícios, incluindo conversão, isolamento, gravação repetida, exclusão e reversão. O teste no Supabase hospedado depende da aprovação da migração. A instalação nos aparelhos físicos também está pendente.

Para repetir os testes, execute `npm ci`, `npx playwright-core install chromium` e `npm test`. Se já houver Chromium instalado, defina `CHROMIUM_PATH` com o caminho do executável no último comando. A suíte usa PostgreSQL local via PGlite e o SDK real no navegador. A camada HTTP de teste encaminha as operações ao banco local, sem enviar requisições ao Supabase hospedado.

## Evolução da central — branch de desenvolvimento

A revisão 4.1 é preparada na branch `evolucao-central` contém a revisão de calendário e os novos módulos. Nenhuma configuração do Google Cloud nem a migração 03 foi aplicada ao projeto ativo.

### Estrutura e vínculos

- `agenda-view.js` deriva as listas da tela inicial, sem gravar a distribuição no banco. Ao explorar outra semana, os eventos são retirados das listas enquanto estiverem visíveis na grade. Os compromissos futuros da semana atual que ficarem fora da grade continuam disponíveis. A virada do dia usa America/Sao_Paulo. Eventos vinculados abrem a ficha original.
- `workspace-model.js` calcula datas e valores em centavos e projeta registros em calendário e checklist. `workspace-ui.js` usa os cartões, os botões e as áreas existentes. As fichas, as interações de histórico e os lançamentos têm IDs próprios na coleção granular `workspace`.
- A entrevista vem da oportunidade, a cobrança vem do acompanhamento e o prazo da demanda vem da empresa. Honorários usam o próprio lançamento pessoal, ligado à empresa. As conversões de Wishlist e Matteo têm um ID de origem e abrem a ficha resultante quando repetidas. O pagamento realizado tem como fonte de verdade o financeiro. Valores informados como estimativa continuam separados.
- Recorrências financeiras são séries explícitas de até 60 lançamentos editáveis. Ao registrar uma compra parcelada, informe o total. Os centavos são distribuídos pelas parcelas e o total é preservado. Para recorrências comuns, informe o valor por lançamento. Saldo registrado usa valores realizados. Sem extratos bancários ou taxas de contrato, os saldos de dívidas são informados manualmente.
- O módulo de colaboradores conserva ocorrências e valores individuais e gera texto copiável. Ele não executa descontos, horas extras, encargos ou folha de pagamento.
- Importe oportunidades como um array JSON de até 100 objetos. Campos mínimos de cada objeto são `sourceId`, `name` e `companyName`. Use um identificador de origem estável e os nomes de campo definidos em `workspaceTypes.opportunity` para os demais atributos. Reimportar o mesmo identificador preserva o cadastro existente. O arquivo nunca envia candidaturas.
- Os avisos são lembretes no aplicativo aberto, com antecedência e horário, agrupados pelo registro de origem. O PWA não envia push com o aplicativo fechado. Consultas, exames, vacinação, crescimento, alimentação e sono ainda aguardam um ambiente validado para dados de saúde. Planejamento, enxoval, mala, quarto, chá e memórias estão disponíveis para ensaio com dados fictícios.

### Publicação e segurança

1. Teste em conta e projeto isolados. Exporte o backup dos dados reais antes de uma publicação. A versão nova mantém o formato de backup das coleções existentes e o mecanismo de reenvio e resolução de conflitos.
2. Depois de aprovação explícita, aplique `supabase/03_workspace.sql` no projeto correto. A migração começa com uma lista de acesso vazia. Pelo painel administrativo, identifique a conta Google proprietária em Authentication e insira **somente o UUID confirmado** em `public.karol_workspace_members`. Não divulgue o UUID, tokens, conteúdo pessoal ou exportações no repositório público.
3. Valide leitura, gravação, tentativas anônimas e tentativas com segunda conta. RLS e o RPC bloqueiam acesso à coleção nova para contas fora da lista. O cliente em produção também confere a autorização antes de abrir fichas de edição. Remover um membro bloqueia acesso ao servidor, mas não apaga cópias e backups já mantidos no aparelho.
4. O armazenamento offline usa o perfil do navegador. Os registros não são criptografados pelo aplicativo em repouso e podem ser acessados no mesmo perfil por quem controla o aparelho. Use perfil e dispositivo protegidos. O service worker guarda somente arquivos estáticos. Anexos e imagens privadas não são gravados nem enviados nesta revisão.
5. Para reverter a interface nova, republicar a versão anterior com a revisão de cache atualizada mantém as tabelas e registros novos. Revogar o membro impede leitura e gravação da central no servidor, sem descartar sua base. Não reaplique a migração 03 e não use o rollback legado da versão 3.6 como procedimento para desativar apenas a central.

### Custos e testes

A revisão não contrata serviços. As cotas de banco, armazenamento, autenticação e tráfego são compartilhadas pelo projeto e devem ser conferidas antes de publicar. O plano Free do Supabase publica limites de 500 MB de banco, 1 GB de armazenamento e 50 mil usuários ativos mensais. O GitHub Pages publica limite de 1 GB por site e limite indicativo de 100 GB mensais de banda. Esta versão não usa armazenamento de anexos nem infraestrutura de push. Consulte [Supabase Pricing](https://supabase.com/pricing), [GitHub Pages Limits](https://docs.github.com/pages/getting-started-with-github-pages/github-pages-limits).

A suíte `npm test` usa Chromium, PostgreSQL local via PGlite. Cobre a migração com RLS e autorização explícita, a sincronização granular com dois perfis, exclusividade na página inicial, agenda e checklist vinculados, parcelamento, recuperação offline, responsividade. A autorização da conta no Supabase hospedado, instalação nos aparelhos físicos e validação clínica permanecem pendentes.

A visão mensal de Finanças mostra o saldo inicial, o movimento por dia, o saldo ao fim do mês e os totais de gastos fixos e variáveis. Os cartões são cadastrados por apelido, dia de fechamento e vencimento. Guarde somente o apelido no cadastro. Uma compra no cartão entra na fatura do ciclo, enquanto o pagamento integral ou parcial entra no saldo de caixa no dia em que ocorreu. O pagamento não se soma ao total de compras por categoria. As parcelas têm datas individuais. Dias de fechamento e vencimento superiores ao número de dias do mês são ajustados ao último dia.

### Listas de compras e compromissos do Matteo

Na Wishlist, **Gerenciar listas de compras** permite criar e renomear listas sem mover os produtos vinculados. **Buscar foto e preço** consulta o link HTTPS diretamente, sem credenciais e sem intermediários. A busca requer que a loja permita a leitura pelo navegador e informe os dados do produto. Preços em outras moedas não preenchem o valor em reais. Confira o preço antes de salvar e use os campos manuais quando a loja não liberar a leitura.

No calendário, escolha **Matteo** na Área para que o compromisso também apareça em **Minhas áreas → Saúde → Matteo**. A seção usa o mesmo compromisso do calendário. Para mover um compromisso já cadastrado, edite a área dele. Os campos de prontuário continuam fora desse fluxo.

### Atualização em revisão

A revisão de interface está na branch `atualizacao-life-planner`. A referência local `backup/life-planner-2026-12-10` aponta para a versão anterior às alterações. Esta revisão usa os mesmos IDs, coleções, credenciais públicas, manifesto, formato de backup e armazenamento do navegador. Não requer migração de banco.

- **Agenda:** no celular, cada coluna da semana cresce de forma independente. A prévia exibe os detalhes em uma linha e o dia abre no calendário. Nas listas de compromissos, use **Ver descrição** para expandir o texto completo.
- **Finanças:** a visão mensal separa receitas previstas de valores em aberto de meses anteriores. Receitas, despesas, cartões, dívidas e metas têm seções próprias. A recorrência exige de 2 a 60 lançamentos e mostra as primeiras datas. Para ativar uma série em um lançamento avulso existente, use **Criar os lançamentos futuros ao salvar**. Séries já identificadas e datas equivalentes existentes são protegidas contra a regeneração.
- **Wishlist:** o seletor mostra a lista ativa ou todas as listas. O total soma os preços informados dos itens visíveis. O menu de cada cartão agrupa as ações. Uma foto rejeitada pela loja recebe uma mensagem no cartão.
- **Aguardando retorno e Matteo:** retornos de oportunidades abrem a ficha profissional original. As listas do Matteo podem ser filtradas e os totais distinguem orçamento informado e pagamento registrado no financeiro.

Os testes usam registros sintéticos. A restauração de um backup é ensaiada em um perfil novo, com comparação de IDs. A publicação em produção e a validação nos aparelhos físicos permanecem etapas separadas. A sincronização com Google Agenda exige um fluxo OAuth integralmente verificado. Para retomar a integração, confirme no Google Cloud que a Calendar API está habilitada, que a origem HTTPS do GitHub Pages está autorizada no cliente web e que a conta está na lista de teste enquanto o consentimento estiver em modo Teste. O login atual do Supabase não concede esse acesso. Prontuários e anexos privados continuam fora desta revisão.

## Revisão de interface e uso rápido

A branch `ui-ux-prioridades` parte de `backup/life-planner-antes-ui-ux`, que conserva a revisão anterior de Finanças. A produção usa uma referência separada. A revisão não exige migração no Supabase. O login, a lista de membros, RLS, o formato da fila e a identidade do PWA permanecem os mesmos.

- **Finanças:** o checkbox baixa somente o saldo pendente do lançamento selecionado. A data é a do dia em São Paulo. Reverter mantém os pagamentos parciais anteriores. Edições que alteram a data, o valor ou a situação invalidam o desfazer daquela baixa. Faturas continuam a usar o próprio fluxo de pagamento.
- **Wishlist:** fotos locais são miniaturas JPEG de até 480 px e 48.000 caracteres cada, com orçamento de 600.000 caracteres de miniaturas por instalação. Isso limita o impacto no armazenamento local que já guarda os dados, a fila e o backup. Base64 acrescenta aproximadamente um terço ao tamanho binário. Uma foto no teto pode ocupar mais espaço quando também está na fila, em conflitos ou num backup. A soma é verificada antes de salvar novas fotos, e sincronizar de vários aparelhos pode ultrapassar o orçamento local. A miniatura usa a própria política privada do registro, sem bucket público. A imagem original fica no aparelho e não é enviada. Para álbuns maiores ou originais, será necessário validar armazenamento privado e quotas separadas.
- **Busca:** consulta coleções carregadas nesta instalação, inclusive offline. Não chama um serviço de busca. Use Ctrl+K ou Cmd+K no computador.
- **Lojas:** no ambiente do teste, o túnel recusou Shopee, Mercado Livre retornou 403 e a URL de teste da Amazon retornou 503. As páginas iniciais de SHEIN e Magalu responderam sem liberar leitura CORS para o endereço do app. Isso não comprova o comportamento de todo link de produto. O teste do analisador usa uma página de produto sintética com CORS, título e preço em BRL. URLs encurtadas só funcionam quando a cadeia de redirecionamento permite o acesso pelo navegador. Nenhum proxy é usado para contornar bloqueios.
- **Publicação e recuperação:** após aprovação, publique a revisão inteira em conjunto. A instalação usa a revisão do service worker sem mudar seu ID. Em caso de regressão na interface, republicar a revisão anterior com um identificador de cache novo mantém as coleções e o login. A revisão anterior ignora as miniaturas e baixas parciais, por isso suspenda novas baixas se fizer rollback até restaurar a versão compatível. Exporte um backup antes de limpar a instalação local. Não use o rollback legado da migração 01 para reverter esta interface.

## Ciclos de cartão e configurações do financeiro

O ciclo usa o mês do vencimento da fatura. Configure fechamento, vencimento, inclusão no próprio dia do fechamento e, se preciso, vencimento no mês seguinte. Em **Exceções**, informe uma linha por ciclo, como `2026-12-04, 2026-12-12`. Compra, vencimento e pagamento têm datas independentes. Parcelas usam vencimentos mensais e recorrências recalculam a fatura a partir da data de cada cobrança. Para um ajuste isolado, preencha **Ajustar vencimento da fatura**. Estornos na fatura reduzem sua composição. O app não presume uma devolução de dinheiro à conta.

Em **Cartões → Revisar vínculos de fatura**, compare as datas armazenadas com a configuração atual. O relatório não grava alterações e faz uma avaliação conservadora das compras originais. Séries legadas, parcelas e ajustes manuais não são recalculados em lote. Uma alteração manual em registro de fatura passada ou com pagamento pede confirmação. Guarde a referência de backup `backup/antes-ciclos-financeiros` e exporte os dados antes de intervenções no histórico.

O checkbox da fatura registra exclusivamente o saldo restante. Desmarcá-lo cancela só o pagamento rápido, preservando as baixas manuais. A própria fatura mantém o total original; o limite mostra uma estimativa com base nos valores em aberto dos ciclos visíveis ao app. A administradora pode calcular a disponibilidade de outro modo. Para pagamentos retroativos de parcelas de cartão, registre a baixa na fatura correspondente para evitar duplicidade.

Categorias e formas de pagamento usam registros da coleção sincronizada existente. Renomear ou arquivar uma opção conserva o texto dos lançamentos históricos. Uma mudança na interface não exige migração no Supabase. Se for necessário retornar à versão anterior, publique o conjunto anterior com uma revisão nova de cache. Ela não interpreta alguns campos novos, incluindo estornos e a classificação personalizada. Suspenda novas baixas de cartão durante o retorno e restaure uma versão compatível antes de retomar.
