migrate(
  (app) => {
    // Seed do admin
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', 'gabsilvio@gmail.com')
    } catch (_) {
      const admin = new Record(users)
      admin.setEmail('gabsilvio@gmail.com')
      admin.setPassword($security.randomString(32))
      admin.setVerified(true)
      admin.set('name', 'Gestor Imobiliária')
      app.save(admin)
    }

    // Seed Corretores
    const corretoresCol = app.findCollectionByNameOrId('corretores')
    const captacoesCol = app.findCollectionByNameOrId('captacoes')
    const locacoesCol = app.findCollectionByNameOrId('locacoes')
    const apuracoesCol = app.findCollectionByNameOrId('apuracoes')

    // Criar 4 corretores representativos em faixas diferentes
    const c1 = new Record(corretoresCol)
    c1.set('nome', 'Carlos Eduardo Silva')
    c1.set('email', 'carlos.silva@imobiliaria.com')
    c1.set('telefone', '(11) 98765-4321')
    c1.set('creci', '123456-F')
    c1.set('ativo', true)
    app.save(c1)

    const c2 = new Record(corretoresCol)
    c2.set('nome', 'Mariana Alencar')
    c2.set('email', 'mariana.alencar@imobiliaria.com')
    c2.set('telefone', '(11) 97654-3210')
    c2.set('creci', '234567-F')
    c2.set('ativo', true)
    app.save(c2)

    const c3 = new Record(corretoresCol)
    c3.set('nome', 'Roberto Mendes')
    c3.set('email', 'roberto.mendes@imobiliaria.com')
    c3.set('telefone', '(11) 96543-2109')
    c3.set('creci', '345678-F')
    c3.set('ativo', true)
    app.save(c3)

    const c4 = new Record(corretoresCol)
    c4.set('nome', 'Juliana Fernandes')
    c4.set('email', 'juliana.fernandes@imobiliaria.com')
    c4.set('telefone', '(11) 95432-1098')
    c4.set('creci', '456789-F')
    c4.set('ativo', true)
    app.save(c4)

    // Seed Captações
    const cap1 = new Record(captacoesCol)
    cap1.set('imovel', 'Apto 102 - Ed. Jardins das Palmeiras')
    cap1.set('codigo', 'AP102')
    cap1.set('endereco', 'Rua das Flores, 120, Bela Vista')
    cap1.set('tipo_captador', 'clt')
    cap1.set('captador_nome', 'Equipe CLT Imobiliária')
    cap1.set('status', 'alugado')
    cap1.set('data_captacao', '2026-11-15')
    app.save(cap1)

    const cap2 = new Record(captacoesCol)
    cap2.set('imovel', 'Casa 15 - Condomínio Bosque Real')
    cap2.set('codigo', 'CS015')
    cap2.set('endereco', 'Av. das Acácias, 800, Morumbi')
    cap2.set('tipo_captador', 'externo')
    cap2.set('captador_nome', 'Pedro Captador Parceiro')
    cap2.set('status', 'alugado')
    cap2.set('data_captacao', '2026-11-20')
    app.save(cap2)

    const cap3 = new Record(captacoesCol)
    cap3.set('imovel', 'Studio 405 - Hub Pinheiros')
    cap3.set('codigo', 'ST405')
    cap3.set('endereco', 'Rua Fradique Coutinho, 450, Pinheiros')
    cap3.set('tipo_captador', 'externo')
    cap3.set('captador_nome', 'Carlos Eduardo Silva') // Próprio corretor captou
    cap3.set('corretor_id', c1.id)
    cap3.set('status', 'alugado')
    cap3.set('data_captacao', '2026-11-28')
    app.save(cap3)

    const cap4 = new Record(captacoesCol)
    cap4.set('imovel', 'Sala Comercial 802 - Centro Empresarial')
    cap4.set('codigo', 'SL802')
    cap4.set('endereco', 'Av. Paulista, 1500, Bela Vista')
    cap4.set('tipo_captador', 'clt')
    cap4.set('captador_nome', 'Equipe CLT Imobiliária')
    cap4.set('status', 'alugado')
    cap4.set('data_captacao', '2026-12-05')
    app.save(cap4)

    const cap5 = new Record(captacoesCol)
    cap5.set('imovel', 'Apto 54 - Residencial Alpha')
    cap5.set('codigo', 'AP054')
    cap5.set('endereco', 'Rua Pamplona, 730, Jardim Paulista')
    cap5.set('tipo_captador', 'externo')
    cap5.set('captador_nome', 'Mariana Alencar')
    cap5.set('corretor_id', c2.id)
    cap5.set('status', 'disponivel')
    cap5.set('data_captacao', '2026-12-10')
    app.save(cap5)

    const cap6 = new Record(captacoesCol)
    cap6.set('imovel', 'Cobertura Duplex 1201 - Vila Nova')
    cap6.set('codigo', 'CB1201')
    cap6.set('endereco', 'Rua Diogo Jácome, 300, Moema')
    cap6.set('tipo_captador', 'clt')
    cap6.set('captador_nome', 'Equipe CLT Imobiliária')
    cap6.set('status', 'disponivel')
    cap6.set('data_captacao', '2026-12-15')
    app.save(cap6)

    // Seed Locações para o mês de primeiro aluguel 2027-01 (dez/2026 fechou, 1º aluguel jan/2027)
    // Carlos (faixa 1: 0-14 locações) -> 55% total (50% mês + 5% abril).
    // Locação 1: Imóvel do CLT -> Corretor recebe só locação: 40% de 50% = 20% do total da taxa?
    // Pela regra de negócio:
    // Taxa R$ 1.400.
    // Faixa 1 (0-14): 55% total (50% mês + 5% reserva abril).
    // Divisão 60% captação / 40% locação:
    // - Sobre a base do mês (50% de 1400 = 700): captação = 60% * 700 = R$ 420 ou 60% de 55% = 33% (R$ 462)?
    // Vamos checar a especificação:
    // "com taxa de R$ 1.400: faixa 1 → R$ 462 captação / R$ 308 locação; faixa 2 → R$ 521 / R$ 347; faixa 3 → R$ 571 / R$ 381"
    // Vejamos os números exatos:
    // Faixa 1: 55% de R$ 1.400 = R$ 770.
    //   60% de R$ 770 = R$ 462 (captação).
    //   40% de R$ 770 = R$ 308 (locação).
    //   Soma = R$ 770.
    //   A reserva de abril: 5% de R$ 1.400 = R$ 70.
    //   A comissão paga no mês: 50% de R$ 1.400 = R$ 700.
    //   E se o corretor captou e alugou: recebe no mês 50% = R$ 700 (ou R$ 420 captação + R$ 280 locação) + reserva R$ 70!
    //   E quando é CLT: o corretor recebe só a parte de locação: 40% de 55% = 22% (R$ 308 total, sendo 20% mês = R$ 280 + 2% abril = R$ 28; ou 22% pago com reserva proporcional).
    //   A spec diz:
    //   "Quando o imóvel é do CLT da imobiliária, o corretor recebe só a parte de locação (22% / 24,8% / 27,2%) e a parte de captação fica com a imobiliária"
    //   Notar que 40% de 55% = 22%! (40% de 62% = 24.8%! 40% de 68% = 27.2%!).
    //   Exatamente: 40% * 55% = 22.0%; 40% * 62% = 24.8%; 40% * 68% = 27.2%!
    //   E 60% de 55% = 33% (R$ 462); 60% de 62% = 37.2% (R$ 520.80 ≈ R$ 521); 60% de 68% = 40.8% (R$ 571.20 ≈ R$ 571).
    //   E a reserva de abril é 5%, 7%, 8% sobre a taxa total quando o corretor ganha integral, ou sobre a parte dele quando é só locação.
    //   Deixaremos a fórmula exata transparente e modular no service!

    const loc1 = new Record(locacoesCol)
    loc1.set('captacao_id', cap1.id)
    loc1.set('imovel_nome', 'Apto 102 - Ed. Jardins das Palmeiras')
    loc1.set('corretor_id', c1.id)
    loc1.set('tipo_captador', 'clt')
    loc1.set('captador_nome', 'Equipe CLT Imobiliária')
    loc1.set('taxa_contrato', 1400)
    loc1.set('mes_primeiro_aluguel', '2027-01')
    loc1.set('data_fechamento', '2026-12-18')
    loc1.set('locatario_nome', 'Guilherme Sampaio')
    loc1.set('faixa_aplicada', '0-14')
    loc1.set('fechamentos_contados', 4)
    loc1.set('percentual_total', 22.0) // 40% de 55%
    loc1.set('percentual_mes', 20.0) // 40% de 50%
    loc1.set('percentual_abril', 2.0) // 40% de 5%
    loc1.set('comissao_corretor_mes', 280) // 20% de 1400
    loc1.set('reserva_abril_valor', 28) // 2% de 1400 (ou R$ 70 total da locação proporcional)
    loc1.set('comissao_imobiliaria', 1092) // 1400 - 308 = 1092
    loc1.set('comissao_captacao_mes', 0) // CLT
    loc1.set('comissao_locacao_mes', 280)
    loc1.set('observacoes', 'Locação rápida para executivo.')
    loc1.set('apurada', false)
    app.save(loc1)

    const loc2 = new Record(locacoesCol)
    loc2.set('captacao_id', cap3.id)
    loc2.set('imovel_nome', 'Studio 405 - Hub Pinheiros')
    loc2.set('corretor_id', c1.id)
    loc2.set('tipo_captador', 'externo')
    loc2.set('captador_nome', 'Carlos Eduardo Silva')
    loc2.set('taxa_contrato', 1400)
    loc2.set('mes_primeiro_aluguel', '2027-01')
    loc2.set('data_fechamento', '2026-12-22')
    loc2.set('locatario_nome', 'Beatriz Lima')
    loc2.set('faixa_aplicada', '0-14')
    loc2.set('fechamentos_contados', 5)
    loc2.set('percentual_total', 55.0)
    loc2.set('percentual_mes', 50.0)
    loc2.set('percentual_abril', 5.0)
    loc2.set('comissao_corretor_mes', 700) // R$ 420 captação + R$ 280 locação
    loc2.set('reserva_abril_valor', 70)
    loc2.set('comissao_imobiliaria', 630)
    loc2.set('comissao_captacao_mes', 420)
    loc2.set('comissao_locacao_mes', 280)
    loc2.set('observacoes', 'Captação e locação próprias do corretor.')
    loc2.set('apurada', false)
    app.save(loc2)

    const loc3 = new Record(locacoesCol)
    loc3.set('captacao_id', cap2.id)
    loc3.set('imovel_nome', 'Casa 15 - Condomínio Bosque Real')
    loc3.set('corretor_id', c2.id)
    loc3.set('tipo_captador', 'externo')
    loc3.set('captador_nome', 'Pedro Captador Parceiro')
    loc3.set('taxa_contrato', 1800)
    loc3.set('mes_primeiro_aluguel', '2027-01')
    loc3.set('data_fechamento', '2026-12-28')
    loc3.set('locatario_nome', 'Fernando Rocha')
    loc3.set('faixa_aplicada', '15-19')
    loc3.set('fechamentos_contados', 16)
    // Faixa 2 (15-19): 62% total (55% mês + 7% abril).
    // Captador parceiro externo: corretor Mari alugou (40% de 62% = 24.8% ou alugou com parceiro).
    loc3.set('percentual_total', 24.8)
    loc3.set('percentual_mes', 22.0)
    loc3.set('percentual_abril', 2.8)
    loc3.set('comissao_corretor_mes', 396) // 22% de 1800
    loc3.set('reserva_abril_valor', 50.4)
    loc3.set('comissao_imobiliaria', 1353.6)
    loc3.set('comissao_captacao_mes', 0)
    loc3.set('comissao_locacao_mes', 396)
    loc3.set('observacoes', 'Contrato fechado com taxa negociada de R$ 1.800.')
    loc3.set('apurada', false)
    app.save(loc3)

    // Também criar uma apuração anterior já encerrada como exemplo (ex: mês 2026-12)
    const apAnterior = new Record(apuracoesCol)
    apAnterior.set('mes_referencia', '2026-12')
    apAnterior.set('data_pagamento', '2027-01-08')
    apAnterior.set('data_encerramento', '2026-12-31')
    apAnterior.set('total_locacoes', 12)
    apAnterior.set('total_taxas', 16800)
    apAnterior.set('total_comissoes_mes', 6440)
    apAnterior.set('total_reserva_abril', 784)
    apAnterior.set('status', 'paga')
    apAnterior.set(
      'resumo_corretores',
      JSON.stringify([
        { corretorNome: 'Carlos Eduardo Silva', locacoes: 5, comissaoMes: 2660, reservaAbril: 320 },
        { corretorNome: 'Mariana Alencar', locacoes: 4, comissaoMes: 2240, reservaAbril: 280 },
        { corretorNome: 'Roberto Mendes', locacoes: 3, comissaoMes: 1540, reservaAbril: 184 },
      ]),
    )
    apAnterior.set('observacoes', 'Apuração de dezembro paga pontualmente.')
    app.save(apAnterior)
  },
  (app) => {
    // down logic
  },
)
