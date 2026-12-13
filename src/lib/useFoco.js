import { useCallback, useEffect, useRef, useState } from 'react'
import { ouvirMudancas } from './canal.js'
import {
  carregarPrefsFoco,
  cicloAtual,
  comecarPausa,
  encerrarPausa,
  marcarPausaAvisada,
  notificar,
  pausaGuardada,
  pegarAviso,
  prefsFocoGuardadas,
  registrarFocoCompleto,
  salvarPrefsFoco,
  tocarSom
} from './foco.js'

// Pausa que acabou e ninguém mexeu some sozinha depois de 30 min
const PAUSA_ESQUECIDA_MS = 30 * 60_000
// Foco que acabou há mais tempo que isso (app fechado) não abre pausa
const PAUSA_SO_SE_RECENTE_MS = 2 * 60_000

// Estado do modo foco para uma janela do app: contagem, fim do foco,
// pausa e as ações. `missoes`, `sessaoAberta` e `acoes` vêm do useMissoes.
export function useFoco({ missoes, sessaoAberta, acoes, aoTerminarFoco, aoTerminarPausa }) {
  const [prefs, setPrefs] = useState(prefsFocoGuardadas)
  const [pausa, setPausa] = useState(pausaGuardada)
  const [agora, setAgora] = useState(() => Date.now())
  const [ciclo, setCiclo] = useState(cicloAtual)
  const fechados = useRef(new Set())
  const callbacks = useRef({})
  callbacks.current = { aoTerminarFoco, aoTerminarPausa }

  useEffect(() => {
    carregarPrefsFoco().then(setPrefs)
    return ouvirMudancas((tipo) => {
      if (tipo !== 'foco') return
      setPrefs(prefsFocoGuardadas())
      setPausa(pausaGuardada())
      setCiclo(cicloAtual())
    })
  }, [])

  const sessao = sessaoAberta?.foco ? sessaoAberta : null
  const missao = sessao ? (missoes.find((m) => m.id === sessao.missao_id) ?? null) : null
  const ativo = Boolean(sessao || pausa)

  useEffect(() => {
    if (!ativo) return
    setAgora(Date.now())
    const id = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [ativo])

  // O foco chegou ao fim: fecha no banco, abre a pausa e avisa (uma vez entre as janelas)
  useEffect(() => {
    if (!sessao) return
    const fim = new Date(sessao.foco_fim).getTime()
    if (agora < fim) return
    const chave = `${sessao.missao_id}:${sessao.inicio}`
    if (fechados.current.has(chave)) return
    fechados.current.add(chave)
    const m = missao
    ;(async () => {
      let r = { xp: 0, confirmado: true }
      try {
        r = await acoes.concluirFoco(sessao.missao_id, new Date(fim).toISOString())
      } catch (e) {
        r = { xp: 0, confirmado: true, erro: e }
      }
      const meu = pegarAviso(`foco:${chave}`)
      let novaPausa = pausaGuardada()
      if (meu && Date.now() - fim < PAUSA_SO_SE_RECENTE_MS) {
        const n = registrarFocoCompleto()
        const p = prefsFocoGuardadas()
        const longa = n % p.foco_ciclos === 0
        const minutos = longa ? p.pausa_longa_min : p.pausa_min
        novaPausa = comecarPausa({ missao: m, minutos, longa })
        if (p.foco_som) tocarSom('fim')
        notificar('Foco concluído', `${m?.titulo ?? 'Missão'}: hora da pausa${longa ? ' longa' : ''} de ${minutos} min.`, 'dm-foco')
      }
      setPausa(novaPausa)
      setCiclo(cicloAtual())
      callbacks.current.aoTerminarFoco?.({ missao: m, xp: r.xp ?? 0, confirmado: r.confirmado, erro: r.erro, pausa: novaPausa })
    })()
  }, [agora, sessao, missao, acoes])

  // A pausa acabou: avisa uma vez; some sozinha se ficar esquecida
  useEffect(() => {
    if (!pausa) return
    const fim = new Date(pausa.fim).getTime()
    if (agora < fim) return
    if (agora - fim > PAUSA_ESQUECIDA_MS) {
      encerrarPausa()
      setPausa(null)
      return
    }
    if (pausa.avisada) return
    const nova = marcarPausaAvisada()
    setPausa(nova)
    if (pegarAviso(`pausa:${pausa.inicio}`)) {
      if (prefsFocoGuardadas().foco_som) tocarSom('pausa')
      notificar('Pausa acabou', pausa.titulo ? `Bora voltar: ${pausa.titulo}` : 'Hora de voltar ao foco.', 'dm-foco')
    }
    callbacks.current.aoTerminarPausa?.(nova)
  }, [agora, pausa])

  const focar = useCallback(
    async (m) => {
      encerrarPausa()
      setPausa(null)
      await acoes.focar(m.id, prefsFocoGuardadas().foco_min)
    },
    [acoes]
  )

  const encerrarFoco = useCallback((m) => acoes.pausar(m.id), [acoes])

  const fecharPausa = useCallback(() => {
    encerrarPausa()
    setPausa(null)
  }, [])

  const salvarPrefs = useCallback(async (campos) => setPrefs(await salvarPrefsFoco(campos)), [])

  const dadosSessao = sessao && {
    ...sessao,
    duracao: (new Date(sessao.foco_fim) - new Date(sessao.inicio)) / 1000,
    // limitado à duração: relógio do aparelho um pouco adiantado não mostra "01:01" num foco de 1 min
    restante: Math.min((new Date(sessao.foco_fim) - new Date(sessao.inicio)) / 1000, Math.max(0, (new Date(sessao.foco_fim).getTime() - agora) / 1000))
  }
  const dadosPausa = pausa && {
    ...pausa,
    duracao: (new Date(pausa.fim) - new Date(pausa.inicio)) / 1000,
    restante: Math.min((new Date(pausa.fim) - new Date(pausa.inicio)) / 1000, Math.max(0, (new Date(pausa.fim).getTime() - agora) / 1000)),
    acabou: agora >= new Date(pausa.fim).getTime()
  }
  const missaoDaPausa = pausa?.missao_id ? (missoes.find((m) => m.id === pausa.missao_id && m.status !== 'concluida') ?? null) : null

  return {
    prefs,
    salvarPrefs,
    fase: sessao ? 'foco' : pausa ? 'pausa' : null,
    sessao: dadosSessao,
    missao,
    pausa: dadosPausa,
    missaoDaPausa,
    // Número do foco atual no ciclo (1 a foco_ciclos)
    numero: (ciclo % prefs.foco_ciclos) + 1,
    ciclos: prefs.foco_ciclos,
    // Focos completos no ciclo atual (na pausa longa, o ciclo inteiro)
    feitos: !sessao && pausa?.longa ? prefs.foco_ciclos : ciclo % prefs.foco_ciclos,
    focar,
    encerrarFoco,
    fecharPausa
  }
}
