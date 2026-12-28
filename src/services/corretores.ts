import pb from '@/lib/pocketbase/client'

export interface Corretor {
  id: string
  nome: string
  email?: string
  telefone?: string
  creci?: string
  ativo?: boolean
  observacoes?: string
  created?: string
  updated?: string
}

export async function listarCorretores(): Promise<Corretor[]> {
  try {
    return await pb.collection('corretores').getFullList<Corretor>({
      sort: 'nome',
    })
  } catch (error) {
    console.error('Erro ao listar corretores:', error)
    return []
  }
}

export async function obterCorretorPorId(id: string): Promise<Corretor | null> {
  try {
    return await pb.collection('corretores').getOne<Corretor>(id)
  } catch (error) {
    console.error('Erro ao buscar corretor:', error)
    return null
  }
}

export async function criarCorretor(data: Partial<Corretor>): Promise<Corretor> {
  return await pb.collection('corretores').create<Corretor>({
    ativo: true,
    ...data,
  })
}

export async function atualizarCorretor(id: string, data: Partial<Corretor>): Promise<Corretor> {
  return await pb.collection('corretores').update<Corretor>(id, data)
}

export async function excluirCorretor(id: string): Promise<boolean> {
  return await pb.collection('corretores').delete(id)
}
