// Fase 6: agenda do dia (blocos de horário) e "Sugerir horários"
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { minutosDaMissao } from './estimativa.js'
import { juntarDataHora } from './tempo.js'

export const PASSO = 15 // minutos (encaixe dos blocos)
export const EXPEDIENTE_PADRAO = { expediente_inicio: '08:00', almoco_inicio: '12:00', almoco_min: 60 }

export const minDeHora = (h) => {
  if (!h) return null
  const [a, b] = String(h).slice(0, 5).split(':').map(Number)
  return a * 60 + b
}
export const horaDeMin = (m) => {
  const v = Math.max(0, Math.min(24 * 60 - 1, Math.round(m)))
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
}
export const arredondar = (m, passo = PASSO) => Math.round(m / passo) * passo
export const agoraEmMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes()

export function useExpediente() {
  const [prefs, setPrefs] = useState(() => ({ ...EXPEDIENTE_PADRAO, ...(lerCache('expediente', {}) ?? {}) }))
  useEffect(() => {
    const carregar = async () => {
      if (!navigator.onLine) return
      const { data } = await supabase.from('preferencias').select('expediente_inicio, almoco_inicio, almoco_min').maybeSingle()
      if (data) {
        const p = { expediente_inicio: String(data.expediente_inicio).slice(0, 5), almoco_inicio: String(data.almoco_inicio).slice(0, 5), almoco_min: data.almoco_min }
        setPrefs(p)
        gravarCache('expediente', p)
      }
    }
    carregar()
    return ouvirMudancas((tipo) => tipo === 'expediente' && carregar())
  }, [])
  return {
    ...prefs,
    salvar: async (campos) => {
      const { error } = await supabase.from('preferencias').upsert(campos)
      if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: precisa de conexão para salvar.')
      const p = { ...prefs, ...campos }
      setPrefs(p)
      gravarCache('expediente', p)
      avisarTodos('expediente')
    }
  }
}

// Janela de trabalho do dia: início, fim (início + horas disponíveis + almoço, se cair dentro) e almoço
export function janelaDoDia(expediente, minutosDisponiveis) {
  const inicio = minDeHora(expediente.expediente_inicio) ?? 480
  const almocoIni = minDeHora(expediente.almoco_inicio)
  const almocoMin = Number(expediente.almoco_min) || 0
  let fim = inicio + Math.max(minutosDisponiveis, 0)
  const almoco = almocoMin > 0 && almocoIni !== null && almocoIni >= inicio && almocoIni < fim ? { ini: almocoIni, fim: almocoIni + almocoMin } : null
  if (almoco) fim += almocoMin
  return { inicio, fim: Math.min(fim, 24 * 60), almoco }
}

// Missões com horário viram blocos { missao, ini, fim }
export function blocosDe(missoes) {
  return missoes
    .filter((m) => m.hora_planejada)
    .map((m) => {
      const ini = minDeHora(m.hora_planejada)
      return { missao: m, ini, fim: ini + Math.max(PASSO, minutosDaMissao(m)) }
    })
    .sort((a, b) => a.ini - b.ini || a.fim - b.fim)
}

// Blocos que se sobrepõem dividem a largura: { ...bloco, col, cols }
export function emColunas(blocos) {
  const saida = []
  let grupo = []
  let fimGrupo = -1
  const fechar = () => {
    const cols = Math.max(1, ...grupo.map((b) => b.col + 1))
    for (const b of grupo) saida.push({ ...b, cols })
    grupo = []
  }
  for (const b of blocos) {
    if (b.ini >= fimGrupo && grupo.length) fechar()
    const usadas = new Set(grupo.filter((g) => g.fim > b.ini).map((g) => g.col))
    let col = 0
    while (usadas.has(col)) col++
    grupo.push({ ...b, col })
    fimGrupo = Math.max(fimGrupo, b.fim)
  }
  if (grupo.length) fechar()
  return saida
}

// Encaixa as missões (na ordem dada) nos buracos livres entre `desde` e o fim do expediente.
// ocupados: [{ ini, fim }]. Devolve { propostas: [{ missao, ini, fim }], sobraram: [missao] }
export function sugerirHorarios({ missoes, ocupados, janela, desde }) {
  const livres = [...ocupados, ...(janela.almoco ? [janela.almoco] : [])].sort((a, b) => a.ini - b.ini)
  let cursor = Math.max(janela.inicio, Math.ceil(desde / PASSO) * PASSO)
  const propostas = []
  const sobraram = []
  for (const m of missoes) {
    const dur = Math.max(PASSO, Math.ceil(minutosDaMissao(m) / 5) * 5)
    let ini = cursor
    let achou = false
    while (ini + dur <= janela.fim) {
      const conflito = [...livres, ...propostas].find((o) => o.ini < ini + dur && o.fim > ini)
      if (!conflito) {
        achou = true
        break
      }
      ini = Math.ceil(conflito.fim / 5) * 5
    }
    if (achou) {
      propostas.push({ missao: m, ini, fim: ini + dur })
      cursor = ini + dur
    } else sobraram.push(m)
  }
  return { propostas, sobraram }
}

// Campos para salvar um novo horário (mantém o lembrete junto quando ele seguia o horário antigo)
export function camposDoHorario(m, ini, dataISO) {
  const hora = ini === null ? null : horaDeMin(ini)
  const campos = { hora_planejada: hora }
  const seguia = m.lembrar_em && new Date(m.lembrar_em).getTime() === new Date(juntarDataHora(m.data_planejada ?? dataISO, m.hora_planejada) || 0).getTime()
  if (seguia) {
    const novo = hora ? new Date(juntarDataHora(dataISO, hora)) : null
    campos.lembrar_em = novo && novo.getTime() > Date.now() ? novo.toISOString() : null
  }
  return campos
}

// Para o assistente: o bloco de agora ou o próximo (nas próximas 2 horas)
export function blocoDeAgora(missoes, agora = agoraEmMin()) {
  const blocos = blocosDe(missoes.filter((m) => m.status !== 'concluida' && !m.na_caixa))
  const atual = blocos.find((b) => b.ini <= agora && agora < b.fim)
  if (atual) return { tipo: 'agora', titulo: atual.missao.titulo, hora: horaDeMin(atual.fim), missao: atual.missao }
  const prox = blocos.find((b) => b.ini > agora && b.ini - agora <= 120)
  if (prox) return { tipo: 'proximo', titulo: prox.missao.titulo, hora: horaDeMin(prox.ini), missao: prox.missao }
  return null
}
