/**
 * Etapa 3 — Painel de ranking com meta do mês.
 *
 * Cria (se não existir) a coleção metas_ranking: UMA linha por mês (YYYY-MM) com a
 * meta de locações definida pelo gestor. Logados leem; escrever é papel do gestor
 * (as regras validam o papel no SERVIDOR, pelo campo papel da própria coleção users).
 *
 * IDEMPOTENTE: se a coleção já existe (rodada anterior), só garante as regras
 * corretas — não toca em dados.
 */
migrate(
  (app) => {
    const listRule = "@request.auth.id != ''"

    function colecaoExiste(nome) {
      try {
        return !!app.findCollectionByNameOrId(nome)
      } catch (_) {
        return false
      }
    }

    if (!colecaoExiste('metas_ranking')) {
      const metas = new Collection({
        name: 'metas_ranking',
        type: 'base',
        listRule,
        viewRule: listRule,
        createRule:
          "@request.auth.papel = 'gestor' && @request.body.mes != '' && @request.body.meta_locacoes >= 0",
        updateRule:
          "@request.auth.papel = 'gestor' && @request.body.mes:isset = false && @request.body.meta_locacoes >= 0",
        deleteRule: "@request.auth.papel = 'gestor'",
        fields: [
          { name: 'mes', type: 'text', required: true }, // YYYY-MM
          { name: 'meta_locacoes', type: 'number', required: true, onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_metas_ranking_mes ON metas_ranking (mes)'],
      })
      app.save(metas)
    } else {
      // Garante que a coleção preexistente não esteja mais aberta que o necessário
      const col = app.findCollectionByNameOrId('metas_ranking')
      col.listRule = listRule
      col.viewRule = listRule
      col.createRule =
        "@request.auth.papel = 'gestor' && @request.body.mes != '' && @request.body.meta_locacoes >= 0"
      col.updateRule =
        "@request.auth.papel = 'gestor' && @request.body.mes:isset = false && @request.body.meta_locacoes >= 0"
      col.deleteRule = "@request.auth.papel = 'gestor'"
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('metas_ranking')
      if (col) app.delete(col)
    } catch (_) {}
  },
)
