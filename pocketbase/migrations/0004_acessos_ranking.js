/**
 * Etapa 3 — recuperação de senha, cadastro com aprovação, ranking com meta.
 * IDEMPOTENTE: todos os campos são adicionados somente se ainda não existirem.
 */
migrate(
  (app) => {
    function colecaoExiste(nome) {
      try {
        return !!app.findCollectionByNameOrId(nome)
      } catch (_) {
        return false
      }
    }

    const regras = "@request.auth.id != ''"

    function temCampo(col, nome) {
      try {
        col.fields.getByName(nome)
        return true
      } catch (_) {
        return false
      }
    }

    // 1. users: papel (gestor/aprovado), status de aprovação e nível de acesso escolhido pelo admin
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    let usersModificada = false
    if (!temCampo(users, 'papel')) {
      users.fields.add(
        new TextField({
          name: 'papel',
          values: ['gestor', 'aprovado'],
          maxSelect: 1,
        }),
      )
      usersModificada = true
    }
    if (!temCampo(users, 'status_aprovacao')) {
      users.fields.add(
        new SelectField({
          name: 'status_aprovacao',
          values: ['pendente', 'aprovado', 'recusado'],
          maxSelect: 1,
        }),
      )
      usersModificada = true
    }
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
    if (usersModificada) {
      users.listRule =
        "papel = 'gestor' || (@request.auth.id != '' && status_aprovacao = 'aprovado')"
      users.viewRule = "id = @request.auth.id || papel = 'gestor'"
      users.createRule = ''
      users.updateRule =
        "(papel = 'gestor') || (id = @request.auth.id && status_aprovacao = 'aprovado' && papel = 'aprovado' && @request.body.status_aprovacao:isset = false && @request.body.papel:isset = false && @request.body.nivel_acesso:isset = false)"
      users.deleteRule = "papel = 'gestor'"
      app.save(users)
    }

    // Gestor inicial (seed tolerante)
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', 'gabsilvio@gmail.com')
    } catch (_) {
      const admin = new Record(users)
      admin.setEmail('gabsilvio@gmail.com')
      admin.setPassword($security.randomString(32))
      admin.setVerified(true)
      admin.set('name', 'Gestor Imobiliária')
      admin.set('papel', 'gestor')
      admin.set('status_aprovacao', 'aprovado')
      admin.set('nivel_acesso', 'extrato_equipe')
      app.save(admin)
    }

    // 2. Metas de ranking (uma por mês, definida pelo admin)
    if (!colecaoExiste('metas_ranking')) {
      const metas = new Collection({
        name: 'metas_ranking',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: regras,
        fields: [
          { name: 'mes', type: 'text', required: true }, // YYYY-MM
          { name: 'meta_locacoes', type: 'number', required: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_metas_ranking_mes ON metas_ranking (mes)'],
      })
      app.save(metas)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('metas_ranking')
      if (col) app.delete(col)
    } catch (_) {}
  },
)
