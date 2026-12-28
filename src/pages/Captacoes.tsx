import { useState, useEffect } from 'react'
import { listarCaptacoes, criarCaptacao, Captacao } from '@/services/captacoes'
import { listarCorretores, Corretor } from '@/services/corretores'
import { formatarDataBR } from '@/lib/comissoes'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableCaption,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Home,
  Plus,
  Building,
  UserCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Filter,
} from 'lucide-react'

export default function CaptacoesPage() {
  const [captacoes, setCaptacoes] = useState<Captacao[]>([])
  const [corretores, setCorretores] = useState<Corretor[]>([])
  const [carregando, setCarregando] = useState(true)

  // Filtros
  const [filtroTipo, setFiltroTipo] = useState<string>('todos') // 'todos', 'clt', 'externo'
  const [filtroStatus, setFiltroStatus] = useState<string>('todos') // 'todos', 'disponivel', 'alugado'

  // Dialog de nova captação
  const [dialogAberto, setDialogAberto] = useState(false)
  const [imovel, setImovel] = useState('')
  const [codigo, setCodigo] = useState('')
  const [endereco, setEndereco] = useState('')
  const [tipoCaptador, setTipoCaptador] = useState<'externo' | 'clt'>('clt')
  const [captadorNome, setCaptadorNome] = useState('Equipe CLT Imobiliária')
  const [corretorId, setCorretorId] = useState('')
  const [status, setStatus] = useState<'disponivel' | 'alugado' | 'inativo'>('disponivel')
  const [dataCaptacao, setDataCaptacao] = useState(new Date().toISOString().split('T')[0])
  const [observacoes, setObservacoes] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erroModal, setErroModal] = useState('')

  useEffect(() => {
    document.title = 'Captações de Imóveis | Sistema de Comissões'
    carregarDados()
  }, [])

  async function carregarDados() {
    setCarregando(true)
    const [caps, corrs] = await Promise.all([listarCaptacoes(), listarCorretores()])
    setCaptacoes(caps)
    setCorretores(corrs)
    setCarregando(false)
  }

  async function handleCriarCaptacao(e: React.FormEvent) {
    e.preventDefault()
    setErroModal('')

    if (!imovel.trim()) {
      setErroModal('Informe a identificação do imóvel.')
      return
    }

    setSalvando(true)
    try {
      await criarCaptacao({
        imovel: imovel.trim(),
        codigo: codigo.trim() || undefined,
        endereco: endereco.trim() || undefined,
        tipo_captador: tipoCaptador,
        captador_nome:
          captadorNome.trim() || (tipoCaptador === 'clt' ? 'Equipe CLT Imobiliária' : ''),
        corretor_id: tipoCaptador === 'externo' && corretorId ? corretorId : undefined,
        status,
        data_captacao: dataCaptacao,
        observacoes: observacoes.trim() || undefined,
      })

      setImovel('')
      setCodigo('')
      setEndereco('')
      setTipoCaptador('clt')
      setCaptadorNome('Equipe CLT Imobiliária')
      setCorretorId('')
      setStatus('disponivel')
      setObservacoes('')
      setDialogAberto(false)
      await carregarDados()
    } catch (err: unknown) {
      setErroModal((err as { message?: string })?.message || 'Erro ao cadastrar captação.')
    } finally {
      setSalvando(false)
    }
  }

  // Filtragem
  const captacoesFiltradas = captacoes.filter((c) => {
    if (filtroTipo !== 'todos' && c.tipo_captador !== filtroTipo) return false
    if (filtroStatus !== 'todos' && c.status !== filtroStatus) return false
    return true
  })

  // Contagens
  const totalClt = captacoes.filter((c) => c.tipo_captador === 'clt').length
  const totalExterno = captacoes.filter((c) => c.tipo_captador === 'externo').length
  const totalAlugados = captacoes.filter((c) => c.status === 'alugado').length
  const totalDisponiveis = captacoes.filter((c) => c.status === 'disponivel').length

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Captações de Imóveis</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Controle de imóveis captados pelo CLT da imobiliária ou captadores externos/parceiros e
            status de locação.
          </p>
        </div>

        <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
          <DialogTrigger asChild>
            <Button className="shadow-sm">
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
              Cadastrar Captação
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Cadastrar Nova Captação</DialogTitle>
              <DialogDescription>
                Informe quem captou o imóvel (CLT ou Externo) para garantir a correta partilha 60/40
                no fechamento.
              </DialogDescription>
            </DialogHeader>

            {erroModal && (
              <Alert variant="destructive" role="alert" className="my-2">
                <AlertCircle className="h-4 w-4 mr-2" aria-hidden="true" />
                <AlertDescription>{erroModal}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCriarCaptacao} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="imovel-nome">
                  Identificação do Imóvel{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="imovel-nome"
                  placeholder="Ex: Apto 102 - Ed. Jardins das Palmeiras"
                  value={imovel}
                  onChange={(e) => setImovel(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="imovel-codigo">Código Interno</Label>
                  <Input
                    id="imovel-codigo"
                    placeholder="AP102"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="data-captacao">Data da Captação</Label>
                  <Input
                    id="data-captacao"
                    type="date"
                    value={dataCaptacao}
                    onChange={(e) => setDataCaptacao(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="imovel-endereco">Endereço Completo</Label>
                <Input
                  id="imovel-endereco"
                  placeholder="Rua, número, bairro e cidade"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                />
              </div>

              {/* Tipo de Captador */}
              <div className="space-y-3 p-3.5 rounded-lg border bg-muted/20">
                <Label className="text-sm font-semibold">
                  Quem Captou o Imóvel?{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <div
                  className="grid grid-cols-2 gap-3"
                  role="radiogroup"
                  aria-label="Quem captou o imóvel"
                >
                  <label
                    htmlFor="radio-captador-clt"
                    className={`flex items-start gap-2 p-2.5 rounded border text-xs cursor-pointer ${
                      tipoCaptador === 'clt'
                        ? 'border-primary bg-primary/10 font-semibold'
                        : 'border-border'
                    }`}
                  >
                    <input
                      id="radio-captador-clt"
                      type="radio"
                      name="captador_tipo"
                      value="clt"
                      checked={tipoCaptador === 'clt'}
                      onChange={() => {
                        setTipoCaptador('clt')
                        setCaptadorNome('Equipe CLT Imobiliária')
                        setCorretorId('')
                      }}
                      className="mt-0.5"
                    />
                    <span className="block">
                      <span className="font-semibold block">CLT da Imobiliária</span>
                      <span className="text-[10px] text-muted-foreground font-normal block">
                        Corretor que alugar recebe só os 40% da locação
                      </span>
                    </span>
                  </label>

                  <label
                    htmlFor="radio-captador-externo"
                    className={`flex items-start gap-2 p-2.5 rounded border text-xs cursor-pointer ${
                      tipoCaptador === 'externo'
                        ? 'border-primary bg-primary/10 font-semibold'
                        : 'border-border'
                    }`}
                  >
                    <input
                      id="radio-captador-externo"
                      type="radio"
                      name="captador_tipo"
                      value="externo"
                      checked={tipoCaptador === 'externo'}
                      onChange={() => {
                        setTipoCaptador('externo')
                        setCaptadorNome('')
                      }}
                      className="mt-0.5"
                    />
                    <span className="block">
                      <span className="font-semibold block">Captador Externo</span>
                      <span className="text-[10px] text-muted-foreground font-normal block">
                        Parceiro externo ou corretor da imobiliária
                      </span>
                    </span>
                  </label>
                </div>

                {tipoCaptador === 'externo' && (
                  <div className="space-y-3 pt-2">
                    <div className="space-y-1">
                      <Label htmlFor="captador-nome-modal">Nome do Captador</Label>
                      <Input
                        id="captador-nome-modal"
                        placeholder="Ex: Pedro Parceiro"
                        value={captadorNome}
                        onChange={(e) => setCaptadorNome(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="corretor-vinculo-modal">
                        Corretor da Imobiliária que Captou (se aplicável)
                      </Label>
                      <select
                        id="corretor-vinculo-modal"
                        value={corretorId}
                        onChange={(e) => {
                          setCorretorId(e.target.value)
                          const c = corretores.find((item) => item.id === e.target.value)
                          if (c) setCaptadorNome(c.nome)
                        }}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">
                          -- Nenhum corretor interno / parceiro externo avulso --
                        </option>
                        {corretores.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="status-captacao">Status Inicial</Label>
                <select
                  id="status-captacao"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as 'disponivel' | 'alugado' | 'inativo')
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="disponivel">Disponível para locação</option>
                  <option value="alugado">Já alugado</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="ghost" onClick={() => setDialogAberto(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Salvar Captação'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-2xl font-bold">{captacoes.length}</div>
            <div className="text-xs text-muted-foreground">Total de Captações</div>
          </div>
          <Home className="w-8 h-8 text-primary/40" aria-hidden="true" />
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {totalAlugados}
            </div>
            <div className="text-xs text-muted-foreground">Imóveis Alugados</div>
          </div>
          <CheckCircle2 className="w-8 h-8 text-green-500/40" aria-hidden="true" />
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {totalDisponiveis}
            </div>
            <div className="text-xs text-muted-foreground">Disponíveis</div>
          </div>
          <Clock className="w-8 h-8 text-blue-500/40" aria-hidden="true" />
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {totalClt}
            </div>
            <div className="text-xs text-muted-foreground">Captados pelo CLT</div>
          </div>
          <Building className="w-8 h-8 text-purple-500/40" aria-hidden="true" />
        </Card>
      </div>

      {/* Tabela com Filtros */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3">
          <div>
            <CardTitle>
              <h2>Imóveis Captados ({captacoesFiltradas.length})</h2>
            </CardTitle>
            <CardDescription>
              Imóveis da carteira e identificação de quem captou para fins de partilha de comissão
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 bg-muted/50 p-1.5 rounded-lg border">
              <Filter className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="filtro-tipo-select" className="text-muted-foreground font-medium">
                Origem:
              </label>
              <select
                id="filtro-tipo-select"
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="bg-transparent font-semibold cursor-pointer focus:outline-none"
              >
                <option value="todos">Todas as Origens</option>
                <option value="clt">CLT da Imobiliária ({totalClt})</option>
                <option value="externo">Captador Externo ({totalExterno})</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-muted/50 p-1.5 rounded-lg border">
              <label htmlFor="filtro-status-select" className="text-muted-foreground font-medium">
                Status:
              </label>
              <select
                id="filtro-status-select"
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                className="bg-transparent font-semibold cursor-pointer focus:outline-none"
              >
                <option value="todos">Todos os Status</option>
                <option value="disponivel">Disponível ({totalDisponiveis})</option>
                <option value="alugado">Alugado ({totalAlugados})</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-center text-muted-foreground py-8">Carregando captações…</p>
          ) : captacoesFiltradas.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-muted-foreground text-sm">
                Nenhuma captação encontrada para os filtros selecionados.
              </p>
              <Button onClick={() => setDialogAberto(true)} size="sm">
                <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
                Cadastrar Captação
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableCaption>Lista de imóveis captados e status</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Código / Imóvel</TableHead>
                    <TableHead scope="col">Endereço</TableHead>
                    <TableHead scope="col">Quem Captou</TableHead>
                    <TableHead scope="col">Data Captação</TableHead>
                    <TableHead scope="col" className="text-center">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {captacoesFiltradas.map((cap) => {
                    const ehClt = cap.tipo_captador === 'clt'
                    return (
                      <TableRow key={cap.id}>
                        <TableCell className="font-medium">
                          <div className="font-bold text-foreground">{cap.imovel}</div>
                          {cap.codigo && (
                            <div className="text-xs text-muted-foreground font-mono">
                              Cód: {cap.codigo}
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="text-xs text-muted-foreground">
                          {cap.endereco || '-'}
                        </TableCell>

                        <TableCell>
                          {ehClt ? (
                            <Badge
                              variant="secondary"
                              className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
                            >
                              CLT da Imobiliária
                            </Badge>
                          ) : (
                            <div>
                              <Badge variant="outline">
                                {cap.captador_nome || 'Captador Externo'}
                              </Badge>
                              {cap.expand?.corretor_id && (
                                <div className="text-[11px] text-muted-foreground mt-0.5">
                                  Corretor: {cap.expand.corretor_id.nome}
                                </div>
                              )}
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="text-xs">
                          {cap.data_captacao ? formatarDataBR(cap.data_captacao) : '-'}
                        </TableCell>

                        <TableCell className="text-center">
                          <Badge
                            variant={
                              cap.status === 'alugado'
                                ? 'default'
                                : cap.status === 'disponivel'
                                  ? 'outline'
                                  : 'secondary'
                            }
                            className={
                              cap.status === 'alugado'
                                ? 'bg-green-600 text-white'
                                : cap.status === 'disponivel'
                                  ? 'border-blue-400 text-blue-600 dark:text-blue-400'
                                  : ''
                            }
                          >
                            {cap.status === 'alugado'
                              ? 'Alugado'
                              : cap.status === 'disponivel'
                                ? 'Disponível'
                                : 'Inativo'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
