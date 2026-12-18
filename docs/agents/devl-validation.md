# Validação das 42 telas Devl

[Visão geral no Canvas](http://localhost:3000/canvas/devl) · [Catálogo original](https://devl.dev/screens) · [Snapshot de origem](https://github.com/sean-brydon/devl.dev/tree/4484fc08d1a461c08772b74612e1a2b5f725dcfd)

Em 15 de dezembro de 2026, os 42 componentes TSX locais coincidiram com os 42 arquivos publicados em /raw/<slug>.tsx depois de uniformizar as quebras de linha e remover espaços nas extremidades. Os exemplos usam as propriedades de demo da mesma revisão do repositório. O contêiner do Canvas, a montagem e o isolamento são adaptações locais.

[Captura da coleção aberta no Canvas](devl-overview.png)

## Comparação visual

Usei Chromium a 1280 × 800 px, tema claro, movimento reduzido, idioma en-US e fuso UTC. Carreguei os previews públicos e os componentes locais em páginas separadas. Esperei as fontes e mais três segundos antes de capturar. Comparei a área da tela, sem a barra do Canvas. Um pixel conta como diferente quando ao menos um canal RGB varia mais de 10 pontos em 255.

- 23 telas sem nenhum pixel acima dessa tolerância.
- 35 telas com menos de 0,1% de pixels acima da tolerância e 41 com menos de 1%.
- 42.168 pixels acima da tolerância em 43.008.000 comparados, equivalentes a 0,0980% do total.
- A maior variação ocorreu em Music Player. A reprodução começa automaticamente e a letra acompanha o tempo da faixa. Os relógios, estados das simulações e animações não foram congelados. Mesmo tempo de espera não garante o mesmo instante de execução. O teste não estabelece igualdade absoluta de imagem.
- O segundo tamanho, 390 × 780 px, foi verificado quanto a conteúdo renderizado e erros de execução. A comparação de pixels foi feita só em desktop. Estes testes não validam cada ação de cada aplicativo nem fornecem serviços de autenticação, cobrança ou envio de mensagens.

| Categoria | Abrir no Canvas | Referência e código | Pixels diferentes | Percentual | Texto visível |
| --- | --- | --- | ---: | ---: | --- |
| Shells | [Inset Shell](http://localhost:3000/canvas/devl?node=devl-inset-shell) | [Devl](https://devl.dev/screens/inset-shell) · [TSX](../../vendor/devl/src/registry/items/inset-shell/inset-shell.tsx) | 1 | 0,0001% | igual |
| Shells | [Hairline Shell](http://localhost:3000/canvas/devl?node=devl-hairline-shell) | [Devl](https://devl.dev/screens/hairline-shell) · [TSX](../../vendor/devl/src/registry/items/hairline-shell/hairline-shell.tsx) | 0 | 0,0000% | igual |
| Shells | [Split Shell](http://localhost:3000/canvas/devl?node=devl-split-shell) | [Devl](https://devl.dev/screens/split-shell) · [TSX](../../vendor/devl/src/registry/items/split-shell/split-shell.tsx) | 1 | 0,0001% | igual |
| AI | [Assistant Start](http://localhost:3000/canvas/devl?node=devl-assistant-start) | [Devl](https://devl.dev/screens/assistant-start) · [TSX](../../vendor/devl/src/registry/items/assistant-start/assistant-start.tsx) | 0 | 0,0000% | igual |
| AI | [Conductor](http://localhost:3000/canvas/devl?node=devl-conductor) | [Devl](https://devl.dev/screens/conductor) · [TSX](../../vendor/devl/src/registry/items/conductor/conductor.tsx) | 1 | 0,0001% | igual |
| AI | [Run Replay](http://localhost:3000/canvas/devl?node=devl-run-replay) | [Devl](https://devl.dev/screens/run-replay) · [TSX](../../vendor/devl/src/registry/items/run-replay/run-replay.tsx) | 2.544 | 0,2484% | variou |
| AI | [Prompt Test Bench](http://localhost:3000/canvas/devl?node=devl-prompt-test-bench) | [Devl](https://devl.dev/screens/prompt-test-bench) · [TSX](../../vendor/devl/src/registry/items/prompt-test-bench/prompt-test-bench.tsx) | 3.539 | 0,3456% | variou |
| Product | [Co-writing Doc](http://localhost:3000/canvas/devl?node=devl-co-writing-doc) | [Devl](https://devl.dev/screens/co-writing-doc) · [TSX](../../vendor/devl/src/registry/items/co-writing-doc/co-writing-doc.tsx) | 0 | 0,0000% | igual |
| Product | [Revenue Story](http://localhost:3000/canvas/devl?node=devl-revenue-overview) | [Devl](https://devl.dev/screens/revenue-overview) · [TSX](../../vendor/devl/src/registry/items/revenue-overview/revenue-overview.tsx) | 6.481 | 0,6329% | igual |
| Product | [Pipeline Today](http://localhost:3000/canvas/devl?node=devl-accounts-crm) | [Devl](https://devl.dev/screens/accounts-crm) · [TSX](../../vendor/devl/src/registry/items/accounts-crm/accounts-crm.tsx) | 0 | 0,0000% | igual |
| Product | [Drive](http://localhost:3000/canvas/devl?node=devl-drive) | [Devl](https://devl.dev/screens/drive) · [TSX](../../vendor/devl/src/registry/items/drive/drive.tsx) | 0 | 0,0000% | igual |
| Product | [Folder View](http://localhost:3000/canvas/devl?node=devl-folder-view) | [Devl](https://devl.dev/screens/folder-view) · [TSX](../../vendor/devl/src/registry/items/folder-view/folder-view.tsx) | 0 | 0,0000% | igual |
| Product | [Connectors](http://localhost:3000/canvas/devl?node=devl-connectors) | [Devl](https://devl.dev/screens/connectors) · [TSX](../../vendor/devl/src/registry/items/connectors/connectors.tsx) | 0 | 0,0000% | igual |
| Product | [First Run](http://localhost:3000/canvas/devl?node=devl-first-run) | [Devl](https://devl.dev/screens/first-run) · [TSX](../../vendor/devl/src/registry/items/first-run/first-run.tsx) | 18 | 0,0018% | igual |
| Product | [Settings & Plans](http://localhost:3000/canvas/devl?node=devl-settings-and-plans) | [Devl](https://devl.dev/screens/settings-and-plans) · [TSX](../../vendor/devl/src/registry/items/settings-and-plans/settings-and-plans.tsx) | 0 | 0,0000% | igual |
| Product | [Admin Users](http://localhost:3000/canvas/devl?node=devl-admin-users) | [Devl](https://devl.dev/screens/admin-users) · [TSX](../../vendor/devl/src/registry/items/admin-users/admin-users.tsx) | 0 | 0,0000% | igual |
| Product | [Help Centre](http://localhost:3000/canvas/devl?node=devl-help-centre) | [Devl](https://devl.dev/screens/help-centre) · [TSX](../../vendor/devl/src/registry/items/help-centre/help-centre.tsx) | 0 | 0,0000% | igual |
| Auth | [Sign In](http://localhost:3000/canvas/devl?node=devl-sign-in) | [Devl](https://devl.dev/screens/sign-in) · [TSX](../../vendor/devl/src/registry/items/sign-in/sign-in.tsx) | 0 | 0,0000% | igual |
| Auth | [Sign Up](http://localhost:3000/canvas/devl?node=devl-sign-up) | [Devl](https://devl.dev/screens/sign-up) · [TSX](../../vendor/devl/src/registry/items/sign-up/sign-up.tsx) | 4 | 0,0004% | igual |
| Auth | [Verify Email](http://localhost:3000/canvas/devl?node=devl-verify-email) | [Devl](https://devl.dev/screens/verify-email) · [TSX](../../vendor/devl/src/registry/items/verify-email/verify-email.tsx) | 79 | 0,0077% | variou |
| Auth | [Forgot Password](http://localhost:3000/canvas/devl?node=devl-forgot-password) | [Devl](https://devl.dev/screens/forgot-password) · [TSX](../../vendor/devl/src/registry/items/forgot-password/forgot-password.tsx) | 0 | 0,0000% | igual |
| Settings | [Profile Settings](http://localhost:3000/canvas/devl?node=devl-profile-settings) | [Devl](https://devl.dev/screens/profile-settings) · [TSX](../../vendor/devl/src/registry/items/profile-settings/profile-settings.tsx) | 0 | 0,0000% | igual |
| Settings | [Appearance Settings](http://localhost:3000/canvas/devl?node=devl-appearance-settings) | [Devl](https://devl.dev/screens/appearance-settings) · [TSX](../../vendor/devl/src/registry/items/appearance-settings/appearance-settings.tsx) | 0 | 0,0000% | igual |
| Settings | [Security Settings](http://localhost:3000/canvas/devl?node=devl-security-settings) | [Devl](https://devl.dev/screens/security-settings) · [TSX](../../vendor/devl/src/registry/items/security-settings/security-settings.tsx) | 0 | 0,0000% | igual |
| Settings | [Notification Settings](http://localhost:3000/canvas/devl?node=devl-notification-settings) | [Devl](https://devl.dev/screens/notification-settings) · [TSX](../../vendor/devl/src/registry/items/notification-settings/notification-settings.tsx) | 0 | 0,0000% | igual |
| Settings | [Members & Roles](http://localhost:3000/canvas/devl?node=devl-team-roles) | [Devl](https://devl.dev/screens/team-roles) · [TSX](../../vendor/devl/src/registry/items/team-roles/team-roles.tsx) | 0 | 0,0000% | igual |
| Settings | [API Keys & Webhooks](http://localhost:3000/canvas/devl?node=devl-developer-settings) | [Devl](https://devl.dev/screens/developer-settings) · [TSX](../../vendor/devl/src/registry/items/developer-settings/developer-settings.tsx) | 1 | 0,0001% | igual |
| Comms | [Calendar Week](http://localhost:3000/canvas/devl?node=devl-calendar-week) | [Devl](https://devl.dev/screens/calendar-week) · [TSX](../../vendor/devl/src/registry/items/calendar-week/calendar-week.tsx) | 581 | 0,0567% | igual |
| Comms | [Mail](http://localhost:3000/canvas/devl?node=devl-mail) | [Devl](https://devl.dev/screens/mail) · [TSX](../../vendor/devl/src/registry/items/mail/mail.tsx) | 0 | 0,0000% | igual |
| Comms | [Team Chat](http://localhost:3000/canvas/devl?node=devl-team-chat) | [Devl](https://devl.dev/screens/team-chat) · [TSX](../../vendor/devl/src/registry/items/team-chat/team-chat.tsx) | 0 | 0,0000% | igual |
| Comms | [Video Call](http://localhost:3000/canvas/devl?node=devl-video-call) | [Devl](https://devl.dev/screens/video-call) · [TSX](../../vendor/devl/src/registry/items/video-call/video-call.tsx) | 7.704 | 0,7523% | variou |
| Dev | [Code Review](http://localhost:3000/canvas/devl?node=devl-code-review) | [Devl](https://devl.dev/screens/code-review) · [TSX](../../vendor/devl/src/registry/items/code-review/code-review.tsx) | 1.258 | 0,1229% | igual |
| Dev | [Docs Site](http://localhost:3000/canvas/devl?node=devl-docs-site) | [Devl](https://devl.dev/screens/docs-site) · [TSX](../../vendor/devl/src/registry/items/docs-site/docs-site.tsx) | 0 | 0,0000% | igual |
| Dev | [Issue Tracker](http://localhost:3000/canvas/devl?node=devl-issue-tracker) | [Devl](https://devl.dev/screens/issue-tracker) · [TSX](../../vendor/devl/src/registry/items/issue-tracker/issue-tracker.tsx) | 0 | 0,0000% | igual |
| Dev | [Status Console](http://localhost:3000/canvas/devl?node=devl-status-console) | [Devl](https://devl.dev/screens/status-console) · [TSX](../../vendor/devl/src/registry/items/status-console/status-console.tsx) | 914 | 0,0893% | variou |
| Commerce | [Checkout](http://localhost:3000/canvas/devl?node=devl-checkout) | [Devl](https://devl.dev/screens/checkout) · [TSX](../../vendor/devl/src/registry/items/checkout/checkout.tsx) | 0 | 0,0000% | igual |
| Commerce | [Delivery Tracker](http://localhost:3000/canvas/devl?node=devl-delivery-tracker) | [Devl](https://devl.dev/screens/delivery-tracker) · [TSX](../../vendor/devl/src/registry/items/delivery-tracker/delivery-tracker.tsx) | 1.285 | 0,1255% | igual |
| Personal | [Habits](http://localhost:3000/canvas/devl?node=devl-habits) | [Devl](https://devl.dev/screens/habits) · [TSX](../../vendor/devl/src/registry/items/habits/habits.tsx) | 9 | 0,0009% | igual |
| Personal | [Money](http://localhost:3000/canvas/devl?node=devl-money) | [Devl](https://devl.dev/screens/money) · [TSX](../../vendor/devl/src/registry/items/money/money.tsx) | 6 | 0,0006% | igual |
| Personal | [Music Player](http://localhost:3000/canvas/devl?node=devl-music-player) | [Devl](https://devl.dev/screens/music-player) · [TSX](../../vendor/devl/src/registry/items/music-player/music-player.tsx) | 17.740 | 1,7324% | variou |
| Personal | [Notes](http://localhost:3000/canvas/devl?node=devl-notes) | [Devl](https://devl.dev/screens/notes) · [TSX](../../vendor/devl/src/registry/items/notes/notes.tsx) | 2 | 0,0002% | igual |
| Personal | [Profile](http://localhost:3000/canvas/devl?node=devl-profile) | [Devl](https://devl.dev/screens/profile) · [TSX](../../vendor/devl/src/registry/items/profile/profile.tsx) | 0 | 0,0000% | igual |

Para repetir a medição, execute `npm run build:devl` e depois `npm run test:devl -- --compare`. O catálogo remoto e os resultados dinâmicos podem mudar. [Procedência e licenças](../../vendor/devl/README.md).
