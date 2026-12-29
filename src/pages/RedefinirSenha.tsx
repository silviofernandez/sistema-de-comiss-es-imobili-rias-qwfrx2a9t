import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Building2,
  KeyRound,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
} from 'lucide-react'

type Etapa = 'form' | 'sucesso'

export default function RedefinirSenhaPage() {
  const { confirmPasswordReset, login } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const token = searchParams.get('token') || ''
  const emailSalvo =
    typeof window !== 'undefined' ? sessionStorage.getItem('pb_reset_email') || '' : ''

  const [etapa, setEtapa] = useState<Etapa>('form')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [logando, setLogando] = useState(false)

  // Token ausente: o link não chegou com ?token=...
  const tokenInvalido = !token

  useEffect(() => {
    if (tokenInvalido) {
      setError(
        'Link de redefinição inválido ou incompleto. Solicite um novo link na tela de login.',
      )
    }
  }, [tokenInvalido])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (senha.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (senha !== confirmacao) {
      setError('As senhas não coincidem. Verifique e tente novamente.')
      return
    }

    setEnviando(true)
    const res = await confirmPasswordReset(token, senha)
    setEnviando(false)

    if (res.success) {
      setEtapa('sucesso')
    } else {
      setError(res.error || 'Não foi possível redefinir a senha. Solicite um novo link.')
    }
  }

  async function handleEntrar() {
    setError('')
    setLogando(true)
    // Tenta logar automaticamente com o e-mail do fluxo de reset; se não
    // soubermos o e-mail, manda para a tela de login.
    if (!emailSalvo) {
      navigate('/', { replace: true })
      return
    }
    const res = await login(emailSalvo, senha)
    setLogando(false)
    if (res.success) {
      navigate('/', { replace: true })
    } else {
      setError('Não foi possível entrar automaticamente. Faça login na tela inicial.')
    }
  }

  if (etapa === 'sucesso') {
    return (
      <div className="min-h-dvh flex items-center justify-center p-4 bg-muted/30">
        <Card className="w-full max-w-md shadow-lg border-border">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto w-12 h-12 bg-green-500/10 text-green-600 rounded-xl flex items-center justify-center mb-1">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight">Senha redefinida!</CardTitle>
            <CardDescription>
              Sua nova senha foi salva com sucesso. Você já pode entrar no sistema.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Button type="button" onClick={handleEntrar} className="w-full" disabled={logando}>
              {logando && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              {logando ? 'Entrando…' : 'Entrar no sistema'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => navigate('/', { replace: true })}
            >
              Ir para a tela de login
            </Button>
          </CardContent>
          <CardFooter className="flex justify-center border-t py-4 text-xs text-muted-foreground">
            Sistema Imobiliário — Gestão de Fechamentos & Apurações
          </CardFooter>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-muted/30">
      <Card className="w-full max-w-md shadow-lg border-border">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-1">
            <KeyRound className="w-6 h-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Redefinir senha</CardTitle>
          <CardDescription>
            {tokenInvalido
              ? 'Este link não contém um token válido de redefinição.'
              : 'Defina a nova senha de acesso ao sistema.'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4" role="alert">
              <AlertTriangle className="h-4 w-4 mr-2" aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {tokenInvalido ? (
            <Button
              type="button"
              className="w-full"
              onClick={() => navigate('/', { replace: true })}
            >
              Voltar para o login
            </Button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="nova-senha">Nova senha</Label>
                <div className="relative">
                  <KeyRound
                    className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="nova-senha"
                    type={mostrarSenha ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Mínimo de 8 caracteres"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    className="pl-9 pr-9"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                  >
                    {mostrarSenha ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmar-senha">Confirmar nova senha</Label>
                <div className="relative">
                  <KeyRound
                    className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="confirmar-senha"
                    type={mostrarSenha ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Repita a nova senha"
                    value={confirmacao}
                    onChange={(e) => setConfirmacao(e.target.value)}
                    className="pl-9"
                    minLength={8}
                    required
                  />
                </div>
                {senha && confirmacao && senha !== confirmacao && (
                  <p className="text-xs text-destructive" role="alert">
                    As senhas não coincidem.
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={enviando}>
                {enviando && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {enviando ? 'Redefinindo…' : 'Redefinir senha'}
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter className="flex justify-center border-t py-4 text-xs text-muted-foreground">
          Sistema Imobiliário — Gestão de Fechamentos & Apurações
        </CardFooter>
      </Card>
    </div>
  )
}
