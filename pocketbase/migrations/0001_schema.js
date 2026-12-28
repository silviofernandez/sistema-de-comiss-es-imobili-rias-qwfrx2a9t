migrate(
  (app) => {
    // 1. Corretores
    const corretores = new Collection({
      name: 'corretores',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'nome', type: 'text', required: true },
        { name: 'email', type: 'email' },
        { name: 'telefone', type: 'text' },
        { name: 'creci', type: 'text' },
        { name: 'ativo', type: 'bool' },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_corretores_nome ON corretores (nome)'],
    })
    app.save(corretores)

    // 2. Captações
    const captacoes = new Collection({
      name: 'captacoes',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'imovel', type: 'text', required: true },
        { name: 'codigo', type: 'text' },
        { name: 'endereco', type: 'text' },
        {
          name: 'tipo_captador',
          type: 'select',
          required: true,
          values: ['externo', 'clt'],
          maxSelect: 1,
        },
        { name: 'captador_nome', type: 'text' },
        { name: 'corretor_id', type: 'relation', collectionId: corretores.id, maxSelect: 1 },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['disponivel', 'alugado', 'inativo'],
          maxSelect: 1,
        },
        { name: 'data_captacao', type: 'text' },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_captacoes_imovel ON captacoes (imovel)',
        'CREATE INDEX idx_captacoes_status ON captacoes (status)',
        'CREATE INDEX idx_captacoes_tipo ON captacoes (tipo_captador)',
      ],
    })
    app.save(captacoes)

    // 3. Locações
    const locacoes = new Collection({
      name: 'locacoes',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'captacao_id', type: 'relation', collectionId: captacoes.id, maxSelect: 1 },
        { name: 'imovel_nome', type: 'text', required: true },
        {
          name: 'corretor_id',
          type: 'relation',
          required: true,
          collectionId: corretores.id,
          maxSelect: 1,
        },
        {
          name: 'tipo_captador',
          type: 'select',
          required: true,
          values: ['externo', 'clt'],
          maxSelect: 1,
        },
        { name: 'captador_nome', type: 'text' },
        { name: 'taxa_contrato', type: 'number', required: false, min: 0 },
        { name: 'mes_primeiro_aluguel', type: 'text', required: true }, // formato YYYY-MM (ex: 2027-01)
        { name: 'data_fechamento', type: 'text' }, // formato YYYY-MM-DD
        { name: 'locatario_nome', type: 'text' },
        { name: 'faixa_aplicada', type: 'text' }, // '0-14', '15-19', '20+'
        { name: 'fechamentos_contados', type: 'number' },
        { name: 'percentual_total', type: 'number' }, // ex: 55, 62, 68
        { name: 'percentual_mes', type: 'number' }, // ex: 50, 55, 60
        { name: 'percentual_abril', type: 'number' }, // ex: 5, 7, 8
        { name: 'comissao_corretor_mes', type: 'number' },
        { name: 'reserva_abril_valor', type: 'number' },
        { name: 'comissao_imobiliaria', type: 'number' },
        { name: 'comissao_captacao_mes', type: 'number' },
        { name: 'comissao_locacao_mes', type: 'number' },
        { name: 'observacoes', type: 'text' },
        { name: 'apurada', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_locacoes_mes ON locacoes (mes_primeiro_aluguel)',
        'CREATE INDEX idx_locacoes_corretor ON locacoes (corretor_id)',
        'CREATE INDEX idx_locacoes_apurada ON locacoes (apurada)',
      ],
    })
    app.save(locacoes)

    // 4. Apurações
    const apuracoes = new Collection({
      name: 'apuracoes',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'mes_referencia', type: 'text', required: true }, // YYYY-MM (mês do 1º aluguel encerrado)
        { name: 'data_pagamento', type: 'text', required: true }, // YYYY-MM-DD (5º dia útil do mês seguinte)
        { name: 'data_encerramento', type: 'text', required: true }, // data de encerramento
        { name: 'total_locacoes', type: 'number', required: true },
        { name: 'total_taxas', type: 'number', required: true },
        { name: 'total_comissoes_mes', type: 'number', required: true },
        { name: 'total_reserva_abril', type: 'number', required: true },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['agendada', 'paga'],
          maxSelect: 1,
        },
        { name: 'resumo_corretores', type: 'json' }, // snapshot dos valores de cada corretor
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_apuracoes_mes ON apuracoes (mes_referencia)'],
    })
    app.save(apuracoes)
  },
  (app) => {
    const apuracoes = app.findCollectionByNameOrId('apuracoes')
    if (apuracoes) app.delete(apuracoes)
    const locacoes = app.findCollectionByNameOrId('locacoes')
    if (locacoes) app.delete(locacoes)
    const captacoes = app.findCollectionByNameOrId('captacoes')
    if (captacoes) app.delete(captacoes)
    const corretores = app.findCollectionByNameOrId('corretores')
    if (corretores) app.delete(corretores)
  },
)
