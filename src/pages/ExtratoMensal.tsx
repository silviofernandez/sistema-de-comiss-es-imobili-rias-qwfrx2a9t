import { useEffect, useMemo, useState } from 'react'
import {
  carregarExtratosDoMes,
  ExtratoPessoa,
  listarMesesFechados,
  fecharMes,
  mesEstaFechado,
  MesFechado,
} from '@/services/extratos'
import { Pessoa } from '@/services/pessoas'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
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
import { Separator } from '@/components/ui/separator'
import { FileDown, Lock } from 'lucide-react'
import { formatarMoeda, formatarDataBR } from '@/lib/comissoes'
import { useAuth, nivelEfetivo } from '@/contexts/AuthContext'

function mesesRecentes(qtd = 18): string[] {
  const lista: string[] = []
  const d = new Date()
  for (let i = 0; i < qtd; i++) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1)
    lista.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`)
  }
  return lista
}

function nomeMes(mes: string): string {
  const [ano, m] = mes.split('-')
  const nomes = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ]
  return `${nomes[Number(m) - 1]} de ${ano}`
}

/** Exportação em PDF: abre a janela de impressão com o extrato formatado (o usuário salva como PDF). */
function exportarPDF(extrato: ExtratoPessoa, mes: string) {
  const janela = window.open('', '_blank', 'width=900,height=700')
  if (!janela) return
  const linhas = extrato.linhas
    .map(
      (l) => `<tr>
        <td>${l.codigo}</td>
        <td>${l.dataCaptacao || '—'}</td>
        <td>${l.quemAlugouNome}</td>
        <td>${l.dataContou ? formatarDataBR(l.dataContou) : '—'}</td>
        <td style="text-align:right">${formatarMoeda(l.valor)}</td>
      </tr>`,
    )
    .join('')
  const cabecalhos =
    extrato.tipo === 'captador_clt'
      ? ['Imóvel', 'Captação', 'Alugou', 'Data que contou', 'Valor']
      : ['Imóvel', 'Participação', 'Taxa', 'Comissão', 'Reserva abril']
  const corpo =
    extrato.tipo === 'captador_clt'
      ? linhas
      : extrato.linhas
          .map(
            (l) => `<tr>
        <td>${l.codigo}</td>
        <td>${l.participacao}</td>
        <td style="text-align:right">${formatarMoeda(l.taxa)}</td>
        <td style="text-align:right">${formatarMoeda(l.valor)}</td>
        <td style="text-align:right">${formatarMoeda(l.valorReserva)}</td>
      </tr>`,
          )
          .join('')
  janela.document
    .write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Extrato ${extrato.pessoa.nome} — ${nomeMes(mes)}</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ccc;padding:6px 8px;font-size:12px;text-align:left}th{background:#f4f4f4}tfoot td{font-weight:bold;background:#fafafa}</style>
    </head><body>
    <h1>Extrato mensal — ${extrato.pessoa.nome}</h1>
    <p>Tipo: ${extrato.tipo === 'captador_clt' ? 'Captador CLT' : 'Corretor'} · Mês: ${nomeMes(mes)} · Situação: ${extrato.situacao === 'aberto' ? 'aberto' : 'fechado'}</p>
    <p>Captados no mês: ${extrato.totalCaptado} · Alugados no mês: ${extrato.totalAlugado} · ${extrato.faixaNome} · ${extrato.faixaDetalhe}</p>
    <table><thead><tr>${cabecalhos.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${extrato.tipo === 'captador_clt' ? linhas : corpo}</tbody>
    <tfoot><tr><td colspan="${cabecalhos.length - 1}">Total a receber no mês</td><td style="text-align:right">${formatarMoeda(extrato.totalReceber)}</td></tr>
    ${extrato.tipo === 'corretor' ? `<tr><td colspan="${cabecalhos.length - 1}">Reserva do mês (para abril)</td><td style="text-align:right">${formatarMoeda(extrato.totalReserva)}</td></tr>` : ''}</tfoot></table>
    <p style="margin-top:16px;font-size:11px">Valor de comissão, sem DSR, salário e adicionais.</p>
    </body></html>`)
  janela.document.close()
  janela.focus()
  janela.print()
}

export default function ExtratoMensalPage() {
  const { user } = useAuth()
  const nivel = nivelEfetivo(user!)
  const podeFecharMes = nivel === 'total'
  const [mes, setMes] = useState(mesesRecentes(1)[0])
  const [pessoaFiltro, setPessoaFiltro] = useState<string>('todas')
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [extratos, setExtratos] = useState<ExtratoPessoa[]>([])
  const [fechados, setFechados] = useState<MesFechado[]>([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    carregar()
  }, [])

  async function carregar() {
    setCarregando(true)
    const [res, mf] = await Promise.all([carregarExtratosDoMes(mes), listarMesesFechados()])
    setPessoas(res.extratos.map((e) => e.pessoa).length ? res.extratos.map((e) => e.pessoa) : [])
    setExtratos(res.extratos)
    setFechados(mf)
    setCarregando(false)
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes])

  async function handleFecharMes() {
    if (!window.confirm(`Fechar o mês ${nomeMes(mes)}? Mês fechado não muda mais.`)) return
    const total = extratos.reduce((s, e) => s + e.totalReceber, 0)
    await fecharMes(mes, { totalAPagar: Math.round(total * 100) / 100 })
    await carregar()
  }

  const listaMeses = mesesRecentes(18)
  const fechado = mesEstaFechado(fechados, mes)
  const filtrados = useMemo(
    () =>
      pessoaFiltro === 'todas' ? extratos : extratos.filter((e) => e.pessoa.id === pessoaFiltro),
    [extratos, pessoaFiltro],
  )
  const totalGeral = filtrados.reduce((s, e) => s + e.totalReceber, 0)
  const totalReservaGeral = filtrados.reduce((s, e) => s + e.totalReserva, 0)

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Extrato mensal</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Filtro por pessoa e mês, com exportação em PDF. Tela geral do gestor com total de cada
            pessoa.
          </p>
        </div>
        <div className="flex gap-3 items-end">
          <div className="space-y-1.5">
            <Label htmlFor="e-mes">Mês</Label>
            <Select value={mes} onValueChange={setMes}>
              <SelectTrigger id="e-mes" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {listaMeses.map((m) => (
                  <SelectItem key={m} value={m}>
                    {nomeMes(m)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="e-pessoa">Pessoa</Label>
            <Select value={pessoaFiltro} onValueChange={setPessoaFiltro}>
              <SelectTrigger id="e-pessoa" className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as pessoas</SelectItem>
                {pessoas.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {podeFecharMes && (
            <Button
              variant={fechado ? 'secondary' : 'destructive'}
              onClick={handleFecharMes}
              disabled={fechado}
            >
              <Lock className="w-4 h-4 mr-2" aria-hidden="true" />
              {fechado ? 'Mês fechado' : 'Fechar mês'}
            </Button>
          )}
        </div>
      </div>

      {fechado && (
        <p className="text-sm rounded-md bg-secondary px-3 py-2">
          Este mês está fechado: lançamentos não alteram o extrato. Correções entram como AJUSTE no
          mês aberto (administrador).
        </p>
      )}

      {carregando ? (
        <p className="text-muted-foreground py-8 text-center">Carregando…</p>
      ) : filtrados.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center">
          Nenhum extrato para o filtro escolhido.
        </p>
      ) : (
        <div className="space-y-6">
          {filtrados.map((e) => (
            <Card key={e.pessoa.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-xl">
                      {e.pessoa.nome}
                      <Badge variant={e.tipo === 'captador_clt' ? 'secondary' : 'default'}>
                        {e.tipo === 'captador_clt' ? 'Captador CLT' : 'Corretor'}
                      </Badge>
                      <Badge variant={e.situacao === 'aberto' ? 'outline' : 'secondary'}>
                        {e.situacao === 'aberto' ? 'aberto' : 'fechado'}
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      {nomeMes(e.mes)} · Total captado: {e.totalCaptado} · Total alugado:{' '}
                      {e.totalAlugado} · {e.faixaNome} · {e.faixaDetalhe}
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={() => exportarPDF(e, e.mes)}>
                    <FileDown className="w-4 h-4 mr-2" aria-hidden="true" /> PDF
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Imóvel</TableHead>
                        {e.tipo === 'corretor' && <TableHead>Participação</TableHead>}
                        <TableHead>Captação</TableHead>
                        {e.tipo === 'corretor' && <TableHead>Taxa</TableHead>}
                        <TableHead>Alugou</TableHead>
                        <TableHead>Data que contou</TableHead>
                        <TableHead className="text-right">
                          {e.tipo === 'corretor' ? 'Comissão' : 'Valor'}
                        </TableHead>
                        {e.tipo === 'corretor' && (
                          <TableHead className="text-right">Reserva abril</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {e.linhas.map((l) => (
                        <TableRow key={l.lancamentoId}>
                          <TableCell className="font-medium">{l.codigo}</TableCell>
                          {e.tipo === 'corretor' && <TableCell>{l.participacao}</TableCell>}
                          <TableCell>
                            {l.dataCaptacao
                              ? new Date(`${l.dataCaptacao}T12:00:00`).toLocaleDateString('pt-BR')
                              : '—'}
                          </TableCell>
                          {e.tipo === 'corretor' && <TableCell>{formatarMoeda(l.taxa)}</TableCell>}
                          <TableCell>{l.quemAlugouNome}</TableCell>
                          <TableCell>{l.dataContou ? formatarDataBR(l.dataContou) : '—'}</TableCell>
                          <TableCell className="text-right">{formatarMoeda(l.valor)}</TableCell>
                          {e.tipo === 'corretor' && (
                            <TableCell className="text-right">
                              {formatarMoeda(l.valorReserva)}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <Separator className="my-4" />
                <div className="flex flex-wrap gap-6 justify-end text-sm">
                  {e.tipo === 'corretor' && (
                    <div>
                      <span className="text-muted-foreground">Reserva do mês (para abril): </span>
                      <span className="font-semibold">{formatarMoeda(e.totalReserva)}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-muted-foreground">Total a receber no mês: </span>
                    <span className="font-bold text-lg">{formatarMoeda(e.totalReceber)}</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-3 text-right">
                  Valor de comissão, sem DSR, salário e adicionais.
                </p>
              </CardContent>
            </Card>
          ))}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Total geral do mês</CardTitle>
              <CardDescription>Visão geral do gestor — soma dos extratos exibidos.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-8">
              <div>
                <p className="text-sm text-muted-foreground">Total a pagar no mês</p>
                <p className="text-2xl font-bold">{formatarMoeda(totalGeral)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Reserva acumulada para abril</p>
                <p className="text-2xl font-bold">{formatarMoeda(totalReservaGeral)}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
