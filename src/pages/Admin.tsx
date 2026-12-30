import { useEffect, useState } from 'react'
import {
  listarConfiguracoes,
  criarConfiguracao,
  Configuracao,
  CONFIGURACAO_PADRAO,
} from '@/services/configuracoes'
import { listarLogs, LogAuditoria, registrarLog } from '@/services/logs'
import { useAuth } from '@/contexts/AuthContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Settings2, Plus, History, Pencil, Target } from 'lucide-react'
import Aprovacoes from '@/components/admin/Aprovacoes'
import { obterMetaDoMes, salvarMetaDoMes } from '@/services/ranking'
import { useToast } from '@/hooks/use-toast'

type Tabela = Configuracao['tabela']

function clonar(t: Tabela): Tabela {
  return JSON.parse(JSON.stringify(t))
}

function tabelaVazia(): Tabela {
  const t = clonar(CONFIGURACAO_PADRAO)
  return t
}

export default function AdminPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [configs, setConfigs] = useState<Configuracao[]>([])
  const [logs, setLogs] = useState<LogAuditoria[]>([])
  const [meta, setMeta] = useState('')
  const [salvandoMeta, setSalvandoMeta] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [tabelaNova, setTabelaNova] = useState<Tabela>(tabelaVazia())

  useEffect(() => {
    carregar()
  }, [])

  async function carregar() {
    setCarregando(true)
    setConfigs(await listarConfiguracoes())
    setLogs(await listarLogs())
    try {
      const mes = new Date().toISOString().slice(0, 7)
      const m = await obterMetaDoMes(mes)
      setMeta(m ? String(m.meta_locacoes) : '')
    } catch {
      // sem meta definida ainda
    }
    setCarregando(false)
  }

  async function salvarMeta(e: React.FormEvent) {
    e.preventDefault()
    const n = Number(meta)
    if (!meta || !Number.isInteger(n) || n < 0) {
      toast({
        title: 'Meta inválida',
        description: 'Informe um número inteiro de locações (0 remove a meta).',
        variant: 'destructive',
      })
      return
    }
    setSalvandoMeta(true)
    try {
      const mes = new Date().toISOString().slice(0, 7)
      const anterior = await obterMetaDoMes(mes)
      const reg = await salvarMetaDoMes(mes, n)
      await registrarLog(
        'metas_ranking',
        reg.id,
        `Meta de locações de ${mes}`,
        'meta_locacoes',
        anterior ? anterior.meta_locacoes : null,
        n,
        user?.email || 'gestor',
      )
      toast({ title: `Meta de ${mes} salva: ${n} locações.` })
      await carregar()
    } catch (err) {
      toast({
        title: (err as Error).message || 'Erro ao salvar meta.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoMeta(false)
    }
  }

  async function handleCriarConfig(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    if (!dataInicio.match(/^\d{4}-\d{2}$/)) {
      setErro('Informe a data de início (mês/ano) da nova tabela.')
      return
    }
    setSalvando(true)
    try {
      const c = await criarConfiguracao({
        tabela: tabelaNova,
        data_inicio: dataInicio,
        ativo: true,
        observacoes: 'Criada pelo painel do administrador.',
      })
      await registrarLog(
        'configuracoes',
        c.id,
        `Tabela a partir de ${dataInicio}`,
        'criação',
        null,
        tabelaNova,
        user?.email || 'gestor',
      )
      setDialogAberto(false)
      await carregar()
    } catch (err) {
      setErro((err as Error).message || 'Erro ao salvar configuração.')
    } finally {
      setSalvando(false)
    }
  }

  function atualizarFaixaCorretor(i: number, campo: string, valor: string) {
    setTabelaNova((t) => {
      const n = clonar(t)
      const f = n.faixas_corretor[i] as unknown as Record<string, unknown>
      f[campo] = campo === 'max' ? (valor === '' ? null : Number(valor)) : Number(valor)
      return n
    })
  }

  function atualizarFaixaCaptador(i: number, campo: string, valor: string) {
    setTabelaNova((t) => {
      const n = clonar(t)
      const f = n.faixas_captador[i] as unknown as Record<string, unknown>
      f[campo] = campo === 'max' ? (valor === '' ? null : Number(valor)) : Number(valor)
      return n
    })
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Painel do Administrador</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Acesso a tudo: tabelas de comissão com data de início, ajustes e log de auditoria. Mudança
          nova não altera meses anteriores.
        </p>
      </div>

      <Tabs defaultValue="config" aria-label="Painel do administrador">
        <TabsList>
          <TabsTrigger value="config">Configuração</TabsTrigger>
          <TabsTrigger value="meta">Meta do ranking</TabsTrigger>
          <TabsTrigger value="aprovacoes">Aprovações</TabsTrigger>
          <TabsTrigger value="logs">Log de auditoria</TabsTrigger>
        </TabsList>

        <TabsContent value="config" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" aria-hidden="true" /> Nova tabela (data de início)
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Nova tabela de comissões</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCriarConfig} className="space-y-4">
                  {erro && (
                    <Alert variant="destructive" role="alert">
                      <AlertDescription>{erro}</AlertDescription>
                    </Alert>
                  )}
                  <Alert>
                    <AlertDescription>
                      A tabela vale a partir do mês informado e NÃO altera meses anteriores (cada
                      apuração usa a tabela vigente do próprio mês).
                    </AlertDescription>
                  </Alert>
                  <div className="space-y-2">
                    <Label htmlFor="cfg-inicio">Data de início (mês/ano) *</Label>
                    <Input
                      id="cfg-inicio"
                      type="month"
                      value={dataInicio}
                      onChange={(e) => setDataInicio(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="cfg-divcap">Divisão captação (%)</Label>
                      <Input
                        id="cfg-divcap"
                        type="number"
                        min="0"
                        max="100"
                        value={tabelaNova.divisao_captacao}
                        onChange={(e) =>
                          setTabelaNova((t) => ({ ...t, divisao_captacao: Number(e.target.value) }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cfg-divloc">Divisão locação (%)</Label>
                      <Input
                        id="cfg-divloc"
                        type="number"
                        min="0"
                        max="100"
                        value={tabelaNova.divisao_locacao}
                        onChange={(e) =>
                          setTabelaNova((t) => ({ ...t, divisao_locacao: Number(e.target.value) }))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Faixas do corretor (locações fechadas no mês)</Label>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>De</TableHead>
                          <TableHead>Até</TableHead>
                          <TableHead>Captação mês %</TableHead>
                          <TableHead>Locação mês %</TableHead>
                          <TableHead>Captação abril %</TableHead>
                          <TableHead>Locação abril %</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tabelaNova.faixas_corretor.map((f, i) => (
                          <TableRow key={i}>
                            <TableCell>
                              <Input
                                type="number"
                                min="0"
                                value={f.min}
                                onChange={(e) => atualizarFaixaCorretor(i, 'min', e.target.value)}
                                aria-label={`Faixa ${i + 1} mínima`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                min="0"
                                value={f.max ?? ''}
                                placeholder="∞"
                                onChange={(e) => atualizarFaixaCorretor(i, 'max', e.target.value)}
                                aria-label={`Faixa ${i + 1} máxima`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                step="0.1"
                                min="0"
                                value={f.pct_captacao_mes}
                                onChange={(e) =>
                                  atualizarFaixaCorretor(i, 'pct_captacao_mes', e.target.value)
                                }
                                aria-label={`Faixa ${i + 1} pct captação mês`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                step="0.1"
                                min="0"
                                value={f.pct_locacao_mes}
                                onChange={(e) =>
                                  atualizarFaixaCorretor(i, 'pct_locacao_mes', e.target.value)
                                }
                                aria-label={`Faixa ${i + 1} pct locação mês`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                step="0.1"
                                min="0"
                                value={f.pct_captacao_abril}
                                onChange={(e) =>
                                  atualizarFaixaCorretor(i, 'pct_captacao_abril', e.target.value)
                                }
                                aria-label={`Faixa ${i + 1} pct captação abril`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                step="0.1"
                                min="0"
                                value={f.pct_locacao_abril}
                                onChange={(e) =>
                                  atualizarFaixaCorretor(i, 'pct_locacao_abril', e.target.value)
                                }
                                aria-label={`Faixa ${i + 1} pct locação abril`}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div>
                    <Label>
                      Faixas do Captador CLT (imóveis alugados no mês, valor fixo por imóvel)
                    </Label>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>De</TableHead>
                          <TableHead>Até</TableHead>
                          <TableHead>Valor por imóvel (R$)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tabelaNova.faixas_captador.map((f, i) => (
                          <TableRow key={i}>
                            <TableCell>
                              <Input
                                type="number"
                                min="1"
                                value={f.min}
                                onChange={(e) => atualizarFaixaCaptador(i, 'min', e.target.value)}
                                aria-label={`Faixa captador ${i + 1} mínima`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                min="1"
                                value={f.max ?? ''}
                                placeholder="∞"
                                onChange={(e) => atualizarFaixaCaptador(i, 'max', e.target.value)}
                                aria-label={`Faixa captador ${i + 1} máxima`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={f.valor_por_imovel}
                                onChange={(e) =>
                                  atualizarFaixaCaptador(i, 'valor_por_imovel', e.target.value)
                                }
                                aria-label={`Faixa captador ${i + 1} valor`}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setDialogAberto(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={salvando}>
                      {salvando ? 'Salvando…' : 'Criar tabela'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {carregando ? (
            <p className="text-muted-foreground py-8 text-center">Carregando…</p>
          ) : configs.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center">Nenhuma tabela cadastrada.</p>
          ) : (
            configs.map((c) => (
              <Card key={c.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Settings2 className="w-4 h-4" aria-hidden="true" /> Tabela vigente a partir de{' '}
                    {c.data_inicio}
                    <Badge variant={c.ativo ? 'default' : 'secondary'}>
                      {c.ativo ? 'ativa' : 'inativa'}
                    </Badge>
                  </CardTitle>
                  <CardDescription>
                    Aplica-se aos meses a partir de {c.data_inicio}; meses anteriores mantêm a
                    tabela da época.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p>
                    Divisão da taxa: <strong>{c.tabela.divisao_captacao}%</strong> captação /{' '}
                    <strong>{c.tabela.divisao_locacao}%</strong> locação.
                  </p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="font-medium mb-1">Corretor (por locações fechadas no mês)</p>
                      <ul className="space-y-1">
                        {c.tabela.faixas_corretor.map((f, i) => (
                          <li key={i}>
                            {f.min}
                            {f.max ? `–${f.max}` : '+'}: mês {f.pct_captacao_mes}% +{' '}
                            {f.pct_locacao_mes}% = {f.pct_captacao_mes + f.pct_locacao_mes}% · abril{' '}
                            {f.pct_captacao_abril}% + {f.pct_locacao_abril}% ={' '}
                            {f.pct_captacao_abril + f.pct_locacao_abril}%
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium mb-1">
                        Captador CLT (valor fixo por imóvel alugado)
                      </p>
                      <ul className="space-y-1">
                        {c.tabela.faixas_captador.map((f, i) => (
                          <li key={i}>
                            {f.min}
                            {f.max ? `–${f.max}` : '+'}: R$ {f.valor_por_imovel} por imóvel
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="meta" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="w-5 h-5 text-primary" aria-hidden="true" /> Meta de locações do
                mês
              </CardTitle>
              <CardDescription>
                Meta exibida no Ranking do mês (visível a todos). Quando um corretor fecha esse
                número de locações, o painel celebra com sino e confetes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={salvarMeta} className="flex flex-wrap items-end gap-3">
                <div className="space-y-2">
                  <Label htmlFor="meta-mes">Mês de referência</Label>
                  <Input
                    id="meta-mes"
                    value={new Date().toLocaleDateString('pt-BR', {
                      month: 'long',
                      year: 'numeric',
                    })}
                    readOnly
                    className="w-44 bg-muted"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="meta-locacoes">Meta de locações</Label>
                  <Input
                    id="meta-locacoes"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    className="w-40"
                    placeholder="Ex.: 15"
                    value={meta}
                    onChange={(e) => setMeta(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={salvandoMeta}>
                  {salvandoMeta ? 'Salvando…' : 'Salvar meta'}
                </Button>
              </form>
              <p className="text-xs text-muted-foreground mt-3">
                A meta vale só para o mês em curso; defina novamente a cada mês. Deixe em branco
                para remover.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aprovacoes" className="space-y-4">
          <Aprovacoes />
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <History className="w-4 h-4" aria-hidden="true" /> Log de auditoria ({logs.length})
              </CardTitle>
              <CardDescription>Quem alterou, quando e o valor anterior.</CardDescription>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-muted-foreground py-4 text-center">Nenhum registro ainda.</p>
              ) : (
                <div className="overflow-x-auto max-h-[60dvh]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Quando</TableHead>
                        <TableHead>Quem</TableHead>
                        <TableHead>Entidade</TableHead>
                        <TableHead>Campo</TableHead>
                        <TableHead>Valor anterior</TableHead>
                        <TableHead>Novo</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logs.map((l) => (
                        <TableRow key={l.id}>
                          <TableCell>{new Date(l.quando).toLocaleString('pt-BR')}</TableCell>
                          <TableCell>{l.alterado_por || '—'}</TableCell>
                          <TableCell>
                            <Pencil className="w-3 h-3 inline mr-1" aria-hidden="true" />
                            {l.entidade} {l.entidade_nome ? `(${l.entidade_nome})` : ''}
                          </TableCell>
                          <TableCell>{l.campo || '—'}</TableCell>
                          <TableCell className="max-w-40 truncate">
                            {String(l.valor_anterior ?? '—')}
                          </TableCell>
                          <TableCell className="max-w-40 truncate">
                            {String(l.valor_novo ?? '—')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
