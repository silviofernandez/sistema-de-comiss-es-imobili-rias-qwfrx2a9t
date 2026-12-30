import pb from '@/lib/pocketbase/client'
import { listarLancamentos, Lancamento, comissaoConta, mesDaComissao } from './lancamentos'
import { listarCorretores } from './corretores'

/** Meta do mês (coleção metas_ranking — uma linha por mês YYYY-MM). */
export interface MetaRanking {
  id: string
  mes: string
  meta_locacoes: number
}

export interface ItemRanking {
  colocacao: number
  corretorId: string
  nome: string
  locacoes: number
  bateuMeta: boolean
  progresso: number // 0–1 (capped)
}

function mesAtual(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export async function obterMetaDoMes(mes: string): Promise<MetaRanking | null> {
  try {
    const regs = await pb.collection('metas_ranking').getList<MetaRanking>(1, 1, {
      filter: `mes = "${mes}"`,
    })
    return regs.items[0] ?? null
  } catch (e) {
    console.error('Erro ao buscar meta do mês:', e)
    return null
  }
}

/** Cria ou atualiza a meta do mês (gestor). */
export async function salvarMetaDoMes(mes: string, meta: number): Promise<MetaRanking> {
  const existente = await obterMetaDoMes(mes)
  if (existente) {
    return await pb.collection('metas_ranking').update<MetaRanking>(existente.id, {
      meta_locacoes: meta,
    })
  }
  return await pb.collection('metas_ranking').create<MetaRanking>({
    mes,
    meta_locacoes: meta,
  })
}

/**
 * Ranking de LOCAÇÕES FECHADAS no mês (contrato assinado E taxa paga — mesma regra de
 * "quando conta" dos extratos). Conta toda locação fechada pelo corretor: própria ou de
 * imóvel captado pelo captador CLT. SEM valores — apenas número de locações e colocação.
 */
export async function calcularRanking(mes = mesAtual()): Promise<ItemRanking[]> {
  const [corretores, lancamentos] = await Promise.all([listarCorretores(), listarLancamentos()])

  const fechadosNoMes = (l: Lancamento): boolean => {
    if (!comissaoConta(l)) return false
    return mesDaComissao(l) === mes
  }

  const contagem = new Map<string, number>()
  for (const l of lancamentos) {
    if (!fechadosNoMes(l)) continue
    if (!l.alugou_id) continue
    contagem.set(l.alugou_id, (contagem.get(l.alugou_id) || 0) + 1)
  }

  const itens: ItemRanking[] = corretores
    .filter((c) => c.ativo)
    .map((c) => {
      const locacoes = contagem.get(c.id) || 0
      return {
        colocacao: 0,
        corretorId: c.id,
        nome: c.nome,
        locacoes,
        bateuMeta: false,
        progresso: 0,
      }
    })
    .sort((a, b) => b.locacoes - a.locacoes || a.nome.localeCompare(b.nome, 'pt-BR'))

  // Colocação com empates (mesma colocação para quem tem o mesmo número de locações)
  let colocacaoAtual = 0
  let locacoesAnteriores = -1
  itens.forEach((it, i) => {
    if (it.locacoes !== locacoesAnteriores) {
      colocacaoAtual = i + 1
      locacoesAnteriores = it.locacoes
    }
    it.colocacao = colocacaoAtual
  })

  return itens
}

/** Aplica a meta ao ranking (bateuMeta e progresso). */
export function aplicarMeta(itens: ItemRanking[], meta: number | null): ItemRanking[] {
  if (!meta || meta <= 0) return itens.map((it) => ({ ...it, bateuMeta: false, progresso: 0 }))
  return itens.map((it) => ({
    ...it,
    bateuMeta: it.locacoes >= meta,
    progresso: Math.min(1, it.locacoes / meta),
  }))
}
