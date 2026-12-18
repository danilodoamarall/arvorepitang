# Canvas local

Abra [o Canvas](http://localhost:3000/canvas) com o projeto em desenvolvimento. As telas vêm do manifesto e dos arquivos React no repositório. O navegador salva as posições, as cópias, as formas e os comentários no perfil atual.

## Desenho e revisão

| Ação | Controle |
| --- | --- |
| Mover ou navegar | V para mover, H ou Espaço para navegar. Shift+1 enquadra tudo. Shift+2 foca a seleção. |
| Criar | T e clique para texto. F e arraste para retângulo, O para elipse, P para desenho livre. Esses objetos são camadas do Canvas. |
| Importar | Cole texto, SVG ou imagens. Arraste imagens para a posição desejada. I abre o seletor de imagens. |
| Duplicar | Ctrl/Cmd+D ou copiar e colar dentro da aba. Uma cópia de tela compartilha o arquivo React e tem geometria, tema e opacidade próprios. |
| Ajustar | Setas movem a seleção em 1 px. Shift+setas movem 10 px. Alt durante o arraste suspende o encaixe. |
| Interagir | Clique em **Interact** ou dê dois cliques na tela. Esc sai do modo interativo. |
| Revisar | C e clique na tela para criar uma nota. **Review** copia as pendências. **Inspect → Full Source** exibe o React da tela. |
| Recuperar | Ctrl/Cmd+Z desfaz. Ctrl/Cmd+Shift+Z refaz. **Reset layout** mantém o conteúdo. **Reset workspace** pede confirmação e apaga o histórico local. |

## Arquivos

Em **More actions**, use **Save a copy** (Ctrl/Cmd+S) e **Open canvas** (Ctrl/Cmd+O). O arquivo `.canvas.json` inclui as imagens locais e os dados de revisão. O limite é 64 MB contando a codificação das imagens. As telas React continuam no projeto. Para retomar o trabalho em outra máquina, use a mesma versão do repositório e abra a cópia. A abertura entra no histórico em um passo. Os passos antigos de Undo não são gravados no arquivo.

**Copy view link** copia a localização da tela de origem e a aba do inspetor. O link não inclui edições, imagens, notas ou os demais parâmetros da URL. Uma duplicata aponta para a tela de origem. Uma forma não tem uma tela de origem selecionável em outro perfil. Um link de localhost só funciona onde há um servidor local equivalente.

A cópia v2 identifica a coleção e as telas usadas pelo projeto. Abra a cópia em **My canvas** ou **Devl** conforme a origem. Uma coleção incompatível, tela ausente, imagem ilegível ou falta de espaço interrompe a importação. As cópias antigas v1 continuam abrindo quando as referências do documento são válidas. O formato v1 não identifica a coleção. Os IDs de tela não garantem que o código React continue idêntico.

**More actions → Restore previous canvas** troca o documento atual pelo anterior à última abertura bem-sucedida, mesmo depois de recarregar. A troca também guarda o documento que você acabou de sair. Há uma posição de recuperação por coleção no perfil. **Reset workspace** limpa essa posição. Para guardar mais versões ou se proteger contra perda do dispositivo, baixe cópias separadas. Envie o arquivo apenas a pessoas que possam ver o conteúdo e use a mesma revisão das telas.

## Agente local

1. Configure um servidor MCP por stdio com o executável `node`, os argumentos `--experimental-strip-types` e `scripts/canvas-mcp.mts` e a pasta raiz deste projeto como diretório de trabalho. Reinicie o cliente se a lista de ferramentas for antiga.
2. No editor local iniciado com `npm run dev`, clique em **Connect MCP**. Use uma única aba conectada. **MCP connected** confirma que a aba enviou seu estado ao servidor local. A indicação não garante que um cliente externo esteja em execução.
3. Selecione uma tela, cópia ou forma. Peça ao agente para consultar `get_selection` ou `get_canvas_document`. Texto e notas podem conter informações privadas. As imagens ficam fora do contexto.
4. Peça ao agente para ler a fonte pelo `sourceId` antes de editar. Alterar a fonte por `create_artboard` ou `write_html_artboard` atualiza todas as instâncias dessa tela. Para comparar uma versão independente, peça uma nova tela com outro ID. O Undo do editor atua sobre o documento local. Alterações nos arquivos exigem controle de versão próprio.
5. Clique em **MCP connected** para desconectar a aba. Isso encerra a leitura do documento local. As operações sobre os arquivos continuam disponíveis ao cliente MCP configurado.

Exemplo de pedido ao agente

> Consulte get_selection e leia a tela pelo sourceId. Crie uma nova variante com outro ID e a mesma largura, preservando a original. Aplique as notas abertas nessa variante. Confira o manifesto e a fonte depois de salvar.

A versão estática oferece **More actions → Copy agent context** para revisão manual. Ela não expõe a conexão local. O modo **Edit elements** também funciona na versão estática. Colar HTML como uma árvore de elementos editáveis continua fora deste fluxo.


## Editar elementos dentro de uma tela

1. Selecione uma tela desbloqueada e use **Shift+2** para enquadrar. Clique em **Edit elements** no cabeçalho da tela ou na aba **Design**. Com o foco no Canvas, Enter também abre o modo.
2. Passe o mouse para ver o contorno. Clique para selecionar. **Select parent** sobe um nível e **Children** lista os filhos. Para mover um grupo sem selecionar um filho, arraste a etiqueta azul.
3. Dê dois cliques sobre um texto, escreva e pressione Enter. Shift+Enter insere uma quebra. Esc descarta a digitação. O campo **Element text** também altera o texto. Se um elemento tem vários trechos misturados, selecione o filho que contém o trecho desejado.
4. Arraste o elemento para deslocá-lo, use as setas para ajustar em 1 px ou Shift+seta para 10 px. O canto inferior direito ajusta largura e altura. Esc cancela um arraste. No painel, confirme os valores numéricos com Enter ou saindo do campo.
5. **Reset element** restaura a seleção. **Reset all edits** restaura os elementos dessa instância. Ctrl/Cmd+Z desfaz. **Done editing** sai do modo. Para usar os controles do protótipo, escolha **Interact**.

Essas mudanças pertencem ao documento local e acompanham **Save a copy**. Duplicar uma tela copia os ajustes e permite alterá-los de forma independente. Os arquivos React e **Full Source** continuam mostrando a implementação original. O MCP conectado recebe os ajustes da instância. Para incorporá-los ao código, revise as mudanças com o agente antes de alterar a fonte compartilhada.

O posicionamento é relativo ao layout da tela. Contêineres flex e grid, limites de tamanho e recorte continuam valendo. O editor atua nos elementos HTML e na caixa de um SVG, sem editar pixels, caminhos vetoriais ou o estado de campos de formulário. Cada ajuste depende da posição na hierarquia e de uma assinatura do elemento. Se a tela mudar e o alvo não corresponder, o ajuste fica guardado e o painel avisa. Em listas reordenadas com elementos idênticos, use um atributo estável e distinto `data-canvas-id` nos elementos editáveis para diferenciar os itens.

## Coleção Devl

Abra **Devl · 42** no topo do Canvas ou visite [a coleção local](http://localhost:3000/canvas/devl). As 42 telas estão organizadas em uma grade de sete colunas. Clique no nome acima de uma tela para enquadrá-la ou escolha uma das nove categorias no seletor do topo. Shift+1 volta à visão geral. O link **My canvas** retorna ao documento original.

A visão geral usa miniaturas produzidas pelas próprias demonstrações. Ao selecionar uma tela ou aproximar o zoom, o Canvas monta o React local. **Edit elements** altera a instância e **Interact** permite testar os controles. Os exemplos funcionam com dados de demonstração. O estado temporário de uma interação pode reiniciar ao sair da tela. Os ajustes do editor ficam no documento local da coleção.

Na aba **Inspect**, use **Full Source** para ler, copiar e baixar o TSX original. **Demo props** mostra a configuração usada na referência. Esses arquivos são mantidos em `vendor/devl/src/registry/items/`. As operações de escrita do MCP sobre o manifesto principal continuam limitadas às telas do próprio projeto.

Veja a [procedência, as licenças e o processo de compilação](../../vendor/devl/README.md).