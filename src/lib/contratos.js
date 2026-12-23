// Contratos · Fase 1: empresas abordadas, ramos e histórico de contatos
// (Supabase + cache no aparelho + fila offline, como o resto do app)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { avisarMudanca, ouvirMudancas } from './canal.js'

export * from './contratosRegras.js'
import { etapaAposContato, normalizarNome, ordenarRamos } from './contratosRegras.js'

// ---------- Dados ----------
const COLUNAS_EMPRESA = 'id, ramo_id, nome, contato_nome, whatsapp, instagram, email, site_atual, endereco, origem, etapa, proximo_retorno, missao_id, notas, arquivada, criado_em, atualizado_em'
const COLUNAS_REGISTRO = 'id, empresa_id, quando, canal, resultado, resumo'

const vazioParaNulo = (linha) => Object.fromEntries(Object.entries(linha).map(([k, v]) => [k, typeof v === 'string' && !v.trim() ? null : typeof v === 'string' ? v.trim() : v]))

export function useContratos() {
  const [ramos, setRamos] = useState(() => lerCache('contratos-ramos', []))
  const [empresas, setEmpresas] = useState(() => lerCache('contratos-empresas', []))
  const [registros, setRegistros] = useState(() => lerCache('contratos-registros', []))
  const [carregando, setCarregando] = useState(() => lerCache('contratos-empresas', null) === null)
  const [erro, setErro] = useState('')
  // A lista mais recente de ramos, para ações disparadas em sequência rápida (ex.: mover e já salvar)
  const ramosRef = useRef(ramos)
  ramosRef.current = ramos

  const carregar = useCallback(async () => {
    const [r, e, c] = await Promise.all([
      supabase.from('ramos').select('id, nome, cor, ordem').order('ordem').order('nome'),
      supabase.from('empresas').select(COLUNAS_EMPRESA).order('nome'),
      supabase.from('contatos_registro').select(COLUNAS_REGISTRO).order('quando', { ascending: false })
    ])
    setCarregando(false)
    const falha = r.error ?? e.error ?? c.error
    if (falha) {
      setErro(falha.message)
      return
    }
    setErro('')
    setRamos(r.data)
    setEmpresas(e.data)
    setRegistros(c.data)
    gravarCache('contratos-ramos', r.data)
    gravarCache('contratos-empresas', e.data)
    gravarCache('contratos-registros', c.data)
  }, [])

  useEffect(() => {
    carregar()
    return ouvirMudancas((tipo) => {
      if (tipo === 'contratos') carregar()
    })
  }, [carregar])

  // Muda a lista na tela e no cache na hora; a gravação vai pela fila (funciona sem internet)
  const mudar = (setter, cache) => (fn) =>
    setter((l) => {
      const nova = fn(l)
      gravarCache(cache, nova)
      return nova
    })
  const mudarRamos = mudar(setRamos, 'contratos-ramos')
  const mudarEmpresas = mudar(setEmpresas, 'contratos-empresas')
  const mudarRegistros = mudar(setRegistros, 'contratos-registros')
  const trocar = (l, linha) => (l.some((x) => x.id === linha.id) ? l.map((x) => (x.id === linha.id ? { ...x, ...linha } : x)) : [...l, linha])
  const avisar = () => avisarMudanca('contratos') // outra aba ou o programa do PC recarregam

  const acoes = useMemo(
    () => ({
      async salvarRamo(ramo) {
        const nome = String(ramo.nome ?? '').trim()
        if (!nome) throw new Error('Dê um nome ao ramo.')
        const ramos = ramosRef.current
        const repetido = ramos.find((r) => r.id !== ramo.id && normalizarNome(r.nome) === normalizarNome(nome))
        if (repetido) throw new Error(`Já existe o ramo "${repetido.nome}".`)
        const atual = ramo.id ? ramos.find((r) => r.id === ramo.id) : null
        // a posição vem sempre da lista atual (o ramo pode ter sido movido com a janela aberta)
        const ordem = atual ? atual.ordem : ramos.length ? Math.max(...ramos.map((r) => r.ordem)) + 1 : 0
        const linha = { id: ramo.id ?? crypto.randomUUID(), nome, cor: ramo.cor ?? atual?.cor ?? 'ouro', ordem }
        ramosRef.current = trocar(ramos, linha)
        mudarRamos((l) => trocar(l, linha))
        try {
          await executar('ramo_salvar', { linha })
        } catch (e) {
          carregar()
          throw e
        }
        avisar()
        return linha
      },
      async apagarRamo(id) {
        await executar('ramo_apagar', { id })
        mudarRamos((l) => l.filter((r) => r.id !== id))
        mudarEmpresas((l) => l.map((e) => (e.ramo_id === id ? { ...e, ramo_id: null } : e)))
        avisar()
      },
      async moverRamo(id, direcao) {
        const lista = ordenarRamos(ramosRef.current)
        const i = lista.findIndex((r) => r.id === id)
        const j = i + direcao
        if (i < 0 || j < 0 || j >= lista.length) return
        const nova = [...lista]
        ;[nova[i], nova[j]] = [nova[j], nova[i]]
        const renumerada = nova.map((r, ordem) => ({ ...r, ordem }))
        const mudaram = renumerada.filter((r) => lista.find((x) => x.id === r.id).ordem !== r.ordem)
        // muda na tela primeiro: um "Salvar" logo em seguida já vê a posição nova
        ramosRef.current = renumerada
        mudarRamos(() => renumerada)
        try {
          for (const r of mudaram) await executar('ramo_campos', { id: r.id, campos: { ordem: r.ordem } }) // só a posição: não desfaz um nome trocado ao mesmo tempo
        } catch (e) {
          carregar()
          throw e
        }
        avisar()
      },
      async salvarEmpresa(empresa) {
        const nome = String(empresa.nome ?? '').trim()
        if (!nome) throw new Error('Dê um nome à empresa.')
        const agora = new Date().toISOString()
        const linha = vazioParaNulo({ ...empresa, id: empresa.id ?? crypto.randomUUID(), nome })
        delete linha.criado_em
        delete linha.atualizado_em
        await executar('empresa_salvar', { linha })
        mudarEmpresas((l) => trocar(l, { criado_em: agora, ...linha, atualizado_em: agora }))
        avisar()
        return linha
      },
      async mudarEtapa(id, etapa) {
        await executar('empresa_campos', { id, campos: { etapa } })
        mudarEmpresas((l) => l.map((e) => (e.id === id ? { ...e, etapa, atualizado_em: new Date().toISOString() } : e)))
        avisar()
      },
      async arquivarEmpresa(id, arquivada) {
        await executar('empresa_campos', { id, campos: { arquivada } })
        mudarEmpresas((l) => l.map((e) => (e.id === id ? { ...e, arquivada } : e)))
        avisar()
      },
      async apagarEmpresa(id) {
        await executar('empresa_apagar', { id })
        mudarEmpresas((l) => l.filter((e) => e.id !== id))
        mudarRegistros((l) => l.filter((r) => r.empresa_id !== id))
        avisar()
      },
      // Registra a conversa e, se for o caso, avança a etapa. Devolve a etapa nova (ou null se não mudou)
      async registrarContato(empresa, { quando, canal, resultado, resumo }) {
        const linha = vazioParaNulo({ id: crypto.randomUUID(), empresa_id: empresa.id, quando: quando ?? new Date().toISOString(), canal, resultado: resultado || null, resumo })
        const nova = etapaAposContato(empresa.etapa, resultado)
        const agora = new Date().toISOString()
        await executar('contato_salvar', { linha })
        // registro e etapa nova aparecem juntos na tela
        mudarRegistros((l) => [linha, ...l])
        mudarEmpresas((l) => l.map((e) => (e.id === empresa.id ? { ...e, etapa: nova, atualizado_em: agora } : e)))
        if (nova !== empresa.etapa) {
          try {
            await executar('empresa_campos', { id: empresa.id, campos: { etapa: nova } })
          } catch (e) {
            carregar()
            throw e
          }
        }
        avisar()
        return nova !== empresa.etapa ? nova : null
      },
      async apagarContato(id) {
        await executar('contato_apagar', { id })
        mudarRegistros((l) => l.filter((r) => r.id !== id))
        avisar()
      }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [carregar]
  )

  return { ramos, empresas, registros, carregando, erro, carregar, acoes }
}

