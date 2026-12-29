import pb from '@/lib/pocketbase/client'

export interface Lancamento {
  id: string
  codigo_imovel: string
  captador_id: string
  data_captacao?: string
  alugou_id?: string
  data_assinatura?: string
  taxa_contrato?: number
  taxa_paga: boolean
  data_pagamento_taxa?: string
  status: 'captado' | 'aguardando_taxa' | 'alugado'
  pagar_captacao_novamente: boolean
  observacoes?: string
  created?: string
  updated?: string
  expand?: {
    captador_id?: { id: string; nome: string; tipo: string }
    alugou_id?: { id: string; nome: string; tipo: string }
  }
}

export interface LancamentoInput {
  codigo_imovel: string
  captador_id: string
  data_captacao?: string
  alugou_id?: string
  data_assinatura?: string
  taxa_contrato?: number
  taxa_paga?: boolean
  data_pagamento_taxa?: string
  observacoes?: string
}

/** Status automático: Captado > Aguardando taxa > Alugado (item 2). */
export function calcularStatus(dados: {
  alugou_id?: string
  data_assinatura?: string
  taxa_paga?: boolean
}): 'captado' | 'aguardando_taxa' | 'alugado' {
  if (dados.alugou_id && dados.data_assinatura && dados.taxa_paga) return 'alugado'
  if (dados.alugou_id && dados.data_assinatura) return 'aguardando_taxa'
  return 'captado'
}

export async function listarLancamentos(filtro?: string): Promise<Lancamento[]> {
  try {
    return await pb.collection('lancamentos').getFullList<Lancamento>({
      sort: '-created',
      filter: filtro,
      expand: 'captador_id,alugou_id',
    })
  } catch (e) {
    console.error('Erro ao listar lançamentos:', e)
    return []
  }
}

/** Comissão só quando contrato assinado E taxa paga (item 3). */
export function comissaoConta(
  l: Pick<Lancamento, 'alugou_id' | 'data_assinatura' | 'taxa_paga'>,
): boolean {
  return !!(l.alugou_id && l.data_assinatura && l.taxa_paga)
}

/** Mês da comissão = data mais recente entre assinatura e pagamento da taxa (item 3). */
export function mesDaComissao(
  l: Pick<Lancamento, 'data_assinatura' | 'data_pagamento_taxa'>,
): string | null {
  const datas = [l.data_assinatura, l.data_pagamento_taxa].filter(Boolean) as string[]
  if (datas.length < 2) return null
  datas.sort()
  return datas[datas.length - 1].slice(0, 7)
}

export async function criarLancamento(input: LancamentoInput): Promise<Lancamento> {
  const status = calcularStatus(input)
  return await pb.collection('lancamentos').create<Lancamento>({
    codigo_imovel: input.codigo_imovel,
    captador_id: input.captador_id,
    data_captacao: input.data_captacao || '',
    alugou_id: input.alugou_id || '',
    data_assinatura: input.data_assinatura || '',
    taxa_contrato: input.taxa_contrato ?? 0,
    taxa_paga: input.taxa_paga ?? false,
    data_pagamento_taxa: input.data_pagamento_taxa || '',
    status,
    pagar_captacao_novamente: false,
    observacoes: input.observacoes || '',
  })
}

export async function atualizarLancamento(
  id: string,
  dados: Partial<LancamentoInput> & { pagar_captacao_novamente?: boolean },
): Promise<Lancamento> {
  const atual = await pb.collection('lancamentos').getOne<Lancamento>(id)
  const mesclado = {
    alugou_id: dados.alugou_id ?? atual.alugou_id,
    data_assinatura: dados.data_assinatura ?? atual.data_assinatura,
    taxa_paga: dados.taxa_paga ?? atual.taxa_paga,
  }
  const status = calcularStatus(mesclado)
  return await pb.collection('lancamentos').update<Lancamento>(id, { ...dados, status })
}

export async function excluirLancamento(id: string): Promise<boolean> {
  return await pb.collection('lancamentos').delete(id)
}

/** Alertas de controle (item 7). */
export function validarLancamento(
  novo: {
    codigo_imovel: string
    captador_id: string
    data_captacao?: string
    data_assinatura?: string
  },
  existentes: Lancamento[],
): string[] {
  const erros: string[] = []
  if (!novo.codigo_imovel.trim()) erros.push('Código do imóvel é obrigatório.')
  if (!novo.captador_id) erros.push('Selecione quem captou o imóvel.')
  if (!novo.data_captacao) erros.push('Data da captação é obrigatória.')
  if (novo.data_captacao && novo.data_assinatura && novo.data_assinatura < novo.data_captacao) {
    erros.push('Data da locação (assinatura) não pode ser anterior à data da captação.')
  }
  const repetido = existentes.some(
    (l) => l.codigo_imovel.trim().toLowerCase() === novo.codigo_imovel.trim().toLowerCase(),
  )
  if (repetido) {
    erros.push(
      'Atenção: já existe lançamento para este imóvel (possível realugamento — o gestor decide se paga captação de novo).',
    )
  }
  return erros
}
