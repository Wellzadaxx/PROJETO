const FUSO = 'America/Sao_Paulo'

// Data de hoje no fuso de São Paulo, no formato AAAA-MM-DD
export function hojeISO(data = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(data)
}

// "sábado, 12 de dezembro"
export function hojePorExtenso(data = new Date()) {
  return data.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: FUSO
  })
}

// 2537 -> "00:42:17"
export function formatarCronometro(segundos) {
  const s = Math.max(0, Math.floor(segundos))
  const h = String(Math.floor(s / 3600)).padStart(2, '0')
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const r = String(s % 60).padStart(2, '0')
  return `${h}:${m}:${r}`
}

// 3900 -> "1h 05min" · 1500 -> "25 min"
export function formatarDuracao(segundos) {
  if (segundos < 60) return 'menos de 1 min'
  const min = Math.round(segundos / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const resto = min % 60
  return resto ? `${h}h ${String(resto).padStart(2, '0')}min` : `${h}h`
}

// ISO -> valor de <input type="datetime-local"> (horário do aparelho)
export function isoParaCampoDataHora(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

// "12/12 14:30"
export function dataHoraCurta(iso) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: FUSO })
}

// Data de amanhã no fuso de São Paulo (AAAA-MM-DD)
export function amanhaISO() {
  return hojeISO(new Date(Date.now() + 24 * 60 * 60 * 1000))
}

// Dia da semana (0 = domingo) de uma data AAAA-MM-DD
export function diaDaSemana(dataISO) {
  return new Date(`${dataISO}T12:00:00-03:00`).getUTCDay()
}

// "domingo, 13 de dezembro" para uma data AAAA-MM-DD
export function dataPorExtenso(dataISO) {
  return hojePorExtenso(new Date(`${dataISO}T12:00:00-03:00`))
}

// Soma dias a uma data AAAA-MM-DD
export function somarDias(dataISO, dias) {
  return hojeISO(new Date(new Date(`${dataISO}T12:00:00-03:00`).getTime() + dias * 24 * 60 * 60 * 1000))
}

// "qua, 16/12" para uma data AAAA-MM-DD
export function dataCurta(dataISO) {
  const d = new Date(`${dataISO}T12:00:00-03:00`)
  const semana = d.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: FUSO }).replace('.', '')
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO })
  return `${semana}, ${dia}`
}

// "Hoje", "Amanhã" ou "qua, 16/12"
export function nomeDoDia(dataISO) {
  if (dataISO === hojeISO()) return 'Hoje'
  if (dataISO === amanhaISO()) return 'Amanhã'
  return dataCurta(dataISO)
}

// Mesmo que nomeDoDia, com a primeira letra maiúscula (para começar uma frase)
export function nomeDoDiaFrase(dataISO) {
  const n = nomeDoDia(dataISO)
  return n.charAt(0).toUpperCase() + n.slice(1)
}

// Dia + hora -> valor de <input type="datetime-local"> ('' se faltar algum)
export function juntarDataHora(dataISO, hora) {
  return dataISO && hora ? `${dataISO}T${hora.slice(0, 5)}` : ''
}

// Situação de um prazo em relação a hoje
export function situacaoDoPrazo(prazo) {
  if (!prazo) return null
  const hoje = hojeISO()
  if (prazo < hoje) return { tipo: 'vencido', texto: `PRAZO ${dataCurta(prazo).toUpperCase()} · VENCIDO` }
  if (prazo === hoje) return { tipo: 'hoje', texto: 'PRAZO HOJE' }
  if (prazo === amanhaISO()) return { tipo: 'amanha', texto: 'PRAZO AMANHÃ' }
  return { tipo: 'futuro', texto: `PRAZO ${dataCurta(prazo).toUpperCase()}` }
}
