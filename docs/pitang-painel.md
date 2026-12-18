# Painel de competências da Pitang

O fluxo começa em `/pour-hero`, segue para `/intake-survey` e termina no resultado individual. **Abrir painel** leva a `/painel`. Em **Como funciona**, na entrada, o mesmo botão abre o painel antes de concluir a avaliação. Sem respostas próprias, aparece o exemplo identificado do protótipo. Diego começa sem notas.

Após `npm run build`, execute `node scripts/serve-pitang.mjs` e abra [a entrada](http://127.0.0.1:4174/pour-hero) ou [o painel](http://127.0.0.1:4174/painel). O servidor escuta apenas em loopback. Convites locais funcionam em outro navegador do mesmo computador. O servidor estático do Canvas sem essa integração não oferece a API de liderança.

Perfis e respostas ficam em `sessionStorage` na aba atual. A importação lê o XLSX no navegador e cria um perfil. Os convites usam o serviço de revisão do portal. Sem um serviço externo configurado, ele usa SQLite em `portal/.data`. Um convite expira após sete dias e aceita uma resposta. Compartilhe a URL apenas com quem vai avaliar.

## Origem das telas

O fluxo usa os arquivos dos blocos [Devl](https://devl.dev/). A cópia do catálogo em `vendor/devl/src/registry/items` continua intacta. As versões com conteúdo, ações e dados da Pitang ficam em `vendor/devl/src/pitang`. O script `scripts/build-devl.mjs` compila o painel com as mesmas dependências, fontes, componentes Coss e folha de estilos das demonstrações. As licenças estão em `vendor/devl/LICENSE` e `vendor/devl/NOTICE.md`.

| Tela | Origem | Arquivo |
| --- | --- | --- |
| Entrada | [Pour Hero](https://devl.dev/blocks/pour-hero) | `src/components/pour-hero.tsx` |
| Formulário e revisão | [Intake Survey](https://devl.dev/blocks/intake-survey) | `src/components/intake-survey.tsx` |
| Resultado individual | Implementação própria baseada na prévia pública do [Stats 15](https://pro.reactbits.dev/docs/blocks/stats/stats-15?browse=blocks). O código Pro não está no projeto. | `src/components/assessment-results.tsx` |
| Visão geral | [Revenue Story](https://devl.dev/blocks/revenue-overview) | `revenue-overview.jsx` |
| Minha jornada | [Inset Shell](https://devl.dev/blocks/inset-shell) | `inset-shell.jsx` |
| Competências, stack técnica e plano de evolução | [Issue Tracker](https://devl.dev/blocks/issue-tracker) | `issue-tracker.jsx` |
| Meu time e perfis | [Members & Roles](https://devl.dev/blocks/team-roles) | `team-roles.jsx` |
| Criar e editar perfil | [Profile Settings](https://devl.dev/blocks/profile-settings) | `profile-settings.jsx` |
| Como funciona | [Help Centre](https://devl.dev/blocks/help-centre) | `help-centre.jsx` |

Os controles da demonstração recebem as ações da avaliação. Em telas menores, a paginação separa grupos de conteúdo que exigiriam rolagem. Os diálogos de resposta, liderança, exportação e comparação são específicos da Pitang e usam componentes do catálogo. A implementação mantém o modelo de dados em `src/app/painel/workspace.js`.

## Verificação

Execute `node --test scripts/test-pour-hero.mjs scripts/test-pitang-panel.mjs` após o build. Os testes usam contextos descartáveis do Chromium, percorrem o fluxo individual, conferem a troca de perfil e validam sete dimensões. Em 1366 × 768, comparam a geometria da navegação, dos cabeçalhos e dos títulos aplicáveis com as demonstrações locais. Essa comparação cobre a estrutura das telas, sem exigir que textos ou séries de dados diferentes produzam imagens idênticas.
