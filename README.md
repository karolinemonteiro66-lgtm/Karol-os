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

## Usar a sincronização

1. No aparelho que contém a cópia que você deseja manter, entre em **Backup → Entrar com Google**. Ao ativar a sincronização pela primeira vez, escolha a origem. **Carregar dados da nuvem** substitui os registros locais e **Enviar dados deste aparelho** substitui a cópia da nuvem.
2. Nos outros aparelhos, entre com a mesma conta. Faça um backup caso já existam registros locais e escolha **Carregar dados da nuvem**.
3. Após a escolha inicial, o app tenta sincronizar depois de edições, na reconexão e quando volta ao primeiro plano. Também procura alterações enquanto a página está visível. Confira o estado no cabeçalho ou em **Backup**.
4. Se aparecer **Sincronização pausada**, existem duas versões. Exporte a cópia local antes de escolher uma delas. A sincronização usa uma cópia completa e a resolução é manual, sem fusão automática.

As versões anteriores usam a mesma tabela e podem gravar sem verificar conflitos. Atualize todos os aparelhos antes de voltar a editar em mais de um. Sair da conta mantém os registros locais neste aparelho. Em dispositivo compartilhado, use um perfil separado. O backup JSON contém os seus registros, mas não contém credenciais, tokens nem o estado interno da sincronização.

## Arquitetura e manutenção

- A página preserva o layout e a lógica da versão 3.6. A chave local `karol-os-v2` é mantida, com leitura da `karol-os-v1` quando necessário. O estado interno adicional é gravado junto com a cópia local e removido dos backups e das requisições.
- O SDK Supabase JS 2.120.0 está incluído em `vendor/`, com sua licença. A interface não depende de CDN. A configuração de produção usa a chave publicável e o retorno OAuth no endereço atual do GitHub Pages. Prévia e localhost usam o modo local.
- O service worker guarda os arquivos estáticos do app dentro do próprio escopo. O cache do service worker não armazena sessões, backups, respostas do Supabase nem chamadas OAuth. Os registros continuam em armazenamento local e na nuvem conforme o uso.
- A edição direta do site não exige build. Para desenvolver, rode `python -m http.server 3000` na raiz do projeto e abra `http://localhost:3000/`.
- Ao publicar uma atualização, altere a revisão em `sw.js` e publique todos os arquivos juntos. Quando a revisão nova estiver pronta, feche as janelas do app e abra novamente para ativá-la. Para reverter, publique novamente o conjunto de arquivos da versão desejada com uma revisão de cache nova. Se precisar voltar à 3.6, publique também um service worker de transição que limpe apenas os caches do KAROL OS e cancele seu registro antes de remover o arquivo.
- A sincronização espera que `karol_os_data.user_id` seja único e usa `updated_at` como revisão. A gravação automática só substitui uma linha se ela ainda estiver na revisão conhecida. O acesso anônimo foi recusado pela API de produção. A configuração de RLS e o isolamento entre usuários ainda precisam de confirmação autenticada.
- Nenhuma alteração no banco é necessária para o cliente em si. Antes da publicação, confirme que RLS está ativo e que as permissões de `SELECT`, `INSERT` e `UPDATE` permitem somente o acesso autenticado à própria linha (`auth.uid() = user_id`). Confirme também que não há gatilho que invalide as revisões e que a linha não pode ser criada em duplicidade. O aplicativo não usa exclusão de linhas.

## Validação desta revisão

As verificações automatizadas em Chromium cobriram o manifesto, os critérios de instalação, a navegação, a migração da chave local, a edição persistente offline e a atualização do service worker sem apagar registros ou caches externos. O fluxo de sincronização foi exercitado com o SDK real e uma API simulada, em dois perfis independentes, incluindo concorrência durante uma gravação e reconexão. O Google está habilitado no Supabase de produção. Faltam a autenticação e a gravação em produção com dados de teste, e a instalação nos aparelhos físicos.
