import { useEffect, useState } from 'react'
import { listarPessoas, criarPessoa, atualizarPessoa, Pessoa } from '@/services/pessoas'
import { registrarLog } from '@/services/logs'
import { useAuth } from '@/contexts/AuthContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Users, Plus, UserCheck, UserX } from 'lucide-react'

export default function PessoasPage() {
  const { user } = useAuth()
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [carregando, setCarregando] = useState(true)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<'corretor' | 'captador_clt'>('corretor')
  const [telefone, setTelefone] = useState('')
  const [creci, setCreci] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    carregar()
  }, [])

  async function carregar() {
    setCarregando(true)
    setPessoas(await listarPessoas())
    setCarregando(false)
  }

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    if (!nome.trim()) {
      setErro('Informe o nome da pessoa.')
      return
    }
    setSalvando(true)
    try {
      const p = await criarPessoa({ nome: nome.trim(), tipo, telefone, creci })
      await registrarLog(
        'pessoas',
        p.id,
        p.nome,
        'criação',
        null,
        { nome: p.nome, tipo: p.tipo },
        user?.email || 'gestor',
      )
      setNome('')
      setTelefone('')
      setCreci('')
      setDialogAberto(false)
      await carregar()
    } catch (err) {
      setErro((err as Error).message || 'Erro ao cadastrar pessoa.')
    } finally {
      setSalvando(false)
    }
  }

  async function alternarAtivo(p: Pessoa) {
    const novo = !p.ativo
    await atualizarPessoa(p.id, { ativo: novo })
    await registrarLog('pessoas', p.id, p.nome, 'ativo', p.ativo, novo, user?.email || 'gestor')
    await carregar()
  }

  const corretores = pessoas.filter((p) => p.tipo === 'corretor')
  const captadores = pessoas.filter((p) => p.tipo === 'captador_clt')

  function Lista({ titulo, itens }: { titulo: string; itens: Pessoa[] }) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Users className="w-4 h-4" aria-hidden="true" /> {titulo} ({itens.length})
          </CardTitle>
          <CardDescription>
            Situação editável na tela — usado nos lançamentos em lista de seleção.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {itens.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Nenhuma pessoa cadastrada.
            </p>
          ) : (
            <ul className="divide-y">
              {itens.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium">{p.nome}</span>
                    {p.creci && (
                      <span className="text-xs text-muted-foreground ml-2">CRECI {p.creci}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={p.ativo ? 'default' : 'secondary'}>
                      {p.ativo ? (
                        <UserCheck className="w-3 h-3 mr-1" aria-hidden="true" />
                      ) : (
                        <UserX className="w-3 h-3 mr-1" aria-hidden="true" />
                      )}
                      {p.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={p.ativo}
                        onCheckedChange={() => alternarAtivo(p)}
                        aria-label={`Alternar situação de ${p.nome}`}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Cadastro de Pessoas</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Corretores e Captadores CLT. Nos lançamentos, quem captou e quem alugou são escolhidos
            nesta lista — nunca digitados.
          </p>
        </div>
        <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" /> Nova pessoa
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cadastrar pessoa</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCriar} className="space-y-4">
              {erro && (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{erro}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-2">
                <Label htmlFor="p-nome">Nome *</Label>
                <Input
                  id="p-nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-tipo">Tipo *</Label>
                <Select
                  value={tipo}
                  onValueChange={(v) => setTipo(v as 'corretor' | 'captador_clt')}
                >
                  <SelectTrigger id="p-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="corretor">Corretor</SelectItem>
                    <SelectItem value="captador_clt">Captador CLT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="p-tel">Telefone</Label>
                  <Input
                    id="p-tel"
                    type="tel"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="p-creci">CRECI (corretor)</Label>
                  <Input
                    id="p-creci"
                    value={creci}
                    onChange={(e) => setCreci(e.target.value)}
                    autoComplete="off"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogAberto(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Cadastrar'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {carregando ? (
        <p className="text-muted-foreground py-8 text-center">Carregando…</p>
      ) : (
        <div className="space-y-6">
          <Lista titulo="Corretores de locação" itens={corretores} />
          <Lista titulo="Captadores CLT" itens={captadores} />
        </div>
      )}
    </div>
  )
}
