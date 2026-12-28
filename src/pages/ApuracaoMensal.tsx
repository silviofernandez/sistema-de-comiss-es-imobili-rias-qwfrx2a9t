import { useState, useEffect } from 'react'
import {
  listarApuracoes,
  encerrarMesApura,
  marcarApuracaoComoPaga,
  Apuracao,
} from '@/services/apuracoes'
import { listarLocacoes, Locacao } from '@/services/locacoes'
import {
  formatarMoeda,
  formatarMesReferencia,
  formatarDataBR,
  calcularQuintoDiaUtil,
} from '@/lib/comissoes'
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
  CalendarCheck2,
  Clock,
  DollarSign,
  PiggyBank,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  Calendar,
  Lock,
} from 'lucide-react'

export default function ApuracaoMensalPage() {
  const [apuracoes, setApuracoes] = useState<Apuracao[]>([])
  const [locacoes, setLocacoes] = useState<Locacao[]>([])
  const [carregando, setCarregando] = useState(true)

  // Dialog para encerrar novo mês
  const [dialogAberto, setDialogAberto] = useState(false)
  const [mesParaEncerrar, setMesParaEncerrar] = useState<string>('2027-01')
  const [observacoesEncerra, setObservacoesEncerra] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erroModal, setErroModal] = useState('')
  const [sucessoMsg, setSucessoMsg] = useState('')

  useEffect(() => {
    document.title = 'Apuração Mensal | Sistema de Comissões Imobiliárias'
    carregarDados()
  }, [])

  async function carregarDados() {
    setCarregando(true)
    const [apurs, locs] = await Promise.all([listarApuracoes(), listarLocacoes()])
    setApuracoes(apurs)
    setLocacoes(locs)
    setCarregando(false)
  }

  // Previsão do encerramento do mês escolhido no modal
  const locacoesDoMesModal = locacoes.filter((l) => l.mes_primeiro_aluguel === mesParaEncerrar)
  const totalTaxasModal = locacoesDoMesModal.reduce(
    (acc, curr) => acc + (Number(curr.taxa_contrato) || 0),
    0,
  )
  const totalComissoesModal = locacoesDoMesModal.reduce(
    (acc, curr) => acc + (Number(curr.comissao_corretor_mes) || 0),
    0,
  )
  const totalReservaAbrilModal = locacoesDoMesModal.reduce(
    (acc, curr) => acc + (Number(curr.reserva_abril_valor) || 0),
    0,
  )
  const dataQuintoDiaUtilModal = calcularQuintoDiaUtil(mesParaEncerrar)

  async function handleEncerrarMes(e: React.FormEvent) {
    e.preventDefault()
    setErroModal('')
    setSucessoMsg('')

    if (locacoesDoMesModal.length === 0) {
      setErroModal(
        `Não há locações cadastradas com primeiro aluguel em ${formatarMesReferencia(mesParaEncerrar)}. Registre fechamentos antes de encerrar o mês.`,
      )
      return
    }

    setSalvando(true)
    try {
      await encerrarMesApura(mesParaEncerrar, observacoesEncerra)
      setSucessoMsg(
        `Apuração de ${formatarMesReferencia(mesParaEncerrar)} encerrada com sucesso! Pagamento agendado para ${formatarDataBR(dataQuintoDiaUtilModal)}.`,
      )
      setDialogAberto(false)
      await carregarDados()
    } catch (err: unknown) {
      setErroModal((err as { message?: string })?.message || 'Erro ao encerrar apuração do mês.')
    } finally {
      setSalvando(false)
    }
  }

  async function handleMarcarPaga(id: string) {
    try {
      await marcarApuracaoComoPaga(id)
      await carregarDados()
    } catch (err) {
      console.error('Erro ao marcar apuração como paga:', err)
    }
  }

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Apuração Mensal</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Encerramento do mês do primeiro aluguel, consolidação das comissões e agendamento de
            pagamento no 5º dia útil.
          </p>
        </div>

        <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
          <DialogTrigger asChild>
            <Button className="shadow-sm">
              <Lock className="w-4 h-4 mr-2" aria-hidden="true" />
              Encerrar Apuração de Mês
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Encerrar Mês de Apuração</DialogTitle>
              <DialogDescription>
                Consolida todas as locações pagas no mês do primeiro aluguel e agenda o pagamento
                para o 5º dia útil do mês seguinte.
              </DialogDescription>
            </DialogHeader>

            {erroModal && (
              <Alert variant="destructive" role="alert" className="my-2">
                <AlertCircle className="h-4 w-4 mr-2" aria-hidden="true" />
                <AlertDescription>{erroModal}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleEncerrarMes} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="mes-encerra-input">
                  Mês do 1º Aluguel a Encerrar{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="mes-encerra-input"
                  type="month"
                  value={mesParaEncerrar}
                  onChange={(e) => setMesParaEncerrar(e.target.value)}
                  required
                />
              </div>

              {/* Prévia do Mês */}
              <div className="p-3.5 rounded-lg border bg-muted/40 space-y-2 text-xs">
                <div className="font-semibold text-foreground flex items-center justify-between">
                  <span>Locações localizadas:</span>
                  <Badge variant="outline">{locacoesDoMesModal.length} contratos</Badge>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Total Taxas:</span>
                  <span className="font-semibold text-foreground">
                    {formatarMoeda(totalTaxasModal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Comissões a Pagar no Mês:</span>
                  <span className="font-bold text-primary">
                    {formatarMoeda(totalComissoesModal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Reserva de Abril deste mês:</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {formatarMoeda(totalReservaAbrilModal)}
                  </span>
                </div>
                <div className="pt-1.5 border-t flex items-center justify-between text-primary font-semibold">
                  <span>Data do 5º dia útil (pagamento):</span>
                  <span>{formatarDataBR(dataQuintoDiaUtilModal)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="obs-encerra-input">Observações de Fechamento</Label>
                <Input
                  id="obs-encerra-input"
                  placeholder="Ex: Todas as taxas conferidas com o extrato bancário"
                  value={observacoesEncerra}
                  onChange={(e) => setObservacoesEncerra(e.target.value)}
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="ghost" onClick={() => setDialogAberto(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={salvando || locacoesDoMesModal.length === 0}>
                  {salvando ? 'Encerrando…' : 'Confirmar e Encerrar Mês'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {sucessoMsg && (
        <Alert
          className="border-green-500/50 bg-green-50/50 text-green-800 dark:bg-green-950/30 dark:text-green-300"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 mr-2" aria-hidden="true" />
          <AlertDescription>{sucessoMsg}</AlertDescription>
        </Alert>
      )}

      {/* Explicação da Regra de Ciclo */}
      <div className="p-4 rounded-xl border bg-muted/20 text-xs text-muted-foreground space-y-1">
        <div className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
          <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
          Ciclo de Apuração e Pagamento (Regra da Imobiliária)
        </div>
        <p>
          Exemplo prático: Locação fechada em dezembro/2026. O cliente paga o primeiro aluguel em
          janeiro/2027. A taxa de contrato é a base de comissão. Encerra-se janeiro, apura-se tudo
          pago referente ao primeiro aluguel e paga-se aos corretores no{' '}
          <strong>5º dia útil de fevereiro</strong>.
        </p>
      </div>

      {/* Tabela de Apurações Encerradas */}
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Histórico de Apurações Mensais ({apuracoes.length})</h2>
          </CardTitle>
          <CardDescription>
            Relação dos meses encerrados, valores totais e datas agendadas de pagamento
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-center text-muted-foreground py-8">Carregando apurações…</p>
          ) : apuracoes.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-muted-foreground text-sm">Nenhuma apuração encerrada ainda.</p>
              <Button onClick={() => setDialogAberto(true)} size="sm">
                <Lock className="w-4 h-4 mr-2" aria-hidden="true" />
                Encerrar Primeira Apuração
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {apuracoes.map((ap) => (
                <div key={ap.id} className="rounded-xl border p-5 bg-card shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-bold text-foreground">
                          Apuração: {formatarMesReferencia(ap.mes_referencia)}
                        </h3>
                        <Badge
                          variant={ap.status === 'paga' ? 'default' : 'outline'}
                          className={
                            ap.status === 'paga'
                              ? 'bg-green-600 text-white'
                              : 'border-amber-400 text-amber-700 dark:text-amber-300'
                          }
                        >
                          {ap.status === 'paga' ? 'Pagamento Realizado' : 'Pagamento Agendado'}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Encerrada em: <strong>{formatarDataBR(ap.data_encerramento)}</strong> •
                        Total de <strong>{ap.total_locacoes}</strong> contratos fechados
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {ap.status === 'agendada' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleMarcarPaga(ap.id)}
                          className="text-xs"
                        >
                          <CheckCircle2
                            className="w-3.5 h-3.5 mr-1 text-green-600"
                            aria-hidden="true"
                          />
                          Marcar como Pago
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Detalhes Financeiros */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div className="p-3 rounded-lg bg-muted/30">
                      <div className="text-xs text-muted-foreground">Total em Taxas</div>
                      <div className="text-lg font-bold text-foreground">
                        {formatarMoeda(ap.total_taxas)}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                      <div className="text-xs text-primary font-medium">A Pagar no 5º Dia Útil</div>
                      <div className="text-lg font-bold text-primary">
                        {formatarMoeda(ap.total_comissoes_mes)}
                      </div>
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-primary" aria-hidden="true" />
                        <span>
                          Data: <strong>{formatarDataBR(ap.data_pagamento)}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40">
                      <div className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                        Reserva de Abril
                      </div>
                      <div className="text-lg font-bold text-amber-700 dark:text-amber-400">
                        {formatarMoeda(ap.total_reserva_abril)}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Guardado para abril
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-muted/30">
                      <div className="text-xs text-muted-foreground">Data do Pagamento</div>
                      <div className="text-base font-bold text-foreground">
                        {formatarDataBR(ap.data_pagamento)}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        5º dia útil do mês seguinte
                      </div>
                    </div>
                  </div>

                  {/* Resumo por Corretor (se disponível) */}
                  {ap.resumo_corretores && ap.resumo_corretores.length > 0 && (
                    <div className="pt-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                        Comissões por Corretor:
                      </div>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="text-xs">
                              <TableHead scope="col">Corretor</TableHead>
                              <TableHead scope="col" className="text-center">
                                Locações
                              </TableHead>
                              <TableHead scope="col" className="text-right">
                                Taxas Geradas
                              </TableHead>
                              <TableHead scope="col" className="text-right">
                                Comissão no 5º Dia Útil
                              </TableHead>
                              <TableHead scope="col" className="text-right">
                                Reserva de Abril
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody className="text-xs">
                            {ap.resumo_corretores.map((r, idx) => (
                              <TableRow key={idx}>
                                <TableCell className="font-semibold">{r.corretorNome}</TableCell>
                                <TableCell className="text-center">{r.locacoesCount}</TableCell>
                                <TableCell className="text-right">
                                  {formatarMoeda(r.totalTaxas)}
                                </TableCell>
                                <TableCell className="text-right font-bold text-primary">
                                  {formatarMoeda(r.comissaoMes)}
                                </TableCell>
                                <TableCell className="text-right font-medium text-amber-600 dark:text-amber-400">
                                  {formatarMoeda(r.reservaAbril)}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}

                  {ap.observacoes && (
                    <div className="text-xs text-muted-foreground pt-1 italic">
                      Nota do gestor: &ldquo;{ap.observacoes}&rdquo;
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
