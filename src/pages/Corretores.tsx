import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { listarCorretores, criarCorretor, Corretor } from '@/services/corretores'
import { listarLocacoes, Locacao } from '@/services/locacoes'
import { listarCaptacoes, Captacao } from '@/services/captacoes'
import { obterFaixaCorretor, formatarMoeda } from '@/lib/comissoes'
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
  Users,
  UserPlus,
  ArrowRight,
  TrendingUp,
  PiggyBank,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
} from 'lucide-react'

export default function CorretoresPage() {
  const [corretores, setCorretores] = useState<Corretor[]>([])
  const [locacoes, setLocacoes] = useState<Locacao[]>([])
  const [captacoes, setCaptacoes] = useState<Captacao[]>([])
  const [carregando, setCarregando] = useState(true)

  // Dialog de cadastro
  const [dialogAberto, setDialogAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [telefone, setTelefone] = useState('')
  const [creci, setCreci] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erroModal, setErroModal] = useState('')

  useEffect(() => {
    document.title = 'Corretores | Sistema de Comissões Imobiliárias'
    carregarDados()
  }, [])

  async function carregarDados() {
    setCarregando(true)
    const [cList, lList, capList] = await Promise.all([
      listarCorretores(),
      listarLocacoes(),
      listarCaptacoes(),
    ])
    setCorretores(cList)
    setLocacoes(lList)
    setCaptacoes(capList)
    setCarregando(false)
  }

  async function handleCriarCorretor(e: React.FormEvent) {
    e.preventDefault()
    setErroModal('')

    if (!nome.trim()) {
      setErroModal('Informe o nome do corretor.')
      return
    }

    setSalvando(true)
    try {
      await criarCorretor({
        nome: nome.trim(),
        email: email.trim() || undefined,
        telefone: telefone.trim() || undefined,
        creci: creci.trim() || undefined,
        observacoes: observacoes.trim() || undefined,
        ativo: true,
      })

      setNome('')
      setEmail('')
      setTelefone('')
      setCreci('')
      setObservacoes('')
      setDialogAberto(false)
      await carregarDados()
    } catch (err: unknown) {
      setErroModal((err as { message?: string })?.message || 'Erro ao cadastrar corretor.')
    } finally {
      setSalvando(false)
    }
  }

  // Métricas agregadas por corretor
  const corretoresComMetricas = corretores.map((c) => {
    // Locações fechadas por ele (próprias ou CLT)
    const locsDoCorretor = locacoes.filter((l) => l.corretor_id === c.id)
    const totalFechamentos = locsDoCorretor.length

    // Faixa calculada por toda locação fechada
    const faixaInfo = obterFaixaCorretor(totalFechamentos)

    // Reserva de abril acumulada
    const reservaAbrilAcumulada = locsDoCorretor.reduce(
      (acc, curr) => acc + (Number(curr.reserva_abril_valor) || 0),
      0,
    )

    // Total de comissão a receber no mês (não apuradas ou do mês aberto)
    const aReceberMesAberto = locsDoCorretor
      .filter((l) => !l.apurada)
      .reduce((acc, curr) => acc + (Number(curr.comissao_corretor_mes) || 0), 0)

    // Captações do corretor que foram alugadas
    const capsAlugadas = captacoes.filter(
      (cap) => cap.corretor_id === c.id && cap.status === 'alugado',
    ).length

    return {
      ...c,
      totalFechamentos,
      faixaInfo,
      reservaAbrilAcumulada,
      aReceberMesAberto,
      capsAlugadas,
    }
  })

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Corretores</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Gestão de corretores, faixas configuráveis no Admin (faixas de locações e valores),
            fechamentos e reserva de abril.
          </p>
        </div>

        <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
          <DialogTrigger asChild>
            <Button className="shadow-sm">
              <UserPlus className="w-4 h-4 mr-2" aria-hidden="true" />
              Cadastrar Corretor
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Cadastrar Novo Corretor</DialogTitle>
              <DialogDescription>
                Adicione os dados do corretor para vinculação em fechamentos rápidos e cálculo de
                comissão.
              </DialogDescription>
            </DialogHeader>

            {erroModal && (
              <Alert variant="destructive" role="alert" className="my-2">
                <AlertCircle className="h-4 w-4 mr-2" aria-hidden="true" />
                <AlertDescription>{erroModal}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCriarCorretor} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="nome-corretor">
                  Nome Completo{' '}
                  <span className="text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Input
                  id="nome-corretor"
                  placeholder="Ex: Carlos Eduardo Silva"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="creci-corretor">CRECI</Label>
                  <Input
                    id="creci-corretor"
                    placeholder="123456-F"
                    value={creci}
                    onChange={(e) => setCreci(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tel-corretor">Telefone</Label>
                  <Input
                    id="tel-corretor"
                    type="tel"
                    placeholder="(11) 98765-4321"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    autoComplete="tel"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email-corretor">E-mail</Label>
                <Input
                  id="email-corretor"
                  type="email"
                  placeholder="corretor@imobiliaria.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="obs-corretor">Observações</Label>
                <Input
                  id="obs-corretor"
                  placeholder="Anotações internas"
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="ghost" onClick={() => setDialogAberto(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Salvar Corretor'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabela de Corretores */}
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Equipe de Corretores e Comissionamento</h2>
          </CardTitle>
          <CardDescription>
            A faixa sobe com base em <strong>toda locação fechada</strong> (própria ou captada por
            CLT).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <p className="text-center text-muted-foreground py-8">
              Carregando lista de corretores…
            </p>
          ) : corretoresComMetricas.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-muted-foreground">Nenhum corretor cadastrado ainda.</p>
              <Button onClick={() => setDialogAberto(true)}>
                <UserPlus className="w-4 h-4 mr-2" aria-hidden="true" />
                Cadastrar Primeiro Corretor
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableCaption>Lista de corretores e comissões apuradas</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Nome / CRECI</TableHead>
                    <TableHead scope="col" className="text-center">
                      Fechamentos Totais
                    </TableHead>
                    <TableHead scope="col" className="text-center">
                      Faixa Atual
                    </TableHead>
                    <TableHead scope="col" className="text-center">
                      Captações Alugadas
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      A Receber no Mês
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Bônus Reserva Abril
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Ação
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {corretoresComMetricas.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        <Link
                          to={`/corretores/${c.id}`}
                          className="font-semibold text-primary hover:underline text-base"
                        >
                          {c.nome}
                        </Link>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                          {c.creci && <span>CRECI: {c.creci}</span>}
                          {c.telefone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3" aria-hidden="true" /> {c.telefone}
                            </span>
                          )}
                          {c.email && (
                            <span className="flex items-center gap-1">
                              <Mail className="w-3 h-3" aria-hidden="true" /> {c.email}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        <Badge variant="outline" className="font-bold text-sm px-2.5 py-0.5">
                          {c.totalFechamentos} locações
                        </Badge>
                      </TableCell>

                      <TableCell className="text-center">
                        <Badge
                          variant="secondary"
                          className={
                            c.faixaInfo.faixa === '20+'
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                              : c.faixaInfo.faixa === '15-19'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                : 'bg-muted text-foreground'
                          }
                        >
                          {c.faixaInfo.faixa} ({c.faixaInfo.percentualTotal}%)
                        </Badge>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {c.faixaInfo.percentualMes}% mês + {c.faixaInfo.percentualAbril}% abril
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        <span className="font-semibold text-sm">{c.capsAlugadas}</span>
                        <span className="text-xs text-muted-foreground ml-1">imóveis</span>
                      </TableCell>

                      <TableCell className="text-right font-bold text-primary text-base">
                        {formatarMoeda(c.aReceberMesAberto)}
                      </TableCell>

                      <TableCell className="text-right font-bold text-amber-600 dark:text-amber-400 text-base">
                        {formatarMoeda(c.reservaAbrilAcumulada)}
                      </TableCell>

                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/corretores/${c.id}`}>
                            Ver Ficha
                            <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden="true" />
                          </Link>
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
