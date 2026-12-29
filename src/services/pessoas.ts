import pb from '@/lib/pocketbase/client'

export interface Pessoa {
  id: string
  nome: string
  tipo: 'corretor' | 'captador_clt'
  ativo: boolean
  telefone?: string
  email?: string
  creci?: string
  observacoes?: string
  created?: string
  updated?: string
}

export async function listarPessoas(filtro?: string): Promise<Pessoa[]> {
  try {
    return await pb.collection('pessoas').getFullList<Pessoa>({
      sort: 'nome',
      filter: filtro,
    })
  } catch (e) {
    console.error('Erro ao listar pessoas:', e)
    return []
  }
}

export async function criarPessoa(dados: Partial<Pessoa>): Promise<Pessoa> {
  return await pb.collection('pessoas').create<Pessoa>({
    nome: dados.nome,
    tipo: dados.tipo,
    ativo: dados.ativo ?? true,
    telefone: dados.telefone || '',
    email: dados.email || '',
    creci: dados.creci || '',
    observacoes: dados.observacoes || '',
  })
}

export async function atualizarPessoa(id: string, dados: Partial<Pessoa>): Promise<Pessoa> {
  return await pb.collection('pessoas').update<Pessoa>(id, dados)
}

export async function excluirPessoa(id: string): Promise<boolean> {
  return await pb.collection('pessoas').delete(id)
}

export async function obterPessoa(id: string): Promise<Pessoa | null> {
  try {
    return await pb.collection('pessoas').getOne<Pessoa>(id)
  } catch {
    return null
  }
}
