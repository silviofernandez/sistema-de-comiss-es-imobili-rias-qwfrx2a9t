import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { extractFieldErrors, getErrorMessage as msg } from '@/lib/pocketbase/errors'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { Loader2, LogIn, UserPlus } from 'lucide-react'

interface Props {
  aoEntrar?: () => void
}

export default function LoginCard({ aoEntrar }: Props) {
  const { login, cadastrar } = useAuth()
  const { toast } = useToast()
  const [modo, setModo] = useState<'login' | 'cadastro'>('login')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<'corretor' | 'captador_clt'>('corretor')
  const [erros, setErros] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)
  const [cadastroEnviado, setCadastroEnviado] = useState(false)

  async function submeter(e: React.FormEvent) {
    e.preventDefault()
    setErros([])
    setEnviando(true)
    try {
      if (modo === 'login') {
        const resultado = await login(email.trim(), senha)
        if (!resultado.success) {
          setErros([resultado.error || 'Não foi possível entrar. Tente novamente.'])
          return
        }
        toast({ title: 'Bem-vindo de volta!' })
        aoEntrar?.()
      } else {
        if (senha.length < 8) {
          setErros(['A senha precisa ter pelo menos 8 caracteres.'])
          return
        }
        await cadastrar(nome.trim(), email.trim(), senha, tipo)
        setCadastroEnviado(true)
      }
    } catch (err) {
      const errosDeCampo = extractFieldErrors(err)
      if (Object.keys(errosDeCampo).length) {
        setErros(Object.values(errosDeCampo))
      } else {
        setErros([msg(err) || 'Erro inesperado. Tente novamente.'])
      }
    } finally {
      setEnviando(false)
    }
  }

  if (cadastroEnviado) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" aria-hidden="true" /> Cadastro enviado
          </CardTitle>
          <CardDescription>
            Seu cadastro foi enviado para aprovação do administrador. Você receberá acesso assim que
            ele for liberado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full" onClick={() => setModo('login')}>
            Voltar para o login
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{modo === 'login' ? 'Entrar no sistema' : 'Criar conta'}</CardTitle>
        <CardDescription>
          {modo === 'login'
            ? 'Acesse com seu e-mail e senha.'
            : 'Cadastre-se para solicitar acesso. O administrador vai revisar e liberar sua conta.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {erros.length > 0 && (
          <div
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            role="alert"
          >
            {erros.map((erro, i) => (
              <p key={i}>{erro}</p>
            ))}
          </div>
        )}
        <form onSubmit={submeter} className="space-y-4">
          {modo === 'cadastro' && (
            <>
              <div className="space-y-2">
                <Label htmlFor="login-nome">Nome completo</Label>
                <Input
                  id="login-nome"
                  value={nome}
                  onChange={(e2) => setNome(e2.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Tipo</legend>
                <RadioGroup
                  value={tipo}
                  onValueChange={(v) => setTipo(v as typeof tipo)}
                  className="flex gap-4"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="corretor" id="tipo-corretor" />
                    <Label htmlFor="tipo-corretor" className="font-normal">
                      Corretor
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="captador_clt" id="tipo-captador" />
                    <Label htmlFor="tipo-captador" className="font-normal">
                      Captador CLT
                    </Label>
                  </div>
                </RadioGroup>
              </fieldset>
            </>
          )}
          <div className="space-y-2">
            <Label htmlFor="login-email">E-mail</Label>
            <Input
              id="login-email"
              type="email"
              value={email}
              onChange={(e2) => setEmail(e2.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="login-senha">Senha</Label>
            <Input
              id="login-senha"
              type="password"
              value={senha}
              onChange={(e2) => setSenha(e2.target.value)}
              autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={enviando}>
            {enviando ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" /> Enviando…
              </>
            ) : modo === 'login' ? (
              <>
                <LogIn className="h-4 w-4 mr-2" aria-hidden="true" /> Entrar
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 mr-2" aria-hidden="true" /> Enviar cadastro
              </>
            )}
          </Button>
        </form>
        {modo === 'login' ? (
          <p className="text-sm text-center text-muted-foreground">
            Não tem conta?{' '}
            <button
              type="button"
              className="underline underline-offset-2 hover:text-foreground"
              onClick={() => {
                setModo('cadastro')
                setErros([])
              }}
            >
              Criar conta
            </button>
          </p>
        ) : (
          <p className="text-sm text-center text-muted-foreground">
            Já tem conta?{' '}
            <button
              type="button"
              className="underline underline-offset-2 hover:text-foreground"
              onClick={() => {
                setModo('login')
                setErros([])
              }}
            >
              Entrar
            </button>
          </p>
        )}
      </CardContent>
    </Card>
  )
}
