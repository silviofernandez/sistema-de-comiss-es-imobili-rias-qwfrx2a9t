import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import pb from '@/lib/pocketbase/client'

interface User {
  id: string
  email: string
  name?: string
  avatar?: string
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  requestPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>
  confirmPasswordReset: (
    token: string,
    senha: string,
  ) => Promise<{ success: boolean; error?: string }>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => ({ success: false }),
  logout: () => {},
  requestPasswordReset: async () => ({ success: false }),
  confirmPasswordReset: async () => ({ success: false }),
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Carregar estado inicial da sessão PocketBase
    if (pb.authStore.isValid && pb.authStore.record) {
      setUser({
        id: pb.authStore.record.id,
        email: pb.authStore.record.email || '',
        name: pb.authStore.record.name || 'Gestor Imobiliária',
        avatar: pb.authStore.record.avatar || '',
      })
    } else {
      setUser(null)
    }
    setIsLoading(false)

    // Escutar mudanças no authStore
    const unsubscribe = pb.authStore.onChange(() => {
      if (pb.authStore.isValid && pb.authStore.record) {
        setUser({
          id: pb.authStore.record.id,
          email: pb.authStore.record.email || '',
          name: pb.authStore.record.name || 'Gestor Imobiliária',
          avatar: pb.authStore.record.avatar || '',
        })
      } else {
        setUser(null)
      }
    })

    return () => {
      unsubscribe()
    }
  }, [])

  const login = async (email: string, pass: string) => {
    try {
      const authData = await pb.collection('users').authWithPassword(email, pass)
      setUser({
        id: authData.record.id,
        email: authData.record.email || '',
        name: authData.record.name || 'Gestor Imobiliária',
        avatar: authData.record.avatar || '',
      })
      return { success: true }
    } catch (err: unknown) {
      const errorMsg = (err as { message?: string })?.message || 'E-mail ou senha incorretos.'
      return { success: false, error: errorMsg }
    }
  }

  const logout = () => {
    pb.authStore.clear()
    setUser(null)
  }

  const requestPasswordReset = async (email: string) => {
    try {
      await pb.collection('users').requestPasswordReset(email)
      return { success: true }
    } catch (err: unknown) {
      const errorMsg =
        (err as { message?: string })?.message || 'Erro ao solicitar recuperação de senha.'
      return { success: false, error: errorMsg }
    }
  }

  const confirmPasswordReset = async (token: string, senha: string) => {
    try {
      await pb.collection('users').confirmPasswordReset(token, senha, senha)
      return { success: true }
    } catch (err: unknown) {
      const errorMsg =
        (err as { message?: string })?.message ||
        'Token de redefinição inválido ou expirado. Solicite um novo link.'
      return { success: false, error: errorMsg }
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, logout, requestPasswordReset, confirmPasswordReset }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
