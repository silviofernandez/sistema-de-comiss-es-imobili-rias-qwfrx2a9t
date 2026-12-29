/**
 * Etapa 2 — coleções novas (pessoas, lancamentos, configuracoes, meses_fechados,
 * ajustes, logs_auditoria). NÃO apaga dados: coleções antigas (corretores,
 * captacoes, locacoes, apuracoes) permanecem intactas.
 *
 * IDEMPOTENTE: a versão anterior falhava com "sql: no rows in result set" porque
 * findCollectionByNameOrId LANÇA quando a coleção não existe — o guard `if (!...)`
 * nunca funcionava. Aqui cada consulta está em try/catch.
 */
migrate(
  (app) => {
    const regras = "@request.auth.id != ''"

    function colecaoExiste(nome) {
      try {
        return !!app.findCollectionByNameOrId(nome)
      } catch (_) {
        return false
      }
    }

    // 1. Pessoas (Corretor ou Captador CLT)
    if (!colecaoExiste('pessoas')) {
      const pessoas = new Collection({
        name: 'pessoas',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: regras,
        fields: [
          { name: 'nome', type: 'text', required: true },
          {
            name: 'tipo',
            type: 'select',
            required: true,
            values: ['corretor', 'captador_clt'],
            maxSelect: 1,
          },
          { name: 'ativo', type: 'bool' },
          { name: 'telefone', type: 'text' },
          { name: 'email', type: 'email' },
          { name: 'creci', type: 'text' },
          { name: 'observacoes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_pessoas_nome ON pessoas (nome)'],
      })
      app.save(pessoas)
    }

    // 2. Lançamentos — um registro por imóvel/contrato
    if (!colecaoExiste('lancamentos')) {
      const pessoasCol = app.findCollectionByNameOrId('pessoas')
      const lancamentos = new Collection({
        name: 'lancamentos',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: regras,
        fields: [
          { name: 'codigo_imovel', type: 'text', required: true },
          {
            name: 'captador_id',
            type: 'relation',
            required: true,
            collectionId: pessoasCol.id,
            maxSelect: 1,
          },
          { name: 'data_captacao', type: 'text' }, // YYYY-MM-DD
          { name: 'alugou_id', type: 'relation', collectionId: pessoasCol.id, maxSelect: 1 },
          { name: 'data_assinatura', type: 'text' }, // YYYY-MM-DD
          { name: 'taxa_contrato', type: 'number', min: 0 },
          { name: 'taxa_paga', type: 'bool' },
          { name: 'data_pagamento_taxa', type: 'text' }, // YYYY-MM-DD
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['captado', 'aguardando_taxa', 'alugado'],
            maxSelect: 1,
          },
          // imóvel realugado: gestor decide se paga captação de novo
          { name: 'pagar_captacao_novamente', type: 'bool' },
          { name: 'observacoes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_lancamentos_codigo ON lancamentos (codigo_imovel)',
          'CREATE INDEX idx_lancamentos_captador ON lancamentos (captador_id)',
          'CREATE INDEX idx_lancamentos_alugou ON lancamentos (alugou_id)',
          'CREATE INDEX idx_lancamentos_status ON lancamentos (status)',
        ],
      })
      app.save(lancamentos)
    }

    // 3. Configurações versionadas (faixas, valores, percentuais, data de início)
    if (!colecaoExiste('configuracoes')) {
      const configuracoes = new Collection({
        name: 'configuracoes',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: regras,
        fields: [
          { name: 'tabela', type: 'json', required: true },
          { name: 'data_inicio', type: 'text', required: true }, // YYYY-MM (vigência)
          { name: 'ativo', type: 'bool' },
          { name: 'observacoes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_configuracoes_inicio ON configuracoes (data_inicio)'],
      })
      app.save(configuracoes)
    }

    // 4. Meses fechados (só o gestor fecha; mês fechado não muda)
    if (!colecaoExiste('meses_fechados')) {
      const mesesFechados = new Collection({
        name: 'meses_fechados',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: regras,
        fields: [
          { name: 'mes_referencia', type: 'text', required: true }, // YYYY-MM
          { name: 'data_encerramento', type: 'text', required: true }, // YYYY-MM-DD
          { name: 'resumo', type: 'json' },
          { name: 'observacoes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_meses_fechados_mes ON meses_fechados (mes_referencia)'],
      })
      app.save(mesesFechados)
    }

    // 5. Ajustes — correção de mês fechado entra como ajuste no mês aberto
    if (!colecaoExiste('ajustes')) {
      const lancamentosCol = app.findCollectionByNameOrId('lancamentos')
      const ajustes = new Collection({
        name: 'ajustes',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: regras,
        fields: [
          {
            name: 'lancamento_id',
            type: 'relation',
            collectionId: lancamentosCol.id,
            maxSelect: 1,
          },
          { name: 'mes_aberto', type: 'text', required: true }, // YYYY-MM onde o ajuste conta
          { name: 'motivo', type: 'text', required: true },
          { name: 'dados', type: 'json' }, // valores do ajuste
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_ajustes_lancamento ON ajustes (lancamento_id)'],
      })
      app.save(ajustes)
    }

    // 6. Log de auditoria — quem alterou, quando e o valor anterior
    if (!colecaoExiste('logs_auditoria')) {
      const logs = new Collection({
        name: 'logs_auditoria',
        type: 'base',
        listRule: regras,
        viewRule: regras,
        createRule: regras,
        updateRule: regras,
        deleteRule: regras,
        fields: [
          { name: 'entidade', type: 'text', required: true },
          { name: 'entidade_id', type: 'text' },
          { name: 'entidade_nome', type: 'text' },
          { name: 'campo', type: 'text' },
          { name: 'valor_anterior', type: 'json' },
          { name: 'valor_novo', type: 'json' },
          { name: 'alterado_por', type: 'text' },
          { name: 'quando', type: 'text', required: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_logs_entidade ON logs_auditoria (entidade, entidade_id)'],
      })
      app.save(logs)
    }

    // 7. Seed da tabela de comissões inicial — tolerante a dados já existentes
    if (app.countRecords('configuracoes') === 0) {
      try {
        const tabela = {
          divisao_captacao: 60,
          divisao_locacao: 40,
          faixas_corretor: [
            {
              min: 0,
              max: 14,
              pct_captacao_mes: 30,
              pct_locacao_mes: 20,
              pct_captacao_abril: 3,
              pct_locacao_abril: 2,
            },
            {
              min: 15,
              max: 19,
              pct_captacao_mes: 33,
              pct_locacao_mes: 22,
              pct_captacao_abril: 4.2,
              pct_locacao_abril: 2.8,
            },
            {
              min: 20,
              max: null,
              pct_captacao_mes: 36,
              pct_locacao_mes: 24,
              pct_captacao_abril: 4.8,
              pct_locacao_abril: 3.2,
            },
          ],
          faixas_captador: [
            { min: 1, max: 10, valor_por_imovel: 35 },
            { min: 11, max: 15, valor_por_imovel: 70 },
            { min: 16, max: null, valor_por_imovel: 100 },
          ],
        }
        const configsCol = app.findCollectionByNameOrId('configuracoes')
        const cfg = new Record(configsCol)
        cfg.set('tabela', JSON.stringify(tabela))
        cfg.set('data_inicio', '2000-01')
        cfg.set('ativo', true)
        cfg.set('observacoes', 'Tabela inicial criada pela migração da Etapa 2.')
        app.save(cfg)
      } catch (e) {
        console.warn('Seed da configuração inicial pulado:', e)
      }
    }

    // 8. Importa corretores já cadastrados como pessoas (tipo corretor) — só se pessoas vazio
    if (app.countRecords('pessoas') === 0 && colecaoExiste('corretores')) {
      try {
        const pessoasCol = app.findCollectionByNameOrId('pessoas')
        const antigos = app.findRecordsByFilter('corretores', '', '-created', 500, 0)
        for (const c of antigos) {
          const p = new Record(pessoasCol)
          p.set('nome', c.get('nome') || 'Sem nome')
          p.set('tipo', 'corretor')
          p.set('ativo', c.get('ativo') !== false)
          p.set('telefone', c.get('telefone') || '')
          p.set('email', c.get('email') || '')
          p.set('creci', c.get('creci') || '')
          p.set('observacoes', c.get('observacoes') || '')
          app.save(p)
        }
      } catch (e) {
        console.warn('Importação de corretores antigos pulada:', e)
      }
    }
  },
  (app) => {
    // Reverso: remove apenas o que esta migração criou (se ainda existir)
    for (const nome of [
      'logs_auditoria',
      'ajustes',
      'meses_fechados',
      'configuracoes',
      'lancamentos',
      'pessoas',
    ]) {
      try {
        const col = app.findCollectionByNameOrId(nome)
        if (col) app.delete(col)
      } catch (_) {
        // já removida
      }
    }
  },
)
