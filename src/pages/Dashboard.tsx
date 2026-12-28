import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { listarLocacoes, Locacao } from '@/services/locacoes'
import { listarApuracoes, Apuracao } from '@/services/apuracoes'
import {
  formatarMoeda,
  formatarMesReferencia,
  formatarDataBR,
  calcularQuintoDiaUtil,
} from '@/lib/comissoes'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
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
  Zap,
  CalendarDays,
  DollarSign,
  PiggyBank,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  Building,
  Users,
} from 'lucide-react'

export default function Dashboard() {
  const [locacoes, setLocacoes] = useState<Locacao[]>([])
  const [apuracoes, setApuracoes] = useState<Apuracao[]>([])
  const [carregando, setCarregando] = useState(true)

  // Mês selecionado para visualização no painel (padrão: 2027-01 ou mês atual)
  const [mesFiltro, setMesFiltro] = useState<string>('2027-01')

  useEffect(() => {
    document.title = 'Painel Geral | Sistema de Comissões Imobiliárias'
    carregarDados()
  }, [])

  async function carregarDados() {
    setCarregando(true)
    const [locs, apurs] = await Promise.all([listarLocacoes(), listarApuracoes()])
    setLocacoes(locs)
    setApuracoes(apurs)

    // Se houver locações, ajustar para o mês mais recente se o default não tiver
    if (locs.length > 0) {
      const meses = Array.from(new Set(locs.map((l) => l.mes_primeiro_aluguel))).filter(Boolean)
      if (meses.includes('2027-01')) {
        setMesFiltro('2027-01')
      } else if (meses[0]) {
        setMesFiltro(meses[0])
      }
    }
    setCarregando(false)
  }

  // Locações do mês selecionado
  const locacoesDoMes = locacoes.filter((l) => l.mes_primeiro_aluguel === mesFiltro)

  // Totais do mês
  const totalTaxasMes = locacoesDoMes.reduce(
    (acc, curr) => acc + (Number(curr.taxa_contrato) || 0),
    0,
  )
  const totalComissaoMes = locacoesDoMes.reduce(
    (acc, curr) => acc + (Number(curr.comissao_corretor_mes) || 0),
    0,
  )
  const totalReservaAbrilMes = locacoesDoMes.reduce(
    (acc, curr) => acc + (Number(curr.reserva_abril_valor) || 0),
    0,
  )
  const totalImobiliariaMes = locacoesDoMes.reduce(
    (acc, curr) => acc + (Number(curr.comissao_imobiliaria) || 0),
    0,
  )

  // Data prevista do 5º dia útil para o mês filtrado
  const dataQuintoDiaUtil = calcularQuintoDiaUtil(mesFiltro)

  // Status de apuração do mês filtrado
  const apuracaoDoMes = apuracoes.find((a) => a.mes_referencia === mesFiltro)

  // Meses únicos para o seletor
  const listaMeses = Array.from(
    new Set([
      '2027-01',
      '2026-12',
      ...locacoes.map((l) => l.mes_primeiro_aluguel),
      ...apuracoes.map((a) => a.mes_referencia),
    ]),
  )
    .sort()
    .reverse()

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      {/* Top Banner & Ações Rápidas */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Painel do Gestor</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Visão consolidada do mês: locações fechadas, valores apurados e pagamentos no 5º dia
            útil.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor de Mês do Primeiro Aluguel */}
          <div className="flex items-center gap-2 bg-muted/60 p-1 rounded-lg border">
            <CalendarDays className="w-4 h-4 ml-2 text-muted-foreground" aria-hidden="true" />
            <label
              htmlFor="mes-filtro-select"
              className="text-xs font-medium text-muted-foreground"
            >
              1º Aluguel:
            </label>
            <select
              id="mes-filtro-select"
              value={mesFiltro}
              onChange={(e) => setMesFiltro(e.target.value)}
              className="bg-transparent text-sm font-semibold text-foreground focus:outline-none pr-2 cursor-pointer"
            >
              {listaMeses.map((m) => (
                <option key={m} value={m} className="bg-background text-foreground">
                  {formatarMesReferencia(m)}
                </option>
              ))}
            </select>
          </div>

          <Button asChild className="shadow-sm">
            <Link to="/fechamento">
              <Zap className="w-4 h-4 mr-2" aria-hidden="true" />
              Novo Fechamento Rápido
            </Link>
          </Button>

          <Button asChild variant="outline">
            <Link to="/apuracao">
              <CalendarDays className="w-4 h-4 mr-2" aria-hidden="true" />
              Apuração Mensal
            </Link>
          </Button>
        </div>
      </div>

      {/* Cards de Métricas do Mês */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Locações fechadas */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Locações Fechadas ({formatarMesReferencia(mesFiltro)})
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{locacoesDoMes.length} contratos</div>
            <p className="text-xs text-muted-foreground mt-1">
              Total em taxas:{' '}
              <span className="font-semibold text-foreground">{formatarMoeda(totalTaxasMes)}</span>
            </p>
          </CardContent>
        </Card>

        {/* Card 2: A Pagar no 5º Dia Útil */}
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-primary">
              Comissões no 5º Dia Útil
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center">
              <DollarSign className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{formatarMoeda(totalComissaoMes)}</div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
              <Clock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>
                Data prevista:{' '}
                <strong className="text-foreground">{formatarDataBR(dataQuintoDiaUtil)}</strong>
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Reserva de Abril */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Reserva de Abril (deste mês)
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
              <PiggyBank className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatarMoeda(totalReservaAbrilMes)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Guardada e acumulada por corretor</p>
          </CardContent>
        </Card>

        {/* Card 4: Retenção Imobiliária / CLT */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Retenção Imobiliária / CLT
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center">
              <Building className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatarMoeda(totalImobiliariaMes)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Captações CLT e parcela da imobiliária
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Status da Apuração do Mês */}
      <div className="p-4 rounded-xl border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center ${
              apuracaoDoMes
                ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
            }`}
          >
            {apuracaoDoMes ? (
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Clock className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h2 className="text-base font-semibold">
              Apuração de {formatarMesReferencia(mesFiltro)}:{' '}
              {apuracaoDoMes ? (
                <span className="text-green-600 dark:text-green-400">
                  Encerrada ({apuracaoDoMes.status === 'paga' ? 'Paga' : 'Pagamento Agendado'})
                </span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">Em Aberto / Em Andamento</span>
              )}
            </h2>
            <p className="text-xs text-muted-foreground">
              {apuracaoDoMes
                ? `Apuração realizada em ${formatarDataBR(apuracaoDoMes.data_encerramento)}. Pagamento no 5º dia útil: ${formatarDataBR(
                    apuracaoDoMes.data_pagamento,
                  )}.`
                : `Ao final do mês de ${formatarMesReferencia(
                    mesFiltro,
                  )}, encerre a apuração para fixar os valores e agendar o 5º dia útil (${formatarDataBR(
                    dataQuintoDiaUtil,
                  )}).`}
            </p>
          </div>
        </div>

        <Button asChild variant={apuracaoDoMes ? 'outline' : 'default'} size="sm">
          <Link to="/apuracao">
            {apuracaoDoMes ? 'Ver Detalhes da Apuração' : 'Encerrar Apuração do Mês'}
            <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {/* Tabela de Locações do Mês */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle>
              <h2>Locações do Mês ({formatarMesReferencia(mesFiltro)})</h2>
            </CardTitle>
            <CardDescription>
              Contratos com 1º aluguel em {mesFiltro} e divisão de comissão calculada
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/corretores">
              <Users className="w-4 h-4 mr-2" aria-hidden="true" />
              Ver Corretores
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-muted-foreground text-center py-8">Carregando dados das locações…</p>
          ) : locacoesDoMes.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-muted-foreground text-sm">
                Nenhuma locação registrada para o mês de primeiro aluguel em{' '}
                {formatarMesReferencia(mesFiltro)}.
              </p>
              <Button asChild size="sm">
                <Link to="/fechamento">
                  <Zap className="w-4 h-4 mr-2" aria-hidden="true" />
                  Registrar Primeiro Fechamento
                </Link>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableCaption>
                  Lista de locações com primeiro aluguel em {formatarMesReferencia(mesFiltro)}
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Imóvel</TableHead>
                    <TableHead scope="col">Corretor</TableHead>
                    <TableHead scope="col">Captação</TableHead>
                    <TableHead scope="col" className="text-right">
                      Taxa Contrato
                    </TableHead>
                    <TableHead scope="col" className="text-center">
                      Faixa
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Comissão Mês
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Reserva Abril
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Imobiliária
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {locacoesDoMes.map((loc) => {
                    const ehClt = loc.tipo_captador === 'clt'
                    return (
                      <TableRow key={loc.id}>
                        <TableCell className="font-medium">
                          <div>{loc.imovel_nome}</div>
                          {loc.locatario_nome && (
                            <div className="text-xs text-muted-foreground">
                              Locatário: {loc.locatario_nome}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Link
                            to={`/corretores/${loc.corretor_id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {loc.expand?.corretor_id?.nome || 'Corretor'}
                          </Link>
                        </TableCell>
                        <TableCell>
                          {ehClt ? (
                            <Badge
                              variant="secondary"
                              className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
                            >
                              CLT da Imobiliária (só locação)
                            </Badge>
                          ) : (
                            <Badge variant="outline">
                              {loc.captador_nome || 'Captador Externo'}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatarMoeda(loc.taxa_contrato)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className="font-mono text-xs">
                            {loc.faixa_aplicada || '0-14'} ({loc.percentual_total}%)
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-primary">
                          {formatarMoeda(loc.comissao_corretor_mes)}
                          <div className="text-[10px] text-muted-foreground font-normal">
                            {loc.percentual_mes}% no 5º dia útil
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium text-amber-600 dark:text-amber-400">
                          {formatarMoeda(loc.reserva_abril_valor)}
                          <div className="text-[10px] text-muted-foreground font-normal">
                            {loc.percentual_abril}% acumulado
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatarMoeda(loc.comissao_imobiliaria)}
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
