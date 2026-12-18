// Academia, Fase 4: regras da dieta (metas, totais, rótulo, receitas). Sem React nem Supabase,
// para testar sozinho (scripts/teste_dieta.mjs).

export const ATIVIDADES = [
  [1.2, 'Sedentário', 'trabalho sentado, quase sem exercício'],
  [1.375, 'Leve', 'exercício 1 a 3 dias por semana'],
  [1.55, 'Moderado', 'exercício 3 a 5 dias por semana'],
  [1.725, 'Muito ativo', 'exercício pesado 6 a 7 dias por semana']
]
export const OBJETIVOS = [
  ['perder', 'Perder peso'],
  ['manter', 'Manter'],
  ['ganhar', 'Ganhar peso']
]
export const RITMOS = {
  perder: [0.25, 0.5, 0.75, 1],
  ganhar: [0.1, 0.25, 0.5],
  manter: [0]
}
export const RITMO_PADRAO = { perder: 0.5, manter: 0, ganhar: 0.25 }
export const KCAL_POR_KG = 7700
export const MACROS = [
  ['kcal', 'Calorias', 'kcal', 0],
  ['proteina_g', 'Proteína', 'g', 1],
  ['carboidrato_g', 'Carboidrato', 'g', 1],
  ['lipidios_g', 'Gordura', 'g', 1],
  ['fibra_g', 'Fibra', 'g', 1],
  ['sodio_mg', 'Sódio', 'mg', 0]
]
const CAMPOS = MACROS.map(([k]) => k)
const OBRIGATORIOS = ['kcal', 'proteina_g', 'carboidrato_g', 'lipidios_g']

const num = (v) => {
  if (v == null || v === '') return null
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const arred = (v, casas = 1) => (v == null ? null : Math.round(v * 10 ** casas) / 10 ** casas)
const r10 = (v) => Math.round(v / 10) * 10

// Gasto em repouso (Mifflin–St Jeor): peso em kg, altura em cm, idade em anos
export function gastoRepouso({ sexo, idade, altura_cm, peso_kg }) {
  return 10 * Number(peso_kg) + 6.25 * Number(altura_cm) - 5 * Number(idade) + (sexo === 'f' ? -161 : 5)
}

/**
 * Metas do dia a partir do perfil.
 * @returns { repouso, gasto, ritmoKg, kcal, proteina_g, lipidios_g, carboidrato_g, avisos[], manual }
 */
export function calcularMetas(p) {
  const avisos = []
  const peso = Number(p.peso_kg)
  const repouso = gastoRepouso(p)
  const gasto = repouso * Number(p.atividade)
  // ritmo: perda limitada a 1% do peso por semana
  let ritmoPct = p.objetivo === 'manter' ? 0 : Number(p.ritmo_pct ?? RITMO_PADRAO[p.objetivo])
  if (p.objetivo === 'perder' && ritmoPct > 1) ritmoPct = 1
  const ritmoKg = (peso * ritmoPct) / 100
  const delta = (ritmoKg * KCAL_POR_KG) / 7
  let proposta = p.objetivo === 'perder' ? gasto - delta : p.objetivo === 'ganhar' ? gasto + delta : gasto
  // nunca abaixo do gasto em repouso
  if (proposta < repouso) {
    proposta = repouso
    avisos.push('O ritmo escolhido levaria a meta abaixo do seu gasto em repouso; a meta ficou no gasto em repouso.')
  }
  const manual = p.meta_kcal_manual != null && p.meta_kcal_manual !== ''
  const ajustada = !manual && p.ajuste_semanal && p.meta_kcal_ajustada != null
  const kcal = manual ? Number(p.meta_kcal_manual) : ajustada ? Number(p.meta_kcal_ajustada) : r10(proposta)
  if (manual && kcal < repouso) avisos.push(`A meta que você digitou está abaixo do seu gasto em repouso estimado (${r10(repouso)} kcal).`)
  const proteina = arred(Number(p.proteina_g_kg) * peso, 0)
  const gordura = arred((kcal * Number(p.gordura_pct)) / 100 / 9, 0)
  let carbo = arred((kcal - proteina * 4 - gordura * 9) / 4, 0)
  if (carbo < 0) {
    avisos.push('Proteína e gordura já passam da meta de calorias: aumente a meta ou reduza a gordura.')
    carbo = 0
  }
  return { repouso: r10(repouso), gasto: r10(gasto), ritmoKg: arred(ritmoKg, 2), proposta: r10(proposta), kcal, proteina_g: proteina, lipidios_g: gordura, carboidrato_g: carbo, avisos, manual, ajustada, origem: manual ? 'manual' : ajustada ? 'ajuste' : 'formula' }
}

// Nutrientes de uma quantidade (valores por 100 g)
export function nutrientesDe(por100, gramas) {
  const g = Number(gramas)
  const r = {}
  for (const [k, , , casas] of MACROS) {
    const v = num(por100?.[k])
    r[k] = v == null ? (OBRIGATORIOS.includes(k) ? 0 : null) : arred((v * g) / 100, casas === 0 ? 1 : 1)
  }
  return r
}

// Soma dos registros (ou itens) — campos opcionais somam só o que existe
export function somar(lista) {
  const t = Object.fromEntries(CAMPOS.map((k) => [k, 0]))
  const tem = Object.fromEntries(CAMPOS.map((k) => [k, false]))
  for (const r of lista) {
    for (const k of CAMPOS) {
      const v = num(r[k])
      if (v != null) {
        t[k] += v
        tem[k] = true
      }
    }
  }
  for (const k of CAMPOS) t[k] = tem[k] || OBRIGATORIOS.includes(k) ? arred(t[k], 1) : null
  return t
}

// Rótulo por porção → valores por 100 g
export function rotuloPor100(porcao) {
  const g = num(porcao.porcao_g)
  if (!(g > 0)) throw new Error('Informe o tamanho da porção em gramas.')
  const r = {}
  for (const k of [...CAMPOS, 'saturados_g']) {
    const v = num(porcao[k])
    if (v == null) {
      if (OBRIGATORIOS.includes(k)) throw new Error('Calorias, proteína, carboidrato e gordura são obrigatórios.')
      r[k] = null
    } else {
      if (v < 0) throw new Error('Os valores não podem ser negativos.')
      r[k] = arred((v * 100) / g, 2)
    }
  }
  if (r.proteina_g + r.carboidrato_g + r.lipidios_g > 100.5) throw new Error('Proteína, carboidrato e gordura somam mais que a porção: confira os números.')
  if (r.kcal > 900) throw new Error('Calorias altas demais para a porção: confira os números.')
  return r
}

// Confere se as calorias batem com os macros (4/4/9); devolve a diferença em %
export function conferirCalorias(por100) {
  const estimado = 4 * (num(por100.proteina_g) ?? 0) + 4 * (num(por100.carboidrato_g) ?? 0) + 9 * (num(por100.lipidios_g) ?? 0)
  const kcal = num(por100.kcal) ?? 0
  if (estimado < 20 && kcal < 20) return 0
  return Math.round((Math.abs(kcal - estimado) / Math.max(kcal, estimado)) * 100)
}

/**
 * Receita: soma os ingredientes ([{ gramas, por100 }]) e calcula por porção e por 100 g do pronto.
 * peso_final_g (opcional): peso da receita pronta (a água evapora ou entra no cozimento).
 */
export function calcularReceita(itens, porcoes, pesoFinal) {
  const total = somar(itens.map((i) => nutrientesDe(i.por100, i.gramas)))
  const cru = itens.reduce((t, i) => t + Number(i.gramas), 0)
  const peso = num(pesoFinal) > 0 ? num(pesoFinal) : cru
  const p = Number(porcoes) > 0 ? Number(porcoes) : 1
  const porPorcao = Object.fromEntries(CAMPOS.map((k) => [k, total[k] == null ? null : arred(total[k] / p, 1)]))
  const por100 = Object.fromEntries(CAMPOS.map((k) => [k, total[k] == null || !peso ? null : arred((total[k] * 100) / peso, 2)]))
  return { total, peso_total_g: arred(peso, 1), peso_porcao_g: arred(peso / p, 1), porPorcao, por100 }
}

// Diferença para a meta: "faltam 32 g de proteína", "passou 180 kcal"
export function diferenca(consumido, meta, unidade) {
  const d = Math.round(meta - consumido)
  if (Math.abs(d) < 1) return 'na meta'
  return d > 0 ? `faltam ${d.toLocaleString('pt-BR')} ${unidade}` : `passou ${(-d).toLocaleString('pt-BR')} ${unidade}`
}

// Refeições do dia na ordem, com os itens e o total de cada uma
export function agruparRefeicoes(registros) {
  const mapa = new Map()
  for (const r of [...registros].sort((a, b) => a.ordem_refeicao - b.ordem_refeicao || String(a.criado_em).localeCompare(String(b.criado_em)))) {
    if (!mapa.has(r.refeicao)) mapa.set(r.refeicao, { nome: r.refeicao, ordem: r.ordem_refeicao, itens: [] })
    mapa.get(r.refeicao).itens.push(r)
  }
  return [...mapa.values()].map((m) => ({ ...m, total: somar(m.itens) }))
}

// Nome padrão da próxima refeição pela hora do dia
export const REFEICOES_SUGERIDAS = ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Pré-treino', 'Pós-treino', 'Jantar', 'Ceia']
export function refeicaoDaHora(h = new Date().getHours()) {
  if (h < 10) return 'Café da manhã'
  if (h < 12) return 'Lanche da manhã'
  if (h < 15) return 'Almoço'
  if (h < 18) return 'Lanche da tarde'
  if (h < 22) return 'Jantar'
  return 'Ceia'
}

// Código de barras EAN-8/EAN-13/UPC-A com dígito verificador válido
export function codigoValido(codigo) {
  const c = String(codigo ?? '').replace(/\D/g, '')
  if (![8, 12, 13, 14].includes(c.length)) return false
  const d = c.split('').map(Number)
  const verificador = d.pop()
  const soma = d.reverse().reduce((t, x, i) => t + x * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (soma % 10)) % 10 === verificador
}

// Produto do Open Food Facts → campos do formulário de alimento próprio (por porção, para conferir com o rótulo)
export function doOpenFoodFacts(produto, codigo) {
  const n = produto?.nutriments ?? {}
  const kcal100 = num(n['energy-kcal_100g']) ?? (num(n.energy_100g) != null ? num(n.energy_100g) / 4.184 : null)
  const porcao = num(produto?.serving_quantity)
  const g = porcao > 0 && porcao <= 1000 ? porcao : 100
  const f = (v) => (v == null ? '' : String(arred((v * g) / 100, 1)))
  const sodio = num(n.sodium_100g) != null ? num(n.sodium_100g) * 1000 : num(n.salt_100g) != null ? (num(n.salt_100g) * 1000) / 2.5 : null
  return {
    nome: (produto?.product_name_pt || produto?.product_name || '').trim(),
    marca: (produto?.brands ?? '').split(',')[0].trim(),
    codigo_barras: codigo,
    porcao_g: String(g),
    kcal: f(kcal100),
    proteina_g: f(num(n.proteins_100g)),
    carboidrato_g: f(num(n.carbohydrates_100g)),
    lipidios_g: f(num(n.fat_100g)),
    fibra_g: f(num(n.fiber_100g)),
    saturados_g: f(num(n['saturated-fat_100g'])),
    sodio_mg: f(sodio)
  }
}

// Quantidade escrita: "2 × Colher de sopa cheia (50 g)"
export function textoMedida(qtd, medida) {
  if (!medida) return null
  const q = Number(qtd)
  return `${q.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} × ${medida}`
}
