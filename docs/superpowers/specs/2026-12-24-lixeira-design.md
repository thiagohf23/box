# Lixeira com motivo e quantidade

**Por quê:** hoje excluir apaga o item e a foto na hora, sem volta e sem registrar o motivo. Quem usa o último enforca-gato não tem como dizer "acabou".

## O que muda para quem usa

**Excluir item** pergunta o motivo: `Usei`, `Quebrou`, `Não funciona mais` ou `Cadastrei errado`.

- Só tem 1: tocar no motivo já envia para a lixeira, sem outra confirmação, porque dá para restaurar.
- Tem mais de 1: pergunta também quantos, com um atalho `Todos`.
- Excluiu 3 de 10: o item segue no inventário com 7, e a lixeira mostra `3 · Quebrou`.
- Excluiu todos: o item sai do inventário.
- Se a quantidade mudou desde que a tela foi aberta, nada é gravado e a tela mostra o número atual. Vale para excluir e para editar a quantidade.

**Lixeira do Ambiente**, aberta por um link no Inventário e disponível a todos os membros ativos:

    Enforca-gato   3 · Quebrou · 24/12 · apaga em 30 dias
    [ Restaurar ]  [ Apagar de vez ]

- Restaurar devolve a quantidade ao mesmo item. Se ele tinha saído do inventário, volta com foto e lugar. Se o lugar foi excluído, volta sem lugar.
- `Apagar de vez` e `Esvaziar lixeira` pedem confirmação, porque não têm volta.
- Item na lixeira some da busca, das contagens e do alerta de bateria.

**Excluir Ambiente** também vai para a lixeira por 30 dias. Só o dono vê, na lista de Ambientes, com `Restaurar` e `Apagar de vez`. Enquanto isso, ninguém acessa nada dentro dele.

Lugares, organizadores e categorias continuam sendo apagados na hora, porque os itens deles não se perdem.

## Abordagens

1. **Tabela de exclusões mais `deleted_at` (escolhida).** Guarda "3 quebraram" e "2 usei" do mesmo item, e cada exclusão tem o próprio prazo.
2. **Só `deleted_at` e motivo em `itens`.** Mais simples, mas não registra exclusão parcial.
3. **Separar consumível de durável, com botão "−1".** Obriga a classificar cada item. Combina mais com a futura lista de compras.

## Restrições

- `soft_deletes()` cria a coluna, mas o framework não filtra os excluídos sozinho: cada consulta de item e de Ambiente precisa do filtro.
- O nome do Ambiente é único por dono no banco. Um Ambiente na lixeira continua ocupando o nome, e a mensagem de erro precisa dizer isso.
- Nenhum agendador roda hoje no app em uso. Sem um serviço novo, nada expira.

## Limites aceitos

- A foto já vista continua no cache do navegador da própria pessoa por até uma hora, mesmo depois que ela perde o acesso. Evita baixar as fotos de novo a cada tela.
- Se o disco recusar a remoção de uma foto, o erro vai para o log e o arquivo fica.
- Um alerta de bateria que já estava na fila pode sair depois que o item foi excluído.
- Se restaurar passar da quantidade máxima aceita, nada muda, mas a tela não explica o motivo.
- Uma requisição de exclusão repetida só é barrada enquanto a quantidade for outra. Se o item voltar à quantidade da época, a repetição vale de novo.
- Quantidades acima de 9 quatrilhões perdem precisão no navegador, e a tela não consegue excluí-las.
- Se a primeira publicação com o `box-agenda` falhar, a versão anterior volta, mas o agendador continua ligado.

**Fora desta entrega:** estoque mínimo, lista de compras e histórico além dos 30 dias.
