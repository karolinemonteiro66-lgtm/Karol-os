# KAROL OS 4.0 — Meu Universo

Um lugar para tudo que importa.

O aplicativo mantém o calendário, as tarefas, as notas, o checklist diário, a wishlist, o painel profissional, as áreas pessoais, o acompanhamento fitness, os projetos e o backup da versão 3.6. Continua sendo um site estático, hospedável no GitHub Pages, com conta Google e sincronização opcional pelo Supabase.

## Instalar

Abra o [KAROL OS](https://karolinemonteiro66-lgtm.github.io/Karol-os/) depois da publicação da versão 4.0. Use **Instalar aplicativo** no cabeçalho ou siga o menu do seu navegador.

| Aparelho | Como instalar |
| --- | --- |
| iPhone | No **Safari**, toque em **Compartilhar → Adicionar à Tela de Início**. Ative **Abrir como App Web** se a opção for exibida e toque em **Adicionar**. |
| Samsung Galaxy Tab S9 FE Plus | No **Chrome**, toque em **⋮ → Adicionar à tela inicial → Instalar**. A opção também pode aparecer como **Instalar app**. |
| Windows | No **Chrome**, use o ícone de instalação na barra de endereço. No **Edge**, abra **⋯ → Aplicativos → Instalar este site como aplicativo**. Abra o KAROL OS pelo menu Iniciar depois da instalação. |

O modo independente e a tela de inicialização seguem o suporte de cada sistema. O projeto inclui imagens de abertura em retrato para resoluções comuns de iPhone. Abra uma primeira vez com internet para salvar a interface no cache. Depois disso, o app pode abrir, exibir e editar os registros que já estiverem salvos na instalação. Entrar com Google, baixar dados novos da nuvem e abrir links externos exigem internet. Uma instalação nova pode começar com armazenamento separado do navegador, especialmente no iPhone.

## Sincronização entre dispositivos

Entre com a mesma conta Google em todos os aparelhos. O KAROL OS envia e recebe as alterações automaticamente após editar, reconectar ou voltar ao app. Enquanto a página estiver visível, o app também consulta alterações a cada 20 segundos. App fechado ou suspenso sincroniza ao reabrir.

Na primeira conexão, registros locais e da nuvem são reunidos por identificador. Registros iguais entram uma vez. Se o mesmo identificador tiver duas versões incompatíveis e o app ainda não conhecer a versão comum, aparece uma revisão individual. Registros que simplesmente estiverem ausentes de um backup ou aparelho recém-vinculado não serão apagados da nuvem por isso.

Alterações em registros diferentes seguem separadamente. No mesmo registro, campos diferentes são mesclados automaticamente. O checklist diário mescla alterações feitas em datas diferentes e os projetos mesclam etapas pelo ID. Alterações incompatíveis no mesmo campo e exclusão concorrente com edição ficam em **Backup → Minha conta e sincronização**, com as duas versões para revisar. Os demais registros continuam sincronizando. Uma exclusão já sincronizada deixa uma marca no banco para impedir que uma cópia desatualizada ressuscite o registro.

O dispositivo guarda a fila de alterações e os registros locais no mesmo armazenamento do navegador. Sair preserva ambos. No momento, uma instalação já vinculada fica associada a essa conta para que os registros locais não sejam enviados a outra conta. Use perfis do navegador separados para contas diferentes. Limpar o armazenamento do app apaga o que ainda não tiver sido enviado. Exporte um backup dos registros locais antes de reinstalar ou restaurar.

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

Em seguida, republique a versão anterior com `supabase/rollback/sw.js` na raiz do site como `sw.js`. Esse worker de transição limpa os caches do KAROL OS e cancela o próprio registro. A migração inicial é de uso único. Após um retorno à 3.6, uma futura reativação exige uma nova migração que reconcilie os snapshots gravados nesse intervalo. Reaplicar o script inicial sobre as tabelas preservadas é recusado.

## Verificação

A auditoria autenticada no Supabase de produção confirmou RLS com `auth.uid() = user_id` na tabela legada, chave primária por conta e zero snapshots no momento da consulta. Nenhuma migração foi executada nesse ambiente. Os scripts foram exercitados em PostgreSQL local com dados fictícios, incluindo conversão, isolamento, gravação repetida, exclusão e reversão. O teste no Supabase hospedado depende da aprovação da migração. A instalação nos aparelhos físicos também está pendente.

Para repetir os testes, execute `npm ci`, `npx playwright-core install chromium` e `npm test`. Se já houver Chromium instalado, defina `CHROMIUM_PATH` com o caminho do executável no último comando. A suíte usa PostgreSQL local via PGlite e o SDK real no navegador. A camada HTTP de teste encaminha as operações ao banco local, sem enviar requisições ao Supabase hospedado.
