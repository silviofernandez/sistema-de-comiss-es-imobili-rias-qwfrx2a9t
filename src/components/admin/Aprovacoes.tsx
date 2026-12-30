import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import { registrarLog } from '@/services/logs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Check, X, Ban, RotateCcw, UserCheck } from 'lucide-react'
import { toast } from '@/hooks/use-toast'

export interface ContaUsuario {
  id: string
  email: string
  name: string
  role: 'gestor' | 'corretor' | 'captador_clt'
  status: 'pendente' | 'aprovado' | 'recusado' | 'inativo'
  nivel_acesso: 'extrato_proprio' | 'extrato_equipe' | 'total'
  pessoa: string
  created: string
}

const NIVEL_LABEL: Record<string, string> = {
  extrato_proprio: 'Extrato próprio (ver/baixar PDF)',
  extrato_equipe: 'Extrato da equipe (ver/editar)',
  total: 'Acesso total',
}

const STATUS_LABEL: Record<string, string> = {
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  recusado: 'Recusado',
  inativo: 'Inativo',
}

/** Fila de aprovação + gestão de contas (aba do painel do administrador). */
export default function Aprovacoes() {
  const { user: usuarioLogado } = useAuth()
  const [pendentes, setPendentes] = useState<ContaUsuario[]>([])
  const [contas, setContas] = useState<ContaUsuario[]>([])
  const [carregando, setCarregando] = useState(true)
  const [nivelEscolhido, setNivelEscolhido] = useState<Record<string, string>>({})

  async function carregar() {
    setCarregando(true)
    try {
      const pend = await pb
        .collection('users')
        .getFullList<ContaUsuario>({ filter: "status='pendente'", sort: '-created' })
      setPendentes(pend)
      const todas = await pb
        .collection('users')
        .getFullList<ContaUsuario>({ filter: "status!='pendente'", sort: '-created' })
      setContas(todas)
    } catch {
      toast({
        title: 'Erro ao carregar contas',
        description: 'Verifique se você está logado como gestor.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
  }, [])

  async function aprovar(u: ContaUsuario, nivel: string) {
    try {
      await pb.collection('users').update(u.id, {
        status: 'aprovado',
        nivel_acesso: nivel,
      })
      await registrarLog(
        'users',
        u.id,
        `Aprovou cadastro de ${u.email} com nível ${NIVEL_LABEL[nivel] ?? nivel}`,
        'aprovacao',
        'pendente',
        nivel,
        usuarioLogado?.email || 'gestor',
      )
      toast({ title: `${u.email} aprovado com nível ${NIVEL_LABEL[nivel] ?? nivel}.` })
      await carregar()
    } catch (e) {
      toast({ title: (e as Error).message || 'Erro ao aprovar.', variant: 'destructive' })
    }
  }

  async function recusar(u: ContaUsuario) {
    try {
      await pb.collection('users').update(u.id, { status: 'recusado' })
      await registrarLog(
        'users',
        u.id,
        `Recusou cadastro de ${u.email}`,
        'aprovacao',
        'pendente',
        'recusado',
        usuarioLogado?.email || 'gestor',
      )
      toast({ title: `${u.email} recusado.` })
      await carregar()
    } catch (e) {
      toast({ title: (e as Error).message || 'Erro ao recusar.', variant: 'destructive' })
    }
  }

  async function alterarNivel(u: ContaUsuario, nivel: string) {
    try {
      await pb.collection('users').update(u.id, { nivel_acesso: nivel })
      await registrarLog(
        'users',
        u.id,
        `Alterou nível de ${u.email} para ${NIVEL_LABEL[nivel] ?? nivel}`,
        'nivel_acesso',
        u.nivel_acesso,
        nivel,
        usuarioLogado?.email || 'gestor',
      )
      toast({ title: `Nível de ${u.email} alterado.` })
      await carregar()
    } catch (e) {
      toast({ title: (e as Error).message || 'Erro ao alterar nível.', variant: 'destructive' })
    }
  }

  async function inativar(u: ContaUsuario) {
    try {
      await pb.collection('users').update(u.id, { status: 'inativo' })
      await registrarLog(
        'users',
        u.id,
        `Inativou conta de ${u.email}`,
        'status',
        'aprovado',
        'inativo',
        usuarioLogado?.email || 'gestor',
      )
      toast({ title: `${u.email} inativado.` })
      await carregar()
      return
    } catch (e) {
      toast({ title: (e as Error).message || 'Erro ao inativar.', variant: 'destructive' })
    }
    return
  }

  async function reativar(u: ContaUsuario) {
    try {
      await pb.collection('users').update(u.id, { status: 'aprovado' })
      await registrarLog(
        'users',
        u.id,
        `Reativou conta de ${u.email}`,
        'status',
        'inativo',
        'aprovado',
        usuarioLogado?.email || 'gestor',
      )
      toast({ title: `${u.email} reativado.` })
      await carregar()
    } catch (e) {
      toast({ title: (e as Error).message || 'Erro ao reativar.', variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserCheck className="w-5 h-5" aria-hidden="true" /> Fila de aprovação (
            {pendentes.length})
          </CardTitle>
          <CardDescription>
            Cadastros públicos aguardando liberação. Aprove escolhendo o nível de acesso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-muted-foreground py-4 text-center">Carregando…</p>
          ) : pendentes.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center">Nenhum cadastro pendente.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Solicitado</TableHead>
                    <TableHead>Nível de acesso</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendentes.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{rotuloTipo(u.role)}</Badge>
                      </TableCell>
                      <TableCell>{new Date(u.created).toLocaleDateString('pt-BR')}</TableCell>
                      <TableCell>
                        <Select
                          value={nivelEscolhido[u.id] || u.nivel_acesso}
                          onValueChange={(v) => setNivelEscolhido((s) => ({ ...s, [u.id]: v }))}
                        >
                          <SelectTrigger
                            className="w-64"
                            aria-label={`Nível de acesso de ${u.email}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="extrato_proprio">
                              Extrato próprio (ver/baixar PDF)
                            </SelectItem>
                            <SelectItem value="extrato_equipe">
                              Extrato da equipe (ver/editar)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Button
                            size="sm"
                            onClick={() => aprovar(u, nivelEscolhido[u.id] || u.nivel_acesso)}
                          >
                            <Check className="w-4 h-4 mr-1" aria-hidden="true" /> Aprovar
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => recusar(u)}>
                            <X className="w-4 h-4 mr-1" aria-hidden="true" /> Recusar
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Ban className="w-5 h-5" aria-hidden="true" /> Contas ({contas.length})
          </CardTitle>
          <CardDescription>
            Troque o nível de acesso, inative ou reative contas a qualquer momento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-muted-foreground py-4 text-center">Carregando…</p>
          ) : contas.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center">Nenhuma conta.</p>
          ) : (
            <div className="overflow-x-auto max-h-[60dvh]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Nível</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contas.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{rotuloTipo(u.role)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            u.status === 'aprovado'
                              ? 'default'
                              : u.status === 'inativo'
                                ? 'secondary'
                                : 'destructive'
                          }
                        >
                          {STATUS_LABEL[u.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Select value={u.nivel_acesso} onValueChange={(v) => alterarNivel(u, v)}>
                          <SelectTrigger
                            className="w-64"
                            aria-label={`Nível de acesso de ${u.email}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="extrato_proprio">Extrato próprio</SelectItem>
                            <SelectItem value="extrato_equipe">Extrato da equipe</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button size="sm" variant="ghost" onClick={() => inativar(u)}>
                          <Ban className="w-4 h-4" aria-hidden="true" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => reativar(u)}>
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function rotuloTipo(role: string): string {
  if (role === 'gestor') return 'Gestor'
  if (role === 'corretor') return 'Corretor'
  if (role === 'captador_clt') return 'Captador CLT'
  return role
}
