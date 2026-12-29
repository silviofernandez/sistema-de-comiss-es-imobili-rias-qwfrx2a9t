import { useEffect, useMemo, useState } from 'react'
import {
  listarLancamentos,
  criarLancamento,
  atualizarLancamento,
  excluirLancamento,
  validarLancamento,
  comissaoConta,
  Lancamento,
} from '@/services/lancamentos'
import { listarPessoas, Pessoa } from '@/services/pessoas'
import { listarMesesFechados, mesEstaFechado } from '@/services/extratos'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Plus, Building2, Trash2, AlertTriangle } from 'lucide-react'
import { formatarDataBR, formatarMoeda } from '@/lib/comissoes'

const STATUS_LABEL: Record<string, string> = {
  captado: 'Captado',
  aguardando_taxa: 'Aguardando taxa',
  alugado: 'Alugado',
}

export default function LancamentosPage() {
  const { user } = useAuth()
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([])
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [mesesFechados, setMesesFechados] = useState<string[]>([])
  const [carregando, setCarregando] = useState(true)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erros, setErros] = useState<string[]>([])

  // formulário
  const [codigoImovel, setCodigoImovel] = useState('')
  const [captadorId, setCaptadorId] = useState('')
  const [dataCaptacao, setDataCaptacao] = useState('')
  const [alugouId, setAlugouId] = useState('')
  const [dataAssinatura, setDataAssinatura] = useState('')
  const [taxaContrato, setTaxaContrato] = useState('1400')
  const [taxaPaga, setTaxaPaga] = useState(false)
  const [dataPagamentoTaxa, setDataPagamentoTaxa] = useState('')
  const [observacoes, setObservacoes] = useState('')

  async function carregar() {
    setCarregando(true)
    const [ls, ps, mf] = await Promise.all([
      listarLancamentos(),
      listarPessoas(),
      listarMesesFechados(),
    ])
    setLancamentos(ls)
    setPessoas(ps)
    setMesesFechados(mf.map((m) => m.mes_referencia))
    setCarregando(false)
  }

  useEffect(() => {
    carregar()
  }, [])

  const ativos = useMemo(() => pessoas.filter((p) => p.ativo), [pessoas])

  function resetForm() {
    setCodigoImovel('')
    setCaptadorId('')
    setDataCaptacao('')
    setAlugouId('')
    setDataAssinatura('')
    setTaxaContrato('1400')
    setTaxaPaga(false)
    setDataPagamentoTaxa('')
    setObservacoes('')
    setErros([])
  }

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault()
    const errosValid = validarLancamento(
      {
        codigo_imovel: codigoImovel,
        captador_id: captadorId,
        data_captacao: dataCaptacao,
        data_assinatura: dataAssinatura || undefined,
      },
      lancamentos,
    )
    setErros(errosValid)
    if (errosValid.length > 0) return
    setSalvando(true)
    try {
      const novo = await criarLancamento({
        codigo_imovel: codigoImovel.trim(),
        captador_id: captadorId,
        data_captacao: dataCaptacao || undefined,
        alugou_id: alugouId || undefined,
        data_assinatura: dataAssinatura || undefined,
        taxa_contrato: Number(taxaContrato) || 0,
        taxa_paga: taxaPaga,
        data_pagamento_taxa: taxaPaga && dataPagamentoTaxa ? dataPagamentoTaxa : undefined,
        observacoes: observacoes || undefined,
      })
      await registrarLog(
        'lancamentos',
        novo.id,
        novo.codigo_imovel,
        'criação',
        null,
        novo.status,
        user?.email || 'gestor',
      )
      setDialogAberto(false)
      resetForm()
      await carregar()
    } catch (err) {
      setErros([(err as Error).message || 'Erro ao salvar lançamento.'])
    } finally {
      setSalvando(false)
    }
  }

  async function handlePagarTaxa(l: Lancamento) {
    await atualizarLancamento(l.id, {
      taxa_paga: true,
      data_pagamento_taxa: new Date().toISOString().split('T')[0],
    })
    await registrarLog(
      'lancamentos',
      l.id,
      l.codigo_imovel,
      'taxa_paga',
      l.taxa_paga,
      true,
      user?.email || 'gestor',
    )
    await carregar()
  }

  async function handleExcluir(l: Lancamento) {
    if (!window.confirm(`Excluir o lançamento do imóvel ${l.codigo_imovel}?`)) return
    await excluirLancamento(l.id)
    await registrarLog(
      'lancamentos',
      l.id,
      l.codigo_imovel,
      'exclusão',
      l.status,
      null,
      user?.email || 'gestor',
    )
    await carregar()
  }

  async function handlePagarCaptacaoNovamente(l: Lancamento) {
    await atualizarLancamento(l.id, { pagar_captacao_novamente: !l.pagar_captacao_novamente })
    await registrarLog(
      'lancamentos',
      l.id,
      l.codigo_imovel,
      'pagar_captacao_novamente',
      l.pagar_captacao_novamente,
      !l.pagar_captacao_novamente,
      user?.email || 'gestor',
    )
    await carregar()
  }

  const captadores = ativos
  const alugadores = ativos

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lançamentos</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Um registro por imóvel/contrato. Status automático: Captado → Aguardando taxa → Alugado.
          </p>
        </div>
        <Dialog
          open={dialogAberto}
          onOpenChange={(aberto) => {
            setDialogAberto(aberto)
            if (!aberto) resetForm()
          }}
        >
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" /> Novo lançamento
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Novo lançamento de imóvel</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCriar} className="space-y-4">
              {erros.map((e) => (
                <Alert key={e} variant="destructive" role="alert">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  <AlertDescription>{e}</AlertDescription>
                </Alert>
              ))}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="l-codigo">Código do imóvel *</Label>
                  <Input
                    id="l-codigo"
                    value={codigoImovel}
                    onChange={(e) => setCodigoImovel(e.target.value)}
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="l-captador">Quem captou *</Label>
                  <Select value={captadorId} onValueChange={setCaptadorId} required>
                    <SelectTrigger id="l-captador">
                      <SelectValue placeholder="Selecione da lista" />
                    </SelectTrigger>
                    <SelectContent>
                      {captadores.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nome} ({p.tipo === 'corretor' ? 'Corretor' : 'Captador CLT'})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="l-data-capt">Data da captação *</Label>
                  <Input
                    id="l-data-capt"
                    type="date"
                    value={dataCaptacao}
                    onChange={(e) => setDataCaptacao(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="l-alugou">Quem alugou</Label>
                  <Select value={alugouId} onValueChange={setAlugouId}>
                    <SelectTrigger id="l-alugou">
                      <SelectValue placeholder="(ainda não alugado)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">— ainda não alugado —</SelectItem>
                      {alugadores.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nome} ({p.tipo === 'corretor' ? 'Corretor' : 'Captador CLT'})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="l-data-assin">Data de assinatura do contrato</Label>
                  <Input
                    id="l-data-assin"
                    type="date"
                    value={dataAssinatura}
                    onChange={(e) => setDataAssinatura(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="l-taxa">Valor da taxa de contrato (R$)</Label>
                  <Input
                    id="l-taxa"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={taxaContrato}
                    onChange={(e) => setTaxaContrato(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="l-taxa-paga">Taxa paga?</Label>
                  <div className="flex items-center gap-3 h-10">
                    <Switch id="l-taxa-paga" checked={taxaPaga} onCheckedChange={setTaxaPaga} />
                    <span className="text-sm text-muted-foreground">
                      {taxaPaga ? 'Sim' : 'Não'}
                    </span>
                  </div>
                </div>
                {taxaPaga && (
                  <div className="space-y-2">
                    <Label htmlFor="l-data-pag">Data de pagamento da taxa</Label>
                    <Input
                      id="l-data-pag"
                      type="date"
                      value={dataPagamentoTaxa}
                      onChange={(e) => setDataPagamentoTaxa(e.target.value)}
                    />
                  </div>
                )}
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="l-obs">Observações</Label>
                  <Input
                    id="l-obs"
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    autoComplete="off"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogAberto(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Lançar'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="w-4 h-4" aria-hidden="true" /> Imóveis lançados (
            {lancamentos.length})
          </CardTitle>
          <CardDescription>
            Comissão só conta com contrato assinado E taxa paga — no mês da data mais recente entre
            as duas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-muted-foreground py-8 text-center">Carregando…</p>
          ) : lancamentos.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center">Nenhum lançamento ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Imóvel</TableHead>
                    <TableHead>Captou</TableHead>
                    <TableHead>Captação</TableHead>
                    <TableHead>Alugou</TableHead>
                    <TableHead>Assinatura</TableHead>
                    <TableHead>Taxa</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Mês da comissão</TableHead>
                    <TableHead>Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lancamentos.map((l) => {
                    const conta = comissaoConta(l)
                    const repetido =
                      lancamentos.filter(
                        (o) =>
                          o.codigo_imovel.trim().toLowerCase() ===
                          l.codigo_imovel.trim().toLowerCase(),
                      ).length > 1
                    return (
                      <TableRow key={l.id}>
                        <TableCell className="font-medium">
                          {l.codigo_imovel}
                          {repetido && (
                            <Badge
                              variant="outline"
                              className="ml-2 text-amber-600 border-amber-600"
                            >
                              repetido
                            </Badge>
                          )}
                          {l.pagar_captacao_novamente && (
                            <Badge variant="outline" className="ml-2 text-blue-600 border-blue-600">
                              captação paga de novo
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{l.expand?.captador_id?.nome || '—'}</TableCell>
                        <TableCell>
                          {l.data_captacao ? formatarDataBR(l.data_captacao) : '—'}
                        </TableCell>
                        <TableCell>{l.expand?.alugou_id?.nome || '—'}</TableCell>
                        <TableCell>
                          {l.data_assinatura ? formatarDataBR(l.data_assinatura) : '—'}
                        </TableCell>
                        <TableCell>
                          {formatarMoeda(Number(l.taxa_contrato) || 0)}
                          {!l.taxa_paga && l.alugou_id && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="ml-2 h-7"
                              onClick={() => handlePagarTaxa(l)}
                            >
                              registrar pagamento
                            </Button>
                          )}
                          {l.taxa_paga && l.data_pagamento_taxa && (
                            <span className="block text-xs text-muted-foreground">
                              paga em {formatarDataBR(l.data_pagamento_taxa)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={l.status === 'alugado' ? 'default' : 'secondary'}>
                            {STATUS_LABEL[l.status] || l.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{conta ? mesDaComissaoLabel(l) : '—'}</TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            {conta && (
                              <Button
                                size="sm"
                                variant={l.pagar_captacao_novamente ? 'default' : 'outline'}
                                onClick={() => handlePagarCaptacaoNovamente(l)}
                              >
                                {l.pagar_captacao_novamente ? 'desfazer' : 'realugado?'}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleExcluir(l)}
                              aria-label={`Excluir lançamento do imóvel ${l.codigo_imovel}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" aria-hidden="true" />
                            </Button>
                          </div>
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
      {mesesFechados.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Meses fechados: {mesesFechados.join(', ')}. Lançamento que afete mês fechado deve entrar
          como AJUSTE no mês aberto (painel do administrador).
        </p>
      )}
    </div>
  )
}

function mesDaComissaoLabel(l: Lancamento): string {
  const datas = [l.data_assinatura, l.data_pagamento_taxa].filter(Boolean) as string[]
  if (datas.length < 2) return '—'
  datas.sort()
  const mes = datas[datas.length - 1].slice(0, 7)
  const [ano, m] = mes.split('-')
  return `${m}/${ano}`
}
