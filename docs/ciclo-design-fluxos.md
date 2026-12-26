# Ciclo Design e fluxos

Resumo do que mudou na branch `design-fluxos` (front e back), o que ficou de fora e o que
conferir antes do merge. Nenhum merge ou deploy foi feito.

## O que mudou

**Demanda 1, tela Hoje.** O aluno vê um estado por vez (treino do dia, em andamento, concluído,
descanso) com uma ação principal. Desafio, semana e outros treinos ficaram como apoio.

**Demanda 2, acabamento e navegação.** Ícones de linha no lugar de emoji, com teste que impede a
volta. Carregando, erro e vazio usam os mesmos componentes em todas as telas. O voltar é
previsível e a seleção da tela fica no endereço. No back, os títulos das notificações perderam o
emoji.

**Demanda 3, fluxos do personal.** Criar, duplicar e enviar treino em poucos toques, com prévia do
que o aluno vê. A ficha do aluno reúne treino, recados, evolução, histórico, fotos e conquistas. No
back, `/workout-logs/history` aceita `userId`, só para aluno com vínculo ativo.

**Demanda 4, cadastro e primeiro acesso.**

- O erro aparece no próprio campo, diz como corrigir e leva o foco até ele.
- Erro, queda de rede ou sair e voltar não apagam o que foi digitado.
- Personal, recepção e admin usam o mesmo formulário de cadastro.
- Quem entra com senha temporária cria a sua sem digitar a temporária de novo.
- Cada perfil novo vê um guia com os primeiros passos. Ele some quando os passos terminam.

**Demanda 5, revisão.** Uma correção por commit:

- "Recepção" é o único nome do perfil. Antes também aparecia como Portaria.
- Barra superior com botões de 44 px; filtros e botões pequenos com 40 px.
- Um só componente de filtro no app.
- Um só botão de destaque por tela: Fechar, Atualizar e Exportar ficaram discretos.
- "Enviar recado" no dashboard abre o recado. Antes só abria a lista de alunos.
- Mensagens no mesmo tom, sem "aluno(s)", "+0 kg (+0%)" ou "Jornadas".
- Página inexistente e erro inesperado com o visual do resto do app.
- No celular, Novo aluno e Novo exercício vêm antes das ações secundárias.

## O que foi conferido

- Testes automatizados: 160 no front, incluindo o que barra emoji, e 287 no back.
- No navegador, com banco descartável e contas de teste:
  - **Personal:** cadastrar aluno, montar, duplicar, ver a prévia, enviar e abrir a ficha.
  - **Aluno:** criar a senha, ver o treino do dia, começar, marcar, finalizar e retomar sessão
    esquecida, inclusive com marcação feita sem rede.
  - **Todos os perfis:** telas em 390 px e 1280 px; as principais também em 320 px e no tema
    escuro; estados de carregando e de erro.

## Riscos para o merge

1. **Publicar o back antes do front.** A ficha do aluno pede o histórico com `userId`, e a versão
   atual do back recusa esse parâmetro. Na ordem inversa, o histórico da ficha falha até o back
   subir. Não há migração de banco.
2. **Marcar um aluno no editor não envia mais o treino.** Agora é preciso tocar em Enviar. Vale
   avisar os personais.
3. **O dashboard não tem mais a visão por aluno.** Ela foi para a ficha.
4. **O rascunho fica só na memória da aba.** Recarregar a página, sair ou perder a sessão apaga o que
   foi digitado. É de propósito: há CPF e senha temporária ali, e o computador da recepção é
   compartilhado.
5. **O fim do guia fica lembrado por aparelho.** Se a pessoa terminou os passos e depois ficou sem
   alunos ou treinos, o guia pode aparecer de novo em outro aparelho.
6. **Não foi testado em iPhone nem Android de verdade**, só em navegador com tamanho de celular.

## O que ficou de fora

- E-mail e telefone obrigatórios, recuperação de senha por e-mail ou WhatsApp e cadastro público com
  teste grátis. A senha perdida continua sendo resolvida pela recepção.
- Nome ou marca da academia: não existe esse cadastro. O topo mostra o nome do personal.

## Ideias anotadas, não implementadas

- Recepção ver quais alunos estão sem personal e avisar um deles.
- Músculo principal em português no catálogo. Hoje o texto do cadastro aparece em inglês.
- Juntar Em risco e Quem sumiu no dashboard, que quase sempre contam as mesmas pessoas.

## Decisões em aberto

- Sessão esquecida descartada: guardar as marcações feitas sem rede ou apagar?
- Treino em que tudo foi pulado conta como feito?
- Sem dia fixo, sugerir o próximo treino da sequência (A, B, C)?
