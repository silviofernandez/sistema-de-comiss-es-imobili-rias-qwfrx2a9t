import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { obterCorretorPorId, Corretor } from '@/services/corretores'
import { listarLocacoes, Locacao } from '@/services/locacoes'
import { listarCaptacoes, Captacao } from '@/services/captacoes'
import {
  obterFaixaCorretor,
  formatarMoeda,
  formatarMesReferencia,
  formatarDataBR,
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
  User,
  ArrowLeft,
  Building,
  TrendingUp,
  PiggyBank,
  DollarSign,
  Phone,
  Mail,
  Zap,
} from 'lucide-react'

export default function FichaCorretorPage() {
  const { id } = useParams<{ id: string }>()
  const [corretor, setCorretor] = useState<Corretor | null>(null)
  const [locacoes, setLocacoes] = useState<Locacao[]>([])
  const [captacoes, setCaptacoes] = useState<Captacao[]>([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    if (id) {
      carregarFicha(id)
    }
  }, [id])

  async function carregarFicha(corretorId: string) {
    setCarregando(true)
    const [c, lList, capList] = await Promise.all([
      obterCorretorPorId(corretorId),
      listarLocacoes(`corretor_id = "${corretorId}"`),
      listarCaptacoes(`corretor_id = "${corretorId}"`),
    ])

    setCorretor(c)
    setLocacoes(lList)
    setCaptacoes(capList)
    if (c) {
      document.title = `Ficha do Corretor: ${c.nome} | Sistema de Comissões`
    }
    setCarregando(false)
  }

  if (carregando) {
    return (
      <div className="container mx-auto py-12 px-4 text-center text-muted-foreground">
        Carregando ficha do corretor…
      </div>
    )
  }

  if (!corretor) {
    return (
      <div className="container mx-auto py-12 px-4 text-center space-y-4">
        <p className="text-destructive font-semibold">Corretor não encontrado.</p>
        <Button asChild variant="outline">
          <Link to="/corretores">
            <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" />
            Voltar para lista de corretores
          </Link>
        </Button>
      </div>
    )
  }

  // Cálculos do Corretor
  const totalFechamentos = locacoes.length
  const faixaInfo = obterFaixaCorretor(totalFechamentos)

  // Bônus / Reserva de Abril Acumulada
  const reservaAbrilAcumulada = locacoes.reduce(
    (acc, curr) => acc + (Number(curr.reserva_abril_valor) || 0),
    0,
  )

  // Total a receber (mês em aberto / pendente de pagamento)
  const totalAReceberPendente = locacoes
    .filter((l) => !l.apurada)
    .reduce((acc, curr) => acc + (Number(curr.comissao_corretor_mes) || 0), 0)

  // Total já pago em apurações passadas
  const totalJaApurado = locacoes
    .filter((l) => l.apurada)
    .reduce((acc, curr) => acc + (Number(curr.comissao_corretor_mes) || 0), 0)

  // Captações dele que foram alugadas
  const captacoesAlugadas = captacoes.filter((c) => c.status === 'alugado')

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      {/* Botão Voltar & Cabeçalho */}
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-3">
          <Link to="/corretores">
            <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Voltar para Corretores
          </Link>
        </Button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-lg">
              <User className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{corretor.nome}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-1">
                {corretor.creci && (
                  <span>
                    CRECI: <strong>{corretor.creci}</strong>
                  </span>
                )}
                {corretor.telefone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3" aria-hidden="true" /> {corretor.telefone}
                  </span>
                )}
                {corretor.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3" aria-hidden="true" /> {corretor.email}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Button asChild>
            <Link to="/fechamento">
              <Zap className="w-4 h-4 mr-2" aria-hidden="true" />
              Lançar Fechamento para {corretor.nome.split(' ')[0]}
            </Link>
          </Button>
        </div>
      </div>

      {/* Cards de Desempenho e Bônus */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Faixa e Fechamentos */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Faixa de Comissionamento
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{faixaInfo.nome}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <strong>{totalFechamentos}</strong> locações fechadas no histórico
            </p>
            <div className="text-[11px] font-semibold text-primary mt-2">
              Comissão base: {faixaInfo.percentualTotal}% ({faixaInfo.percentualMes}% mês +{' '}
              {faixaInfo.percentualAbril}% reserva)
            </div>
          </CardContent>
        </Card>

        {/* Card 2: A Receber no Mês Aberto */}
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-primary">
              A Receber no 5º Dia Útil
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center">
              <DollarSign className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {formatarMoeda(totalAReceberPendente)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Referente aos fechamentos em aberto
            </p>
            {totalJaApurado > 0 && (
              <div className="text-[11px] text-muted-foreground mt-1">
                Já apurado/pago anteriormente: {formatarMoeda(totalJaApurado)}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Card 3: Bônus Reserva de Abril */}
        <Card className="border-amber-200 dark:border-amber-900/50 bg-amber-50/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-amber-800 dark:text-amber-300">
              Bônus Reserva de Abril
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
              <PiggyBank className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">
              {formatarMoeda(reservaAbrilAcumulada)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Acumulado pelo corretor, liberado para pagamento em abril
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Captações do Corretor */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Captações Alugadas
            </CardTitle>
            <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-600 flex items-center justify-center">
              <Building className="w-4 h-4" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{captacoesAlugadas.length} imóveis</div>
            <p className="text-xs text-muted-foreground mt-1">
              De um total de {captacoes.length} imóveis captados por ele
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabela 1: Locações que fechou */}
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Locações Fechadas pelo Corretor ({locacoes.length})</h2>
          </CardTitle>
          <CardDescription>
            Todas as locações onde {corretor.nome} levou o cliente e fechou o contrato
          </CardDescription>
        </CardHeader>
        <CardContent>
          {locacoes.length === 0 ? (
            <p className="text-center text-muted-foreground py-6 text-sm">
              Nenhuma locação registrada para este corretor até o momento.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableCaption>Histórico de locações fechadas por {corretor.nome}</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Imóvel</TableHead>
                    <TableHead scope="col">1º Aluguel</TableHead>
                    <TableHead scope="col">Origem Captação</TableHead>
                    <TableHead scope="col" className="text-right">
                      Taxa
                    </TableHead>
                    <TableHead scope="col" className="text-center">
                      Faixa Aplicada
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Comissão Mês
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Reserva Abril
                    </TableHead>
                    <TableHead scope="col" className="text-center">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {locacoes.map((loc) => {
                    const ehClt = loc.tipo_captador === 'clt'
                    return (
                      <TableRow key={loc.id}>
                        <TableCell className="font-medium">
                          <div>{loc.imovel_nome}</div>
                          {loc.data_fechamento && (
                            <div className="text-xs text-muted-foreground">
                              Fechado em: {formatarDataBR(loc.data_fechamento)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-semibold text-xs">
                          {formatarMesReferencia(loc.mes_primeiro_aluguel)}
                        </TableCell>
                        <TableCell>
                          {ehClt ? (
                            <Badge
                              variant="secondary"
                              className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 text-xs"
                            >
                              CLT (recebe 40% locação)
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs">
                              {loc.captador_nome || 'Captador Externo'}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatarMoeda(loc.taxa_contrato)}
                        </TableCell>
                        <TableCell className="text-center font-mono text-xs">
                          {loc.faixa_aplicada || '0-14'} ({loc.percentual_total}%)
                        </TableCell>
                        <TableCell className="text-right font-bold text-primary">
                          {formatarMoeda(loc.comissao_corretor_mes)}
                          <div className="text-[10px] text-muted-foreground font-normal">
                            {loc.percentual_mes}% no 5º dia útil
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium text-amber-600 dark:text-amber-400">
                          {formatarMoeda(loc.reserva_abril_valor)}
                          <div className="text-[10px] text-muted-foreground font-normal">
                            {loc.percentual_abril}%
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {loc.apurada ? (
                            <Badge
                              variant="outline"
                              className="bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 border-green-200"
                            >
                              Apurada
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-amber-700 dark:text-amber-400 border-amber-300"
                            >
                              Pendente
                            </Badge>
                          )}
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

      {/* Tabela 2: Captações do corretor */}
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>
              Captações Feitas por {corretor.nome} ({captacoes.length})
            </h2>
          </CardTitle>
          <CardDescription>
            Acompanhe quais imóveis foram captados por ele e se já foram alugados
          </CardDescription>
        </CardHeader>
        <CardContent>
          {captacoes.length === 0 ? (
            <p className="text-center text-muted-foreground py-6 text-sm">
              Nenhuma captação registrada vinculada a este corretor.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableCaption>Captações de {corretor.nome}</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Código / Imóvel</TableHead>
                    <TableHead scope="col">Endereço</TableHead>
                    <TableHead scope="col">Data da Captação</TableHead>
                    <TableHead scope="col" className="text-center">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {captacoes.map((cap) => (
                    <TableRow key={cap.id}>
                      <TableCell className="font-medium">
                        <div className="font-semibold">{cap.imovel}</div>
                        {cap.codigo && (
                          <div className="text-xs text-muted-foreground font-mono">
                            Cód: {cap.codigo}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {cap.endereco || '-'}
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
                                ? 'border-blue-400 text-blue-600'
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
