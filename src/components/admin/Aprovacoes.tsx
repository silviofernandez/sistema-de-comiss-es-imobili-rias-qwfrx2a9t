import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import { registrarLog } from '@/services/logs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
  // Campos reais do schema (migrações 0004/0006): users.nome_completo / papel / status_aprovacao
  nome_completo: string
  papel: string
  status_aprovacao: 'pendente' | 'aprovado' | 'recusado' | 'inativo'
  nivel_acesso: 'extrato_proprio' | 'extrato_equipe' | ''
  tipo_pessoa: 'corretor' | 'captador_clt' | ''
  created: string
}

const NIVEL_LABEL: Record<string, string> = {
  extrato_proprio: 'Extrato próprio (ver/baixar PDF)',
  extrato_equipe: 'Extrato da equipe (ver/editar)',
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
        .getFullList<ContaUsuario>({ filter: "status_aprovacao='pendente'", sort: '-created' })
      setPendentes(pend)
      const todas = await pb.collection('users').getFullList<ContaUsuario>({
        filter: "status_aprovacao!='pendente'",
        sort: '-created',
      })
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
        status_aprovacao: 'aprovado',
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
      await pb.collection('users').update(u.id, { status_aprovacao: 'recusado' })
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

  async function mudarStatus(u: ContaUsuario, novo: 'inativo' | 'aprovado') {
    try {
      await pb.collection('users').update(u.id, { status_aprovacao: novo })
      await registrarLog(
        'users',
        u.id,
        novo === 'inativo' ? `Inativou conta de ${u.email}` : `Reativou conta de ${u.email}`,
        'status_aprovacao',
        u.status_aprovacao,
        novo,
        usuarioLogado?.email || 'gestor',
      )
      toast({ title: novo === 'inativo' ? `${u.email} inativado.` : `${u.email} reativado.` })
      await carregar()
    } catch (e) {
      toast({
        title: (e as Error).message || 'Erro ao alterar status.',
        variant: 'destructive',
      })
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
                      <TableCell className="font-medium">{u.nome_completo || u.email}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{rotuloTipo(u.tipo_pessoa || u.papel)}</Badge>
                      </TableCell>
                      <TableCell>{new Date(u.created).toLocaleDateString('pt-BR')}</TableCell>
                      <TableCell>
                        <Select
                          value={nivelEscolhido[u.id] || u.nivel_acesso || 'extrato_proprio'}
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
                            onClick={() =>
                              aprovar(
                                u,
                                nivelEscolhido[u.id] || u.nivel_acesso || 'extrato_proprio',
                              )
                            }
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
                    <TableHead>Nível / ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contas.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.nome_completo || u.email}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{rotuloTipo(u.tipo_pessoa || u.papel)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            u.status_aprovacao === 'aprovado'
                              ? 'default'
                              : u.status_aprovacao === 'inativo'
                                ? 'secondary'
                                : 'destructive'
                          }
                        >
                          {STATUS_LABEL[u.status_aprovacao] || u.status_aprovacao}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Select
                            value={u.nivel_acesso || 'extrato_proprio'}
                            onValueChange={(v) => alterarNivel(u, v)}
                          >
                            <SelectTrigger
                              className="w-56"
                              aria-label={`Nível de acesso de ${u.email}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="extrato_proprio">Extrato próprio</SelectItem>
                              <SelectItem value="extrato_equipe">Extrato da equipe</SelectItem>
                            </SelectContent>
                          </Select>
                          {u.status_aprovacao === 'inativo' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Reativar conta de ${u.email}`}
                              onClick={() => mudarStatus(u, 'aprovado')}
                            >
                              <RotateCcw className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Inativar conta de ${u.email}`}
                              onClick={() => mudarStatus(u, 'inativo')}
                            >
                              <Ban className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          )}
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
    </div>
  )
}

function rotuloTipo(tipo: string): string {
  if (tipo === 'gestor') return 'Gestor'
  if (tipo === 'corretor') return 'Corretor'
  if (tipo === 'captador_clt') return 'Captador CLT'
  return tipo || '—'
}
