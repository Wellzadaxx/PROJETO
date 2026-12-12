// Cores das notas (papel) e tamanhos de texto do Mural
export const CORES_NOTA = [
  { valor: 'pergaminho', nome: 'Pergaminho', fundo: '#d8c9a3' },
  { valor: 'ouro', nome: 'Ouro', fundo: '#d9b45f' },
  { valor: 'azul', nome: 'Azul', fundo: '#8fbfe6' },
  { valor: 'verde', nome: 'Verde', fundo: '#9fc98f' },
  { valor: 'brasa', nome: 'Brasa', fundo: '#e0896a' },
  { valor: 'roxo', nome: 'Roxo', fundo: '#b9a2d9' }
]

export const TAMANHOS_TEXTO = [
  { valor: 'p', nome: 'P', rotulo: 'Pequeno' },
  { valor: 'm', nome: 'M', rotulo: 'Médio' },
  { valor: 'g', nome: 'G', rotulo: 'Grande' },
  { valor: 'titulo', nome: 'T', rotulo: 'Título' }
]

export const NOVO = {
  nota: { largura: 200, altura: 140, dados: { texto: '', cor: 'pergaminho' } },
  texto: { largura: 260, altura: 40, dados: { texto: '', tamanho: 'm' } }
}

export const MINIMO = { nota: { largura: 80, altura: 60 }, texto: { largura: 40, altura: 24 } }

export const ZOOM_MIN = 0.1
export const ZOOM_MAX = 3
export const GRADE = 24

export const corDaNota = (cor) => CORES_NOTA.find((c) => c.valor === cor) ?? CORES_NOTA[0]
