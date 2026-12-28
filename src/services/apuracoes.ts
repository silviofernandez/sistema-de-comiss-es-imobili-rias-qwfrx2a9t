import pb from '@/lib/pocketbase/client'
import { calcularQuintoDiaUtil } from '@/lib/comissoes'
import { Locacao } from './locacoes'

export interface ResumoCorretorApura {
  corretorId: string
  corretorNome: string
  locacoesCount: number
  totalTaxas: number
  comissaoMes: number
  reservaAbril: number
}

export interface Apuracao {
  id: string
  mes_referencia: string // YYYY-MM
  data_pagamento: string // YYYY-MM-DD
  data_encerramento: string
  total_locacoes: number
  total_taxas: number
  total_comissoes_mes: number
  total_reserva_abril: number
  status: 'agendada' | 'paga'
  resumo_corretores?: ResumoCorretorApura[]
  observacoes?: string
  created?: string
  updated?: string
}

export async function listarApuracoes(): Promise<Apuracao[]> {
  try {
    const list = await pb.collection('apuracoes').getFullList<Apuracao>({
      sort: '-mes_referencia',
    })
    return list.map((item) => {
      let resumoParsed: ResumoCorretorApura[] = []
      if (typeof item.resumo_corretores === 'string') {
        try {
          resumoParsed = JSON.parse(item.resumo_corretores)
        } catch {
          /* intentionally ignored */
        }
      } else if (Array.isArray(item.resumo_corretores)) {
        resumoParsed = item.resumo_corretores
      }
      return {
        ...item,
        resumo_corretores: resumoParsed,
      }
    })
  } catch (error) {
    console.error('Erro ao listar apurações:', error)
    return []
  }
}

export async function obterApuracaoDoMes(mesReferencia: string): Promise<Apuracao | null> {
  try {
    return await pb
      .collection('apuracoes')
      .getFirstListItem<Apuracao>(`mes_referencia = "${mesReferencia}"`)
  } catch (_) {
    return null
  }
}

export async function encerrarMesApura(
  mesReferencia: string,
  observacoes?: string,
): Promise<Apuracao> {
  // 1. Buscar todas as locações do mês de referência
  const locacoes = await pb.collection('locacoes').getFullList<Locacao>({
    filter: `mes_primeiro_aluguel = "${mesReferencia}"`,
    expand: 'corretor_id',
  })

  if (locacoes.length === 0) {
    throw new Error(`Nenhuma locação encontrada com mês do primeiro aluguel em ${mesReferencia}.`)
  }

  // 2. Calcular totais e agrupar por corretor
  let totalTaxas = 0
  let totalComissoesMes = 0
  let totalReservaAbril = 0

  const mapaCorretores = new Map<string, ResumoCorretorApura>()

  for (const loc of locacoes) {
    const taxa = Number(loc.taxa_contrato) || 0
    const comMes = Number(loc.comissao_corretor_mes) || 0
    const resAbril = Number(loc.reserva_abril_valor) || 0

    totalTaxas += taxa
    totalComissoesMes += comMes
    totalReservaAbril += resAbril

    const cId = loc.corretor_id
    const cNome = loc.expand?.corretor_id?.nome || 'Corretor'

    if (!mapaCorretores.has(cId)) {
      mapaCorretores.set(cId, {
        corretorId: cId,
        corretorNome: cNome,
        locacoesCount: 0,
        totalTaxas: 0,
        comissaoMes: 0,
        reservaAbril: 0,
      })
    }

    const res = mapaCorretores.get(cId)!
    res.locacoesCount += 1
    res.totalTaxas += taxa
    res.comissaoMes += comMes
    res.reservaAbril += resAbril
  }

  const resumoArray = Array.from(mapaCorretores.values()).map((r) => ({
    ...r,
    comissaoMes: Number(r.comissaoMes.toFixed(2)),
    reservaAbril: Number(r.reservaAbril.toFixed(2)),
    totalTaxas: Number(r.totalTaxas.toFixed(2)),
  }))

  // 3. Calcular data do 5º dia útil do mês seguinte
  const dataPagamento = calcularQuintoDiaUtil(mesReferencia)
  const dataEncerramento = new Date().toISOString().split('T')[0]

  // 4. Verificar se já existe apuração anterior para atualizar ou criar
  const existente = await obterApuracaoDoMes(mesReferencia)

  const apuracaoPayload = {
    mes_referencia: mesReferencia,
    data_pagamento: dataPagamento,
    data_encerramento: dataEncerramento,
    total_locacoes: locacoes.length,
    total_taxas: Number(totalTaxas.toFixed(2)),
    total_comissoes_mes: Number(totalComissoesMes.toFixed(2)),
    total_reserva_abril: Number(totalReservaAbril.toFixed(2)),
    status: 'agendada' as const,
    resumo_corretores: resumoArray,
    observacoes: observacoes || '',
  }

  let apuracao: Apuracao
  if (existente) {
    apuracao = await pb.collection('apuracoes').update<Apuracao>(existente.id, apuracaoPayload)
  } else {
    apuracao = await pb.collection('apuracoes').create<Apuracao>(apuracaoPayload)
  }

  // 5. Marcar locações desse mês como apurada = true
  for (const loc of locacoes) {
    if (!loc.apurada) {
      try {
        await pb.collection('locacoes').update(loc.id, { apurada: true })
      } catch (err) {
        console.warn('Erro ao atualizar flag de apuração na locação:', err)
      }
    }
  }

  return apuracao
}

export async function marcarApuracaoComoPaga(id: string): Promise<Apuracao> {
  return await pb.collection('apuracoes').update<Apuracao>(id, { status: 'paga' })
}
