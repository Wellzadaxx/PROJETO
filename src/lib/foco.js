// Modo foco: preferências, ciclo do dia, pausa entre focos, som e aviso.
// A pausa e o ciclo ficam no aparelho (localStorage), compartilhados entre
// as janelas do app (aba, widget do PC) pelo canal de mudanças.
import { supabase } from './supabase.js'
import { avisarTodos } from './canal.js'
import { hojeISO } from './tempo.js'

// Evento para focar numa missão de fora da tela Hoje (Quadro, Mural): detail = { missaoId }
export const EVENTO_FOCAR = 'dm-focar'

export const PREFS_FOCO_PADRAO = { foco_min: 25, pausa_min: 5, pausa_longa_min: 15, foco_ciclos: 4, foco_som: true }
export const OPCOES_FOCO = [15, 25, 45, 50, 90]
export const OPCOES_PAUSA = [3, 5, 10, 15]
export const OPCOES_PAUSA_LONGA = [10, 15, 20, 30]

const CHAVE_PREFS = 'dm-foco-prefs-v1'
const CHAVE_PAUSA = 'dm-foco-pausa-v1'
const CHAVE_CICLO = 'dm-foco-ciclo-v1'
const CHAVE_AVISADO = 'dm-foco-avisado-v1'

function ler(chave, padrao) {
  try {
    const t = localStorage.getItem(chave)
    return t ? JSON.parse(t) : padrao
  } catch {
    return padrao
  }
}

function gravar(chave, valor) {
  try {
    if (valor === null) localStorage.removeItem(chave)
    else localStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // armazenamento bloqueado: segue só nesta janela
  }
}

// ---------- preferências ----------
export function prefsFocoGuardadas() {
  return { ...PREFS_FOCO_PADRAO, ...ler(CHAVE_PREFS, {}) }
}

export async function carregarPrefsFoco() {
  const { data, error } = await supabase
    .from('preferencias')
    .select('foco_min, pausa_min, pausa_longa_min, foco_ciclos, foco_som')
    .maybeSingle()
  if (error || !data) return prefsFocoGuardadas()
  const prefs = { ...PREFS_FOCO_PADRAO, ...data }
  gravar(CHAVE_PREFS, prefs)
  return prefs
}

export async function salvarPrefsFoco(campos) {
  const novas = { ...prefsFocoGuardadas(), ...campos }
  const { error } = await supabase.from('preferencias').upsert(campos)
  if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: as preferências precisam de conexão para salvar.')
  gravar(CHAVE_PREFS, novas)
  avisarTodos('foco')
  return novas
}

// ---------- ciclo (quantos focos completos seguidos) ----------
// Zera ao virar o dia ou depois de 90 min sem completar um foco.
export function cicloAtual() {
  const c = ler(CHAVE_CICLO, null)
  if (!c || c.dia !== hojeISO() || Date.now() - c.ultimo > 90 * 60_000) return 0
  return c.n
}

export function registrarFocoCompleto() {
  const n = cicloAtual() + 1
  gravar(CHAVE_CICLO, { dia: hojeISO(), n, ultimo: Date.now() })
  return n
}

// ---------- pausa ----------
export function pausaGuardada() {
  return ler(CHAVE_PAUSA, null)
}

export function comecarPausa({ missao, minutos, longa }) {
  const pausa = {
    missao_id: missao?.id ?? null,
    titulo: missao?.titulo ?? '',
    inicio: new Date().toISOString(),
    fim: new Date(Date.now() + minutos * 60_000).toISOString(),
    longa
  }
  gravar(CHAVE_PAUSA, pausa)
  avisarTodos('foco')
  return pausa
}

export function marcarPausaAvisada() {
  const p = pausaGuardada()
  if (!p || p.avisada) return p
  const nova = { ...p, avisada: true }
  gravar(CHAVE_PAUSA, nova)
  avisarTodos('foco')
  return nova
}

export function encerrarPausa() {
  gravar(CHAVE_PAUSA, null)
  avisarTodos('foco')
}

// ---------- aviso (som + notificação), uma vez só entre as janelas ----------
// Devolve true para a janela que "pegou" o aviso.
export function pegarAviso(chave) {
  const atual = ler(CHAVE_AVISADO, [])
  if (atual.includes(chave)) return false
  gravar(CHAVE_AVISADO, [...atual.slice(-20), chave])
  return true
}

let contextoAudio = null
// Três notas curtas, em onda quadrada (som de jogo antigo)
export function tocarSom(tipo = 'fim') {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    contextoAudio ??= new Ctx()
    const ctx = contextoAudio
    if (ctx.state === 'suspended') ctx.resume()
    const notas = tipo === 'fim' ? [659, 784, 1047] : [523, 659, 523]
    notas.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const ganho = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.16
      ganho.gain.setValueAtTime(0.0001, t)
      ganho.gain.exponentialRampToValueAtTime(0.06, t + 0.02)
      ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      osc.connect(ganho).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.15)
    })
  } catch {
    // sem áudio: só o aviso visual
  }
}

export async function notificar(titulo, corpo, tag) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const registro = await navigator.serviceWorker?.getRegistration?.()
    if (registro) await registro.showNotification(titulo, { body: corpo, tag, icon: '/PROJETO/icon-192.png', renotify: true })
    else new Notification(titulo, { body: corpo, tag })
  } catch {
    // notificação recusada: o aviso fica só na tela
  }
}

// "25:00" / "1:05:00"
export function formatarRestante(seg) {
  const s = Math.max(0, Math.ceil(seg))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${String(m).padStart(2, '0')}:${r}`
}
