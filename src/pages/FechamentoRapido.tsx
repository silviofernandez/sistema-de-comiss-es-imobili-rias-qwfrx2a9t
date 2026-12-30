import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { listarCorretores, Corretor } from '@/services/corretores'
import { listarCaptacoes, Captacao } from '@/services/captacoes'
import { criarFechamentoRapido, contarLocacoesDoCorretor } from '@/services/locacoes'
import {
  calcularComissao,
  formatarMoeda,
  formatarMesReferencia,
  calcularQuintoDiaUtil,
  formatarDataBR,
} from '@/lib/comissoes'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Zap,
  Building,
  UserCheck,
  CheckCircle2,
  Calendar,
  AlertCircle,
  HelpCircle,
} from 'lucide-react'

/** Rótulos/guia das faixas do corretor (default do sistema; a tabela real vem do Admin). */
const FAIXAS_GUIA = [
  { rotulo: '0-14', total: 55, mes: 50, abril: 5 },
  { rotulo: '15-19', total: 62, mes: 55, abril: 7 },
  { rotulo: '20+', total: 68, mes: 60, abril: 8 },
]

export default function FechamentoRapidoPage() {
  const navigate = useNavigate()
  const [corretores, setCorretores] = useState<Corretor[]>([])
  const [captacoes, setCaptacoes] = useState<Captacao[]>([])
  const [carregandoDados, setCarregandoDados] = useState(true)

  // Campos do formulário
  const [captacaoSelecionadaId, setCaptacaoSelecionadaId] = useState<string>('')
  const [imovelNome, setImovelNome] = useState('')
  const [corretorId, setCorretorId] = useState('')
  const [tipoCaptador, setTipoCaptador] = useState<'externo' | 'clt'>('clt')
  const [captadorNome, setCaptadorNome] = useState('Equipe CLT Imobiliária')
  const [corretorEOCaptador, setCorretorEOCaptador] = useState(false)
  const [taxaContrato, setTaxaContrato] = useState<number>(1400) // Padrão R$ 1.400
  const [mesPrimeiroAluguel, setMesPrimeiroAluguel] = useState<string>('2027-01')
  const [dataFechamento, setDataFechamento] = useState<string>(
    new Date().toISOString().split('T')[0],
  )
  const [locatarioNome, setLocatarioNome] = useState('')
  const [observacoes, setObservacoes] = useState('')

  // Estado auxiliar para contagem de fechamentos do corretor selecionado
  const [totalFechamentosCorretor, setTotalFechamentosCorretor] = useState<number>(0)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState(false)

  useEffect(() => {
    document.title = 'Fechamento Rápido de Locação | Sistema de Comissões'
    carregarListas()
  }, [])

  async function carregarListas() {
    setCarregandoDados(true)
    const [corrs, caps] = await Promise.all([listarCorretores(), listarCaptacoes()])
    setCorretores(corrs)
    setCaptacoes(caps)

    if (corrs.length > 0 && !corretorId) {
      setCorretorId(corrs[0].id)
      atualizarContagemCorretor(corrs[0].id)
    }
    setCarregandoDados(false)
  }

  async function atualizarContagemCorretor(cId: string) {
    if (!cId) {
      setTotalFechamentosCorretor(0)
      return
    }
    const count = await contarLocacoesDoCorretor(cId)
    setTotalFechamentosCorretor(count)
  }

  function handleCorretorChange(novoId: string) {
    setCorretorId(novoId)
    atualizarContagemCorretor(novoId)

    // Se o corretor for o mesmo da captação
    if (captacaoSelecionadaId) {
      const cap = captacoes.find((c) => c.id === captacaoSelecionadaId)
      if (cap && cap.tipo_captador === 'externo' && cap.corretor_id === novoId) {
        setCorretorEOCaptador(true)
      } else {
        setCorretorEOCaptador(false)
      }
    }
  }

  function handleCaptacaoChange(cId: string) {
    setCaptacaoSelecionadaId(cId)
    if (!cId) return

    const cap = captacoes.find((c) => c.id === cId)
    if (cap) {
      setImovelNome(cap.imovel)
      setTipoCaptador(cap.tipo_captador)
      if (cap.tipo_captador === 'clt') {
        setCaptadorNome('Equipe CLT Imobiliária')
        setCorretorEOCaptador(false)
      } else {
        setCaptadorNome(cap.captador_nome || '')
        // Se a captação foi feita pelo mesmo corretor selecionado
        if (cap.corretor_id && cap.corretor_id === corretorId) {
          setCorretorEOCaptador(true)
        } else {
          setCorretorEOCaptador(false)
        }
      }
    }
  }

  // Previsão do cálculo ao vivo
  const totalFechamentosPrevisto = totalFechamentosCorretor + 1
  const calculoPrevisto = calcularComissao({
    taxaContrato,
    totalFechamentos: totalFechamentosPrevisto,
    tipoCaptador,
    corretorEOCaptador,
  })

  const quintoDiaUtilPrevisto = calcularQuintoDiaUtil(mesPrimeiroAluguel)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setSucesso(false)

    if (!imovelNome.trim()) {
      setErro('Informe o nome ou identificação do imóvel.')
      return
    }

    if (!corretorId) {
      setErro('Selecione o corretor responsável pelo fechamento.')
      return
    }

    if (!taxaContrato || taxaContrato <= 0) {
      setErro('Informe uma taxa de contrato válida (ex: R$ 1.400).')
      return
    }

    if (!mesPrimeiroAluguel) {
      setErro('Informe o mês do primeiro aluguel (base da apuração).')
      return
    }

    setSalvando(true)
    try {
      await criarFechamentoRapido({
        captacao_id: captacaoSelecionadaId || undefined,
        imovel_nome: imovelNome,
        corretor_id: corretorId,
        tipo_captador: tipoCaptador,
        captador_nome: captadorNome,
        corretor_e_captador: corretorEOCaptador,
        taxa_contrato: taxaContrato,
        mes_primeiro_aluguel: mesPrimeiroAluguel,
        data_fechamento: dataFechamento,
        locatario_nome: locatarioNome,
        observacoes,
      })

      setSucesso(true)
      setTimeout(() => {
        navigate('/')
      }, 1200)
    } catch (err: unknown) {
      setErro((err as { message?: string })?.message || 'Erro ao registrar fechamento da locação.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl space-y-8">
      {/* Cabeçalho */}
      <div>
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-2">
          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
          Registro Rápido de Locação
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Fechamento Rápido</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Preencha os dados essenciais para registrar a locação. A comissão segue a faixa vigente da
          tabela configurável no Admin (percentuais do mês + reserva de abril, já na divisão 60/40)
          e é calculada automaticamente.
        </p>
      </div>

      {erro && (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="h-4 w-4 mr-2" aria-hidden="true" />
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}

      {sucesso && (
        <Alert
          className="border-green-500/50 bg-green-50/50 text-green-800 dark:bg-green-950/30 dark:text-green-300"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 mr-2" aria-hidden="true" />
          <AlertDescription>
            Locação registrada com sucesso! A comissão foi apurada. Redirecionando para o painel…
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Formulário Principal */}
        <div className="lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Dados do Contrato e Corretor</h2>
              </CardTitle>
              <CardDescription>
                Selecione um imóvel captado previamente ou digite um novo
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {/* 1. Selecionar Captação Existente (opcional) */}
                <div className="space-y-2">
                  <Label htmlFor="select-captacao">
                    Vincular a uma Captação Cadastrada (Opcional)
                  </Label>
                  <select
                    id="select-captacao"
                    value={captacaoSelecionadaId}
                    onChange={(e) => handleCaptacaoChange(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">
                      -- Digitar imóvel manualmente ou selecionar captação --
                    </option>
                    {captacoes.map((cap) => (
                      <option key={cap.id} value={cap.id}>
                        {cap.codigo ? `[${cap.codigo}] ` : ''}
                        {cap.imovel} (
                        {cap.tipo_captador === 'clt'
                          ? 'CLT Imobiliária'
                          : `Externo: ${cap.captador_nome || 'Parceiro'}`}
                        ) - Status: {cap.status}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Nome do Imóvel */}
                <div className="space-y-2">
                  <Label htmlFor="input-imovel">
                    Identificação do Imóvel{' '}
                    <span className="text-destructive" aria-hidden="true">
                      *
                    </span>
                  </Label>
                  <Input
                    id="input-imovel"
                    placeholder="Ex: Apto 102 - Ed. Jardins das Palmeiras"
                    value={imovelNome}
                    onChange={(e) => setImovelNome(e.target.value)}
                    required
                  />
                </div>

                {/* 3. Corretor que Fechou */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="select-corretor">
                      Corretor Responsável pelo Fechamento{' '}
                      <span className="text-destructive" aria-hidden="true">
                        *
                      </span>
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      Histórico: <strong>{totalFechamentosCorretor}</strong> locações fechadas
                    </span>
                  </div>
                  <select
                    id="select-corretor"
                    value={corretorId}
                    onChange={(e) => handleCorretorChange(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    required
                  >
                    <option value="">-- Selecione o corretor --</option>
                    {corretores.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} {c.creci ? `(CRECI ${c.creci})` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Regra: Toda locação fechada por este corretor conta para subir de faixa (própria
                    ou do CLT).
                  </p>
                </div>

                {/* 4. Quem Captou o Imóvel */}
                <div className="space-y-3 p-4 rounded-lg border bg-muted/20">
                  <Label className="text-sm font-semibold">
                    Origem da Captação do Imóvel{' '}
                    <span className="text-destructive" aria-hidden="true">
                      *
                    </span>
                  </Label>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    role="radiogroup"
                    aria-label="Origem da captação do imóvel"
                  >
                    <label
                      htmlFor="radio-fechamento-clt"
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        tipoCaptador === 'clt'
                          ? 'border-primary bg-primary/5 text-foreground'
                          : 'border-border bg-background hover:bg-muted/30'
                      }`}
                    >
                      <input
                        id="radio-fechamento-clt"
                        type="radio"
                        name="tipo_captador"
                        value="clt"
                        checked={tipoCaptador === 'clt'}
                        onChange={() => {
                          setTipoCaptador('clt')
                          setCaptadorNome('Equipe CLT Imobiliária')
                          setCorretorEOCaptador(false)
                        }}
                        className="mt-1"
                      />
                      <span className="text-xs">
                        <span className="font-semibold text-sm block">CLT da Imobiliária</span>
                        <span className="text-muted-foreground mt-0.5 block">
                          O corretor recebe <strong>somente a locação (22% / 24,8% / 27,2%)</strong>
                          . A captação fica com a imobiliária.
                        </span>
                      </span>
                    </label>

                    <label
                      htmlFor="radio-fechamento-externo"
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        tipoCaptador === 'externo'
                          ? 'border-primary bg-primary/5 text-foreground'
                          : 'border-border bg-background hover:bg-muted/30'
                      }`}
                    >
                      <input
                        id="radio-fechamento-externo"
                        type="radio"
                        name="tipo_captador"
                        value="externo"
                        checked={tipoCaptador === 'externo'}
                        onChange={() => {
                          setTipoCaptador('externo')
                          setCaptadorNome('')
                        }}
                        className="mt-1"
                      />
                      <span className="text-xs">
                        <span className="font-semibold text-sm block">
                          Captador Externo / Próprio
                        </span>
                        <span className="text-muted-foreground mt-0.5 block">
                          Captado por parceiro externo ou pelo próprio corretor da locação.
                        </span>
                      </span>
                    </label>
                  </div>

                  {tipoCaptador === 'externo' && (
                    <div className="space-y-3 pt-2">
                      <div className="space-y-1">
                        <Label htmlFor="input-captador-nome">Nome do Captador Externo</Label>
                        <Input
                          id="input-captador-nome"
                          placeholder="Ex: Pedro Parceiro ou o próprio corretor"
                          value={captadorNome}
                          onChange={(e) => setCaptadorNome(e.target.value)}
                        />
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="checkbox"
                          id="check-corretor-captador"
                          checked={corretorEOCaptador}
                          onChange={(e) => setCorretorEOCaptador(e.target.checked)}
                          className="rounded border-input text-primary focus:ring-primary h-4 w-4"
                        />
                        <Label
                          htmlFor="check-corretor-captador"
                          className="text-xs font-normal cursor-pointer"
                        >
                          O <strong>próprio corretor</strong> que fechou a locação foi quem captou o
                          imóvel? (Ganha 100% da comissão: 60% captação + 40% locação)
                        </Label>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Taxa de Contrato (Padrão R$ 1.400, editável) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="input-taxa">
                      Taxa de Contrato (R$){' '}
                      <span className="text-destructive" aria-hidden="true">
                        *
                      </span>
                    </Label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs text-muted-foreground font-semibold">
                        R$
                      </span>
                      <Input
                        id="input-taxa"
                        type="number"
                        step="0.01"
                        min="0"
                        value={taxaContrato}
                        onChange={(e) => setTaxaContrato(parseFloat(e.target.value) || 0)}
                        className="pl-9 font-semibold"
                        required
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Padrão de R$ 1.400, editável para cada fechamento.
                    </p>
                  </div>

                  {/* 6. Mês do Primeiro Aluguel (Base da Apuração) */}
                  <div className="space-y-2">
                    <Label htmlFor="input-mes-aluguel">
                      Mês do 1º Aluguel{' '}
                      <span className="text-destructive" aria-hidden="true">
                        *
                      </span>
                    </Label>
                    <Input
                      id="input-mes-aluguel"
                      type="month"
                      value={mesPrimeiroAluguel}
                      onChange={(e) => setMesPrimeiroAluguel(e.target.value)}
                      required
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Mês pago pelo cliente (apurado no fim desse mês, pago no 5º dia útil
                      seguinte).
                    </p>
                  </div>
                </div>

                {/* 7. Dados adicionais (Locatário e Data) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="input-locatario">Nome do Locatário (Opcional)</Label>
                    <Input
                      id="input-locatario"
                      placeholder="Ex: Guilherme Sampaio"
                      value={locatarioNome}
                      onChange={(e) => setLocatarioNome(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="input-data-fechamento">Data do Fechamento</Label>
                    <Input
                      id="input-data-fechamento"
                      type="date"
                      value={dataFechamento}
                      onChange={(e) => setDataFechamento(e.target.value)}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full text-base py-5 shadow"
                  disabled={salvando || carregandoDados}
                >
                  <Zap className="w-4 h-4 mr-2" aria-hidden="true" />
                  {salvando ? 'Registrando Fechamento…' : 'Salvar e Apurar Comissão'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Painel Lateral: Simulação e Exibição em Tempo Real da Regra de Negócio */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-primary/40 bg-gradient-to-br from-card to-primary/5 shadow-md">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="font-semibold text-primary border-primary/30">
                  Cálculo em Tempo Real
                </Badge>
                <Badge variant="secondary" className="font-mono text-xs">
                  {calculoPrevisto.faixaNome}
                </Badge>
              </div>
              <CardTitle className="text-xl">
                <h3>Detalhamento da Comissão</h3>
              </CardTitle>
              <CardDescription>
                Com base no histórico ({totalFechamentosPrevisto}º fechamento) e origem do imóvel
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 text-sm">
              {/* Box de Destaque: O que o corretor recebe no mês */}
              <div className="p-4 rounded-xl bg-background border shadow-sm space-y-3">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs uppercase font-bold text-muted-foreground tracking-wider">
                    A Pagar no 5º Dia Útil
                  </span>
                  <span className="text-xs text-muted-foreground font-medium">
                    {calculoPrevisto.percentualMesCorretor}% da taxa
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-primary">
                  {formatarMoeda(calculoPrevisto.comissaoCorretorMes)}
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>
                    Pagamento previsto em: <strong>{formatarDataBR(quintoDiaUtilPrevisto)}</strong>
                  </span>
                </div>
              </div>

              {/* Reserva de Abril */}
              <div className="p-3.5 rounded-lg border bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    Reserva de Abril
                    <span className="text-xs font-normal text-amber-700 dark:text-amber-400">
                      ({calculoPrevisto.percentualAbrilCorretor}%)
                    </span>
                  </div>
                  <div className="text-xs text-amber-700/80 dark:text-amber-400/80">
                    Acumulado para liberação em abril
                  </div>
                </div>
                <div className="text-lg font-bold text-amber-700 dark:text-amber-300">
                  {formatarMoeda(calculoPrevisto.reservaAbrilValor)}
                </div>
              </div>

              {/* Decomposição e Regra Aplicada */}
              <div className="space-y-2.5 pt-2 border-t">
                <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Divisão da Taxa (R$ {taxaContrato.toFixed(2)})
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Taxa Total do Contrato:</span>
                  <span className="font-semibold">{formatarMoeda(taxaContrato)}</span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Total da Comissão do Corretor:</span>
                  <span className="font-semibold text-primary">
                    {formatarMoeda(calculoPrevisto.comissaoCorretorTotal)} (
                    {calculoPrevisto.percentualTotalCorretor}%)
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Retenção Imobiliária / CLT:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatarMoeda(calculoPrevisto.comissaoImobiliaria)}
                  </span>
                </div>

                {tipoCaptador === 'clt' ? (
                  <div className="p-2.5 rounded bg-purple-50 dark:bg-purple-950/30 text-purple-900 dark:text-purple-300 text-xs flex items-start gap-2 mt-2">
                    <UserCheck
                      className="w-4 h-4 shrink-0 mt-0.5 text-purple-600"
                      aria-hidden="true"
                    />
                    <div>
                      <strong>Regra CLT aplicada:</strong> O imóvel foi captado pelo CLT da
                      imobiliária. O corretor recebe apenas a parcela de locação da sua faixa (
                      {calculoPrevisto.percentualTotalCorretor}%). A parte de captação fica retida
                      com a imobiliária.
                    </div>
                  </div>
                ) : corretorEOCaptador ? (
                  <div className="p-2.5 rounded bg-blue-50 dark:bg-blue-950/30 text-blue-900 dark:text-blue-300 text-xs flex items-start gap-2 mt-2">
                    <CheckCircle2
                      className="w-4 h-4 shrink-0 mt-0.5 text-blue-600"
                      aria-hidden="true"
                    />
                    <div>
                      <strong>Captação Própria:</strong> O corretor captou e fechou a locação.
                      Recebe a faixa cheia ({calculoPrevisto.percentualTotalCorretor}%) — já é a
                      divisão 60/40 da taxa (captação + locação).
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded bg-muted text-muted-foreground text-xs flex items-start gap-2 mt-2">
                    <Building className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong>Captador Externo Parceiro:</strong> O corretor recebe apenas a parte
                      da locação ({calculoPrevisto.percentualTotalCorretor}%). O pagamento do
                      captador externo segue à parte fora do sistema.
                    </div>
                  </div>
                )}
              </div>

              {/* Guia das Faixas */}
              <div className="pt-2 border-t text-[11px] text-muted-foreground space-y-1">
                <div className="font-semibold text-foreground flex items-center gap-1">
                  <HelpCircle className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Tabela Oficial de Faixas:
                </div>
                <div className="grid grid-cols-3 gap-1 pt-1 text-center font-mono">
                  {FAIXAS_GUIA.map((f) => (
                    <div
                      key={f.rotulo}
                      className={`p-1.5 rounded border ${calculoPrevisto.faixa === f.rotulo ? 'bg-primary/10 border-primary font-bold text-primary' : 'bg-muted/30'}`}
                    >
                      {f.rotulo}: {f.total}%
                      <div className="text-[9px] font-normal">
                        ({f.mes}% + {f.abril}%)
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] italic">
                  Percentuais conforme a tabela configurável vigente no Admin (Configuração).
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
