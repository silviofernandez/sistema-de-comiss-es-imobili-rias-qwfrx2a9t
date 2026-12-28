/**
 * Utilitários de cálculo de comissões imobiliárias
 *
 * Regras do negócio:
 * 1. Contagem de fechamentos do corretor:
 *    Conta TODA locação fechada pelo corretor (a que ele captou e alugou E a de imóveis captados pelo CLT).
 * 2. Faixas:
 *    - Faixa 1: 0 a 14 locações -> 55% total (50% no mês + 5% reserva abril)
 *    - Faixa 2: 15 a 19 locações -> 62% total (55% no mês + 7% reserva abril)
 *    - Faixa 3: 20 ou mais locações -> 68% total (60% no mês + 8% reserva abril)
 * 3. Divisão entre captação (60%) e locação (40%):
 *    - Quando a captação é do corretor (ou captador parceiro externo onde o corretor alugou e captou):
 *      O corretor recebe os 100% da sua comissão (60% captação + 40% locação).
 *      Na taxa padrão de R$ 1.400:
 *      Faixa 1 (55% total = R$ 770): R$ 462 captação (60%) + R$ 308 locação (40%).
 *        No mês recebe 50% = R$ 700 (R$ 420 captação + R$ 280 locação) e reserva abril 5% = R$ 70.
 *      Faixa 2 (62% total = R$ 868): R$ 520,80 captação + R$ 347,20 locação.
 *        No mês recebe 55% = R$ 770 e reserva abril 7% = R$ 98.
 *      Faixa 3 (68% total = R$ 952): R$ 571,20 captação + R$ 380,80 locação.
 *        No mês recebe 60% = R$ 840 e reserva abril 8% = R$ 112.
 *    - Quando a captação é do CLT da imobiliária (ou parceiro externo que não o corretor que alugou):
 *      O corretor que fechou a locação recebe SOMENTE a parte de locação: 40% da faixa.
 *      Faixa 1: 40% de 55% = 22% (20% no mês + 2% reserva de abril).
 *        Na taxa de R$ 1.400: R$ 280 no mês + R$ 28 reserva abril = R$ 308 total (exatamente os R$ 308 de locação!).
 *      Faixa 2: 40% de 62% = 24.8% (22% no mês + 2.8% reserva de abril).
 *        Na taxa de R$ 1.400: R$ 308 no mês + R$ 39,20 reserva abril = R$ 347,20 total.
 *      Faixa 3: 40% de 68% = 27.2% (24% no mês + 3.2% reserva de abril).
 *        Na taxa de R$ 1.400: R$ 336 no mês + R$ 44,80 reserva abril = R$ 380,80 total.
 *      A parte de captação fica retida com a imobiliária.
 */

export interface FaixaInfo {
  faixa: '0-14' | '15-19' | '20+'
  nome: string
  percentualTotal: number // 55, 62 ou 68
  percentualMes: number // 50, 55 ou 60
  percentualAbril: number // 5, 7 ou 8
  percentualCaptacaoTotal: number // 60% do percentualTotal (33%, 37.2%, 40.8%)
  percentualLocacaoTotal: number // 40% do percentualTotal (22%, 24.8%, 27.2%)
}

export function obterFaixaCorretor(totalFechamentos: number): FaixaInfo {
  if (totalFechamentos >= 20) {
    return {
      faixa: '20+',
      nome: 'Faixa 3 (20+ locações)',
      percentualTotal: 68,
      percentualMes: 60,
      percentualAbril: 8,
      percentualCaptacaoTotal: 40.8, // 68 * 0.6
      percentualLocacaoTotal: 27.2, // 68 * 0.4
    }
  }
  if (totalFechamentos >= 15) {
    return {
      faixa: '15-19',
      nome: 'Faixa 2 (15-19 locações)',
      percentualTotal: 62,
      percentualMes: 55,
      percentualAbril: 7,
      percentualCaptacaoTotal: 37.2, // 62 * 0.6
      percentualLocacaoTotal: 24.8, // 62 * 0.4
    }
  }
  return {
    faixa: '0-14',
    nome: 'Faixa 1 (0-14 locações)',
    percentualTotal: 55,
    percentualMes: 50,
    percentualAbril: 5,
    percentualCaptacaoTotal: 33.0, // 55 * 0.6
    percentualLocacaoTotal: 22.0, // 55 * 0.4
  }
}

export interface CalculoComissaoParams {
  taxaContrato: number
  totalFechamentos: number // total acumulado antes ou incluindo
  tipoCaptador: 'clt' | 'externo'
  corretorEOCaptador: boolean // se o corretor que alugou é quem também captou
}

export interface ResultadoComissao {
  faixa: '0-14' | '15-19' | '20+'
  faixaNome: string
  taxaContrato: number
  ehClt: boolean
  corretorEOCaptador: boolean

  // Percentuais aplicados ao corretor
  percentualTotalCorretor: number // ex: 55% se captou+alugou, ou 22% se só alugou (CLT)
  percentualMesCorretor: number // ex: 50% ou 20%
  percentualAbrilCorretor: number // ex: 5% ou 2%

  // Valores financeiros do corretor
  comissaoCorretorMes: number // o que recebe no mês do fechamento
  reservaAbrilValor: number // guardado para pagamento em abril
  comissaoCorretorTotal: number // mes + reserva

  // Decomposição 60/40 de referência
  valorCaptacaoReferencia: number // 60% do bolo total da faixa
  valorLocacaoReferencia: number // 40% do bolo total da faixa

  // Imobiliária
  comissaoImobiliaria: number // taxa - total pago/reservado ao corretor
}

export function calcularComissao({
  taxaContrato,
  totalFechamentos,
  tipoCaptador,
  corretorEOCaptador,
}: CalculoComissaoParams): ResultadoComissao {
  const taxa = Math.max(0, Number(taxaContrato) || 0)
  const faixaInfo = obterFaixaCorretor(totalFechamentos)

  const ehClt = tipoCaptador === 'clt'

  // Se o imóvel é do CLT ou se captador externo foi outra pessoa e o corretor apenas alugou:
  // O corretor que fechou a locação recebe SOMENTE a parte de locação (40% da sua faixa).
  // Se o corretor que alugou foi quem captou (corretorEOCaptador = true e tipoCaptador = 'externo'), ele ganha 100% da faixa (60% captação + 40% locação).
  const recebeApenasLocacao = ehClt || !corretorEOCaptador

  let percentualTotalCorretor: number
  let percentualMesCorretor: number
  let percentualAbrilCorretor: number

  if (recebeApenasLocacao) {
    // 40% da comissão total da faixa
    percentualTotalCorretor = Number((faixaInfo.percentualTotal * 0.4).toFixed(2)) // 22.0, 24.8, 27.2
    percentualMesCorretor = Number((faixaInfo.percentualMes * 0.4).toFixed(2)) // 20.0, 22.0, 24.0
    percentualAbrilCorretor = Number((faixaInfo.percentualAbril * 0.4).toFixed(2)) // 2.0, 2.8, 3.2
  } else {
    // Ganha 100% da faixa (60% captação + 40% locação)
    percentualTotalCorretor = faixaInfo.percentualTotal // 55, 62, 68
    percentualMesCorretor = faixaInfo.percentualMes // 50, 55, 60
    percentualAbrilCorretor = faixaInfo.percentualAbril // 5, 7, 8
  }

  const comissaoCorretorMes = Number(((taxa * percentualMesCorretor) / 100).toFixed(2))
  const reservaAbrilValor = Number(((taxa * percentualAbrilCorretor) / 100).toFixed(2))
  const comissaoCorretorTotal = Number((comissaoCorretorMes + reservaAbrilValor).toFixed(2))

  // Valores de referência teóricos da faixa cheia para a taxa
  const valorCaptacaoReferencia = Number(
    ((taxa * faixaInfo.percentualCaptacaoTotal) / 100).toFixed(2),
  )
  const valorLocacaoReferencia = Number(
    ((taxa * faixaInfo.percentualLocacaoTotal) / 100).toFixed(2),
  )

  const comissaoImobiliaria = Number((taxa - comissaoCorretorTotal).toFixed(2))

  return {
    faixa: faixaInfo.faixa,
    faixaNome: faixaInfo.nome,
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
