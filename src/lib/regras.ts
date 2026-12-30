/**
 * Etapa 2 — Regras oficiais do sistema de comissões (texto do usuário, obrigatórias):
 *
 * 1. PESSOAS: nome, tipo (Corretor ou Captador CLT), ativo/inativo. Lançamentos usam lista de pessoas cadastradas.
 * 2. LANÇAMENTO (1 por imóvel/contrato): código do imóvel, quem captou, data captação, quem alugou,
 *    data assinatura, taxa, data pagamento taxa. Status: Captado > Aguardando taxa > Alugado.
 * 3. QUANDO CONTA: comissão só com contrato assinado E taxa paga; mês da comissão = data mais recente
 *    entre assinatura e pagamento. Captação sem locação aparece no extrato com R$ 0.
 * 4. CAPTADOR CLT: valor fixo por imóvel dele alugado no mês, faixa vale para todos desde o 1º:
 *    1–10 = R$ 35; 11–15 = R$ 70; 16+ = R$ 100. Não recebe percentual, nem comissão por alugar, nem bônus abril.
 * 5. CORRETOR: percentual da taxa. No mês: 0–14 = 30% captação + 20% locação = 50%;
 *    15–19 = 33%+22% = 55%; 20+ = 36%+24% = 60%. Reserva abril: 5% / 7% / 8% (3+2, 4,2+2,8, 4,8+3,2).
 *    Os percentuais da faixa JÁ SÃO a divisão 60/40 da taxa — não se aplica a divisão de novo.
 *    Faixa conta toda locação FECHADA NO MÊS pelo corretor (própria ou de imóvel do CLT — decisão 1a).
 * 6. EXTRATO MENSAL por pessoa e mês, PDF, rodapé fixo. Tela geral do gestor com total a pagar no mês.
 * 7. CONTROLES: imóvel repetido, campo obrigatório vazio, data locação < captação, imóvel realugado
 *    (gestor decide se paga captação de novo), só gestor lança/edita/fecha, mês fechado é imutável
 *    (correção = AJUSTE com motivo no mês aberto), CONFIGURAÇÃO com faixas/valores/percentuais com
 *    data de início (mudança nova não altera meses anteriores), log de auditoria.
 * 8. PAINEL DO ADMINISTRADOR = o próprio gestor: cadastra/inativa pessoas, edita configuração.
 *
 * Testes obrigatórios (taxa R$ 1.400) — ver README-TESTES-ETAPA2.md.
 */

export type TipoPessoa = 'corretor' | 'captador_clt'
export type Participacao = 'captou_e_alugou' | 'so_alugou' | 'so_captou' | 'nenhuma'

export interface TabelaConfig {
  id: string
  vigenciaInicio: string // YYYY-MM-DD — mudanças novas não alteram meses anteriores
  // Captador CLT (item 4) — faixa vale para TODOS os imóveis do mês desde o primeiro
  clt_faixa1_max: number // 10
  clt_faixa1_valor: number // 35
  clt_faixa2_max: number // 15
  clt_faixa2_valor: number // 70
  clt_faixa3_valor: number // 100 (16 ou mais)
  // Corretor (item 5) — percentuais da taxa
  cor_faixa1_max: number // 14
  cor_faixa2_max: number // 19
  cor_p_cap_mes_1: number // 30
  cor_p_loc_mes_1: number // 20
  cor_p_cap_mes_2: number // 33
  cor_p_loc_mes_2: number // 22
  cor_p_cap_mes_3: number // 36
  cor_p_loc_mes_3: number // 24
  cor_p_cap_abril_1: number // 3
  cor_p_loc_abril_1: number // 2
  cor_p_cap_abril_2: number // 4.2
  cor_p_loc_abril_2: number // 2.8
  cor_p_cap_abril_3: number // 4.8
  cor_p_loc_abril_3: number // 3.2
  // Divisão 60/40 do bolo do corretor entre captação e locação
  // (mantido por compatibilidade de dados; os percentuais das faixas já são a divisão 60/40)
  cor_divisao_captacao: number // 60
}

export const CONFIG_PADRAO: Omit<TabelaConfig, 'id' | 'vigenciaInicio'> = {
  clt_faixa1_max: 10,
  clt_faixa1_valor: 35,
  clt_faixa2_max: 15,
  clt_faixa2_valor: 70,
  clt_faixa3_valor: 100,
  cor_faixa1_max: 14,
  cor_faixa2_max: 19,
  cor_p_cap_mes_1: 30,
  cor_p_loc_mes_1: 20,
  cor_p_cap_mes_2: 33,
  cor_p_loc_mes_2: 22,
  cor_p_cap_mes_3: 36,
  cor_p_loc_mes_3: 24,
  cor_p_cap_abril_1: 3,
  cor_p_loc_abril_1: 2,
  cor_p_cap_abril_2: 4.2,
  cor_p_loc_abril_2: 2.8,
  cor_p_cap_abril_3: 4.8,
  cor_p_loc_abril_3: 3.2,
  cor_divisao_captacao: 60,
}

export interface FaixaCorretorInfo {
  faixa: string
  nome: string
  pCapMes: number
  pLocMes: number
  pCapAbril: number
  pLocAbril: number
  pMes: number
  pAbril: number
}

export function faixaCorretor(qtd: number, cfg: TabelaConfig): FaixaCorretorInfo {
  if (
    qtd >= cfg.cor_faixa1_max + 1 + (cfg.cor_faixa2_max - cfg.cor_faixa1_max) &&
    qtd > cfg.cor_faixa2_max
  ) {
    // 20+ (ou o que estiver configurado acima da faixa 2)
    return {
      faixa: `${cfg.cor_faixa2_max + 1}+`,
      nome: `Faixa 3 (${cfg.cor_faixa2_max + 1}+ locações no mês)`,
      pCapMes: cfg.cor_p_cap_mes_3,
      pLocMes: cfg.cor_p_loc_mes_3,
      pCapAbril: cfg.cor_p_cap_abril_3,
      pLocAbril: cfg.cor_p_loc_abril_3,
      pMes: round2(cfg.cor_p_cap_mes_3 + cfg.cor_p_loc_mes_3),
      pAbril: round2(cfg.cor_p_cap_abril_3 + cfg.cor_p_loc_abril_3),
    }
  }
  if (qtd > cfg.cor_faixa1_max && qtd <= cfg.cor_faixa2_max) {
    return {
      faixa: `${cfg.cor_faixa1_max + 1}-${cfg.cor_faixa2_max}`,
      nome: `Faixa 2 (${cfg.cor_faixa1_max + 1}-${cfg.cor_faixa2_max} locações no mês)`,
      pCapMes: cfg.cor_p_cap_mes_2,
      pLocMes: cfg.cor_p_loc_mes_2,
      pCapAbril: cfg.cor_p_cap_abril_2,
      pLocAbril: cfg.cor_p_loc_abril_2,
      pMes: round2(cfg.cor_p_cap_mes_2 + cfg.cor_p_loc_mes_2),
      pAbril: round2(cfg.cor_p_cap_abril_2 + cfg.cor_p_loc_abril_2),
    }
  }
  return {
    faixa: `0-${cfg.cor_faixa1_max}`,
    nome: `Faixa 1 (0-${cfg.cor_faixa1_max} locações no mês)`,
    pCapMes: cfg.cor_p_cap_mes_1,
    pLocMes: cfg.cor_p_loc_mes_1,
    pCapAbril: cfg.cor_p_cap_abril_1,
    pLocAbril: cfg.cor_p_loc_abril_1,
    pMes: round2(cfg.cor_p_cap_mes_1 + cfg.cor_p_loc_mes_1),
    pAbril: round2(cfg.cor_p_cap_abril_1 + cfg.cor_p_loc_abril_1),
  }
}

export function faixaCaptadorClt(qtd: number, cfg: TabelaConfig) {
  if (qtd <= 0) return { faixa: '-', valorPorImovel: 0, nome: 'Sem imóveis alugados' }
  if (qtd <= cfg.clt_faixa1_max)
    return {
      faixa: `1-${cfg.clt_faixa1_max}`,
      valorPorImovel: cfg.clt_faixa1_valor,
      nome: `Faixa 1 (1-${cfg.clt_faixa1_max} imóveis)`,
    }
  if (qtd <= cfg.clt_faixa2_max)
    return {
      faixa: `${cfg.clt_faixa1_max + 1}-${cfg.clt_faixa2_max}`,
      valorPorImovel: cfg.clt_faixa2_valor,
      nome: `Faixa 2 (${cfg.clt_faixa1_max + 1}-${cfg.clt_faixa2_max} imóveis)`,
    }
  return {
    faixa: `${cfg.clt_faixa2_max + 1}+`,
    valorPorImovel: cfg.clt_faixa3_valor,
    nome: `Faixa 3 (${cfg.clt_faixa2_max + 1}+ imóveis)`,
  }
}

export function round2(v: number): number {
  return Math.round((Number(v) || 0) * 100) / 100
}

/** Mês da comissão = data mais recente entre assinatura do contrato e pagamento da taxa (item 3). */
export function mesDaComissao(dataAssinatura?: string, dataPagamentoTaxa?: string): string | null {
  const datas = [dataAssinatura, dataPagamentoTaxa].filter(Boolean) as string[]
  if (datas.length < 2) return null
  datas.sort()
  return datas[datas.length - 1].slice(0, 7) // YYYY-MM
}

export interface LinhaCalculoCorretor {
  lancamentoId: string
  codigoImovel: string
  taxa: number
  participacao: Participacao
  conta: boolean // assinado + pago
  mes: string | null
  pCapMes: number
  pLocMes: number
  comissaoCaptacao: number
  comissaoLocacao: number
  comissaoMes: number
  reservaAbril: number
}

/**
 * Extrato de um CAPTADOR CLT em um mês. Faixa vale para todos os imóveis desde o 1º.
 * Imediatismo dos testes obrigatórios: 10→350, 11→770, 15→1050, 16→1600, 18→1800.
 */
export function calcularExtratoClt(
  lancamentosDoMes: LinhaLancamentoClt[],
  cfg: TabelaConfig,
): {
  totalCaptado: number
  totalAlugado: number
  qtdAlugada: number
  faixa: { faixa: string; valorPorImovel: number; nome: string }
  valorPorImovel: number
  totalReceber: number
  linhas: {
    lancamentoId: string
    codigo: string
    dataCaptacao: string
    quemAlugou: string
    dataContou: string
    valor: number
  }[]
} {
  const captados = lancamentosDoMes
  const alugados = lancamentosDoMes.filter((l) => l.conta)
  const faixaInfo = faixaCaptadorClt(alugados.length, cfg)
  const linhas = lancamentosDoMes.map((l) => ({
    lancamentoId: l.id,
    codigo: l.codigoImovel,
    dataCaptacao: l.dataCaptacao,
    quemAlugou: l.quemAlugouNome,
    dataContou: l.dataAssinatura || l.dataPagamentoTaxa || '',
    valor: l.conta ? faixaInfo.valorPorImovel : 0,
  }))
  return {
    totalCaptado: captados.length,
    totalAlugado: alugados.length,
    qtdAlugada: alugados.length,
    faixa: faixaInfo,
    valorPorImovel: faixaInfo.valorPorImovel,
    totalReceber: round2(alugados.length * faixaInfo.valorPorImovel),
    linhas,
  }
}

export interface LinhaLancamentoClt {
  id: string
  codigoImovel: string
  dataCaptacao: string
  quemAlugouNome: string
  dataAssinatura?: string
  dataPagamentoTaxa?: string
  conta: boolean
}

export interface LinhaLancamentoCorretor {
  id: string
  codigoImovel: string
  taxa: number
  captou: boolean
  alugou: boolean
  conta: boolean // assinado + taxa paga (item 3)
  dataAssinatura?: string
  dataPagamentoTaxa?: string
}

/**
 * Extrato de um CORRETOR em um mês (item 5). A faixa usa o TOTAL de locações FECHADAS NO MÊS
 * por ele (próprias + imóveis captados pelo CLT — decisão 1a). Cada lançamento só entra quando
 * assinado E pago; o mês da comissão é o mais recente entre as duas datas.
 * Imóvel do CLT: corretor recebe só a parte de locação.
 * A captou e B alugou: A usa a PRÓPRIA faixa (parte captação) e B a própria (parte locação).
 */
export function calcularExtratoCorretor(
  lancamentosMes: LinhaLancamentoCorretor[],
  cfg: TabelaConfig,
): {
  totalCaptado: number
  totalAlugado: number
  faixa: FaixaCorretorInfo
  linhas: LinhaCalculoCorretor[]
  totalMes: number
  totalReserva: number
} {
  // Faixa: toda locação fechada no mês (assinada + paga) por ele, própria ou de imóvel do CLT
  const fechadasNoMes = lancamentosMes.filter((l) => l.alugou && l.conta)
  const faixaInfo = faixaCorretor(fechadasNoMes.length, cfg)
  // Os percentuais da faixa (ex.: 30% captação + 20% locação) JÁ SÃO a divisão 60/40 da
  // taxa — a divisão NÃO se aplica de novo (igual a montarExtrato em services/extratos.ts).

  const linhas: LinhaCalculoCorretor[] = lancamentosMes.map((l) => {
    const participacao: Participacao =
      l.captou && l.alugou ? 'captou_e_alugou' : l.alugou ? 'so_alugou' : 'so_captou'
    const conta = l.conta
    let pCapMes = 0
    let pLocMes = 0
    let pCapAbril = 0
    let pLocAbril = 0
    if (l.captou) {
      pCapMes = faixaInfo.pCapMes
      pCapAbril = faixaInfo.pCapAbril
    }
    if (l.alugou) {
      pLocMes = faixaInfo.pLocMes
      pLocAbril = faixaInfo.pLocAbril
    }
    const comissaoCaptacao = conta && l.captou ? round2((l.taxa * pCapMes) / 100) : 0
    const comissaoLocacao = conta && l.alugou ? round2((l.taxa * pLocMes) / 100) : 0
    const reservaCaptacao = conta && l.captou ? round2((l.taxa * pCapAbril) / 100) : 0
    const reservaLocacao = conta && l.alugou ? round2((l.taxa * pLocAbril) / 100) : 0
    return {
      lancamentoId: l.id,
      codigoImovel: l.codigoImovel,
      taxa: l.taxa,
      participacao,
      conta,
      mes: mesDaComissao(l.dataAssinatura, l.dataPagamentoTaxa),
      comissaoCaptacao,
      comissaoLocacao,
      comissaoMes: round2(comissaoCaptacao + comissaoLocacao),
      pCapMes: l.captou ? round2(pCapMes) : 0,
      pLocMes: l.alugou ? round2(pLocMes) : 0,
      reservaAbril: round2(reservaCaptacao + reservaLocacao),
    }
  })

  return {
    totalCaptado: lancamentosMes.filter((l) => l.captou).length,
    totalAlugado: fechadasNoMes.length,
    faixa: faixaInfo,
    linhas,
    totalMes: round2(linhas.reduce((a, l) => a + l.comissaoMes, 0)),
    totalReserva: round2(linhas.reduce((a, l) => a + l.reservaAbril, 0)),
  }
}

export function formatarMoeda(valor: number | undefined | null): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number(valor) || 0,
  )
}

export function formatarDataBR(dataIso?: string): string {
  if (!dataIso) return '-'
  const p = dataIso.split('T')[0].split('-')
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : dataIso
}

export function formatarMesReferencia(mes: string): string {
  if (!mes || !mes.includes('-')) return mes
  const [ano, m] = mes.split('-')
  const nomes = [
    '',
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ]
  return `${nomes[parseInt(m, 10)] || m} de ${ano}`
}
