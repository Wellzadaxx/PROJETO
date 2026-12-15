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

// Tamanho da letra das notas e formas
export const TAMANHOS_FONTE = [
  { valor: 'p', nome: 'P', rotulo: 'Letra pequena' },
  { valor: 'm', nome: 'M', rotulo: 'Letra média' },
  { valor: 'g', nome: 'G', rotulo: 'Letra grande' },
  { valor: 'gg', nome: 'GG', rotulo: 'Letra enorme' }
]

// Formas de fluxograma
export const FORMAS = [
  { valor: 'retangulo', nome: 'Etapa', largura: 180, altura: 72 },
  { valor: 'losango', nome: 'Decisão', largura: 200, altura: 120 },
  { valor: 'pilula', nome: 'Início ou fim', largura: 180, altura: 60 },
  { valor: 'circulo', nome: 'Círculo', largura: 120, altura: 120 }
]
export const formaPorValor = (v) => FORMAS.find((f) => f.valor === v) ?? FORMAS[0]

// Cores da borda das formas (o fundo é escuro ou um tom da mesma cor)
export const CORES_FORMA = [
  { valor: 'ouro', nome: 'Ouro', cor: '#c9a45c' },
  { valor: 'pergaminho', nome: 'Pergaminho', cor: '#d8c9a3' },
  { valor: 'azul', nome: 'Azul', cor: '#6fb6ff' },
  { valor: 'verde', nome: 'Verde', cor: '#7fbf7f' },
  { valor: 'brasa', nome: 'Brasa', cor: '#e0896a' },
  { valor: 'roxo', nome: 'Roxo', cor: '#b9a2d9' }
]
export const corDaForma = (cor) => CORES_FORMA.find((c) => c.valor === cor) ?? CORES_FORMA[0]

export const NOVO = {
  nota: { largura: 200, altura: 140, dados: { texto: '', cor: 'pergaminho' } },
  texto: { largura: 260, altura: 40, dados: { texto: '', tamanho: 'm' } },
  forma: { largura: 180, altura: 72, dados: { texto: '', forma: 'retangulo', cor: 'ouro', preenchida: false } },
  imagem: { largura: 360, altura: 240, dados: { caminho: null, proporcao: 0.66, legenda: '' } },
  seta: {
    largura: 1,
    altura: 1,
    dados: { de: null, para: null, pontoDe: null, pontoPara: null, estilo: 'reta', ponta: 'fim', cor: 'ouro', tracejada: false, rotulo: '' }
  },
  moldura: { largura: 640, altura: 420, dados: { titulo: 'Moldura', cor: 'ouro' } },
  missao: { largura: 260, altura: 44, dados: { modo: 'icone' } },
  desenho: { largura: 4, altura: 4, dados: { pontos: [], cor: 'ouro', espessura: 4, larguraBase: 4, alturaBase: 4 } }
}

// Espessuras da caneta
export const ESPESSURAS = [
  { valor: 2, nome: 'Fina' },
  { valor: 4, nome: 'Média' },
  { valor: 8, nome: 'Grossa' }
]

// Largura do cartão de missão (o ícone é mais estreito)
export const LARGURA_CARTAO_MISSAO = 280

// Pontas da seta
export const PONTAS = [
  { valor: 'fim', nome: 'Ponta no fim', simbolo: '→' },
  { valor: 'ambas', nome: 'Ponta nos dois lados', simbolo: '↔' },
  { valor: 'nenhuma', nome: 'Sem ponta', simbolo: '—' }
]

// Molduras ficam sempre atrás dos outros elementos
export const Z_MOLDURA = -100000

export const MINIMO = {
  nota: { largura: 80, altura: 60 },
  texto: { largura: 40, altura: 24 },
  forma: { largura: 40, altura: 30 },
  imagem: { largura: 60, altura: 40 },
  moldura: { largura: 160, altura: 100 },
  missao: { largura: 160, altura: 36 },
  desenho: { largura: 8, altura: 8 }
}

// Qual campo de texto cada tipo edita
export const CAMPO_TEXTO = { nota: 'texto', texto: 'texto', forma: 'texto', imagem: 'legenda', seta: 'rotulo', moldura: 'titulo' }

export const ZOOM_MIN = 0.1
export const ZOOM_MAX = 3
export const GRADE = 24

export const corDaNota = (cor) => CORES_NOTA.find((c) => c.valor === cor) ?? CORES_NOTA[0]
