import { useEffect, useMemo, useState } from 'react'
import {
  carregarExtratosDoMes,
  ExtratoPessoa,
  listarMesesFechados,
  MesFechado,
} from '@/services/extratos'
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
import { FileDown } from 'lucide-react'
import { formatarMoeda, formatarDataBR } from '@/lib/comissoes'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from '@/hooks/use-toast'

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
  if (!janela) {
    toast({
      title: 'Não foi possível abrir a janela do PDF (pop-up bloqueado).',
      variant: 'destructive',
    })
    return
  }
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

export default function MeuExtratoPage() {
  const { user } = useAuth()
  const [mes, setMes] = useState(mesesRecentes(1)[0])
  const [extrato, setExtrato] = useState<ExtratoPessoa | null>(null)
  const [fechados, setFechados] = useState<MesFechado[]>([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    if (!user?.pessoaId) {
      setCarregando(false)
      return
    }
    let vivo = true
    ;(async () => {
      setCarregando(true)
      try {
        const { extratos } = await carregarExtratosDoMes(mes)
        if (!vivo) return
        setExtrato(extratos.find((e) => e.pessoa.id === user.pessoaId) || null)
        const mf = await listarMesesFechados()
        if (!vivo) return
        setFechados(mf)
      } finally {
        if (vivo) setCarregando(false)
      }
    })()
    return () => {
      vivo = false
    }
  }, [mes, user?.pessoaId])

  const listaMeses = useMemo(() => mesesRecentes(18), [])

  if (!user?.pessoaId) {
    return (
      <div className="container mx-auto py-8 px-4 max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle>Meu extrato</CardTitle>
            <CardDescription>
              Sua conta ainda não está vinculada a uma pessoa do sistema. Fale com o administrador
              para vincular seu acesso ao seu cadastro de corretor/captador.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Meu extrato</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Somente o seu extrato mensal, com visualização e download em PDF.
          </p>
        </div>
        <div className="flex gap-3 items-end">
          <div className="space-y-1.5">
            <Label htmlFor="me-mes">Mês</Label>
            <Select value={mes} onValueChange={setMes}>
              <SelectTrigger id="me-mes" className="w-44">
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
        </div>
      </div>

      {carregando ? (
        <p className="text-muted-foreground py-8 text-center">Carregando…</p>
      ) : !extrato ? (
        <p className="text-muted-foreground py-8 text-center">
          Nenhum lançamento seu para o mês escolhido.
        </p>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-xl">
                  {extrato.pessoa.nome}
                  <Badge variant={extrato.tipo === 'captador_clt' ? 'secondary' : 'default'}>
                    {extrato.tipo === 'captador_clt' ? 'Captador CLT' : 'Corretor'}
                  </Badge>
                  <Badge variant={extrato.situacao === 'aberto' ? 'outline' : 'secondary'}>
                    {extrato.situacao === 'aberto' ? 'aberto' : 'fechado'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {nomeMes(extrato.mes)} · Total captado: {extrato.totalCaptado} · Total alugado:{' '}
                  {extrato.totalAlugado} · {extrato.faixaNome} · {extrato.faixaDetalhe}
                </CardDescription>
              </div>
              <Button variant="outline" onClick={() => exportarPDF(extrato, extrato.mes)}>
                <FileDown className="w-4 h-4 mr-2" aria-hidden="true" /> Baixar PDF
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Imóvel</TableHead>
                    {extrato.tipo === 'corretor' && <TableHead>Participação</TableHead>}
                    <TableHead>Captação</TableHead>
                    {extrato.tipo === 'corretor' && <TableHead>Taxa</TableHead>}
                    <TableHead>Alugou</TableHead>
                    <TableHead>Data que contou</TableHead>
                    <TableHead className="text-right">
                      {extrato.tipo === 'corretor' ? 'Comissão' : 'Valor'}
                    </TableHead>
                    {extrato.tipo === 'corretor' && (
                      <TableHead className="text-right">Reserva abril</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {extrato.linhas.map((l) => (
                    <TableRow key={l.lancamentoId}>
                      <TableCell className="font-medium">{l.codigo}</TableCell>
                      {extrato.tipo === 'corretor' && <TableCell>{l.participacao}</TableCell>}
                      <TableCell>
                        {l.dataCaptacao
                          ? new Date(`${l.dataCaptacao}T12:00:00`).toLocaleDateString('pt-BR')
                          : '—'}
                      </TableCell>
                      {extrato.tipo === 'corretor' && (
                        <TableCell>{formatarMoeda(l.taxa)}</TableCell>
                      )}
                      <TableCell>{l.quemAlugouNome}</TableCell>
                      <TableCell>{l.dataContou ? formatarDataBR(l.dataContou) : '—'}</TableCell>
                      <TableCell className="text-right">{formatarMoeda(l.valor)}</TableCell>
                      {extrato.tipo === 'corretor' && (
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
              {extrato.tipo === 'corretor' && (
                <div>
                  <span className="text-muted-foreground">Reserva do mês (para abril): </span>
                  <span className="font-semibold">{formatarMoeda(extrato.totalReserva)}</span>
                </div>
              )}
              <div>
                <span className="text-muted-foreground">Total a receber no mês: </span>
                <span className="font-bold text-lg">{formatarMoeda(extrato.totalReceber)}</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-right">
              Valor de comissão, sem DSR, salário e adicionais.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
