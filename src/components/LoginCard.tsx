import { useState } from 'react'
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
import { Building2, KeyRound, Loader2, Mail, CheckCircle2, ArrowLeft } from 'lucide-react'

export function LoginCard() {
  const { login, requestPasswordReset } = useAuth()
  const [isResetMode, setIsResetMode] = useState(false)
  const [email, setEmail] = useState('gabsilvio@gmail.com')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    setSubmitting(true)

    const res = await login(email, password)
    setSubmitting(false)
    if (!res.success) {
      setError(res.error || 'Credenciais inválidas. Verifique seu e-mail e senha.')
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    if (!email) {
      setError('Por favor, informe seu e-mail cadastrado.')
      return
    }

    setSubmitting(true)
    const res = await requestPasswordReset(email)
    setSubmitting(false)
    if (res.success) {
      setSuccessMsg(
        'Enviamos um link de redefinição para o seu e-mail. Verifique a caixa de entrada (e a pasta de spam).',
      )
    } else {
      setError(res.error || 'Não foi possível enviar o e-mail de recuperação.')
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-muted/30">
      <Card className="w-full max-w-md shadow-lg border-border">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-1">
            <Building2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Sistema de Comissões</CardTitle>
          <CardDescription>
            {isResetMode
              ? 'Informe seu e-mail para receber o link de redefinição de senha'
              : 'Acesso exclusivo para dono e gestor da imobiliária'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {successMsg && (
            <Alert
              className="mb-4 border-green-500/50 bg-green-50/50 text-green-800 dark:bg-green-950/30 dark:text-green-300"
              role="status"
            >
              <CheckCircle2 className="h-4 w-4 mr-2" aria-hidden="true" />
              <AlertDescription>{successMsg}</AlertDescription>
            </Alert>
          )}

          {!isResetMode ? (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="login-email">E-mail do Gestor</Label>
                <div className="relative">
                  <Mail
                    className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    placeholder="seu.email@imobiliaria.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">Senha</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(true)
                      setError('')
                      setSuccessMsg('')
                    }}
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    Esqueceu a senha?
                  </button>
                </div>
                <div className="relative">
                  <KeyRound
                    className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {submitting ? 'Entrando…' : 'Acessar Sistema'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="reset-email">E-mail para envio do link</Label>
                <div className="relative">
                  <Mail
                    className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder="seu.email@imobiliaria.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {submitting ? 'Enviando…' : 'Enviar e-mail de recuperação'}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setIsResetMode(false)
                  setError('')
                  setSuccessMsg('')
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
                Voltar para o login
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
