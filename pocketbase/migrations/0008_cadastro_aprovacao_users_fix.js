/**
 * CORRETIVA — Cadastro com aprovação do admin + níveis de acesso.
 *
 * As migrações 0004/0006/0007 foram marcadas como aplicadas mas NÃO gravaram
 * nada na coleção users: `fields.getByName(nome)` nesta versão do PocketBase
 * retorna undefined (não lança) quando o campo não existe, então o guard
 * `temCampo` (try/catch) sempre retornava true e o fields.add nunca rodava.
 *
 * Esta migração usa o guard correto (checa se getByName retornou algo) e é
 * IDEMPOTENTE: só adiciona o que falta, sem tocar em dados de aplicação
 * (corretores, captações, locações, meses fechados, logs).
 */
migrate(
  (app) => {
    // Guard correto: getByName retorna undefined quando o campo não existe.
    function temCampo(col, nome) {
      try {
        return !!col.fields.getByName(nome)
      } catch (_) {
        return false
      }
    }

    function garanteValor(col, nome, novoValor) {
      const f = col.fields.getByName(nome)
      if (!f || !f.values || f.values.indexOf(novoValor) !== -1) return false
      f.values.push(novoValor)
      return true
    }

    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    let usersModificada = false

    // papel: gestor (dono/admin, acesso total) ou aprovado (usuário comum liberado)
    if (!temCampo(users, 'papel')) {
      users.fields.add(
        new SelectField({ name: 'papel', values: ['gestor', 'aprovado'], maxSelect: 1 }),
      )
      usersModificada = true
    }
    // status de aprovação do cadastro
    if (!temCampo(users, 'status_aprovacao')) {
      users.fields.add(
        new SelectField({
          name: 'status_aprovacao',
          values: ['pendente', 'aprovado', 'recusado', 'inativo'],
          maxSelect: 1,
        }),
      )
      usersModificada = true
    } else if (garanteValor(users, 'status_aprovacao', 'inativo')) {
      usersModificada = true
    }
    // nível de acesso escolhido pelo admin na aprovação
    if (!temCampo(users, 'nivel_acesso')) {
      users.fields.add(
        new SelectField({
          name: 'nivel_acesso',
          values: ['extrato_proprio', 'extrato_equipe'],
          maxSelect: 1,
        }),
      )
      usersModificada = true
    }
    // tipo escolhido no cadastro público (vira pessoa na aprovação)
    if (!temCampo(users, 'tipo_pessoa')) {
      users.fields.add(
        new SelectField({
          name: 'tipo_pessoa',
          values: ['corretor', 'captador_clt'],
          maxSelect: 1,
        }),
      )
      usersModificada = true
    }
    // vínculo com a pessoa do sistema (quem o usuário representa nos extratos)
    if (!temCampo(users, 'pessoa_id')) {
      users.fields.add(
        new RelationField({
          name: 'pessoa_id',
          collectionId: app.findCollectionByNameOrId('pessoas').id,
          maxSelect: 1,
          required: false,
        }),
      )
      usersModificada = true
    }
    // nome completo usado no cadastro público
    if (!temCampo(users, 'nome_completo')) {
      users.fields.add(new TextField({ name: 'nome_completo', max: 120 }))
      usersModificada = true
    }
    // auditoria da última decisão do admin
    if (!temCampo(users, 'decidido_por')) {
      users.fields.add(new TextField({ name: 'decidido_por', max: 200 }))
      usersModificada = true
    }
    if (!temCampo(users, 'decidido_em')) {
      users.fields.add(new DateField({ name: 'decidido_em' }))
      usersModificada = true
    }

    if (usersModificada) {
      // list/view: o gestor vê todos os usuários (fila de aprovação);
      // o usuário comum vê só o próprio registro.
      users.listRule = "papel = 'gestor' || id = @request.auth.id"
      users.viewRule = "papel = 'gestor' || id = @request.auth.id"
      // cadastro público: qualquer visitante cria um pedido pendente.
      // papel/status/nível/vínculo NUNCA vêm do corpo — o hook onRecordCreateRequest
      // sobrescreve e trava esses campos no servidor.
      users.createRule = ''
      // o próprio usuário edita o próprio registro; campos de aprovação são
      // protegidos pelo hook onRecordUpdateRequest (não pelo filtro, que varia
      // entre versões do PocketBase).
      users.updateRule = "id = @request.auth.id || papel = 'gestor'"
      users.deleteRule = "@request.auth.id != '' && papel = 'gestor'"
      app.save(users)
      console.log('[0008] campos de aprovação adicionados à coleção users.')
    }

    // Garante que o dono/gestor existente permaneça admin (seed tolerante)
    if (temCampo(users, 'papel')) {
      try {
        const gestor = app.findAuthRecordByEmail('_pb_users_auth_', 'gabsilvio@gmail.com')
        if (gestor.getString('papel') !== 'gestor') {
          gestor.set('papel', 'gestor')
          gestor.set('status_aprovacao', 'aprovado')
          gestor.set('nivel_acesso', 'extrato_equipe')
          gestor.set('nome_completo', gestor.getString('name') || 'Gestor Imobiliária')
          gestor.setVerified(true)
          app.save(gestor)
          console.log('[0008] gestor existente promovido a papel=gestor.')
        }
      } catch (_) {
        // gestor ainda não existe — nada a fazer aqui
      }
    }
  },
  (app) => {
    // Down best-effort: remove apenas os campos criados aqui (mantém gestor e dados).
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    for (const campo of [
      'pessoa_id',
      'nome_completo',
      'decidido_por',
      'decidido_em',
      'tipo_pessoa',
      'nivel_acesso',
      'status_aprovacao',
      'papel',
    ]) {
      try {
        users.fields.removeByName(campo)
      } catch (_) {}
    }
    app.save(users)
  },
)
