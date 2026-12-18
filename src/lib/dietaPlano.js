// Academia, Fase 5: plano alimentar ("Ajustar quantidades"), peso de tendência e ajuste semanal das metas.
// Sem React nem Supabase, para testar sozinho (scripts/teste_plano.mjs).
import { KCAL_POR_KG, gastoRepouso, nutrientesDe, somar } from './dieta.js'

const r1 = (v) => Math.round(v * 10) / 10

// ---------- Plano alimentar ----------

// Totais de um plano (ou de uma refeição): itens com { gramas, por100 }
export function totaisDoPlano(refeicoes) {
  return somar(refeicoes.flatMap((r) => r.itens.map((i) => nutrientesDe(i.por100, i.gramas))))
}

// Passo de arredondamento: meia medida caseira quando o item tem medida, senão 10 g (5 g abaixo de 50 g)
export function passoDe(item, gramas) {
  if (item.medida_g > 0 && gramas / item.medida_g <= 6) return item.medida_g / 2
  return gramas < 50 ? 5 : 10
}
// Quantidade em medida só quando dá um número redondo e pequeno ("1,5 × Concha"); senão fica em gramas
export function qtdMedidaRedonda(item, gramas) {
  if (!(item.medida_g > 0)) return null
  const q = gramas / item.medida_g
  return Math.abs(q * 2 - Math.round(q * 2)) < 0.01 && q <= 10 && q > 0 ? Math.round(q * 2) / 2 : null
}
export const LIMITE_AUMENTO = 3
const arredondarPasso = (g, passo) => Math.max(passo, Math.round(g / passo) * passo)

/**
 * Ajustar quantidades: muda só os itens ajustáveis para bater calorias e proteína,
 * mexendo o mínimo possível em cada um (proporcionalmente ao tamanho dele), e arredonda para medidas de verdade.
 * @returns { refeicoes (novas), antes, depois, soCalorias }
 */
export function ajustarQuantidades(refeicoes, metaKcal, metaProteina) {
  const itens = refeicoes.flatMap((r, ir) => r.itens.map((i, ii) => ({ ...i, ir, ii })))
  const ajustaveis = itens.filter((i) => i.ajustavel && Number(i.gramas) > 0)
  const antes = totaisDoPlano(refeicoes)
  if (!ajustaveis.length) throw new Error('Marque como ajustável pelo menos um item (ex.: arroz, frango, aveia).')
  const fixos = itens.filter((i) => !ajustaveis.includes(i))
  const tFixo = totaisDoPlano([{ itens: fixos }])
  const alvoK = metaKcal - tFixo.kcal
  const alvoP = metaProteina - tFixo.proteina_g
  const k = (i) => (Number(i.por100.kcal) || 0) / 100
  const p = (i) => (Number(i.por100.proteina_g) || 0) / 100

  // Mínimos quadrados ponderados com 2 restrições (calorias e proteína); quem zera sai e o resto é refeito
  let ativos = [...ajustaveis]
  let g = new Map(ajustaveis.map((i) => [i, Number(i.gramas)]))
  let soCalorias = false
  const limitados = new Set()
  for (let volta = 0; volta < ajustaveis.length; volta++) {
    const w = (i) => Number(i.gramas) ** 2
    const g0 = (i) => Number(i.gramas)
    const presos = ajustaveis.filter((i) => !ativos.includes(i))
    const kPresos = presos.reduce((t, i) => t + k(i) * g.get(i), 0)
    const pPresos = presos.reduce((t, i) => t + p(i) * g.get(i), 0)
    const rk = alvoK - kPresos - ativos.reduce((t, i) => t + k(i) * g0(i), 0)
    const rp = alvoP - pPresos - ativos.reduce((t, i) => t + p(i) * g0(i), 0)
    const a = ativos.reduce((t, i) => t + w(i) * k(i) * k(i), 0)
    const b = ativos.reduce((t, i) => t + w(i) * k(i) * p(i), 0)
    const c = ativos.reduce((t, i) => t + w(i) * p(i) * p(i), 0)
    const det = a * c - b * b
    let lambda
    let mu
    soCalorias = ativos.length < 2 || Math.abs(det) < 1e-9 * Math.max(1, a * c)
    if (soCalorias) {
      lambda = a > 0 ? rk / a : 0
      mu = 0
    } else {
      lambda = (rk * c - rp * b) / det
      mu = (a * rp - b * rk) / det
    }
    const novo = new Map(g)
    for (const i of ativos) novo.set(i, g0(i) + w(i) * (lambda * k(i) + mu * p(i)))
    // cada item fica entre um passo e 3× a quantidade original; quem passa do limite fica preso nele
    const fora = ativos.filter((i) => novo.get(i) < passoDe(i, g0(i)) || novo.get(i) > LIMITE_AUMENTO * g0(i))
    g = novo
    if (!fora.length) break
    for (const i of fora) {
      if (novo.get(i) > LIMITE_AUMENTO * g0(i)) limitados.add(i.nome)
      g.set(i, Math.min(LIMITE_AUMENTO * g0(i), Math.max(passoDe(i, g0(i)), novo.get(i))))
    }
    ativos = ativos.filter((i) => !fora.includes(i))
    if (!ativos.length) break
  }
  const novas = refeicoes.map((r, ir) => ({
    ...r,
    itens: r.itens.map((i, ii) => {
      const aj = ajustaveis.find((x) => x.ir === ir && x.ii === ii)
      if (!aj) return i
      const gramas = r1(arredondarPasso(Math.min(g.get(aj), 5000), passoDe(i, g.get(aj))))
      return { ...i, gramas, qtd_medida: qtdMedidaRedonda(i, gramas) }
    })
  }))
  return { refeicoes: novas, antes, depois: totaisDoPlano(novas), soCalorias, limitados: [...limitados] }
}

// Qual plano vale numa data: o do tipo do dia (treino/descanso), senão o de todos os dias, senão o primeiro
export function planoDoDia(planos, diaDeTreino) {
  if (!planos.length) return null
  const tipo = diaDeTreino ? 'treino' : 'descanso'
  return planos.find((p) => p.dias === tipo) ?? planos.find((p) => p.dias === 'todos') ?? null
}

// ---------- Peso de tendência e ajuste semanal ----------

const dia = (iso) => new Date(`${iso}T12:00:00Z`)
export const somarDiasISO = (iso, n) => {
  const d = dia(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const diasEntre = (a, b) => Math.round((dia(b) - dia(a)) / 86400000)
export function segundaDe(iso) {
  const d = dia(iso)
  return somarDiasISO(iso, -((d.getUTCDay() + 6) % 7))
}

/**
 * Peso de tendência: média móvel exponencial de 10% por dia, que ignora as oscilações de água.
 * Dia sem pesagem mantém a tendência. Devolve [{ data, peso (ou null), tendencia }] do primeiro dia pesado até "ate".
 */
export const SUAVIZACAO = 0.1
export function tendencia(pesagens, ate) {
  const ord = [...pesagens].sort((a, b) => a.data.localeCompare(b.data))
  if (!ord.length) return []
  const porData = new Map(ord.map((p) => [p.data, Number(p.peso_kg)]))
  const fim = ate ?? ord.at(-1).data
  const lista = []
  let t = Number(ord[0].peso_kg)
  for (let d = ord[0].data; d <= fim; d = somarDiasISO(d, 1)) {
    const peso = porData.get(d) ?? null
    if (peso != null) t = t + SUAVIZACAO * (peso - t)
    lista.push({ data: d, peso, tendencia: Math.round(t * 100) / 100, bruta: t })
  }
  return lista
}

/**
 * Proposta do ajuste da semana (segunda-feira), com as 2 semanas anteriores.
 * Gasto real = média das calorias dos dias completos − (variação da tendência × 7.700) ÷ dias.
 * @param { pesagens:[{data,peso_kg}], totais:[{data,kcal}], completos:Set|string[], hoje, metaAtual, perfil }
 */
export const JANELA = 14
export const MUDANCA_MAX = 150
export function calcularAjuste({ pesagens, totais, completos, hoje, metaAtual, perfil }) {
  const semana = segundaDe(hoje)
  const fim = somarDiasISO(semana, -1)
  const inicio = somarDiasISO(fim, -(JANELA - 1))
  const faltam = []
  const ok = new Set(completos)
  const pesosJanela = pesagens.filter((p) => p.data >= inicio && p.data <= fim)
  const primeira = [...pesagens].sort((a, b) => a.data.localeCompare(b.data))[0]
  const dias = totais.filter((t) => t.data >= inicio && t.data <= fim && ok.has(t.data) && Number(t.kcal) > 0)
  if (!primeira || primeira.data > inicio) faltam.push(`pesagens desde ${inicio.split('-').reverse().slice(0, 2).join('/')} (2 semanas antes desta segunda)`)
  if (pesosJanela.length < 4) faltam.push(`pelo menos 4 pesagens nas 2 semanas (tem ${pesosJanela.length})`)
  if (dias.length < 7) faltam.push(`pelo menos 7 dias marcados como completos (tem ${dias.length})`)
  const base = { semana, inicio, fim, pesagens: pesosJanela.length, diasCompletos: dias.length }
  if (faltam.length) return { ...base, pronto: false, faltam }

  const serie = tendencia(pesagens, fim)
  const tIni = serie.find((x) => x.data === somarDiasISO(inicio, -1))?.bruta ?? serie.find((x) => x.data === inicio).bruta
  const tFim = serie.at(-1).bruta
  const mediaKcal = dias.reduce((t, d) => t + Number(d.kcal), 0) / dias.length
  const gasto = mediaKcal - ((tFim - tIni) * KCAL_POR_KG) / JANELA
  const ritmo = perfil.objetivo === 'manter' ? 0 : Number(perfil.ritmo_pct) || 0
  const delta = ((tFim * ritmo) / 100) * (KCAL_POR_KG / 7)
  const alvo = perfil.objetivo === 'perder' ? gasto - delta : perfil.objetivo === 'ganhar' ? gasto + delta : gasto
  const repouso = gastoRepouso({ ...perfil, peso_kg: tFim })
  let proposta = Math.min(metaAtual + MUDANCA_MAX, Math.max(metaAtual - MUDANCA_MAX, alvo))
  const avisos = []
  if (proposta < repouso) {
    proposta = repouso
    avisos.push('A proposta ficou no seu gasto em repouso estimado, o limite de segurança.')
  }
  proposta = Math.round(proposta / 10) * 10
  return {
    ...base,
    pronto: true,
    tendenciaInicio: Math.round(tIni * 100) / 100,
    tendenciaFim: Math.round(tFim * 100) / 100,
    mediaKcal: Math.round(mediaKcal),
    gastoReal: Math.round(gasto),
    alvo: Math.round(alvo),
    metaAtual,
    proposta,
    avisos
  }
}
