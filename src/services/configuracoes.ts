import pb from '@/lib/pocketbase/client'

export interface Configuracao {
  id: string
  tabela: {
    divisao_captacao: number
    divisao_locacao: number
    faixas_corretor: {
      min: number
      max: number | null
      pct_captacao_mes: number
      pct_locacao_mes: number
      pct_captacao_abril: number
      pct_locacao_abril: number
    }[]
    faixas_captador: { min: number; max: number | null; valor_por_imovel: number }[]
  }
  data_inicio: string // YYYY-MM — vigência; mudança nova não altera meses anteriores
  ativo: boolean
  observacoes?: string
  created?: string
  updated?: string
}

export const CONFIGURACAO_PADRAO: Configuracao['tabela'] = {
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

function parseJSON(valor: unknown, fallback: Configuracao['tabela']): Configuracao['tabela'] {
  if (!valor) return fallback
  if (typeof valor === 'string') {
    try {
      return JSON.parse(valor) as Configuracao['tabela']
    } catch {
      return fallback
    }
  }
  return valor as Configuracao['tabela']
}

export async function listarConfiguracoes(): Promise<Configuracao[]> {
  try {
    const lista = await pb.collection('configuracoes').getFullList<Configuracao>({
      sort: '-data_inicio',
    })
    return lista.map((c) => ({ ...c, tabela: parseJSON(c.tabela, CONFIGURACAO_PADRAO) }))
  } catch (e) {
    console.error('Erro ao listar configurações:', e)
    return []
  }
}

/** Tabela vigente para um mês de referência (YYYY-MM): a mais recente com data_inicio <= mês. */
export async function obterConfiguracaoDoMes(mes: string): Promise<Configuracao> {
  const lista = await listarConfiguracoes()
  const vigentes = lista.filter((c) => c.ativo && (!mes || c.data_inicio <= mes))
  if (vigentes.length > 0) return vigentes[0]
  const qualquer = lista.find((c) => c.ativo)
  if (qualquer) return qualquer
  return { id: 'padrao', tabela: CONFIGURACAO_PADRAO, data_inicio: '2000-01', ativo: true }
}

export async function criarConfiguracao(dados: Partial<Configuracao>): Promise<Configuracao> {
  return await pb.collection('configuracoes').create<Configuracao>({
    tabela: JSON.stringify(dados.tabela ?? CONFIGURACAO_PADRAO),
    data_inicio: dados.data_inicio,
    ativo: dados.ativo ?? true,
    observacoes: dados.observacoes || '',
  })
}

export async function desativarConfiguracao(id: string): Promise<void> {
  await pb.collection('configuracoes').update(id, { ativo: false })
}

export async function excluirConfiguracao(id: string): Promise<boolean> {
  return await pb.collection('configuracoes').delete(id)
}
