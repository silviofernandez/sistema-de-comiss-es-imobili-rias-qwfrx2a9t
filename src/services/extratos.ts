import pb from '@/lib/pocketbase/client'
import { listarLancamentos, Lancamento, comissaoConta, mesDaComissao } from './lancamentos'
import { listarPessoas, Pessoa } from './pessoas'
import { obterConfiguracaoDoMes, Configuracao } from './configuracoes'

export { comissaoConta, mesDaComissao }

export interface LinhaExtrato {
  lancamentoId: string
  codigo: string
  taxa: number
  participacao: string
  dataCaptacao: string
  dataAssinatura: string
  dataContou: string
  quemAlugouNome: string
  valor: number
  valorLocacao: number
  valorReserva: number
  conta: boolean
  pagarCincoVezes: boolean
}

export interface ExtratoPessoa {
  pessoa: Pessoa
  tipo: 'corretor' | 'captador_clt'
  mes: string
  totalCaptado: number
  totalAlugado: number
  faixaNome: string
  faixaDetalhe: string
  valorPorImovel?: number
  percentuais?: string
  linhas: LinhaExtrato[]
  totalReceber: number
  totalReserva: number
  situacao: 'aberto' | 'fechado'
}

export interface MesFechado {
  id: string
  mes_referencia: string
  data_encerramento: string
  resumo?: string
  observacoes?: string
}

export async function listarMesesFechados(): Promise<MesFechado[]> {
  try {
    return await pb.collection('meses_fechados').getFullList<MesFechado>({
      sort: '-mes_referencia',
    })
  } catch (e) {
    console.error('Erro ao listar meses fechados:', e)
    return []
  }
}

export async function fecharMes(mes: string, resumo: unknown): Promise<MesFechado> {
  return await pb.collection('meses_fechados').create<MesFechado>({
    mes_referencia: mes,
    data_encerramento: new Date().toISOString().split('T')[0],
    resumo: JSON.stringify(resumo),
  })
}

export async function reabrirMes(id: string): Promise<void> {
  await pb.collection('meses_fechados').delete(id)
}

export function mesEstaFechado(meses: MesFechado[], mes: string): boolean {
  return meses.some((m) => m.mes_referencia === mes)
}

/**
 * Extrato mensal de uma pessoa (item 6). Captação sem locação aparece com R$ 0.
 * Captador CLT: valor fixo por imóvel alugado (que ele captou). Corretor: os percentuais
 * da faixa (ex.: 30% captação + 20% locação) JÁ SÃO a divisão 60/40 da taxa — não se
 * aplica a divisão de novo. Percentuais vêm da TABELA CONFIGURÁVEL (cfg), nunca hardcoded.
 */
export function montarExtrato(
  pessoa: Pessoa,
  mes: string,
  lancamentos: Lancamento[],
  cfg: Configuracao,
  fechado: boolean,
): ExtratoPessoa {
  // Cada lançamento aparece UMA vez no extrato da pessoa:
  // - se a comissão conta (assinado + taxa paga): no mês da comissão (data mais recente);
  // - senão (captação sem locação / aguardando taxa): aparece com R$ 0 no mês da captação
  //   (ou da assinatura, se houver).
  const doMes = lancamentos.filter((l) => {
    if (l.captador_id !== pessoa.id && l.alugou_id !== pessoa.id) return false
    return mesDeExibicao(l, pessoa) === mes
  })

  const linhas: LinhaExtrato[] = []
  let totalReceber = 0
  let totalReserva = 0
  let totalCaptado = 0
  let totalAlugado = 0

  if (pessoa.tipo === 'captador_clt') {
    const faixaClt = cfg.tabela.faixas_captador
    // Faixa/valor do captador CLT contam SOMENTE imóveis que ele captou e que foram
    // alugados (assinado + taxa paga). Locação que ele apenas fechou não conta para ele.
    const conta = doMes.filter((l) => comissaoConta(l) && l.captador_id === pessoa.id)
    const qtd = conta.length
    const fx =
      faixaClt.find((f) => qtd >= f.min && (f.max === null || qtd <= f.max)) ||
      faixaClt[faixaClt.length - 1]
    const valorPorImovel = qtd > 0 ? fx.valor_por_imovel : 0
    for (const l of doMes) {
      // Captador CLT só recebe por imóveis que ELE captou e que foram alugados
      // (contrato assinado E taxa paga). Locação que ele apenas fechou (imóvel de
      // outra pessoa) não paga nada a ele — nem percentual, nem comissão por alugar.
      const c = comissaoConta(l) && l.captador_id === pessoa.id
      if (l.captador_id === pessoa.id) totalCaptado++
      if (c) totalAlugado++
      const valor = c ? valorPorImovel : 0
      totalReceber += valor
      linhas.push({
        lancamentoId: l.id,
        codigo: l.codigo_imovel,
        taxa: Number(l.taxa_contrato) || 0,
        participacao: 'captador_clt',
        dataCaptacao: l.data_captacao || '',
        dataAssinatura: l.data_assinatura || '',
        dataContou: l.data_assinatura || l.data_pagamento_taxa || '',
        quemAlugouNome: l.expand?.alugou_id?.nome || '—',
        valor,
        valorLocacao: valor,
        valorReserva: 0,
        conta: c,
        pagarCincoVezes: false,
      })
    }
    return {
      pessoa,
      tipo: 'captador_clt',
      mes,
      totalCaptado,
      totalAlugado,
      faixaNome:
        qtd === 0 ? 'Sem imóveis alugados' : `Faixa ${fx.min}${fx.max ? `–${fx.max}` : '+'}`,
      faixaDetalhe: `${fx.valor_por_imovel ? formatarRS(fx.valor_por_imovel) : 'R$ 0'} por imóvel`,
      valorPorImovel,
      linhas,
      totalReceber: Math.round(totalReceber * 100) / 100,
      totalReserva: 0,
      situacao: fechado ? 'fechado' : 'aberto',
    }
  }

  // Corretor. Os percentuais da faixa (ex.: 30% captação + 20% locação) JÁ SÃO a divisão
  // 60/40 da taxa — a divisão NÃO se aplica de novo.
  const fechadasNoMes = doMes.filter((l) => l.alugou_id === pessoa.id && comissaoConta(l))
  const qtdFechadas = fechadasNoMes.length
  const fx =
    cfg.tabela.faixas_corretor.find(
      (f) => qtdFechadas >= f.min && (f.max === null || qtdFechadas <= f.max),
    ) || cfg.tabela.faixas_corretor[0]

  for (const l of doMes) {
    const captou = l.captador_id === pessoa.id
    const alugou = l.alugou_id === pessoa.id && comissaoConta(l)
    if (captou) totalCaptado++
    if (alugou) totalAlugado++
    const mesLanc = mesDaComissao(l)
    const conta = comissaoConta(l) && mesLanc === mes
    // A data que contou = a MAIS RECENTE entre assinatura do contrato e pagamento da taxa
    const dataContou = [l.data_assinatura, l.data_pagamento_taxa].filter(Boolean).sort().pop() || ''
    let comCap = 0
    let comLoc = 0
    let resCap = 0
    let resLoc = 0
    if (conta && captou) {
      comCap = ((Number(l.taxa_contrato) || 0) * fx.pct_captacao_mes) / 100
      resCap = ((Number(l.taxa_contrato) || 0) * fx.pct_captacao_abril) / 100
    }
    if (conta && alugou) {
      comLoc = ((Number(l.taxa_contrato) || 0) * fx.pct_locacao_mes) / 100
      resLoc = ((Number(l.taxa_contrato) || 0) * fx.pct_locacao_abril) / 100
    }
    // Os percentuais da faixa JÁ SÃO a divisão 60/40 da taxa — a divisão NÃO se aplica de novo.
    const valor = Math.round((comCap + comLoc) * 100) / 100
    const reserva = Math.round((resCap + resLoc) * 100) / 100
    totalReceber += valor
    totalReserva += reserva
    const participacao = captou && alugou ? 'Captou e alugou' : alugou ? 'Só alugou' : 'Só captou'
    const realugado = !!(l.pagar_captacao_novamente && captou && conta && alugou)
    linhas.push({
      lancamentoId: l.id,
      codigo: l.codigo_imovel,
      taxa: Number(l.taxa_contrato) || 0,
      participacao,
      dataCaptacao: l.data_captacao || '',
      dataAssinatura: l.data_assinatura || '',
      dataContou, // ISO (AAAA-MM-DD); as telas formatam em dd/mm/aaaa
      quemAlugouNome: l.expand?.alugou_id?.nome || '—',
      valor,
      valorLocacao: Math.round(comLoc * 100) / 100,
      valorReserva: reserva,
      conta: comissaoConta(l),
      pagarCincoVezes: !!(l.pagar_captacao_novamente && captou),
    })
    if (realugado) {
      // Imóvel realugado com pagamento de captação aprovado pelo gestor: soma a captação de novo
      const extra = ((Number(l.taxa_contrato) || 0) * fx.pct_captacao_mes) / 100
      totalReceber += Math.round(extra * 100) / 100
      linhas[linhas.length - 1].valor = Math.round((valor + extra) * 100) / 100
      linhas[linhas.length - 1].participacao = 'Captou e alugou (realugado — captação paga de novo)'
    }
  }

  return {
    pessoa,
    tipo: 'corretor',
    mes,
    totalCaptado,
    totalAlugado,
    faixaNome: `Faixa ${fx.min}${fx.max ? `–${fx.max}` : '+'}`,
    faixaDetalhe: `${fx.pct_captacao_mes}% captação + ${fx.pct_locacao_mes}% locação = ${fx.pct_captacao_mes + fx.pct_locacao_mes}% (abril: ${fx.pct_captacao_abril}% + ${fx.pct_locacao_abril}% = ${fx.pct_captacao_abril + fx.pct_locacao_abril}%)`,
    percentuais: `${fx.pct_captacao_mes}% / ${fx.pct_locacao_mes}%`,
    linhas,
    totalReceber: Math.round(totalReceber * 100) / 100,
    totalReserva: Math.round(totalReserva * 100) / 100,
    situacao: fechado ? 'fechado' : 'aberto',
  }
}

export async function carregarExtratosDoMes(mes: string): Promise<{
  extratos: ExtratoPessoa[]
  cfg: Configuracao
  lancamentos: Lancamento[]
  fechado: boolean
}> {
  const [pessoas, lancamentos, cfg, fechados] = await Promise.all([
    listarPessoas(),
    listarLancamentos(),
    obterConfiguracaoDoMes(mes),
    listarMesesFechados(),
  ])
  const fechado = fechados.some((f) => f.mes_referencia === mes)
  const extratos = pessoas
    .filter((p) => p.ativo)
    .map((p) => montarExtrato(p, mes, lancamentos, cfg, fechado))
    .filter((e) => e.linhas.length > 0)
  return { extratos, cfg, lancamentos, fechado }
}

function formatarRS(v: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)
}

/** Mês em que o lançamento aparece no extrato da pessoa (ver filtro acima). */
function mesDeExibicao(l: Lancamento, pessoa: Pessoa): string | null {
  const envolvida = l.captador_id === pessoa.id || l.alugou_id === pessoa.id
  if (!envolvida) return null
  // Comissão conta (assinado + taxa paga): aparece no mês da comissão, para quem captou e quem alugou.
  if (comissaoConta(l)) return mesDaComissao(l)
  // Ainda não conta: aparece com R$ 0 no mês da captação (ou da assinatura, se houver).
  if (l.data_captacao) return l.data_captacao.slice(0, 7)
  if (l.data_assinatura) return l.data_assinatura.slice(0, 7)
  return null
}
