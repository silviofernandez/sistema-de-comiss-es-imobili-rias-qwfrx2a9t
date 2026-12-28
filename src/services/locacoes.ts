import pb from '@/lib/pocketbase/client'
import { calcularComissao, ResultadoComissao } from '@/lib/comissoes'

export interface Locacao {
  id: string
  captacao_id?: string
  imovel_nome: string
  corretor_id: string
  tipo_captador: 'externo' | 'clt'
  captador_nome?: string
  taxa_contrato: number
  mes_primeiro_aluguel: string // YYYY-MM
  data_fechamento?: string // YYYY-MM-DD
  locatario_nome?: string
  faixa_aplicada?: string
  fechamentos_contados?: number
  percentual_total?: number
  percentual_mes?: number
  percentual_abril?: number
  comissao_corretor_mes?: number
  reserva_abril_valor?: number
  comissao_imobiliaria?: number
  comissao_captacao_mes?: number
  comissao_locacao_mes?: number
  observacoes?: string
  apurada?: boolean
  created?: string
  updated?: string
  expand?: {
    corretor_id?: {
      id: string
      nome: string
    }
    captacao_id?: {
      id: string
      imovel: string
      codigo?: string
    }
  }
}

export async function listarLocacoes(filtro?: string): Promise<Locacao[]> {
  try {
    return await pb.collection('locacoes').getFullList<Locacao>({
      sort: '-data_fechamento,-created',
      filter: filtro,
      expand: 'corretor_id,captacao_id',
    })
  } catch (error) {
    console.error('Erro ao listar locações:', error)
    return []
  }
}

export async function contarLocacoesDoCorretor(corretorId: string): Promise<number> {
  try {
    const list = await pb.collection('locacoes').getFullList({
      filter: `corretor_id = "${corretorId}"`,
      fields: 'id',
    })
    return list.length
  } catch (error) {
    console.error('Erro ao contar locações do corretor:', error)
    return 0
  }
}

export interface FechamentoRapidoInput {
  captacao_id?: string
  imovel_nome: string
  corretor_id: string
  tipo_captador: 'externo' | 'clt'
  captador_nome?: string
  corretor_e_captador?: boolean
  taxa_contrato: number
  mes_primeiro_aluguel: string
  data_fechamento?: string
  locatario_nome?: string
  observacoes?: string
}

export async function criarFechamentoRapido(
  input: FechamentoRapidoInput,
): Promise<{ locacao: Locacao; calculo: ResultadoComissao }> {
  // 1. Obter quantas locações o corretor já fechou para definir a faixa
  const fechamentosAnteriores = await contarLocacoesDoCorretor(input.corretor_id)
  const totalFechamentosApos = fechamentosAnteriores + 1

  // 2. Calcular comissão exata pela regra
  const calculo = calcularComissao({
    taxaContrato: input.taxa_contrato,
    totalFechamentos: totalFechamentosApos,
    tipoCaptador: input.tipo_captador,
    corretorEOCaptador: !!input.corretor_e_captador,
  })

  // 3. Salvar registro da locação
  const locacaoData: Partial<Locacao> = {
    captacao_id: input.captacao_id || undefined,
    imovel_nome: input.imovel_nome,
    corretor_id: input.corretor_id,
    tipo_captador: input.tipo_captador,
    captador_nome:
      input.captador_nome || (input.tipo_captador === 'clt' ? 'Equipe CLT Imobiliária' : ''),
    taxa_contrato: input.taxa_contrato,
    mes_primeiro_aluguel: input.mes_primeiro_aluguel,
    data_fechamento: input.data_fechamento || new Date().toISOString().split('T')[0],
    locatario_nome: input.locatario_nome || '',
    faixa_aplicada: calculo.faixa,
    fechamentos_contados: totalFechamentosApos,
    percentual_total: calculo.percentualTotalCorretor,
    percentual_mes: calculo.percentualMesCorretor,
    percentual_abril: calculo.percentualAbrilCorretor,
    comissao_corretor_mes: calculo.comissaoCorretorMes,
    reserva_abril_valor: calculo.reservaAbrilValor,
    comissao_imobiliaria: calculo.comissaoImobiliaria,
    comissao_captacao_mes: input.corretor_e_captador ? calculo.valorCaptacaoReferencia : 0,
    comissao_locacao_mes: calculo.comissaoCorretorMes,
    observacoes: input.observacoes || '',
    apurada: false,
  }

  const locacao = await pb.collection('locacoes').create<Locacao>(locacaoData)

  // 4. Se veio de uma captação vinculada, marcar a captação como "alugado"
  if (input.captacao_id) {
    try {
      await pb.collection('captacoes').update(input.captacao_id, {
        status: 'alugado',
      })
    } catch (err) {
      console.warn('Não foi possível atualizar status da captação:', err)
    }
  }

  return { locacao, calculo }
}

export async function excluirLocacao(id: string): Promise<boolean> {
  return await pb.collection('locacoes').delete(id)
}
