import { useEffect, useRef, useState } from 'react'

/** Chuva de confetes via canvas nativo (sem dependência externa — canvas-confetti não instalado). */
function dispararConfetes(): void {
  if (typeof document === 'undefined') return
  const cores = ['#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7']
  const total = 140
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;'
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas.remove()
    return
  }
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
  const pecas = Array.from({ length: total }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.3,
    vx: (Math.random() - 0.5) * 2.2,
    vy: 2 + Math.random() * 3.5,
    tam: 6 + Math.random() * 6,
    cor: cores[Math.floor(Math.random() * cores.length)],
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.25,
  }))
  let quadros = 0
  let raf = 0
  function quadro() {
    quadros++
    ctx!.clearRect(0, 0, canvas.width, canvas.height)
    for (const p of pecas) {
      p.x += p.vx
      p.y += p.vy
      p.rot += p.vr
      ctx!.save()
      ctx!.translate(p.x, p.y)
      ctx!.rotate(p.rot)
      ctx!.fillStyle = p.cor
      ctx!.fillRect(-p.tam / 2, -p.tam / 4, p.tam, p.tam / 2)
      ctx!.restore()
      if (p.y > canvas.height + 30) {
        p.y = -20
        p.x = Math.random() * canvas.width
      }
    }
    if (quadros < 180) {
      raf = requestAnimationFrame(quadro)
    } else {
      cancelAnimationFrame(raf)
      canvas.remove()
    }
  }
  raf = requestAnimationFrame(quadro)
}

/**
 * Celebração de meta batida: chuva de confetes + toque de sino (Web Audio, sem arquivo).
 * Respeita prefers-reduced-motion (nada de confete; sino fica silencioso também).
 * Toca UMA vez por corretor/meta — não repete a cada render.
 */
export function usarCelebracaoMeta(nomesQueBateram: string[], meta: number | null): Set<string> {
  const [jaCelebrados, setJaCelebrados] = useState<Set<string>>(new Set())
  const chaveMeta = meta === null ? 'sem-meta' : String(meta)
  const chavesAnteriores = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!meta || meta <= 0 || nomesQueBateram.length === 0) return

    const movimentoReduzido =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (movimentoReduzido) return

    const novos = nomesQueBateram.filter((n) => !chavesAnteriores.current.has(`${chaveMeta}:${n}`))
    if (novos.length === 0) return

    novos.forEach((n) => chavesAnteriores.current.add(`${chaveMeta}:${n}`))
    setJaCelebrados((s) => {
      const c = new Set(s)
      novos.forEach((n) => c.add(n))
      return c
    })

    // Chuva de confetes
    dispararConfetes()

    // Toque de sino (Web Audio, dois harmônicos com decaimento)
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const agora = ctx.currentTime
      for (const [freq, ganho, atraso] of [
        [880, 0.18, 0],
        [1320, 0.08, 0.02],
        [1760, 0.04, 0.04],
      ] as const) {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = freq
        g.gain.setValueAtTime(0, agora + atraso)
        g.gain.linearRampToValueAtTime(ganho, agora + atraso + 0.01)
        g.gain.exponentialRampToValueAtTime(0.0001, agora + atraso + 1.6)
        osc.connect(g)
        g.connect(ctx.destination)
        osc.start(agora + atraso)
        osc.stop(agora + atraso + 1.8)
      }
      setTimeout(() => ctx.close().catch(() => {}), 2500)
    } catch {
      // áudio indisponível: segue só com confete
    }
  }, [nomesQueBateram, meta, chaveMeta])

  return jaCelebrados
}

/** Ícone de sino animado (balança, respeitando reduced motion). */
export function sinoAnimadoClassName(): string {
  return 'motion-safe:animate-[balanco_1.2s_ease-in-out_infinite]'
}
