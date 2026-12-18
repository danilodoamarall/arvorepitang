# Pitang Skills

Aplicação web em português que reúne o Portal de IA e a Stack Técnica Pitang AI-Native V3. A pasta é independente do editor Canvas e não precisa do build do Studio para servir a interface. O cliente reúne módulos JavaScript e componentes React 19, com Motion, Recharts, fontes locais e retratos WebP. A API usa Node 24.

## Base da interface

O clone de [ncdai/chanhdai.com](https://github.com/ncdai/chanhdai.com/tree/4d80f000cd98372af51cdaef342a535b66f00c73) forneceu o painel do portfólio, Metric de Metrics 01 e Glow Card Grid. Os módulos necessários estão em `registry/ncdai.json`. As adaptações da ficha de perfil e de Team 01 ficam em `player-hub.jsx` e `ui.jsx`. O esbuild resolve o código dos registros locais durante a compilação. Não é preciso manter o clone ao lado desta pasta para executar a aplicação.

A ficha usa [EvilCharts](https://evilcharts.com/docs) para comparar as respostas por disciplina e mostrar as teias de competências. Os ícones vêm de [Lucide Animated](https://lucide-animated.com/). O arquivo `public/field.css` adapta a navegação, o retrato e os painéis às dimensões disponíveis. Em telas pequenas, toque nas abas para alternar painéis. Use Ctrl+K para buscar, Esc para fechar e as setas para avançar ou voltar nas perguntas.

## Execução local

Na raiz do Canvas, com Node 24, execute os comandos abaixo.

```sh
npm ci --prefix portal
npm run build --prefix portal
npm start --prefix portal
```

O servidor local compila os componentes em memória ao iniciar. Reinicie após alterar o JSX ou os registros. O comando de build também grava `public/kit.js` para hospedagem estática. Abra [Pitang Skills](http://127.0.0.1:4173). Para mudar a porta, defina `PORT` antes de iniciar. A escuta é restrita ao computador local. A interface carrega os recursos da própria origem.

O primeiro acesso apresenta dois perfis do Pitang Labs. O de Diego Peter Luna usa a foto autorizada e começa sem cargo, nível ou respostas. Selecione papel, nível e ponte em **Onde estou**. **Ver exemplo** abre separadamente os dados de demonstração do HTML. A atualização preserva as respostas de perfis modificados. Por isso, um perfil de demonstração editado ainda pode conter respostas do exemplo anterior.

1. Abra o menu do avatar e clique em **Criar perfil**. Informe nome, projeto, liderança, papel, nível e ponte. Você também pode importar o XLSX V3 preenchido, no mesmo menu ou em **Stack técnica**. A importação cria um perfil de desenvolvimento e lê as colunas de atuação, liderança e comentário. O arquivo permanece no dispositivo.
2. Em **Avaliação**, responda à base, à casa, à ponte e ao básico. A seção **Explorar** é opcional. Uma segunda seleção da mesma nota remove a resposta. Cada grupo técnico pode ser respondido atividade por atividade.
3. Em **Resultados**, confira o radar e consulte as cinco listas para o PDI. Use **Exportar** para copiar um resumo ou imprimir em PDF. A simulação de resposta da liderança é feita em uma cópia.
4. **Meu time** sobrepõe perfis do mesmo navegador e três exemplos rotulados. Por padrão, os perfis do mesmo projeto aparecem selecionados. A cobertura usa a maior nota disponível por disciplina. A comparação destaca a área menos coberta fora da Base IA.
5. Para avaliação independente, use **Convidar líder**. Envie o link somente à pessoa correta. O link é uma credencial de uso único, expira em sete dias e não revela as notas pessoais. O resultado é consultado ao abrir o perfil, voltar à janela ou verificar a resposta no diálogo de convite. No servidor local use outro navegador no mesmo computador.

## Cálculos e limites

- As 50 competências, os 4 papéis e os 6 caminhos seguem o HTML. As 67 atividades, os alvos e os exemplos dos 14 grupos técnicos vêm do XLSX. A matriz comportamental foi apenas mencionada no HTML e não consta dos dados.
- As linhas da teia mostram médias por disciplina na escala de 1 a 4 do portal. O percentual de progresso contabiliza as competências obrigatórias respondidas, inclusive as marcadas sem oportunidade. As três contagens de resultado só incluem respostas numéricas válidas. A liderança prevalece nas competências em que atribuiu uma nota.
- Cada grupo técnico completo usa a escala de atuação de 0 a 3 por atividade. O líder prevalece onde respondeu. Alvos zero e atividades sem oportunidade não entram no denominador. Os níveis precisam ser atingidos em sequência. A mediana arredondada para baixo exclui grupos incompletos, inteiramente não aplicáveis ou sem vivência para o próximo nível. O mínimo inicial é 100% e a importação respeita o valor de B2 da aba de cálculo da planilha. Os níveis técnicos ficam separados da teia. Os resultados incluem a stack para desenvolvimento ou quando houver respostas técnicas. A seção **Stack técnica** continua acessível a todos os papéis.
- Os perfis, as fotos e as respostas ficam no armazenamento deste navegador, por origem. Não há autenticação corporativa, isolamento entre usuários do mesmo navegador ou sincronização de perfis entre computadores. Use um perfil de navegador privado para dados pessoais. O modo de líder local e o comparativo do time são ferramentas de demonstração.
- A API guarda os dados de convite e as respostas do líder em SQLite local na pasta ignorada `.data`. Na Vercel, a API precisa de armazenamento persistente configurado por `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. O serviço não cria contas nem bancos externos. Antes de uso corporativo, validar identidade, permissões, privacidade, retenção e recuperação com a equipe.

## Verificação

Na raiz, execute `npm test --prefix portal` e `npm run test:ui --prefix portal`. O segundo usa o Playwright instalado na raiz, Chromium headless shell e um servidor temporário com banco descartável. Para conferir a planilha original, defina `MATRIX_V3` com o caminho local do anexo. O teste confere a mediana, a quantidade de grupos válidos e as atividades pendentes sem registrar nomes nem comentários.

A [auditoria da interface](ui-audit.json) segue o roteiro [tommygeoco/ui-audit](https://github.com/tommygeoco/ui-audit/tree/eea862b35b6c472590c6c72b91e0cc2c184f5326). O teste `tests/interface.mjs` verifica a troca de perfis, os gráficos, o teclado, as sete rotas e os diálogos em 17 dimensões do Chromium. Inclui 415 verificações de layout e 38 varreduras axe em dois tamanhos. O teste com aparelhos físicos e leitores de tela continua pendente.

## Publicação

A configuração da Vercel considera `portal` como raiz, diretório estático `public` e função `api/review.js`. A publicação depende da aprovação de uma revisão rastreada conforme [o procedimento de versão estável](../docs/agents/stable-release.md), incluindo `npm run verify:release` na raiz do projeto. Uma execução local não comprova armazenamento compartilhado.

Licenças de Chánh Đại, EvilCharts, Lucide Animated, Lucide e das fontes Inter, Outfit e Barlow Condensed em [licenses.txt](public/licenses.txt).

## Revisão da interface

A revisão cobre o primeiro acesso, a troca de perfil, a avaliação, as competências, o time, os resultados, a stack e as listas para o PDI em português. Foram usados o HTML e a planilha V3 como referência para os dados, as capturas fornecidas para o layout, o `AGENTS.md` e os contratos de Studio e publicação. A interface usa React 19 e CSS local com espaçamento em múltiplos de 8 px e subdivisões nos controles menores.

Apliquei as nove skills de [Jakub Krehel](https://github.com/jakubkrehel/skills) com o roteiro de `better-interface`, a comparação visual de `build-design` e os sete domínios abaixo. As referências consultadas incluíram [UI Skills](https://www.ui-skills.com/mcp) e [DesEngs](https://desengs.com/).

| Domínio | Evidência inspecionada | Resultado |
| --- | --- | --- |
| Acessibilidade | Tab, Enter, Esc, Ctrl+K e axe | 1 correção |
| Layout | Formulário, resumo e painéis em 17 dimensões | 1 correção |
| Texto | Perfil inicial, dados de exemplo e cartão de respostas | 3 correções |
| Tipografia | Nomes na barra lateral e títulos no celular | 1 correção |
| Cor | Textos, bordas, estados de foco e seleção | 1 correção |
| Interface | Banner, barra lateral e comparação do time | 1 correção |
| Movimento | Indicador das abas, teclado e redução de movimento | 1 correção |

| Gravidade | Domínio | Local | Antes | Depois | Motivo |
| --- | --- | --- | --- | --- | --- |
| HIGH | Interface | `player-hub.jsx:21` | Índice geral em destaque | Identidade e ação de avaliação | As fontes não definem uma nota composta. |
| HIGH | Texto | `public/model.js:226` | O perfil atribuiu papel e respostas de exemplo a Diego | O formulário começa em branco e o exemplo fica separado | Evita atribuir uma avaliação fictícia a uma pessoa. |
| HIGH | Layout | `public/app.js:431` | Resumo e radar disputavam o espaço de 320 px | Um painel por vez e linhas adaptativas | Mantém as ações visíveis sem rolagem. |
| MEDIUM | Acessibilidade | `public/app.js:247` | Era preciso percorrer toda a navegação | O primeiro Tab oferece acesso direto ao conteúdo | Encurta o percurso por teclado. |
| MEDIUM | Texto | `public/app.js:330` | A contagem de avaliadas abria o catálogo todo | Respondidas abre a lista correspondente | Permite conferir respostas sem vivência e notas. |
| MEDIUM | Cor | `public/field.css:2484` | Pouca separação dos seletores | Borda contrastante e seleção marcada | Dá visibilidade aos campos sobre fundo escuro. |
| MEDIUM | Texto | `public/app.js:210` | Duas versões de um exemplo podiam ter o mesmo nome | A cópia editada é identificada e reaberta | Evita confundir as respostas e criar cópias ao consultar o exemplo. |
| LOW | Tipografia | `public/field.css:2576` | O ícone cortava os nomes na lateral | A confirmação fica no avatar | Os dois nomes cabem a 1366 px. |
| LOW | Movimento | `public/field.css:2781` | Mudança abrupta de aba | Indicador com transição de 400 ms ao toque | Mostra a mudança de seleção e respeita a redução de movimento. |

### Conferência local

- `npm run build --prefix portal`, `npx eslint portal --max-warnings=0`, `npm test --prefix portal` e `npm run test:ui --prefix portal` passaram com o anexo V3. A planilha reproduziu 9 de 14 grupos válidos, mediana Sênior e nenhuma atividade sem resposta.
- No primeiro acesso, Tab e Enter levaram ao conteúdo principal. O texto do botão principal teve contraste de 4,75 para 1 e a borda do seletor de 3,68 para 1 contra o campo. A navegação ativa atingiu 5,52 para 1.
- Em 390 × 844, conferi o indicador da segunda aba aos 0, 200 e 400 ms. Com redução de movimento não houve transição. A inspeção desktop incluiu 1366 × 768 e 1456 × 848, descontando a barra do navegador na captura do usuário.
- Ficaram sem verificação manual os aparelhos físicos, NVDA e VoiceOver. O comando `npm run verify:release` passou pelos testes do Studio, pelo HMR e pelas auditorias. O `check:stable` bloqueou a publicação por falta de um commit rastreado e dos registros de aprovação.

**Veredito da interface local — Approve.** Os achados acima foram corrigidos nos estados inspecionados. A aprovação para distribuir a versão à equipe continua pendente.
