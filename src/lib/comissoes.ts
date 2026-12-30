/**
 * Utilitários de cálculo de comissões imobiliárias.
 *
 * Fonte única de verdade: a TABELA CONFIGURÁVEL do Admin (coleção `configuracoes`,
 * faixas_corretor / faixas_captador / divisão 60/40). Nenhuma faixa fica hardcoded aqui:
 * quando nenhuma tabela é passada, usa-se a CONFIGURACAO_PADRAO (que espelha a tabela
 * padrão do Admin). Mudar o percentual no Admin muda o cálculo.
 *
 * Regras do negócio:
 * 1. Contagem de fechamentos do corretor: conta TODA locação fechada por ele
 *    (a que ele captou e alugou E a de imóveis captados pelo captador CLT).
 * 2. Os percentuais de cada faixa (ex.: 30% captação + 20% locação = 50% no mês, 5% reserva)
 *    JÁ SÃO a divisão 60/40 da taxa — a divisão NUNCA se aplica de novo.
 * 3. Imóvel do Captador CLT (ou captador externo diferente de quem alugou): o corretor que
 *    fechou recebe SOMENTE a parte de locação da faixa (ex.: 20% na 1ª faixa).
 * 4. Captador CLT: valor fixo por imóvel alugado no mês (faixas_captador), sem percentual
 *    nem bônus de abril.
 */

import { CONFIGURACAO_PADRAO, Configuracao } from '@/services/configuracoes'

export type TabelaComissoes = Configuracao['tabela']

export interface FaixaInfo {
  faixa: string
  nome: string
  percentualTotal: number // mês + abril
  percentualMes: number // captação + locação no mês
  percentualAbril: number // reserva de abril
  percentualCaptacaoTotal: number // parte de captação (mês + abril)
  percentualLocacaoTotal: number // parte de locação (mês + abril)
}

function round2(v: number): number {
  return Math.round((Number(v) || 0) * 100) / 100
}

/** Linha bruta da faixa do corretor na tabela configurável. */
function faixaRow(totalFechamentos: number, tabela: TabelaComissoes) {
  const faixas = tabela.faixas_corretor
  return (
    faixas.find(
      (f) => totalFechamentos >= f.min && (f.max === null || totalFechamentos <= f.max),
    ) || faixas[faixas.length - 1]
  )
}

/** Faixa do corretor a partir da TABELA CONFIGURÁVEL (nunca de constantes hardcoded). */
export function obterFaixaCorretor(
  totalFechamentos: number,
  tabela: TabelaComissoes = CONFIGURACAO_PADRAO,
): FaixaInfo {
  const fx = faixaRow(totalFechamentos, tabela)
  const rotulo = `${fx.min}${fx.max === null ? '+' : `-${fx.max}`}`
  return {
    faixa: rotulo,
    nome: `Faixa (${rotulo} locações)`,
    percentualTotal: round2(
      fx.pct_captacao_mes + fx.pct_locacao_mes + fx.pct_captacao_abril + fx.pct_locacao_abril,
    ),
    percentualMes: round2(fx.pct_captacao_mes + fx.pct_locacao_mes),
    percentualAbril: round2(fx.pct_captacao_abril + fx.pct_locacao_abril),
    percentualCaptacaoTotal: round2(fx.pct_captacao_mes + fx.pct_captacao_abril),
    percentualLocacaoTotal: round2(fx.pct_locacao_mes + fx.pct_locacao_abril),
  }
}

export interface CalculoComissaoParams {
  taxaContrato: number
  totalFechamentos: number // total acumulado antes ou incluindo
  tipoCaptador: 'clt' | 'externo'
  corretorEOCaptador: boolean // se o corretor que alugou é quem também captou
  /** Tabela vigente (Admin). Opcional: cai na CONFIGURACAO_PADRAO. */
  tabela?: TabelaComissoes
}

export interface ResultadoComissao {
  faixa: string
  faixaNome: string
  taxaContrato: number
  ehClt: boolean
  corretorEOCaptador: boolean

  // Percentuais aplicados ao corretor
  percentualTotalCorretor: number
  percentualMesCorretor: number
  percentualAbrilCorretor: number

  // Valores financeiros do corretor
  comissaoCorretorMes: number // o que recebe no mês do fechamento
  reservaAbrilValor: number // guardado para pagamento em abril
  comissaoCorretorTotal: number // mes + reserva

  // Decomposição 60/40 de referência
  valorCaptacaoReferencia: number
  valorLocacaoReferencia: number

  // Imobiliária
  comissaoImobiliaria: number // taxa - total pago/reservado ao corretor
}

export function calcularComissao({
  taxaContrato,
  totalFechamentos,
  tipoCaptador,
  corretorEOCaptador,
  tabela = CONFIGURACAO_PADRAO,
}: CalculoComissaoParams): ResultadoComissao {
  const taxa = Math.max(0, Number(taxaContrato) || 0)
  const fx = faixaRow(totalFechamentos, tabela)
  const info = obterFaixaCorretor(totalFechamentos, tabela)

  const ehClt = tipoCaptador === 'clt'

  // Imóvel do CLT (ou captador externo que não o corretor que alugou): o corretor que fechou
  // a locação recebe SOMENTE a parte de locação da faixa (ex.: 20% na 1ª). Se ele mesmo
  // captou e alugou, recebe a faixa inteira (parte captação + parte locação).
  const recebeApenasLocacao = ehClt || !corretorEOCaptador

  const percentualMesCorretor = recebeApenasLocacao
    ? fx.pct_locacao_mes
    : round2(fx.pct_captacao_mes + fx.pct_locacao_mes)
  const percentualAbrilCorretor = recebeApenasLocacao
    ? fx.pct_locacao_abril
    : round2(fx.pct_captacao_abril + fx.pct_locacao_abril)
  const percentualTotalCorretor = round2(percentualMesCorretor + percentualAbrilCorretor)

  const comissaoCorretorMes = round2((taxa * percentualMesCorretor) / 100)
  const reservaAbrilValor = round2((taxa * percentualAbrilCorretor) / 100)
  const comissaoCorretorTotal = round2(comissaoCorretorMes + reservaAbrilValor)

  // Valores de referência da faixa cheia para a taxa (60% captação / 40% locação)
  const valorCaptacaoReferencia = round2((taxa * info.percentualCaptacaoTotal) / 100)
  const valorLocacaoReferencia = round2((taxa * info.percentualLocacaoTotal) / 100)

  const comissaoImobiliaria = round2(taxa - comissaoCorretorTotal)

  return {
    faixa: info.faixa,
    faixaNome: info.nome,
    taxaContrato: taxa,
    ehClt,
    corretorEOCaptador,
    percentualTotalCorretor,
    percentualMesCorretor,
    percentualAbrilCorretor,
    comissaoCorretorMes,
    reservaAbrilValor,
    comissaoCorretorTotal,
    valorCaptacaoReferencia,
    valorLocacaoReferencia,
    comissaoImobiliaria,
  }
}

/**
 * Calcula a data do 5º dia útil do mês seguinte ao mês de referência YYYY-MM
 * Ex: mês de referência 2027-01 -> mês seguinte é 2027-02.
 * Considera dias úteis de Segunda a Sexta-feira, desconsiderando fins de semana e feriados nacionais comuns (01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 25/12).
 */
export function calcularQuintoDiaUtil(mesReferencia: string): string {
  if (!mesReferencia || !mesReferencia.includes('-')) {
    const hoje = new Date()
    return hoje.toISOString().split('T')[0]
  }

  const [anoStr, mesStr] = mesReferencia.split('-')
  let ano = parseInt(anoStr, 10)
  let mes = parseInt(mesStr, 10) // 1-12

  // Mês seguinte
  mes += 1
  if (mes > 12) {
    mes = 1
    ano += 1
  }

  // Feriados fixos nacionais simples (MM-DD)
  const feriadosFixos = [
    '01-01', // Confraternização
    '04-21', // Tiradentes
    '05-01', // Trabalho
    '09-07', // Independência
    '10-12', // Aparecida
    '11-02', // Finados
    '11-15', // Proclamação da República
    '12-25', // Natal
  ]

  let diasUteisContados = 0
  let dia = 1

  while (diasUteisContados < 5 && dia <= 31) {
    const data = new Date(ano, mes - 1, dia)
    if (data.getMonth() !== mes - 1) break // extrapolou o mês

    const diaSemana = data.getDay() // 0 = Domingo, 6 = Sábado
    const mm = String(mes).padStart(2, '0')
    const dd = String(dia).padStart(2, '0')
    const chave = `${mm}-${dd}`

    const ehFimDeSemana = diaSemana === 0 || diaSemana === 6
    const ehFeriado = feriadosFixos.includes(chave)

    if (!ehFimDeSemana && !ehFeriado) {
      diasUteisContados++
      if (diasUteisContados === 5) {
        return `${ano}-${mm}-${dd}`
      }
    }
    dia++
  }

  // Fallback caso algo falhe
  return `${ano}-${String(mes).padStart(2, '0')}-08`
}

export function formatarMoeda(valor: number | undefined | null): string {
  const v = Number(valor) || 0
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(v)
}

export function formatarMesReferencia(mesReferencia: string): string {
  if (!mesReferencia || !mesReferencia.includes('-')) return mesReferencia
  const [ano, mes] = mesReferencia.split('-')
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
  const nomeMes = nomes[parseInt(mes, 10)] || mes
  return `${nomeMes} de ${ano}`
}

export function formatarDataBR(dataIso: string): string {
  if (!dataIso) return '-'
  const partes = dataIso.split('T')[0].split('-')
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`
  }
  return dataIso
}
