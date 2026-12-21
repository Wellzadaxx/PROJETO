import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { gravarCache, lerCache } from './offline.js'

// Base da Academia (Fase 1): alimentos, medidas caseiras e exercícios.
// São tabelas de referência que quase não mudam: carregamos tudo uma vez, guardamos no aparelho
// e a busca roda aqui mesmo, rápida e sem internet.

const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000
const COLUNAS_ALIMENTO =
  'id,nome,grupo,fonte,marca,codigo_barras,kcal,proteina_g,carboidrato_g,lipidios_g,fibra_g,saturados_g,sodio_mg,colesterol_mg,calcio_mg,ferro_mg,potassio_mg,magnesio_mg,zinco_mg,vitamina_c_mg,porcao_rotulo,porcao_g,nota'

const MIUDOS = ['coracao', 'figado', 'moela', 'bucho', 'rim ', 'lingua', 'tripa', 'pe de porco', 'orelha']

export const FONTES = {
  TACO: 'TACO',
  USDA: 'USDA',
  OFF: 'Rótulo'
}

// "Pão, trigo, francês" → "pao trigo frances"
export function normalizar(texto) {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim()
}

async function lerTudo(tabela, colunas, ordem) {
  const linhas = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase.from(tabela).select(colunas).order(ordem).range(de, de + 999)
    if (error) throw error
    linhas.push(...data)
    if (data.length < 1000) return linhas
  }
}

// Carrega uma tabela de referência com cache no aparelho (renova a cada 7 dias ou quando pedido)
function useReferencia(nome, carregar) {
  const [estado, setEstado] = useState(() => {
    const c = lerCache(nome, null)
    return { dados: c?.dados ?? null, em: c?.em ?? 0, carregando: !c, erro: null }
  })
  const atualizar = useCallback(
    async (forcar = false) => {
      const c = lerCache(nome, null)
      if (!forcar && c?.dados && Date.now() - c.em < VALIDADE_MS) return
      setEstado((e) => ({ ...e, carregando: !e.dados, erro: null }))
      try {
        const dados = await carregar()
        const em = Date.now()
        gravarCache(nome, { dados, em })
        setEstado({ dados, em, carregando: false, erro: null })
      } catch (e) {
        setEstado((s) => ({ ...s, carregando: false, erro: s.dados ? null : e.message ?? String(e) }))
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nome]
  )
  useEffect(() => {
    atualizar()
  }, [atualizar])
  return { ...estado, atualizar }
}

const carregarAlimentos = async () => {
  const [alimentos, medidas] = await Promise.all([
    lerTudo('alimentos', COLUNAS_ALIMENTO, 'id'),
    lerTudo('alimentos_medidas', 'id,alimento_id,medida,gramas,fonte', 'id')
  ])
  return { alimentos, medidas }
}

export function useBaseAlimentos() {
  const r = useReferencia('academia-alimentos', carregarAlimentos)
  const indice = useMemo(() => {
    if (!r.dados) return null
    const medidas = new Map()
    for (const m of r.dados.medidas) {
      if (!medidas.has(m.alimento_id)) medidas.set(m.alimento_id, [])
      medidas.get(m.alimento_id).push(m)
    }
    const alimentos = r.dados.alimentos.map((a) => ({ ...a, _busca: normalizar(`${a.nome} ${a.marca ?? ''}`), _nome: normalizar(a.nome) }))
    return { alimentos, medidas }
  }, [r.dados])
  return { ...r, indice }
}

const carregarExercicios = () => lerTudo('exercicios', 'id,nome,musculo,secundarios,equipamento,tipo,salto_kg,dica', 'nome')

export function useExercicios() {
  // O número no nome muda quando a biblioteca ganha exercícios novos, para os aparelhos buscarem a lista de novo
  const r = useReferencia('academia-exercicios-137', carregarExercicios)
  const exercicios = useMemo(() => (r.dados ?? []).map((e) => ({ ...e, _busca: normalizar(`${e.nome} ${e.musculo} ${e.secundarios.join(' ')} ${e.equipamento}`) })), [r.dados])
  return { ...r, exercicios }
}

// Busca: todas as palavras precisam aparecer; começo de palavra vale mais, e o nome começar pela
// primeira palavra vale mais ainda. Alimentos sem marca vêm antes, a menos que a busca cite a marca.
export function buscarAlimentos(alimentos, texto, { fonte = 'todos', limite = 60, bonus = null } = {}) {
  const termos = normalizar(texto).split(' ').filter(Boolean)
  if (!termos.length) return []
  const res = []
  for (const a of alimentos) {
    if (fonte === 'generico' && a.fonte === 'OFF') continue
    if (fonte === 'marca' && a.fonte !== 'OFF') continue
    let pontos = 0
    let todos = true
    for (const t of termos) {
      const i = a._busca.indexOf(t)
      if (i < 0) {
        todos = false
        break
      }
      pontos += i === 0 || a._busca[i - 1] === ' ' ? 3 : 1
    }
    if (!todos) continue
    if (a._nome.startsWith(termos[0])) pontos += 4
    // a marca só conta quando a palavra está nela e não no nome ("whey" está no nome de quase todos)
    const citaMarca = a.marca && termos.some((t) => normalizar(a.marca).includes(t) && !a._nome.includes(t))
    // miúdos só aparecem no topo se a busca pedir por eles
    if (MIUDOS.some((m) => a._nome.includes(m) && !termos.some((t) => m.startsWith(t)))) pontos -= 3
    if (a.fonte !== 'OFF') pontos += 2
    if (citaMarca) pontos += 3
    if (a.kcal == null) pontos -= 5
    pontos -= a._nome.length / 60
    if (bonus) pontos += bonus(a)
    res.push([pontos, a])
  }
  res.sort((x, y) => y[0] - x[0])
  return res.slice(0, limite).map((r) => r[1])
}

// Nutrientes de uma quantidade em gramas (valores da base são por 100 g)
export const NUTRIENTES = [
  ['kcal', 'Energia', 'kcal', 0],
  ['proteina_g', 'Proteína', 'g', 1],
  ['carboidrato_g', 'Carboidrato', 'g', 1],
  ['lipidios_g', 'Gordura total', 'g', 1],
  ['fibra_g', 'Fibra', 'g', 1],
  ['saturados_g', 'Gordura saturada', 'g', 1],
  ['sodio_mg', 'Sódio', 'mg', 0],
  ['colesterol_mg', 'Colesterol', 'mg', 0],
  ['calcio_mg', 'Cálcio', 'mg', 0],
  ['ferro_mg', 'Ferro', 'mg', 1],
  ['potassio_mg', 'Potássio', 'mg', 0],
  ['magnesio_mg', 'Magnésio', 'mg', 0],
  ['zinco_mg', 'Zinco', 'mg', 1],
  ['vitamina_c_mg', 'Vitamina C', 'mg', 1]
]

export function nutrientesPara(alimento, gramas) {
  const g = Number(gramas)
  return Object.fromEntries(
    NUTRIENTES.map(([k, , , casas]) => {
      const v = alimento[k]
      if (v == null || !Number.isFinite(g)) return [k, null]
      const f = 10 ** casas
      return [k, Math.round(((Number(v) * g) / 100) * f) / f]
    })
  )
}

export const formatarNumero = (v, casas = 0) => (v == null ? '–' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas }))

// Medidas que valem para um alimento: as caseiras e, se for produto com marca, a porção do rótulo
export function medidasDe(indice, alimento) {
  const lista = [...(indice?.medidas.get(alimento.id) ?? [])]
  if (alimento.porcao_g) lista.unshift({ id: 'rotulo', medida: `Porção do rótulo`, gramas: Number(alimento.porcao_g), fonte: 'Rótulo' })
  return lista
}

export const MUSCULOS = ['Peito', 'Costas', 'Ombros', 'Trapézio', 'Bíceps', 'Tríceps', 'Antebraço', 'Quadríceps', 'Posteriores', 'Glúteos', 'Adutores', 'Abdutores', 'Panturrilha', 'Abdômen', 'Lombar']
export const EQUIPAMENTOS = ['Barra', 'Halteres', 'Máquina', 'Polia', 'Peso do corpo', 'Kettlebell', 'Elástico']

export function filtrarExercicios(exercicios, { texto = '', musculo = null, equipamento = null } = {}) {
  const termos = normalizar(texto).split(' ').filter(Boolean)
  return exercicios.filter(
    (e) =>
      (!musculo || e.musculo === musculo || e.secundarios.includes(musculo)) &&
      (!equipamento || e.equipamento === equipamento) &&
      termos.every((t) => e._busca.includes(t))
  ).sort((a, b) => (musculo ? (a.musculo === musculo ? 0 : 1) - (b.musculo === musculo ? 0 : 1) : 0) || a.nome.localeCompare(b.nome, 'pt-BR'))
}
