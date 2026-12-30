import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { calcularRanking, aplicarMeta, obterMetaDoMes, ItemRanking } from '@/services/ranking'
import { formatarMesReferencia } from '@/lib/comissoes'
import { usarCelebracaoMeta, sinoAnimadoClassName } from '@/hooks/use-celebracao'
import { Trophy, Medal, Bell, Target, Crown } from 'lucide-react'

interface ItemComMeta extends ItemRanking {
  bateuMeta: boolean
  progresso: number
}

const PODIO_ESTILO = [
  {
    cor: 'from-amber-400/90 to-amber-500/80 border-amber-300',
    medalha: <Crown className="w-8 h-8 text-amber-700" aria-hidden="true" />,
    rotulo: '1º lugar',
  },
  {
    cor: 'from-slate-300/90 to-slate-400/80 border-slate-300',
    medalha: <Medal className="w-8 h-8 text-slate-600" aria-hidden="true" />,
    rotulo: '2º lugar',
  },
  {
    cor: 'from-orange-300/90 to-orange-400/80 border-orange-300',
    medalha: <Medal className="w-8 h-8 text-orange-700" aria-hidden="true" />,
    rotulo: '3º lugar',
  },
]

function medalhaColocacao(colocacao: number) {
  if (colocacao === 1) return '🥇'
  if (colocacao === 2) return '🥈'
  if (colocacao === 3) return '🥉'
  return `${colocacao}º`
}

/** Painel de ranking de locações do mês — visível a TODOS os usuários logados. */
export default function RankingPage() {
  const [itens, setItens] = useState<ItemComMeta[]>([])
  const [meta, setMeta] = useState<number | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const brutos = await calcularRanking()
        if (!vivo) return
        const metaReg = await obterMetaDoMes(new Date().toISOString().slice(0, 7))
        if (!vivo) return
        const comMeta = aplicarMeta(brutos, metaReg ? metaReg.meta_locacoes : null)
        setItens(comMeta)
        setMeta(metaReg ? metaReg.meta_locacoes : null)
      } catch (e) {
        if (vivo) setErro((e as Error).message || 'Erro ao carregar o ranking.')
      } finally {
        if (vivo) setCarregando(false)
      }
    })()
    return () => {
      vivo = false
    }
  }, [])

  const nomesQueBateram = useMemo(
    () => itens.filter((i) => i.bateuMeta).map((i) => i.nome),
    [itens],
  )
  usarCelebracaoMeta(nomesQueBateram, meta)

  const podio = itens.slice(0, 3)
  const resto = itens.slice(3)

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Trophy className="w-7 h-7 text-amber-500" aria-hidden="true" /> Ranking do mês
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Locações fechadas no mês em curso (
            {formatarMesReferencia(new Date().toISOString().slice(0, 7))}). Conta toda locação com
            contrato assinado e taxa paga — a mesma regra do extrato. Sem valores: só colocação e
            número de locações.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Target className="w-4 h-4 text-primary" aria-hidden="true" />
          {meta && meta > 0 ? (
            <span>
              Meta do mês: <strong>{meta} locações</strong>
            </span>
          ) : (
            <span className="text-muted-foreground">
              Meta do mês ainda não definida pelo gestor.
            </span>
          )}
        </div>
      </div>

      {erro && (
        <Card className="border-destructive">
          <CardContent className="py-6 text-sm text-destructive text-center">{erro}</CardContent>
        </Card>
      )}

      {carregando ? (
        <div className="space-y-3" aria-busy="true" aria-label="Carregando ranking">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : itens.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Nenhum corretor ativo cadastrado ainda.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Pódio — 1º, 2º e 3º */}
          <div
            className={`grid gap-4 ${podio.length === 1 ? 'grid-cols-1' : podio.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}
          >
            {podio.map((it, i) => {
              const estilo = PODIO_ESTILO[i]
              return (
                <Card
                  key={it.corretorId}
                  className={`relative overflow-hidden border-2 bg-gradient-to-br ${estilo.cor} ${
                    it.bateuMeta ? 'ring-4 ring-amber-400 ring-offset-2' : ''
                  }`}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      {estilo.medalha}
                      {it.bateuMeta && (
                        <span className="flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <Bell
                            className={`w-4 h-4 ${sinoAnimadoClassName()}`}
                            aria-hidden="true"
                          />
                          Meta batida!
                        </span>
                      )}
                    </div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <span aria-hidden="true">{medalhaColocacao(it.colocacao)}</span>
                      <span className="sr-only">{estilo.rotulo}:</span>
                      {it.nome}
                    </CardTitle>
                    <CardDescription className="text-foreground/80">
                      <span className="text-3xl font-extrabold">{it.locacoes}</span>{' '}
                      {it.locacoes === 1 ? 'locação' : 'locações'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div aria-hidden="true">
                      <Progress value={it.progresso * 100} className="h-2.5 bg-white/60" />
                    </div>
                    <p className="text-xs mt-1 text-foreground/70">
                      {meta && meta > 0
                        ? it.bateuMeta
                          ? 'Meta atingida neste mês! 🎉'
                          : `Faltam ${meta - it.locacoes} para a meta`
                        : 'Meta não definida'}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Demais colocados */}
          {resto.length > 0 && (
            <div className="space-y-2">
              {resto.map((it) => (
                <Card
                  key={it.corretorId}
                  className={`py-3 ${it.bateuMeta ? 'ring-2 ring-amber-400' : ''}`}
                >
                  <CardContent className="flex items-center gap-4 px-4">
                    <span className="w-8 text-center font-bold text-muted-foreground">
                      {medalhaColocacao(it.colocacao)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{it.nome}</p>
                      <div aria-hidden="true">
                        <Progress value={it.progresso * 100} className="h-2 mt-1.5" />
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {meta && meta > 0
                          ? it.bateuMeta
                            ? 'Meta atingida! 🎉'
                            : `${it.locacoes} de ${meta}`
                          : 'Meta não definida'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold">{it.locacoes}</p>
                      <p className="text-xs text-muted-foreground">
                        {it.locacoes === 1 ? 'locação' : 'locações'}
                      </p>
                    </div>
                    {it.bateuMeta && (
                      <Badge className="bg-amber-500 hover:bg-amber-500 text-white">
                        <Bell
                          className={`w-3 h-3 mr-1 ${sinoAnimadoClassName()}`}
                          aria-hidden="true"
                        />
                        Meta!
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {meta && meta > 0 && nomesQueBateram.length > 0 && (
            <p className="text-center text-sm text-amber-600 font-medium" role="status">
              🔔 {nomesQueBateram.join(', ')} {nomesQueBateram.length === 1 ? 'bateu' : 'bateram'} a
              meta do mês ({meta} locações)!
            </p>
          )}
        </>
      )}
    </div>
  )
}
