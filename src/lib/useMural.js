import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { ehErroDeRede, gravarCache, lerCache } from './offline.js'

// Mudanças que ainda não chegaram no banco ficam guardadas aqui (sobrevivem a recarregar a página)
const CHAVE_FILA = 'dm-mural-fila-v1'
const ESPERA_SALVAR = 1000
const LIMITE_HISTORICO = 100

function lerFilaMural(muralId) {
  try {
    const tudo = JSON.parse(localStorage.getItem(CHAVE_FILA) || '{}')
    const f = tudo[muralId]
    return { upserts: f?.upserts ?? {}, deletes: new Set(f?.deletes ?? []) }
  } catch {
    return { upserts: {}, deletes: new Set() }
  }
}

function gravarFilaMural(muralId, pend) {
  try {
    const tudo = JSON.parse(localStorage.getItem(CHAVE_FILA) || '{}')
    if (Object.keys(pend.upserts).length === 0 && pend.deletes.size === 0) delete tudo[muralId]
    else tudo[muralId] = { upserts: pend.upserts, deletes: [...pend.deletes] }
    localStorage.setItem(CHAVE_FILA, JSON.stringify(tudo))
  } catch {
    // armazenamento cheio ou bloqueado
  }
}

const arredondar = (n) => Math.round(n * 100) / 100

// Só as colunas que vão para o banco
function paraBanco(i) {
  const linha = {
    id: i.id,
    mural_id: i.mural_id,
    tipo: i.tipo,
    x: arredondar(i.x),
    y: arredondar(i.y),
    largura: arredondar(i.largura),
    altura: arredondar(i.altura),
    z: i.z,
    dados: i.dados ?? {}
  }
  if (i.missao_id !== undefined) linha.missao_id = i.missao_id
  return linha
}

const paraMapa = (lista) => Object.fromEntries(lista.map((i) => [i.id, i]))

// Estado de um mural aberto: elementos, desfazer/refazer e salvamento automático (também sem internet).
export function useMural(muralId) {
  const cache = lerCache(`mural-${muralId}`)
  const [mural, setMuralEstado] = useState(cache?.mural ?? null)
  // Referência ao mural atual: as funções abaixo não mudam quando ele muda (evita recarregar à toa)
  const muralRef = useRef(mural)
  const setMural = useCallback((valor) => {
    const novo = typeof valor === 'function' ? valor(muralRef.current) : valor
    muralRef.current = novo
    setMuralEstado(novo)
  }, [])
  const [itens, setItensEstado] = useState(() => {
    const base = paraMapa(cache?.itens ?? [])
    const fila = lerFilaMural(muralId)
    for (const id of fila.deletes) delete base[id]
    return { ...base, ...fila.upserts }
  })
  const [carregando, setCarregando] = useState(!cache)
  const [status, setStatus] = useState({ tipo: 'salvo' })
  const [podeDesfazer, setPodeDesfazer] = useState(false)
  const [podeRefazer, setPodeRefazer] = useState(false)

  const itensRef = useRef(itens)
  const pendentes = useRef(lerFilaMural(muralId))
  const historico = useRef({ passado: [], futuro: [] })
  const gesto = useRef(null)
  const timer = useRef(null)
  const timerVista = useRef(null)
  const enviando = useRef(false)
  // Muda a cada alteração local; serve para não perder nada se o carregamento chegar atrasado
  const versaoLocal = useRef(0)
  const apagadosNaSessao = useRef(new Set())

  const atualizarBotoes = () => {
    setPodeDesfazer(historico.current.passado.length > 0)
    setPodeRefazer(historico.current.futuro.length > 0)
  }

  const gravarCacheLocal = useCallback(
    (m = muralRef.current) => {
      if (m) gravarCache(`mural-${muralId}`, { mural: m, itens: Object.values(itensRef.current) })
    },
    [muralId]
  )

  // ---------- envio ----------
  const enviar = useCallback(async () => {
    clearTimeout(timer.current)
    const pend = pendentes.current
    const ids = Object.keys(pend.upserts)
    const apagar = [...pend.deletes]
    gravarFilaMural(muralId, pend)
    gravarCacheLocal()
    if (ids.length === 0 && apagar.length === 0) {
      setStatus({ tipo: 'salvo' })
      return
    }
    if (!navigator.onLine) {
      setStatus({ tipo: 'offline' })
      return
    }
    if (enviando.current) {
      timer.current = setTimeout(enviar, 300)
      return
    }
    enviando.current = true
    setStatus({ tipo: 'salvando' })
    const enviados = { ...pend.upserts }
    try {
      if (ids.length > 0) {
        const { error } = await supabase.from('mural_itens').upsert(Object.values(enviados).map(paraBanco))
        if (error) throw error
      }
      if (apagar.length > 0) {
        const { error } = await supabase.from('mural_itens').delete().in('id', apagar)
        if (error) throw error
      }
      // Tira da fila só o que foi enviado e não mudou de novo enquanto ia
      for (const id of ids) if (pend.upserts[id] === enviados[id]) delete pend.upserts[id]
      for (const id of apagar) pend.deletes.delete(id)
      gravarFilaMural(muralId, pend)
      const sobrou = Object.keys(pend.upserts).length + pend.deletes.size
      versaoLocal.current += 1 // um carregamento que cruzou com este envio não pode apagar o que foi salvo
      setStatus({ tipo: sobrou ? 'salvando' : 'salvo' })
      if (sobrou) timer.current = setTimeout(enviar, 200)
    } catch (e) {
      if (ehErroDeRede(e) || !navigator.onLine) setStatus({ tipo: 'offline' })
      else setStatus({ tipo: 'erro', mensagem: e.message })
    } finally {
      enviando.current = false
    }
  }, [muralId, gravarCacheLocal])

  const agendarEnvio = useCallback(() => {
    clearTimeout(timer.current)
    gravarFilaMural(muralId, pendentes.current)
    setStatus((s) => (s.tipo === 'offline' && !navigator.onLine ? s : { tipo: 'salvando' }))
    timer.current = setTimeout(enviar, ESPERA_SALVAR)
  }, [muralId, enviar])

  // Marca o que mudou entre dois estados como pendente de envio
  const marcarDiferencas = useCallback(
    (antes, depois) => {
      const pend = pendentes.current
      let mudou = false
      for (const id of Object.keys(depois)) {
        if (antes[id] !== depois[id]) {
          pend.upserts[id] = depois[id]
          pend.deletes.delete(id)
          mudou = true
        }
      }
      for (const id of Object.keys(antes)) {
        if (!(id in depois)) {
          delete pend.upserts[id]
          pend.deletes.add(id)
          apagadosNaSessao.current.add(id)
          mudou = true
        }
      }
      if (mudou) agendarEnvio()
      return mudou
    },
    [agendarEnvio]
  )

  const definir = useCallback((novo) => {
    versaoLocal.current += 1
    itensRef.current = novo
    setItensEstado(novo)
  }, [])

  // ---------- carregar ----------
  const carregar = useCallback(async () => {
    const versaoAntes = versaoLocal.current
    const [resMural, resItens] = await Promise.all([
      supabase.from('murais').select('*').eq('id', muralId).single(),
      supabase.from('mural_itens').select('*').eq('mural_id', muralId)
    ])
    if (resMural.error || resItens.error) {
      const e = resMural.error || resItens.error
      if (!ehErroDeRede(e)) setStatus({ tipo: 'erro', mensagem: e.message })
      setCarregando(false)
      return
    }
    // O que ainda está na fila (feito sem internet) vale mais que o banco
    const base = paraMapa(resItens.data)
    const pend = pendentes.current
    for (const id of pend.deletes) delete base[id]
    for (const id of apagadosNaSessao.current) delete base[id]
    // Se você mexeu enquanto carregava, o que está na tela vale mais que o banco
    const final = versaoLocal.current !== versaoAntes ? { ...base, ...itensRef.current } : { ...base, ...pend.upserts }
    setMural(resMural.data)
    itensRef.current = final
    setItensEstado(final)
    gravarCache(`mural-${muralId}`, { mural: resMural.data, itens: Object.values(final) })
    setCarregando(false)
    if (Object.keys(pend.upserts).length || pend.deletes.size) enviar()
  }, [muralId, definir, enviar])

  useEffect(() => {
    carregar()
    const aoVoltar = () => enviar()
    window.addEventListener('online', aoVoltar)
    return () => {
      window.removeEventListener('online', aoVoltar)
      // Sai do mural: tenta mandar o que faltou
      if (Object.keys(pendentes.current.upserts).length || pendentes.current.deletes.size) enviar()
      clearTimeout(timer.current)
      clearTimeout(timerVista.current)
    }
  }, [carregar, enviar])

  // ---------- mudanças ----------
  // fn recebe o mapa atual e devolve o novo. Cada chamada é um passo do desfazer.
  const mudar = useCallback(
    (fn) => {
      const antes = itensRef.current
      const depois = fn(antes)
      if (depois === antes) return
      definir(depois)
      if (marcarDiferencas(antes, depois)) {
        const h = historico.current
        h.passado.push(antes)
        if (h.passado.length > LIMITE_HISTORICO) h.passado.shift()
        h.futuro = []
        atualizarBotoes()
      }
    },
    [definir, marcarDiferencas]
  )

  // Gestos (arrastar, redimensionar): mostra na hora e vira UM passo do desfazer no final
  const iniciarGesto = useCallback(() => {
    gesto.current = itensRef.current
  }, [])
  const moverGesto = useCallback(
    (fn) => {
      const depois = fn(itensRef.current)
      if (depois !== itensRef.current) definir(depois)
    },
    [definir]
  )
  const terminarGesto = useCallback(() => {
    const antes = gesto.current
    gesto.current = null
    if (!antes) return false
    if (marcarDiferencas(antes, itensRef.current)) {
      const h = historico.current
      h.passado.push(antes)
      if (h.passado.length > LIMITE_HISTORICO) h.passado.shift()
      h.futuro = []
      atualizarBotoes()
      return true
    }
    return false
  }, [marcarDiferencas])

  const desfazer = useCallback(() => {
    const h = historico.current
    if (gesto.current || h.passado.length === 0) return
    const anterior = h.passado.pop()
    h.futuro.push(itensRef.current)
    const atual = itensRef.current
    definir(anterior)
    marcarDiferencas(atual, anterior)
    atualizarBotoes()
  }, [definir, marcarDiferencas])

  const refazer = useCallback(() => {
    const h = historico.current
    if (gesto.current || h.futuro.length === 0) return
    const proximo = h.futuro.pop()
    h.passado.push(itensRef.current)
    const atual = itensRef.current
    definir(proximo)
    marcarDiferencas(atual, proximo)
    atualizarBotoes()
  }, [definir, marcarDiferencas])

  // ---------- mural (nome, contexto, onde parou) ----------
  const salvarVista = useCallback(
    (vista) => {
      setMural((m) => (m ? { ...m, vista } : m))
      clearTimeout(timerVista.current)
      timerVista.current = setTimeout(() => {
        gravarCacheLocal()
        if (navigator.onLine) supabase.from('murais').update({ vista }).eq('id', muralId).then(() => {})
      }, 1200)
    },
    [muralId, gravarCacheLocal, setMural]
  )

  const alterarMural = useCallback(
    async (campos) => {
      if (!navigator.onLine) throw new Error('Sem internet: mudar o nome do mural precisa de conexão.')
      const { data, error } = await supabase.from('murais').update(campos).eq('id', muralId).select().single()
      if (error) throw new Error(error.message)
      setMural(data)
      gravarCacheLocal(data)
    },
    [muralId, gravarCacheLocal, setMural]
  )

  return {
    mural,
    itens,
    itensRef,
    carregando,
    status,
    podeDesfazer,
    podeRefazer,
    mudar,
    iniciarGesto,
    moverGesto,
    terminarGesto,
    desfazer,
    refazer,
    salvarVista,
    alterarMural,
    salvarAgora: enviar
  }
}
