import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { amanhaISO, hojeISO } from './tempo.js'
import { RANKS } from '../components/Rank.jsx'
import { ehErroDeRede, executar, gravarCache, lerCache, lerFila, sincronizar } from './offline.js'
import { avisarMudanca, ouvirMudancas } from './canal.js'

const agoraISO = () => new Date().toISOString()
const segundosEntre = (inicio, fim) => Math.max(0, Math.round((new Date(fim) - new Date(inicio)) / 1000))

// Aplica uma ação no estado local na hora (antes de o banco confirmar),
// para o app responder mesmo sem internet.
function aplicar(estado, tipo, args) {
  let { missoes, sessaoAberta } = estado
  const fecharSessao = (lista, quando) => {
    if (!sessaoAberta) return lista
    const seg = segundosEntre(sessaoAberta.inicio, quando)
    return lista.map((m) => (m.id === sessaoAberta.missao_id ? { ...m, tempo_gasto_seg: m.tempo_gasto_seg + seg } : m))
  }
  switch (tipo) {
    case 'inserir_missao':
      missoes = [...missoes, args.linhaLocal]
      break
    case 'atualizar_missao':
      missoes = missoes
        .map((m) => (m.id === args.id ? { ...m, ...args.campos } : m))
        .filter((m) => m.id !== args.id || m.data_planejada <= hojeISO() || m.status === 'concluida')
      break
    case 'excluir_missao':
      if (sessaoAberta?.missao_id === args.id) sessaoAberta = null
      missoes = missoes.filter((m) => m.id !== args.id)
      break
    case 'iniciar':
      missoes = fecharSessao(missoes, args.quando).map((m) =>
        m.id === args.id ? { ...m, status: 'em_andamento' } : m.status === 'em_andamento' ? { ...m, status: 'pausada', pausada_em: new Date().toISOString() } : m
      )
      sessaoAberta = { missao_id: args.id, inicio: args.quando }
      break
    case 'iniciar_foco': {
      // Sessão comum aberta nesta missão vira o começo do foco
      missoes = fecharSessao(missoes, args.quando).map((m) =>
        m.id === args.id ? { ...m, status: 'em_andamento' } : m.status === 'em_andamento' ? { ...m, status: 'pausada', pausada_em: new Date().toISOString() } : m
      )
      const fim = new Date(new Date(args.quando).getTime() + args.min * 60_000).toISOString()
      sessaoAberta = { id: args.sessaoLocal, missao_id: args.id, inicio: args.quando, foco: true, foco_fim: fim }
      break
    }
    case 'concluir_foco': {
      if (sessaoAberta?.missao_id !== args.id || !sessaoAberta.foco) break
      const fimFoco = new Date(sessaoAberta.foco_fim).getTime()
      const quando = new Date(Math.min(new Date(args.quando).getTime(), fimFoco)).toISOString()
      const completa = new Date(quando).getTime() >= fimFoco - 5000
      missoes = fecharSessao(missoes, quando).map((m) =>
        m.id === args.id
          ? { ...m, status: m.status === 'em_andamento' ? 'pausada' : m.status, pausada_em: m.status === 'em_andamento' ? new Date().toISOString() : m.pausada_em, focos_feitos: (m.focos_feitos ?? 0) + (completa ? 1 : 0) }
          : m
      )
      sessaoAberta = null
      break
    }
    case 'pausar':
      if (sessaoAberta?.missao_id === args.id) {
        missoes = fecharSessao(missoes, args.quando)
        sessaoAberta = null
      }
      missoes = missoes.map((m) => (m.id === args.id && m.status === 'em_andamento' ? { ...m, status: 'pausada', pausada_em: new Date().toISOString() } : m))
      break
    case 'concluir':
      if (sessaoAberta?.missao_id === args.id) {
        missoes = fecharSessao(missoes, args.quando)
        sessaoAberta = null
      }
      missoes = missoes.map((m) => (m.id === args.id ? { ...m, status: 'concluida', concluida_em: args.quando } : m))
      break
    case 'reabrir':
      missoes = missoes.map((m) =>
        m.id === args.id ? { ...m, status: m.tempo_gasto_seg > 0 ? 'pausada' : 'pendente', concluida_em: null } : m
      )
      break
    case 'reordenar': {
      const posicao = new Map(args.ids.map((id, i) => [id, i + 1]))
      missoes = missoes.map((m) => (posicao.has(m.id) ? { ...m, ordem: posicao.get(m.id) } : m)).sort((a, b) => a.ordem - b.ordem)
      break
    }
  }
  return { missoes, sessaoAberta }
}

// Carrega as missões do dia e expõe as ações (criar, iniciar, pausar, concluir…).
// Funciona sem internet: mostra o último estado salvo e guarda as ações numa fila.
export function useMissoes() {
  const cache = lerCache('hoje')
  const [estado, setEstado] = useState(() => ({
    missoes: cache?.missoes ?? [],
    sessaoAberta: cache?.sessaoAberta ?? null
  }))
  const [carregando, setCarregando] = useState(!cache)
  const [erro, setErro] = useState('')
  const [salvoEm, setSalvoEm] = useState(cache?.salvoEm ?? null)
  const [ultimaSincronizacao, setUltimaSincronizacao] = useState(null)
  const estadoRef = useRef(estado)
  estadoRef.current = estado

  const atualizarEstado = useCallback((novo) => {
    estadoRef.current = novo
    setEstado(novo)
    gravarCache('hoje', { ...novo, salvoEm: new Date().toISOString() })
  }, [])

  const carregar = useCallback(async () => {
    // Com ações esperando na fila, primeiro envia; se ainda sobrar, mantém o estado local
    if (lerFila().length > 0) {
      const r = await sincronizar()
      if (r.enviadas > 0 || r.falhas.length > 0) setUltimaSincronizacao({ ...r, em: Date.now() })
      if (lerFila().length > 0) {
        setCarregando(false)
        return
      }
    }
    const hoje = hojeISO()
    const inicioDoDia = `${hoje}T00:00:00-03:00`
    try {
      // Passa pendentes de dias anteriores para hoje e cria as Missões Diárias
      const preparo = await supabase.rpc('preparar_dia', { p_hoje: hoje })
      if (preparo.error && ehErroDeRede(preparo.error)) throw preparo.error
      const [resMissoes, resSessao] = await Promise.all([
        supabase
          .from('missoes')
          .select('*, recorrencia:recorrencias(horario_limite, dias_semana), subtarefas(id, titulo, feita, ordem, criada_em)')
          // Hoje + pendentes de dias anteriores + concluídas hoje
          .or(
            `data_planejada.eq.${hoje},` +
              `and(status.neq.concluida,data_planejada.lt.${hoje},recorrencia_id.is.null),` +
              `and(status.eq.concluida,concluida_em.gte."${inicioDoDia}")`
          )
          .order('ordem', { ascending: true })
          .order('criada_em', { ascending: true }),
        supabase.from('sessoes_tempo').select('id, missao_id, inicio, foco, foco_fim').is('fim', null).limit(1)
      ])
      if (resMissoes.error) throw resMissoes.error
      // Uma ação feita enquanto carregava ainda pode estar na fila: não sobrescreve
      if (lerFila().length > 0) return
      setErro('')
      atualizarEstado({ missoes: resMissoes.data, sessaoAberta: resSessao.error ? null : resSessao.data[0] ?? null })
      setSalvoEm(new Date().toISOString())
    } catch (e) {
      // Sem internet: continua com o que está salvo no aparelho
      if (!ehErroDeRede(e)) setErro(e.message ?? String(e))
    } finally {
      setCarregando(false)
    }
  }, [atualizarEstado])

  // Recarrega ao abrir, ao voltar para a aba/app, ao reconectar e a cada minuto,
  // assim o que você fez no celular aparece no PC (e vice-versa).
  useEffect(() => {
    carregar()
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    window.addEventListener('focus', carregar)
    window.addEventListener('online', carregar)
    document.addEventListener('visibilitychange', aoVoltar)
    const intervalo = setInterval(carregar, 60_000)
    // Outra janela do app (aba, widget do PC) mudou algo: recarrega na hora
    const pararDeOuvir = ouvirMudancas((tipo) => tipo === 'missoes' && carregar())
    return () => {
      pararDeOuvir()
      window.removeEventListener('focus', carregar)
      window.removeEventListener('online', carregar)
      document.removeEventListener('visibilitychange', aoVoltar)
      clearInterval(intervalo)
    }
  }, [carregar])

  // Aplica na tela, envia (ou guarda na fila) e, se foi enviado, recarrega do banco.
  // Se o banco recusar, recarrega para desfazer o que foi mostrado.
  async function acao(tipo, argsLocal, argsEnvio = argsLocal) {
    atualizarEstado(aplicar(estadoRef.current, tipo, argsLocal))
    try {
      const r = await executar(tipo, argsEnvio)
      if (r.enviado) {
        await carregar()
        avisarMudanca('missoes')
      }
      return r
    } catch (e) {
      await carregar()
      throw e
    }
  }

  const acoes = {
    adicionar: async ({ titulo, rank, emergencia, importante, urgente, contexto, data_planejada, grupo, estimativa_min }) => {
      const maiorOrdem = estadoRef.current.missoes.reduce((max, m) => Math.max(max, m.ordem), 0)
      const linha = {
        id: crypto.randomUUID(),
        titulo,
        rank,
        emergencia,
        importante,
        urgente,
        contexto: contexto || null,
        grupo: grupo?.trim().slice(0, 40) || null,
        estimativa_min: Number(estimativa_min) > 0 ? Number(estimativa_min) : null,
        data_planejada: data_planejada || hojeISO(),
        ordem: maiorOrdem + 1
      }
      const linhaLocal = {
        ...linha,
        notas: null,
        lembrar_em: null,
        status: 'pendente',
        tempo_gasto_seg: 0,
        concluida_em: null,
        recorrencia_id: null,
        recorrencia: null,
        adiada_vezes: 0,
        focos_feitos: 0,
        criada_em: agoraISO()
      }
      // Missão para outro dia não entra na lista de hoje
      if (linha.data_planejada > hojeISO()) {
        await executar('inserir_missao', linha)
        avisarMudanca('missoes')
      }
      else await acao('inserir_missao', { linhaLocal }, linha)
    },
    salvar: (id, campos) => acao('atualizar_missao', { id, campos }),
    excluir: (id) => acao('excluir_missao', { id }),
    iniciar: (id) => acao('iniciar', { id, quando: agoraISO() }),
    pausar: (id) => acao('pausar', { id, quando: agoraISO() }),
    // Devolve { xp, confirmado }. Sem internet, o XP é calculado no aparelho
    // e confirmado pelo banco quando a conexão voltar.
    concluir: async (id) => {
      const m = estadoRef.current.missoes.find((x) => x.id === id)
      const r = await acao('concluir', { id, quando: agoraISO() })
      if (r.enviado) return { xp: r.data ?? 0, confirmado: true }
      const estimado = m ? RANKS[m.rank].xp + (m.emergencia ? 10 : 0) : 0
      return { xp: estimado, confirmado: false }
    },
    reabrir: (id) => acao('reabrir', { id }),
    // Começa um bloco de foco de `min` minutos
    focar: (id, min) => {
      const quando = agoraISO()
      return acao('iniciar_foco', { id, quando, min, sessaoLocal: `local-${crypto.randomUUID()}` }, { id, quando, min })
    },
    // Fecha o foco que acabou. Devolve { xp, confirmado } (sem internet, XP estimado)
    concluirFoco: async (id, quando = agoraISO()) => {
      const s = estadoRef.current.sessaoAberta
      const m = estadoRef.current.missoes.find((x) => x.id === id)
      const r = await acao('concluir_foco', { id, quando })
      if (r.enviado) return { xp: r.data ?? 0, confirmado: true }
      const min = s?.foco ? Math.round((new Date(s.foco_fim) - new Date(s.inicio)) / 60000) : 0
      return { xp: m && min >= 10 ? Math.min(Math.max(Math.round(min / 5), 2), 20) : 0, confirmado: false }
    },
    adiarParaAmanha: (id) => acao('atualizar_missao', { id, campos: { data_planejada: amanhaISO() } }),
    reordenar: (ids) => acao('reordenar', { ids })
  }

  const { missoes, sessaoAberta } = estado
  const grupos = useMemo(() => {
    const emAndamento = missoes.find((m) => m.status === 'em_andamento') ?? null
    // Pausadas sobem para o topo (para continuar de onde parou); o resto segue a ordem da fila
    const abertas = missoes
      .filter((m) => m.status === 'pendente' || m.status === 'pausada')
      .sort((a, b) => {
        const pa = a.status === 'pausada', pb = b.status === 'pausada'
        if (pa !== pb) return pa ? -1 : 1
        // Entre as pausadas, a última pausada vem primeiro
        return pa ? new Date(b.pausada_em ?? 0) - new Date(a.pausada_em ?? 0) : 0
      })
    return {
      emAndamento,
      emergencias: abertas.filter((m) => m.emergencia),
      proximas: abertas.filter((m) => !m.emergencia),
      concluidas: missoes.filter((m) => m.status === 'concluida')
    }
  }, [missoes])

  return { missoes, ...grupos, sessaoAberta, carregando, erro, salvoEm, ultimaSincronizacao, carregar, acoes }
}
