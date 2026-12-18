// Academia, Fase 4: dados da dieta (Supabase + cache no aparelho + fila offline)
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { medidasDe, normalizar } from './academia.js'
import { MACROS, nutrientesDe } from './dieta.js'
import { somarDias } from './tempo.js'

const CAMPOS = MACROS.map(([k]) => k)
const COLUNAS_REGISTRO = 'id, data, refeicao, ordem_refeicao, ref_tipo, ref_id, nome, gramas, medida, kcal, proteina_g, carboidrato_g, lipidios_g, fibra_g, sodio_mg, criado_em'
const exigir = ({ data, error }) => {
  if (error) throw new Error(error.message)
  return data
}

// Lista simples de uma tabela do usuário, com cache e ações que passam pela fila offline
function useListaUsuario(tabela, cache, colunas, ordem, tipoSalvar, tipoApagar) {
  const [lista, setLista] = useState(() => lerCache(cache, []))
  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from(tabela).select(colunas).order(ordem)
    if (error) return
    setLista(data)
    gravarCache(cache, data)
  }, [tabela, cache, colunas, ordem])
  useEffect(() => {
    carregar()
  }, [carregar])
  const mudar = (fn) =>
    setLista((l) => {
      const nova = fn(l)
      gravarCache(cache, nova)
      return nova
    })
  const salvar = async (linha) => {
    const comId = { id: linha.id ?? crypto.randomUUID(), ...linha }
    await executar(tipoSalvar, { linha: comId })
    mudar((l) => (l.some((x) => x.id === comId.id) ? l.map((x) => (x.id === comId.id ? { ...x, ...comId } : x)) : [...l, comId]))
    return comId
  }
  const apagar = async (id) => {
    await executar(tipoApagar, { id })
    mudar((l) => l.filter((x) => x.id !== id))
  }
  return { lista, carregar, salvar, apagar }
}

export const useMeusAlimentos = () =>
  useListaUsuario('alimentos_usuario', 'dieta-meus-alimentos', 'id, nome, marca, codigo_barras, porcao_g, kcal, proteina_g, carboidrato_g, lipidios_g, fibra_g, saturados_g, sodio_mg, origem', 'nome', 'alimento_usuario_salvar', 'alimento_usuario_apagar')
export const useReceitas = () =>
  useListaUsuario('receitas', 'dieta-receitas', 'id, nome, porcoes, peso_final_g, itens, peso_total_g, kcal, proteina_g, carboidrato_g, lipidios_g, fibra_g, sodio_mg', 'nome', 'receita_salvar', 'receita_apagar')
export const useRefeicoesSalvas = () => useListaUsuario('refeicoes_salvas', 'dieta-refeicoes-salvas', 'id, nome, itens', 'nome', 'refeicao_salva_salvar', 'refeicao_salva_apagar')

// ---- Perfil e metas ----
export function usePerfilDieta() {
  const [estado, setEstado] = useState(() => ({ perfil: lerCache('dieta-perfil', null), carregando: lerCache('dieta-perfil', undefined) === undefined }))
  useEffect(() => {
    supabase
      .from('dieta_perfil')
      .select('sexo, idade, altura_cm, peso_kg, atividade, objetivo, ritmo_pct, proteina_g_kg, gordura_pct, meta_kcal_manual, ajuste_semanal, meta_kcal_ajustada')
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return setEstado((e) => ({ ...e, carregando: false }))
        gravarCache('dieta-perfil', data)
        setEstado({ perfil: data, carregando: false })
      })
  }, [])
  const salvar = async (perfil) => {
    const linha = { ...perfil, atualizado_em: new Date().toISOString() }
    await executar('dieta_perfil_salvar', { linha })
    gravarCache('dieta-perfil', perfil)
    setEstado({ perfil, carregando: false })
  }
  return { ...estado, salvar }
}

// ---- Itens que podem ir para o diário: base, meus alimentos e receitas, no mesmo formato ----
const por100De = (o) => Object.fromEntries(CAMPOS.map((k) => [k, o[k] == null ? null : Number(o[k])]))

export function itemDaBase(a, indice) {
  return { tipo: 'base', id: a.id, nome: a.nome, detalhe: [a.marca, a.fonte === 'OFF' ? 'rótulo' : a.fonte].filter(Boolean).join(' · '), por100: por100De(a), medidas: medidasDe(indice, a).map((m) => ({ medida: m.medida, gramas: Number(m.gramas) })), rotulo: a.fonte === 'OFF', semKcal: a.kcal == null }
}
export function itemMeu(a) {
  return { tipo: 'meu', id: a.id, nome: a.nome, detalhe: [a.marca, 'meu alimento'].filter(Boolean).join(' · '), por100: por100De(a), medidas: a.porcao_g ? [{ medida: 'Porção do rótulo', gramas: Number(a.porcao_g) }] : [], rotulo: false }
}
export function itemReceita(r) {
  const peso = Number(r.peso_total_g)
  const por100 = Object.fromEntries(CAMPOS.map((k) => [k, r[k] == null ? null : (Number(r[k]) * 100) / peso]))
  return { tipo: 'receita', id: r.id, nome: r.nome, detalhe: `receita · ${Number(r.porcoes).toLocaleString('pt-BR')} ${Number(r.porcoes) === 1 ? 'porção' : 'porções'}`, por100, medidas: [{ medida: 'Porção', gramas: Math.round((peso / Number(r.porcoes)) * 10) / 10 }], rotulo: false }
}

// Registro (linha do diário) a partir de um item e da quantidade
export function linhaDoRegistro(item, { gramas, medida = null, data, refeicao, ordem_refeicao }) {
  return {
    id: crypto.randomUUID(),
    data,
    refeicao,
    ordem_refeicao,
    ref_tipo: item.tipo,
    ref_id: item.id,
    nome: item.nome.slice(0, 160),
    gramas: Math.round(Number(gramas) * 10) / 10,
    medida,
    ...nutrientesDe(item.por100, gramas),
    criado_em: new Date().toISOString()
  }
}

// Um registro de volta como item (para recentes e refeições salvas): por 100 g a partir do que foi registrado
export function itemDoRegistro(r) {
  const g = Number(r.gramas)
  const por100 = Object.fromEntries(CAMPOS.map((k) => [k, r[k] == null ? null : (Number(r[k]) * 100) / g]))
  return { tipo: r.ref_tipo, id: r.ref_id, nome: r.nome, por100, medidas: [], gramasPadrao: g, medidaPadrao: r.medida }
}

// ---- Diário de um dia ----
export function useDiaDieta(data) {
  const chave = `dieta-dia-${data}`
  const [registros, setRegistros] = useState(() => lerCache(chave, []))
  const [carregando, setCarregando] = useState(true)
  const carregar = useCallback(async () => {
    setCarregando(true)
    const { data: linhas, error } = await supabase.from('dieta_registros').select(COLUNAS_REGISTRO).eq('data', data).order('ordem_refeicao').order('criado_em')
    setCarregando(false)
    if (error) return
    setRegistros(linhas)
    gravarCache(chave, linhas)
  }, [data, chave])
  useEffect(() => {
    setRegistros(lerCache(chave, []))
    carregar()
  }, [carregar, chave])
  const mudar = (fn) =>
    setRegistros((l) => {
      const nova = fn(l)
      gravarCache(chave, nova)
      return nova
    })

  const ordemDe = (refeicao, lista = registros) => {
    const existente = lista.find((r) => r.refeicao === refeicao)
    return existente ? existente.ordem_refeicao : Math.min(50, Math.max(-1, ...lista.map((r) => r.ordem_refeicao)) + 1)
  }

  const acoes = {
    ordemDe,
    // Adiciona itens: [{ item, gramas, medida }]
    adicionar: async (refeicao, entradas) => {
      const ordem = ordemDe(refeicao)
      const linhas = entradas.map((e, i) => ({ ...linhaDoRegistro(e.item, { gramas: e.gramas, medida: e.medida, data, refeicao, ordem_refeicao: ordem }), criado_em: new Date(Date.now() + i).toISOString() }))
      await executar('dieta_registros_salvar', { linhas })
      mudar((l) => [...l, ...linhas])
      return linhas
    },
    // Muda a quantidade: os nutrientes acompanham na mesma proporção
    mudarQuantidade: async (id, gramas, medida = null) => {
      const r = registros.find((x) => x.id === id)
      if (!r) return
      const f = Number(gramas) / Number(r.gramas)
      const nova = { ...r, gramas: Math.round(Number(gramas) * 10) / 10, medida }
      for (const k of CAMPOS) if (r[k] != null) nova[k] = Math.round(Number(r[k]) * f * 10) / 10
      await executar('dieta_registros_salvar', { linhas: [nova] })
      mudar((l) => l.map((x) => (x.id === id ? nova : x)))
    },
    apagar: async (id) => {
      await executar('dieta_registro_apagar', { id })
      mudar((l) => l.filter((x) => x.id !== id))
    },
    // Registra uma refeição salva inteira
    registrarSalva: async (refeicao, salva) => {
      const ordem = ordemDe(refeicao)
      const linhas = salva.itens.map((it, i) => ({ ...it, id: crypto.randomUUID(), data, refeicao, ordem_refeicao: ordem, criado_em: new Date(Date.now() + i).toISOString() }))
      await executar('dieta_registros_salvar', { linhas })
      mudar((l) => [...l, ...linhas])
      return linhas
    },
    // Copia todos os registros de outro dia para este
    copiarDe: async (outraData) => {
      const { data: linhas, error } = await supabase.from('dieta_registros').select(COLUNAS_REGISTRO).eq('data', outraData).order('ordem_refeicao').order('criado_em')
      if (error) throw new Error(navigator.onLine ? error.message : 'Copiar outro dia precisa de internet.')
      if (!linhas.length) return 0
      const base = Math.max(-1, ...registros.map((r) => r.ordem_refeicao)) + 1
      const mapaOrdem = {}
      const novas = linhas.map((r, i) => {
        const existente = registros.find((x) => x.refeicao === r.refeicao)
        mapaOrdem[r.refeicao] ??= existente ? existente.ordem_refeicao : Math.min(50, base + Object.keys(mapaOrdem).length)
        return { ...r, id: crypto.randomUUID(), data, ordem_refeicao: mapaOrdem[r.refeicao], criado_em: new Date(Date.now() + i).toISOString() }
      })
      await executar('dieta_registros_salvar', { linhas: novas })
      mudar((l) => [...l, ...novas])
      return novas.length
    }
  }
  return { registros, carregando, carregar, acoes }
}

// ---- Recentes e frequentes (últimos 60 dias) ----
export function useRecentes(hoje) {
  const [linhas, setLinhas] = useState(() => lerCache('dieta-recentes', []))
  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('dieta_registros')
      .select('ref_tipo, ref_id, nome, gramas, medida, kcal, proteina_g, carboidrato_g, lipidios_g, fibra_g, sodio_mg, criado_em')
      .gte('data', somarDias(hoje, -60))
      .order('criado_em', { ascending: false })
      .limit(400)
    if (error) return
    setLinhas(data)
    gravarCache('dieta-recentes', data)
  }, [hoje])
  useEffect(() => {
    carregar()
  }, [carregar])
  const { recentes, frequencia } = useMemo(() => {
    const vistos = new Map()
    const freq = {}
    for (const r of linhas) {
      const k = `${r.ref_tipo}:${r.ref_id}`
      freq[k] = (freq[k] ?? 0) + 1
      if (!vistos.has(k)) vistos.set(k, r)
    }
    return { recentes: [...vistos.values()].slice(0, 15).map(itemDoRegistro), frequencia: freq }
  }, [linhas])
  return { recentes, frequencia, carregar }
}

// Busca nos meus alimentos e receitas (a base usa buscarAlimentos)
export function buscarProprios(itens, texto) {
  const termos = normalizar(texto).split(' ').filter(Boolean)
  if (!termos.length) return []
  return itens.filter((i) => {
    const alvo = normalizar(`${i.nome} ${i.detalhe ?? ''}`)
    return termos.every((t) => alvo.includes(t))
  })
}

// ---- Fase 5: planos alimentares, pesagens, dias completos e ajuste semanal ----
export const usePlanos = () => useListaUsuario('planos_alimentares', 'dieta-planos', 'id, nome, dias, refeicoes', 'nome', 'plano_salvar', 'plano_apagar')

// Dias da semana com treino na rotina ativa (0 = domingo)
export function useDiasDeTreino() {
  const [dias, setDias] = useState(() => lerCache('dias-treino', []))
  useEffect(() => {
    supabase
      .from('rotina_dias')
      .select('dias_semana, rotinas!inner(ativa)')
      .eq('rotinas.ativa', true)
      .then(({ data, error }) => {
        if (error) return
        const lista = [...new Set(data.flatMap((d) => d.dias_semana))]
        setDias(lista)
        gravarCache('dias-treino', lista)
      })
  }, [])
  return dias
}

// Pesagens, dias completos, totais por dia e decisões do ajuste (só carrega com o ajuste ligado)
export function useAjusteSemanal(ligado, hoje) {
  const [estado, setEstado] = useState(() => lerCache('dieta-ajuste', { pesagens: [], completos: [], totais: [], decisoes: [] }))
  const carregar = useCallback(async () => {
    if (!ligado) return
    const de = somarDias(hoje, -120)
    const [p, c, t, d] = await Promise.all([
      supabase.from('pesagens').select('data, peso_kg').gte('data', de).order('data'),
      supabase.from('dieta_dias').select('data').gte('data', somarDias(hoje, -60)).eq('completo', true),
      supabase.rpc('dieta_totais_dias', { p_de: somarDias(hoje, -60), p_ate: hoje }),
      supabase.from('dieta_ajustes').select('semana, decisao, meta_proposta, gasto_real').order('semana', { ascending: false }).limit(12)
    ])
    if (p.error || c.error || t.error || d.error) return
    const novo = { pesagens: p.data, completos: c.data.map((x) => x.data), totais: t.data, decisoes: d.data }
    setEstado(novo)
    gravarCache('dieta-ajuste', novo)
  }, [ligado, hoje])
  useEffect(() => {
    carregar()
  }, [carregar])
  const mudar = (fn) =>
    setEstado((e) => {
      const novo = fn(e)
      gravarCache('dieta-ajuste', novo)
      return novo
    })
  const acoes = {
    pesar: async (data, peso_kg) => {
      await executar('pesagem_salvar', { linha: { data, peso_kg } })
      mudar((e) => ({ ...e, pesagens: [...e.pesagens.filter((x) => x.data !== data), { data, peso_kg }].sort((a, b) => a.data.localeCompare(b.data)) }))
    },
    apagarPesagem: async (data) => {
      await executar('pesagem_apagar', { data })
      mudar((e) => ({ ...e, pesagens: e.pesagens.filter((x) => x.data !== data) }))
    },
    marcarCompleto: async (data, completo) => {
      const aplicar = (sim) => mudar((e) => ({ ...e, completos: sim ? [...new Set([...e.completos, data])] : e.completos.filter((x) => x !== data) }))
      aplicar(completo)
      try {
        await executar(completo ? 'dia_completo_salvar' : 'dia_completo_apagar', { data })
      } catch (er) {
        aplicar(!completo)
        throw er
      }
    },
    decidir: async (linha) => {
      await executar('ajuste_salvar', { linha })
      mudar((e) => ({ ...e, decisoes: [linha, ...e.decisoes.filter((x) => x.semana !== linha.semana)] }))
    },
    // Total do dia atualizado na hora (o diário muda sem recarregar)
    atualizarTotal: (data, kcal) => mudar((e) => ({ ...e, totais: [...e.totais.filter((x) => x.data !== data), { data, kcal }] }))
  }
  return { ...estado, carregar, acoes }
}
