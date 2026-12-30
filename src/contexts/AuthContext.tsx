import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type StatusAprovacao = 'pendente' | 'aprovado' | 'recusado' | 'inativo'
export type NivelAcesso = 'extrato_proprio' | 'extrato_equipe'
export type PapelUsuario = 'gestor' | 'aprovado'

export interface UsuarioApp {
  id: string
  email: string
  nome: string
  papel: PapelUsuario
  status: StatusAprovacao
  nivel: NivelAcesso | ''
  tipoPessoa: 'corretor' | 'captador_clt' | ''
  pessoaId: string
}

interface ResultadoAuth {
  success: boolean
  error?: string
}

interface AuthContexto {
  user: UsuarioApp | null
  ehGestor: boolean
  carregando: boolean
  login: (email: string, senha: string) => Promise<ResultadoAuth>
  cadastrar: (
    nome: string,
    email: string,
    senha: string,
    tipoPessoa: 'corretor' | 'captador_clt',
  ) => Promise<ResultadoAuth>
  logout: () => void
  confirmPasswordReset: (token: string, senha: string) => Promise<ResultadoAuth>
  atualizarUsuario: () => Promise<void>
}

const AuthContext = createContext<AuthContexto | undefined>(undefined)

function paraUsuarioApp(reg: RecordModel): UsuarioApp {
  return {
    id: reg.id,
    email: reg.email ?? '',
    nome: reg.nome_completo || reg.name || reg.email || '',
    papel: (reg.papel as PapelUsuario) || 'aprovado',
    status: (reg.status_aprovacao as StatusAprovacao) || 'aprovado',
    nivel: (reg.nivel_acesso as NivelAcesso) || '',
    tipoPessoa: (reg.tipo_pessoa as 'corretor' | 'captador_clt') || '',
    pessoaId: reg.pessoa_id || '',
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UsuarioApp | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    function sincroniza() {
      const reg = pb.authStore.record
      setUser(reg && reg.id ? paraUsuarioApp(reg) : null)
      setCarregando(false)
    }
    sincroniza()
    const desinscreve = pb.authStore.onChange(sincroniza)
    return () => desinscreve()
  }, [])

  const valor = useMemo<AuthContexto>(
    () => ({
      user,
      ehGestor: user?.papel === 'gestor',
      carregando,
      async login(email, senha) {
        try {
          await pb.collection('users').authWithPassword(email, senha)
        } catch (err) {
          const status = (err as { status?: number }).status
          const error =
            status === 400
              ? 'E-mail ou senha incorretos. Confira os dados ou use "Esqueci minha senha".'
              : 'Não foi possível entrar agora. Tente novamente em instantes.'
          return { success: false, error }
        }
        const reg = pb.authStore.record
        if (!reg || !reg.id) {
          pb.authStore.clear()
          return { success: false, error: 'Não foi possível abrir sua sessão. Tente novamente.' }
        }
        const status = (reg.status_aprovacao as StatusAprovacao) || 'aprovado'
        if (status === 'pendente' || status === 'recusado' || status === 'inativo') {
          pb.authStore.clear()
          const msgs: Record<string, string> = {
            pendente: 'Seu cadastro foi enviado para aprovação do administrador.',
            recusado: 'Seu cadastro foi recusado pelo administrador.',
            inativo: 'Sua conta está inativa. Fale com o administrador.',
          }
          return { success: false, error: msgs[status] }
        }
        // Atualiza o usuário já na entrada: a navegação não depende só do listener do authStore.
        setUser(paraUsuarioApp(reg))
        return { success: true }
      },
      async cadastrar(nome, email, senha, tipoPessoa) {
        try {
          await pb.collection('users').create({
            nome_completo: nome,
            email,
            password: senha,
            passwordConfirm: senha,
            tipo_pessoa: tipoPessoa,
          })
          return { success: true }
        } catch (err) {
          return { success: false, error: (err as Error).message || 'Erro ao criar conta.' }
        }
      },
      async confirmPasswordReset(token, senha) {
        try {
          await pb.collection('users').confirmPasswordReset(token, senha, senha)
          return { success: true }
        } catch (err) {
          return {
            success: false,
            error: (err as Error).message || 'Não foi possível redefinir a senha.',
          }
        }
      },
      logout() {
        pb.authStore.clear()
      },
      async atualizarUsuario() {
        const reg = pb.authStore.record
        if (!reg) return
        try {
          const fresco = await pb.collection('users').getOne(reg.id)
          pb.authStore.save(pb.authStore.token, fresco)
        } catch {
          // mantém o estado atual
        }
      },
    }),
    [user, carregando],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContexto {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}

/** Nível efetivo de acesso na tela: gestor vê tudo; aprovado vê só o nível liberado. */
export function nivelEfetivo(
  user: UsuarioApp | null,
): 'total' | 'extrato_proprio' | 'extrato_equipe' {
  if (!user) return 'extrato_proprio'
  if (user.papel === 'gestor') return 'total'
  if (user.status !== 'aprovado') return 'extrato_proprio'
  return user.nivel === 'extrato_equipe' ? 'extrato_equipe' : 'extrato_proprio'
}
