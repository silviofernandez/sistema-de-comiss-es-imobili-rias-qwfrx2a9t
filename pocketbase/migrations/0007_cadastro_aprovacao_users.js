/**
 * Cadastro com aprovação do admin + níveis de acesso.
 *
 * Complementa a migração 0006 (que não conseguiu gravar os campos na coleção
 * users). IDEMPOTENTE: só adiciona o que ainda não existe e não altera dados
 * de aplicação (corretores, captações, locações, meses fechados, logs).
 */
migrate(
  (app) => {
    function temCampo(col, nome) {
      try {
        col.fields.getByName(nome)
        return true
      } catch (_) {
        return false
      }
    }

    function garanteValor(col, nome, novoValor) {
      const f = col.fields.getByName(nome)
      if (!f || (f.values && f.values.indexOf(novoValor) !== -1)) return false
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
      // o próprio usuário só edita dados básicos; papel/status/nível são do admin.
      users.updateRule =
        "(papel = 'gestor') || (id = @request.auth.id && @request.body.papel:isset = false && @request.body.status_aprovacao:isset = false && @request.body.nivel_acesso:isset = false && @request.body.pessoa_id:isset = false)"
      users.deleteRule = "@request.auth.id != '' && papel = 'gestor'"
      app.save(users)
    }

    // Garante que o dono/gestor existente permaneça admin (seed tolerante)
    try {
      const gestor = app.findAuthRecordByEmail('_pb_users_auth_', 'gabsilvio@gmail.com')
      if (gestor.getString('papel') !== 'gestor') {
        gestor.set('papel', 'gestor')
        gestor.set('status_aprovacao', 'aprovado')
        gestor.set('nivel_acesso', 'extrato_equipe')
        gestor.set('nome_completo', gestor.getString('name') || 'Gestor Imobiliária')
        gestor.setVerified(true)
        app.save(gestor)
      }
    } catch (_) {
      // gestor ainda não existe — nada a fazer aqui
    }

    console.log('[0007] users prontos para cadastro com aprovação + níveis de acesso.')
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
