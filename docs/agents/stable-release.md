# Versão estável do Canvas para equipes

## Aplicação Pitang na Vercel

A publicação independente da Pitang dispensa o manifesto de equipe do Canvas. Use Node 24, `npm run verify` e `npm run test:hmr` para validar a versão. Com o build verificado em `out`, execute `npm run stage:pitang`. O comando testa o fluxo, audita as duas árvores e gera uma pasta temporária com a aplicação e a função de convites. Dentro dessa pasta, execute `vercel link --yes --project arvorepitang` no escopo da equipe e `vercel deploy --prod`. Os convites exigem `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` na Vercel.

## Publicação do Canvas Studio

Somente uma versão estável pode seguir para publicação. Os comandos `npm run deploy` e `npm run upload` exigem o preflight e `npm run verify:release`. A verificação não publica. A conta, o domínio e a configuração de produção precisam pertencer ao responsável pela entrega. O projeto de origem contém configuração de outro produto. Nunca a reutilize sem revisão.

## Resultado local de 16 de dezembro de 2026

**Publicação bloqueada.** Esta execução local não identifica um commit rastreado do Canvas e não recebeu registros aprovados de equipe. Nenhum serviço foi publicado. Os resultados abaixo se aplicam aos arquivos da pasta no momento da execução, em Windows e Node 24.21.0.

| Verificação | Resultado |
| --- | --- |
| `npm run verify` | Passou. Build de 55 páginas, tipos, lint, 2 testes da regra de publicação, 35 de documento e MCP, Worker, 10 de efeitos, 2 de portais, matriz de exportação com 300 combinações, 19 cenários Chromium e 42 demonstrações locais. |
| `npm run test:hmr` | Passou em cópia isolada com criação, atualização, leitura e exclusão de tela, edição preservada e Undo/Redo. |
| `npm audit` e `npm audit --omit=dev` | Zero vulnerabilidades conhecidas em cada execução, tanto na raiz quanto em `vendor/devl`. |
| `npm run check:stable` | Recusou a candidata com código 1. Faltam revisão rastreada e manifesto aprovado. |

O teste de dois perfis mostrou que o arquivo transfere imagens e edições e que o link carrega somente a referência. A restauração preservou a imagem anterior após recarregar. A simulação de quota insuficiente manteve o documento original. Esta execução não comparou pixels com o site remoto, não exercitou uma nuvem de equipe nem substitui o piloto em equipamentos físicos.

## Verificar a candidata

1. Use um checkout limpo da revisão do Canvas com Node 24, `npm ci` e Chromium headless shell. Prepare o build pelos [contratos do Studio](studio-contracts.md).
2. Em ambiente privado e autorizado, execute os cenários abaixo com dados de teste. Guarde registros sanitizados fora da pasta do código. Registre a revisão, ambiente, datas, resultados esperados e observados e a pessoa responsável por cada validação.
3. A pessoa responsável pela liberação revisa os resultados e aprova o manifesto de evidências somente se não houver falha crítica aberta. Configure `CANVAS_RELEASE_EVIDENCE` no ambiente protegido da entrega com o caminho do JSON aprovado.
4. Execute `npm run verify:release`. O comando refaz build, tipos, lint e testes, verifica HMR, audita as duas árvores npm e verifica os registros. Para diagnosticar apenas o último passo use `npm run check:stable`. O código de saída diferente de zero bloqueia a versão.
5. Exija aprovação independente no provedor de hospedagem e restrinja as credenciais de publicação ao fluxo protegido. Os scripts deste repositório não controlam chamadas diretas ao provedor.

## Evidências da equipe

| Chave de `checks` | Critério de aceite |
| --- | --- |
| `distribution-rights` | Inventário do conteúdo gerado, autorização para os componentes, marcas e fontes incluídos, revisão de privacidade e titularidade do domínio. Excluir ativos sem autorização. |
| `private-invite` | Um convite válido abre o projeto por HTTPS com identidade verificada. Convite expirado e visitantes anônimos são rejeitados, inclusive nas rotas técnicas. |
| `role-and-tenant-isolation` | Testar duas organizações. Leitura não permite escrita. Revisão não altera o layout. A outra organização não acessa o documento. |
| `revocation-and-private-assets` | Revogar o acesso impede novas leituras por URLs diretas do documento e das imagens conforme prazo de expiração documentado. |
| `cross-device-review` | Outro perfil em outro computador abre a mesma revisão, comenta e vê a resposta. Trocar arquivos manualmente não prova este cenário. |
| `offline-retry-and-conflict` | Cortar a rede antes, durante e depois de salvar. Não exibir confirmação falsa. Retentativa não duplica revisões e gravações concorrentes não sobrescrevem trabalho em silêncio. |
| `backup-restore` | Recuperar de um backup em ambiente isolado sem o perfil original. Conferir a revisão do catálogo, posição, textos, imagens e comentários. Registrar tempo e perda máxima de dados. |
| `rollback` | Voltar à versão anterior e conferir se documentos confirmados continuam legíveis. Registrar versão e procedimento de recuperação. |
| `chrome-edge-session` | Uma hora de edição, interação e reabertura com as 42 telas nos dois navegadores em equipamentos reais. Registrar falhas, tempo e memória. |
| `pilot` | Seguir o [plano de piloto](launch-readiness.md). Observar pelo menos quatro de cinco colegas concluindo o fluxo sem ajuda em dez minutos. Registrar incidentes por duas semanas. Perda confirmada de trabalho ou exposição de dados bloqueia a entrega. |

## Formato do manifesto

| Campo | Conteúdo |
| --- | --- |
| `revision` | Hash completo do commit verificado por `git rev-parse HEAD`. |
| `reviewer` | Identificação da pessoa responsável pela decisão. |
| `openCritical` | Contagem numérica de incidentes críticos em aberto. Deve ser zero. |
| `checks` | Objeto com uma entrada para cada chave da tabela. |
| `checks[id].status` | Valor `passed` somente após aprovação do cenário. |
| `checks[id].file` | Arquivo não vazio relativo à pasta do manifesto, dentro dessa pasta. |
| `checks[id].sha256` | Hash SHA-256 hexadecimal em minúsculas dos bytes desse registro. |

Guarde o manifesto e os registros sob controle de acesso. O programa confere o commit, a presença dos arquivos, seus hashes e os resultados declarados. A revisão humana e a proteção do ambiente de entrega continuam necessárias para garantir a autoria e a veracidade dos registros. O teste local usa arquivos sintéticos temporários e não gera aprovação.

## Limites desta implementação

As cópias locais têm uma posição de recuperação por coleção. Não há sincronização remota por conta, autorização de equipe por documento ou armazenamento de versões na nuvem nesta implementação. O editor local pode passar em todos os testes técnicos e continuar bloqueado para equipes.
