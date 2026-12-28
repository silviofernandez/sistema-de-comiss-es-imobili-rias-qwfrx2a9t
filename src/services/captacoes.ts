import pb from '@/lib/pocketbase/client'

export interface Captacao {
  id: string
  imovel: string
  codigo?: string
  endereco?: string
  tipo_captador: 'externo' | 'clt'
  captador_nome?: string
  corretor_id?: string
  status: 'disponivel' | 'alugado' | 'inativo'
  data_captacao?: string
  observacoes?: string
  created?: string
  updated?: string
  expand?: {
    corretor_id?: {
      id: string
      nome: string
    }
  }
}

export async function listarCaptacoes(filtro?: string): Promise<Captacao[]> {
  try {
    return await pb.collection('captacoes').getFullList<Captacao>({
      sort: '-created',
      filter: filtro,
      expand: 'corretor_id',
    })
  } catch (error) {
    console.error('Erro ao listar captações:', error)
    return []
  }
}

export async function criarCaptacao(data: Partial<Captacao>): Promise<Captacao> {
  return await pb.collection('captacoes').create<Captacao>(data)
}

export async function atualizarCaptacao(id: string, data: Partial<Captacao>): Promise<Captacao> {
  return await pb.collection('captacoes').update<Captacao>(id, data)
}

export async function excluirCaptacao(id: string): Promise<boolean> {
  return await pb.collection('captacoes').delete(id)
}
