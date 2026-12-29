import pb from '@/lib/pocketbase/client'

export interface LogAuditoria {
  id: string
  entidade: string
  entidade_id?: string
  entidade_nome?: string
  campo?: string
  valor_anterior?: unknown
  valor_novo?: unknown
  alterado_por?: string
  quando: string
  created?: string
}

export async function registrarLog(
  entidade: string,
  entidadeId: string,
  entidadeNome: string,
  campo: string,
  valorAnterior: unknown,
  valorNovo: unknown,
  alteradoPor: string,
): Promise<void> {
  try {
    await pb.collection('logs_auditoria').create({
      entidade,
      entidade_id: entidadeId,
      entidade_nome: entidadeNome,
      campo,
      valor_anterior:
        typeof valorAnterior === 'object'
          ? JSON.stringify(valorAnterior)
          : String(valorAnterior ?? ''),
      valor_novo:
        typeof valorNovo === 'object' ? JSON.stringify(valorNovo) : String(valorNovo ?? ''),
      alterado_por: alteradoPor,
      quando: new Date().toISOString(),
    })
  } catch (e) {
    console.error('Erro ao registrar log de auditoria:', e)
  }
}

export async function listarLogs(filtro?: string): Promise<LogAuditoria[]> {
  try {
    return await pb.collection('logs_auditoria').getFullList<LogAuditoria>({
      sort: '-quando',
      filter: filtro,
    })
  } catch (e) {
    console.error('Erro ao listar logs:', e)
    return []
  }
}
