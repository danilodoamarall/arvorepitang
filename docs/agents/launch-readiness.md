# Canvas para equipes — decisão de distribuição e prontidão

15 de dezembro de 2026 · Pesquisa de produto e engenharia · Nenhuma publicação efetuada

> **Atualização de engenharia, 16/12/2026.** A publicação exige [versão estável de equipe](stable-release.md). O botão Share passou a se chamar **Copy view link**. O formato v2 identifica a coleção e os IDs das telas. O editor preserva uma cópia local anterior à abertura de outro arquivo. O experimento com dois perfis integra a suíte de navegador. A avaliação abaixo registra o levantamento anterior a essas mudanças. Não houve validação em nuvem.

## Decisão recomendada

Lançar primeiro **um editor web privado para computador**, acessado por convite em domínio controlado pela equipe. Uma pessoa deve conseguir experimentar o editor sem instalar Node, clonar um repositório, configurar IA ou cadastrar cartão. Para a primeira versão estável de equipe, exigir que o trabalho tenha identidade, acesso controlado e recuperação na nuvem. Permitir um editor ativo por documento e vários revisores. Oferecer o aplicativo instalável e a integração com arquivos locais de forma opcional.

Pressuposto para dimensionamento — 5 a 10 colegas convidados, computadores pessoais ou corporativos, Chrome ou Edge como navegadores inicialmente suportados, exemplos autorizados e sem dados sensíveis no piloto. Não há entrevistas nem telemetria de colegas nesta avaliação. As preferências e os limites de TI ainda precisam ser observados. Nenhum domínio, orçamento, conta de nuvem ou direito de redistribuição foi presumido.

**Nota atual para uma versão estável de equipe — 4,5/10.** Há um editor local demonstrável. Faltam os serviços e as garantias para confiar o trabalho de um time ao produto. As notas são julgamento de engenharia, não uma porcentagem de tarefas concluídas, previsão de prazo ou estimativa de esforço restante.

| Critério de aceite | Pontos | Evidência e desconto |
| --- | ---: | --- |
| Criar, editar e inspecionar | 17/20 | Texto, estilo, geometria, seleção, desfazer e exemplos React. Edições visuais são locais. Mudanças na árvore podem invalidar o alvo. |
| Qualidade e regressão | 12/15 | Build, tipos, lint, testes de documento, MCP, navegador e atualização ao vivo. Falta matriz em equipamentos reais e sessão prolongada. |
| Entrada e distribuição | 7/15 | Exportação estática pronta. Faltam origem estável verificada, acesso por convite, fluxo inicial e canal de atualização demonstrado. |
| Preservação e recuperação | 6/15 | Cópia com imagens e proteção contra abas obsoletas. Falta recuperação independente do dispositivo e da revisão do catálogo. |
| Identidade e permissões | 0/15 | Sem contas de produto, espaços de equipe ou autorização remota por documento nesta versão. |
| Compartilhamento e revisão | 2/10 | Notas locais, cópias e links de foco. Não há uma revisão comum entre dois perfis. |
| Operação e distribuição autorizada | 1/10 | Há scripts de verificação. Não há evidência de publicação reproduzível desta pasta, restauração operacional ou liberação dos pacotes para redistribuição. |
| **Total** | **45/100** | **Só liberar o escopo em que todos os critérios críticos tenham passado.** |

As três revisões independentes cobriram Paper, riscos do repositório e alternativas desktop/nuvem. Os dois pareceres numéricos atribuíram 4 e 5 ao lançamento para colegas. A rubrica acima é a decisão consolidada. Para uso assistido individual, estimo 7/10. Para coedição simultânea comparável à do Paper, 2/10. Um instalador profissional assinado também está em 2/10. São produtos com critérios diferentes.

## Como cada pessoa trabalharia

| Pessoa | O primeiro contato | Como retorna | O que precisa instalar |
| --- | --- | --- | --- |
| Designer | Abre o convite, escolhe uma tela e cria uma cópia no projeto. Edita e vê o estado da gravação. | Entra em Recentes e recupera a última revisão inclusive em outro computador. | Nenhum pacote para edição web. Pode instalar pelo navegador quando houver PWA própria. |
| Revisora ou cliente | Abre um link de projeto, autentica e comenta em uma revisão. | Usa o mesmo link e vê resposta ou nova revisão conforme a permissão. | Nada. Sem permissão para alterar o layout ou obter arquivos privados de outros projetos. |
| Engenharia | Inspeciona a revisão, vê os ajustes em relação à origem, copia o código autorizado e valida a implementação. | Associa a entrega a uma revisão e ao commit correspondente. | Só instala o conector local se precisar ler ou alterar o repositório com um agente. |
| Administrador | Cria o espaço, convida pessoas e define papéis. | Revoga acesso, recupera versões e acompanha falhas. | Nada para administrar pela web. |

**Onde acessar.** Hoje [o editor](http://localhost:3000/canvas) e [a coleção Devl](http://localhost:3000/canvas/devl) ficam no computador que executa o projeto. Um colega que abrir localhost vai procurar um servidor no próprio computador. Não foi validada uma URL pública desta versão. O endereço canvasui.dev aparece no projeto da biblioteca de origem. Não o tratar como infraestrutura disponível para este lançamento.

**Canais propostos.** Na primeira fase o convite leva a um endereço HTTPS estável, por exemplo `https://app.seudominio.com` (ilustrativo). Uma rota como `/d/<id>` abre o documento após autorização. A entrada “Instalar” usa o navegador quando houver suporte. Se o aplicativo nativo for justificado, uma página `/downloads` no domínio oficial oferece instaladores assinados por sistema e arquitetura, notas de versão, verificação de integridade e atualização automática assinada. Não existe instalador próprio entregue hoje.

## O que comprovei no projeto

### Experimento entre colegas

Executei em Chromium dois perfis independentes e vazios, servindo o conteúdo real de `out/` por interceptação local do Playwright. Sem dados do usuário e sem comunicação entre os perfis além do link e do arquivo. É um teste do comportamento do produto em dois perfis, não uma implantação em dois computadores físicos.

| Ação | Perfil A | Perfil B |
| --- | --- | --- |
| A move Hero Studio e adiciona uma imagem | X = 321 px, 1 imagem | — |
| B abre a URL produzida por Share | X = 321 px, 1 imagem | X = 40 px, 0 imagens |
| B abre a cópia .canvas.json de A | X = 321 px, 1 imagem | X = 321 px, 1 imagem |
| B move para 432 px e recarrega | X = 321 px, 1 imagem | X = 432 px, 1 imagem |

Consequência prática — enquanto não houver serviço de documentos, usar **Copiar link da visualização**, **Baixar cópia** e **Abrir cópia** como ações distintas. Ao importar em um documento já preenchido, oferecer abrir em novo projeto ou fazer backup antes da substituição. A revogação de um link futuro não consegue recolher arquivos já baixados.

### Evidência de implementação

- [Configuração Next](../../next.config.ts) e [Worker](../../worker/index.ts#L271). Produção usa exportação estática. O Worker trata a inscrição de newsletter. Outras rotas de API recebem 404. O endpoint de sessão do agente existe [somente no desenvolvimento local](../../src/app/api/canvas-session/route.dev.ts). A [documentação de exportação do Next](https://nextjs.org/docs/app/guides/static-exports) confirma que funcionalidades dependentes de servidor precisam de execução separada.
- [Estado do documento](../../src/components/canvas/use-studio-workspace.ts#L252), [imagens](../../src/components/canvas/studio-assets.ts#L10), [cópias](../../src/components/canvas/studio-archive.ts#L16) e [Share](../../src/components/canvas/canvas-tools-client.tsx#L750). Há armazenamento no perfil, limite de 64 MiB para o arquivo serializado, imagens incluídas e referências às telas do projeto. A cópia não inclui todos os componentes React, a revisão do catálogo nem toda a pilha de desfazer. Trocar domínio, porta ou perfil exige migração. Ver [armazenamento e remoção pelo navegador](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).
- [Editor de elementos](../../src/components/canvas/element-dom.ts#L42). A ligação usa caminho e assinatura. Para colaboração durável, dar IDs estáveis a elementos editáveis, guardar versão do catálogo, manter a fonte original e mostrar ajustes órfãos. Testar listas reordenadas, versões antigas e textos dinâmicos. Não vender a edição visual como reescrita integral de React.
- [Manifesto web](../../public/site.webmanifest) abre a raiz da biblioteca em modo independente. Não identifiquei registro de service worker no aplicativo. Um manifesto próprio do editor, HTTPS, ícones, escopo e teste de instalação são um trabalho. Cache, fila de gravações e reconciliação offline são outro. Ver [instalação de PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).
- A exportação medida contém **1.442 arquivos, 414.568.526 bytes, com maior arquivo de 8.878.359 bytes**. O HTML de /canvas mede 235.405 bytes e o da coleção, 321.513 bytes. Isso não mede o tráfego inicial nem o custo de renderização. O volume cabe nos [limites de ativos estáticos do Workers](https://developers.cloudflare.com/workers/platform/limits/), mas eu separaria a distribuição do editor da biblioteca e evitaria pôr os 395 MiB em cache.
- Os registros da última execução mostram 35 testes de documento/MCP, 18 cenários de navegador, 2 de diálogos, 10 de efeitos e HMR aprovados. A [validação Devl](devl-validation.md) comprova renderização dos 42 exemplos e comparação em desktop. Não cobre a operação de um serviço, toda interação das 42 aplicações, usuários reais ou recuperação na nuvem. Nesta pesquisa rodei o experimento de dois perfis. Não repeti todo o build nem publiquei nada.
- A [CI](../../.github/workflows/ci.yml) está descrita no projeto. Nesta cópia, a raiz Git detectada é a pasta pessoal e a consulta de arquivos rastreados neste diretório retornou zero. Não presumo que inexista outro remoto. Criar um repositório isolado apenas para o projeto, provar uma instalação limpa e manter um artefato restaurável por versão. Nunca adicionar a pasta pessoal inteira ao Git.

## O que o Paper faz e o que vale adotar

| Pergunta | Evidência pública | Decisão para o Canvas |
| --- | --- | --- |
| Preciso baixar? | [Paper Web](https://app.paper.design/) e [colaboração por URL](https://paper.design/compare/pencil). O [suporte](https://paper.design/docs/support) descreve os dois clientes e cursores compartilhados. | Abrir um link deve ser suficiente para testar e revisar. |
| Quando usar desktop? | [Downloads](https://paper.design/downloads) para Windows x64, macOS ARM e Linux x64/ARM em AppImage, DEB e RPM. | Adiar instalador até demonstrar necessidade de integração local. |
| Como o agente se conecta? | O [MCP do Paper](https://paper.design/docs/mcp) oferece uma CLI instalada pelo Desktop que atende o agente local. Também há MCP remoto em acesso antecipado, autenticado, operante mesmo com o computador desligado. O [histórico](https://paper.design/build-log) registra WebMCP no navegador. | Separar três permissões distintas. Ler o documento, propor alterações e escrever no repositório. A última exige acesso específico ao repositório. |
| O que sustenta a nuvem? | [Subprocessadores declarados](https://paper.design/legal/subprocessors) incluem Cloudflare, MongoDB, Upstash, WorkOS e ToDesktop para distribuição. | Isso indica funções distintas de identidade, dados, infraestrutura e aplicativo. Não demonstra qual modelo de sincronização o Paper usa por documento. |
| Como se paga? | [Plano gratuito](https://paper.design/pricing) com visualizadores e editores ilimitados e 100 chamadas MCP por semana. Pro a US$ 20/editor por mês ou US$ 16 por mês na cobrança anual. Visualizadores gratuitos. | Para 10 editores Pro, US$ 200/mês no mensal ou US$ 1.920/ano no anual, antes de impostos. Servem de referência de compra contra construção. Preço de licença não equivale a custo de hospedagem. |

Não encontrei promessa suficiente para atribuir ao Paper suporte offline integral, uma frequência precisa de autosave ou uma tecnologia específica de merge. Também não deduzo de convites de equipe que toda granularidade de permissão por arquivo já esteja disponível. A lição é reduzir o atrito para abrir o trabalho e manter a mesma identidade de documento entre clientes.

## Alternativas que considerei

| Caminho | Vantagem | Custo ou limitação | Quando escolher |
| --- | --- | --- | --- |
| Repositório e Node local | MCP e edição de TSX já funcionam para engenharia | Cada pessoa opera um ambiente, com dependências e cópias divergentes | Desenvolvimento e suporte técnico |
| Site privado com arquivos locais | Rápido para avaliar o editor sem instalação | Não sincroniza trabalho e depende de backups manuais | Piloto assistido com exemplos |
| Web com projetos persistidos | URL, histórico, permissões e revisão sem download | Requer identidade, modelo de dados e operação | **Primeira versão estável recomendada** |
| PWA | Janela própria, ícone e mesmo endereço web | Instalação varia por navegador. Offline confiável tem custo próprio | Depois que as pessoas retornarem ao produto |
| Desktop primeiro | Integrações nativas, pastas e agentes locais | Distribuição, assinatura, atualizações e suporte por plataforma. Ainda precisa de um serviço para compartilhar | Se a maior parte do trabalho depender de arquivos locais ou de redes restritas |
| Instalação em nuvem privada do cliente | Controle de dados, rede, autenticação e residência | Atualização, backup e suporte em cada ambiente | Exigência contratual comprovada. O [Penpot](https://penpot.app/self-host) exemplifica essa via |
| Usar o próprio Paper | Colaboração e agentes disponíveis sem desenvolver infraestrutura | Menor controle do modelo de trabalho e das adaptações da empresa | Se a prioridade for colaborar imediatamente e o Canvas não entregar uma vantagem própria |

**Hipótese de diferenciação a validar.** Um designer modifica uma cópia da tela real de um produto React, revisa no contexto do protótipo, e a engenharia recebe uma proposta rastreável de alteração. A parte de inspeção, edição visual e demonstração já existe. Gerar um patch correto, revisado e testado a partir de qualquer edição ainda é trabalho de produto. A prova comercial é reduzir retrabalho em uma entrega real. A quantidade de exemplos mede cobertura de renderização.

### Desktop e agentes

Se os usuários precisarem de acesso ao código local, testar primeiro um conector leve, opcional e assinado. O usuário escolhe uma pasta. O aplicativo apresenta o diff, mantém auditoria e permite revogar a autorização. Um cliente desktop completo só se justifica se a experiência local for central.

[Electron](https://www.electronjs.org/docs/latest/tutorial/security) preserva Chromium e facilita reaproveitar o processo Node, mas exige atualizar o runtime, isolar o conteúdo e expor uma API mínima. [Tauri](https://v2.tauri.app/reference/webview-versions/) usa WebView2 em Windows e WebKit em macOS/Linux. Para um editor dependente de DOM e gráficos, isso acrescenta testes de fidelidade. Seu [atualizador](https://v2.tauri.app/plugin/updater/) exige assinatura de artefatos. Meu primeiro experimento seria com Electron para reduzir variações visuais, condicionado a consumo de memória, política de TI e suporte dos sistemas reais.

O [MCP atual](../../scripts/canvas-mcp.mts#L634) lê stdio e trabalha na pasta do projeto. Para um agente remoto, criar outro serviço, limitado ao projeto autorizado, com OAuth, validação do destinatário do token, escopos, limites, trilha de auditoria e revogação. Nunca publicar o servidor de desenvolvimento ou redirecionar chamadas externas diretamente ao sistema de arquivos. Um agente em nuvem não precisa acessar o computador pessoal para editar uma revisão na nuvem. Ver [transportes MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) e [autorização](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization).

## Arquitetura proposta

### Etapa A — piloto privado e descartável

1. Criar artefato específico do editor em uma conta própria. Retirar o catálogo de componentes, conteúdo e ativos cuja distribuição não esteja autorizada. Usar um projeto de exemplo da equipe. Não reutilizar domínio, analytics, mailing, segredos ou identidade visual da biblioteca por padrão.
2. Servir por HTTPS em um Worker de homologação separado. [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) com convites por e-mail para o **host inteiro**. Também proteger ou desabilitar [workers.dev, versões e previews](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Em [wrangler.jsonc](../../wrangler.jsonc) somente /api/* passa primeiro pelo Worker. Um login limitado à API não protege todos os arquivos.
3. No primeiro acesso, abrir um exemplo com ações claras de criar cópia e baixar backup. Mostrar “Salvo neste navegador” e oferecer importação do trabalho que ficou em localhost. Não colocar dados de clientes no piloto. Medir se o editor resolve uma tarefa de trabalho real.
4. Separar a verificação de publicação do editor das credenciais da newsletter de origem. O [preflight atual](../../scripts/preflight-deploy.mts) inclui Turnstile e Resend. Conservar todas as verificações para serviços que permanecerem habilitados. Nenhuma credencial ou conta de implantação foi validada nesta pesquisa.

### Etapa B — versão estável para equipe

Minha escolha inicial para uma equipe pequena é **Cloudflare para o aplicativo e Supabase para autenticação, Postgres e arquivos privados**. Aproveita o frontend estático e evita construir um sistema próprio de contas. Usar sessão de produto única quando a aplicação assumir o login e manter homologação restrita. Validar região, contratos e política de tratamento de dados antes de escolher provedor.

| Objeto | Informação mínima | Regra |
| --- | --- | --- |
| Espaço e vínculo | usuário, equipe, papel e status | Validar associação ativa em cada operação. |
| Projeto e documento | ID, proprietário, revisão corrente, versão do esquema e do catálogo | A URL aponta a uma identidade persistente. Só abrir a revisão autorizada. |
| Revisão | revisão-base, autor, data, conteúdo, referência ao código | Gravar de forma atômica. Se a base mudou, recusar com conflito, manter rascunho e oferecer comparação ou cópia. |
| Imagem | ID privado, hash, bytes, tipo e referências | Salvar bytes fora do JSON, checar acesso no download e proteger imagens usadas por versões antigas. |
| Comentário | autor, revisão, alvo estável, posição e resolução | Manter nota visível mesmo quando seu alvo ficou órfão. |
| Convite e auditoria | destinatário, papel, validade, revogação e eventos | Leitor, comentarista, editor e administrador com permissões mínimas. Revalidar links e impedir acesso entre equipes. |

Usar [RLS do Postgres](https://supabase.com/docs/guides/database/postgres/row-level-security) e [políticas de Storage](https://supabase.com/docs/guides/storage/security/access-control) também para imagens e downloads. Nenhuma chave administrativa no navegador. Guardar rascunho local antes da rede, mostrar “Salvando”, “Salvo na nuvem”, “Offline” ou “Conflito” conforme a confirmação real. Ao restaurar, gravar uma nova revisão. Definir retenção e exclusão. [O backup do banco não inclui os arquivos do Storage](https://supabase.com/docs/guides/platform/backups). Testar recuperação conjunta.

Para telas executáveis, a origem precisa ser confiável e versionada. O [preview Devl](../../src/canvas-screens/devl.tsx) usa iframe de mesma origem e o [editor](../../src/components/canvas/element-dom.ts) acessa o DOM dele. Essa técnica serve para o pacote revisado. Para aceitar código de terceiros, isolar execução em outra origem sem cookies da aplicação, restringir recursos e substituir acesso direto por mensagens verificadas. Na primeira versão, aceitar somente catálogo autorizado e ajustes declarativos. Não publicar conteúdo confidencial dentro de um bundle estático compartilhado.

### Alternativa Cloudflare e evolução para colaboração

Se a empresa já operar Cloudflare e tiver identidade corporativa, usar Worker + D1 para permissões, metadados e ponteiros de revisão, R2 para imagens e snapshots imutáveis, com autorização em cada leitura. Uma [linha do D1 tem limite de 2 MB](https://developers.cloudflare.com/d1/platform/limits/), muito abaixo do tamanho máximo das cópias atuais. Evitar duas fontes de verdade e não implementar as duas arquiteturas ao mesmo tempo.

Para a primeira versão, limitar a edição ativa e controlar a revisão no servidor. Se a observação mostrar demanda por duas pessoas modificando a mesma tela, testar [Durable Objects com WebSockets](https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server/) para presença e coordenação. Avaliar [Yjs](https://docs.yjs.dev/) para edição concorrente e offline. Presença, controle de acesso, persistência e resolução de conflitos são capacidades diferentes. Exigir testes de exclusão concorrente, reordenação, reconexão e desfazer por autor antes de prometer multiplayer.

## Custos de referência

Valores em dólares consultados em 15/12/2026, sujeitos a mudança. Hipótese de 10 colegas, 10 projetos por pessoa e 50 MB de conteúdo binário único por projeto, equivalentes a 5 GB decimais. Vinte cópias completas por projeto poderiam chegar a 100 GB. Deduplicar imagens e gravar revisões incrementais muda a conta.

| Cenário | Piso ou exemplo mensal | Condições |
| --- | --- | --- |
| Demonstração web restrita | US$ 0 adicional possível | [Ativos estáticos gratuitos](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) e [Access Free](https://www.cloudflare.com/plans/zero-trust-services/) para equipe pequena, dentro das franquias, com domínio disponível. |
| Serviço gerenciado recomendado | US$ 25 de base, ou US$ 30 com Worker pago | [Supabase Pro](https://supabase.com/pricing) a partir de US$ 25/mês no cenário de um projeto pequeno. [Workers Paid](https://developers.cloudflare.com/workers/platform/pricing/) tem mínimo de US$ 5/mês. Pro inclui sete dias de backups diários do banco. O plano gratuito pode pausar após uma semana de inatividade. |
| Alternativa Cloudflare | Pode começar dentro das franquias, ou US$ 5 de base com Workers Paid | [D1](https://developers.cloudflare.com/d1/platform/pricing/) e [R2 Standard](https://developers.cloudflare.com/r2/pricing/) têm franquias próprias. Os 5 GB hipotéticos cabem nos primeiros 10 GB-mês de R2 Standard, antes do histórico. Verificar operações e tabela vigente ao contratar. |
| Paper para comparação | US$ 0 no Free ou US$ 200 no Pro mensal para 10 editores | [Preços públicos](https://paper.design/pricing). Se poucos colegas editarem, dimensionar apenas esses assentos. |

Domínio, ambientes adicionais, e-mail transacional, backups externos, tráfego excedente, autenticação corporativa, suporte, monitoramento, assinatura de desktop, tributos, IA e desenvolvimento ficam fora dos exemplos. Não há dados de uso suficientes para estimar um custo total. A principal incerteza econômica é o trabalho de manter o produto e proteger os documentos. Comparar infraestrutura com a assinatura de um produto pronto sem somar engenharia cria uma falsa economia.

## Bloqueadores e plano de lançamento

**Distribuição e direitos.** A [licença do projeto](../../LICENSE.md) autoriza uso como parte de produto e restringe redistribuição dos componentes em si. A [página da biblioteca](https://canvasui.dev/) também distingue esses casos. A saída medida contém 481 arquivos em out/r e 167 em out/devl/source. O [aviso de Devl da revisão importada](https://github.com/sean-brydon/devl.dev/blob/4484fc08d1a461c08772b74612e1a2b5f725dcfd/NOTICE.md) aponta AGPL-3.0 para o kit coss, enquanto o [repositório atual do coss](https://github.com/cosscom/ui/blob/main/LICENSE) apresenta MIT. Determinar a procedência e a licença por revisão e por arquivo com o titular ou revisão jurídica antes de redistribuir. Não presumir que o texto mais recente resolve arquivos anteriores. Um piloto restrito também precisa de conteúdo autorizado. Remover o material duvidoso do artefato inteiro se a verificação estiver pendente.

**Privacidade.** A [política herdada](../../src/app/privacy/page.tsx#L126) descreve preferências locais. Atualizar para explicar documentos, imagens, notas, compartilhamento com agentes, retenção, exclusão, rede, fornecedores e canal de suporte. Definir quais dados podem entrar, quem administra os espaços e como solicitar remoção. O responsável pela organização deve validar requisitos aplicáveis antes de usar dados de clientes.

| Ordem | Responsável sugerido | Evidência necessária para avançar |
| --- | --- | --- |
| 1. Isolar a entrega | Engenharia e responsável pelo produto | Repositório próprio, inventário de direitos, build limpo em CI, artefato do editor sem dados ou bibliotecas indevidas, versão anterior recuperável. |
| 2. Disponibilizar o piloto | Engenharia e TI | HTTPS privado, convites válidos, acesso não autorizado recusado também em endpoints e URLs técnicas, nenhuma exigência de terminal, plano de suporte e rollback ensaiado. |
| 3. Validar utilidade | Produto e cinco colegas | Observar abertura, edição, revisão e retorno. Registrar tempo, erros e pedidos de ajuda. Comparar com a tarefa no fluxo que usam hoje. |
| 4. Tornar o projeto durável | Engenharia de produto | Conta, revisão persistida, salvamento confirmado, biblioteca versionada, acesso por papel, recuperação de imagens e transferência entre dispositivos. |
| 5. Liberar equipe | Engenharia, QA e responsável pelos dados | Permissões negativas, restauração, interrupção de rede, monitoramento e suporte aprovados. Sem defeito crítico em aberto. |
| 6. Investir em desktop ou multiplayer | Produto e engenharia | Repetição de um problema que a web assíncrona não atende. Medir ganho do primeiro protótipo antes de financiar distribuição em vários sistemas. |

### Contratos de aceite propostos

São metas para decidir o lançamento. Ainda não são resultados observados.

1. Pelo menos quatro de cinco colegas abrem o convite, editam uma tela, salvam e reabrem sem auxílio em até dez minutos. A pessoa que revisa deve encontrar a mesma alteração em seu próprio perfil.
2. Dois usuários, duas organizações e dois computadores. Um leitor não edita, um comentarista não muda geometria e a outra organização não consegue ler o projeto nem as imagens. Revogar o convite deve impedir novos acessos, inclusive por URL direta. Definir e testar o prazo de expiração dos links de mídia.
3. Interromper a rede antes, durante e depois de salvar. Nenhuma gravação sem confirmação aparece como sincronizada. Repetir o envio não duplica a revisão. Duas sessões com a mesma base não se sobrescrevem silenciosamente.
4. Perder o perfil local, reabrir em outro computador e restaurar uma versão anterior com textos, imagens, comentários e a revisão correta do catálogo. Fazer uma restauração real de backup em ambiente isolado e conferir o conteúdo. Pactuar perda máxima e tempo de recuperação com a equipe.
5. Completar uma sessão de 60 minutos com 42 telas e alternância entre edição, interação, compartilhamento e reabertura em Chrome e Edge nos equipamentos-alvo. Registrar tempo até a primeira edição e consumo de memória. Incluir Safari e Firefox antes de anunciá-los.
6. Rodar por duas semanas com usuários convidados e registro de incidentes. Nenhuma perda de trabalho confirmado, exposição indevida ou bloqueio sem saída. Acompanhar falhas de salvamento, revisões em conflito e erros do editor sem registrar conteúdo privado. Testar retorno para a versão anterior preservando dados.

**Regra de decisão.** Qualquer falha de autorização ou perda de trabalho confirmado bloqueia a versão de equipe, independentemente da média. Depois do piloto, recalcular a rubrica com as evidências. Não anunciar colaboração simultânea ou geração universal de código apenas porque os exemplos renderizam corretamente.

### Questões que realmente podem mudar a direção

- Quais sistemas, restrições de instalação e políticas de dados existem nos computadores dos colegas? Validar com TI antes de definir o canal desktop.
- Na última revisão real, o problema foi abrir, comentar, trabalhar simultaneamente ou levar as alterações ao código? Observar o fluxo de uma dupla design–engenharia e registrar onde houve retrabalho.
- Quais telas e marcas a equipe pode distribuir? Identificar o titular e a revisão dos componentes e obter evidência antes de incluir qualquer catálogo em um pacote.
- É indispensável trabalhar sem rede ou manter os arquivos exclusivamente na infraestrutura do cliente? Se sim, antecipar o estudo de cliente local ou hospedagem privada.

### Método e limites

A pesquisa combinou leitura do código, métricas do artefato existente, experimento isolado de dois perfis, três pareceres independentes, documentação oficial e consulta técnica ao Context7 para Next.js, Cloudflare, Supabase, Tauri e MCP. Referências nos respectivos parágrafos. O caso do Paper sustenta a comparação de produto. A arquitetura proposta é uma recomendação própria. Não houve entrevistas, acesso a dados de clientes, contratação de fornecedores, envio de convites, alteração do aplicativo ou implantação.
