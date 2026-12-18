// Contextos da vida que viram atributos do personagem na Fase 4.
export const CONTEXTOS = ['Faculdade', 'Trabalho', 'Freelance', 'Pessoal', 'Academia']

export const DIAS_SEMANA = [
  { valor: 0, curto: 'D', nome: 'domingo' },
  { valor: 1, curto: 'S', nome: 'segunda' },
  { valor: 2, curto: 'T', nome: 'terça' },
  { valor: 3, curto: 'Q', nome: 'quarta' },
  { valor: 4, curto: 'Q', nome: 'quinta' },
  { valor: 5, curto: 'S', nome: 'sexta' },
  { valor: 6, curto: 'S', nome: 'sábado' }
]

// "todo dia" · "seg a sex" · "seg, qua, sex"
export function descreverDias(dias) {
  const d = [...dias].sort((a, b) => a - b)
  if (d.length === 7) return 'todo dia'
  if (d.join() === '1,2,3,4,5') return 'seg a sex'
  if (d.join() === '0,6') return 'fim de semana'
  return d.map((v) => DIAS_SEMANA[v].nome.slice(0, 3)).join(', ')
}

// "09:00:00" -> "09:00"
export function horaCurta(hora) {
  return hora ? hora.slice(0, 5) : ''
}
