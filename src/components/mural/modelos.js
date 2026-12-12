// Modelos prontos para começar um mural novo.
import { NOVO } from './constantes.js'

function montar(lista) {
  const ids = {}
  for (const e of lista) ids[e.chave] = crypto.randomUUID()
  const itens = []
  let z = 0
  for (const e of lista) {
    const { chave, tipo, x = 0, y = 0, largura, altura, ...dados } = e
    const base = NOVO[tipo]
    const item = { id: ids[chave], tipo, x, y, largura: largura ?? base.largura, altura: altura ?? base.altura, z: ++z, dados: { ...base.dados, ...dados } }
    if (tipo === 'seta') {
      item.dados.de = { id: ids[dados.de] }
      item.dados.para = { id: ids[dados.para] }
      item.largura = 1
      item.altura = 1
    }
    itens.push(item)
  }
  // A caixa das setas (usada para desenhar e no minimapa) é a área entre as duas pontas
  for (const s of itens.filter((i) => i.tipo === 'seta')) {
    const a = itens.find((i) => i.id === s.dados.de.id)
    const b = itens.find((i) => i.id === s.dados.para.id)
    const x0 = Math.min(a.x, b.x)
    const y0 = Math.min(a.y, b.y)
    s.x = x0
    s.y = y0
    s.largura = Math.max(a.x + a.largura, b.x + b.largura) - x0
    s.altura = Math.max(a.y + a.altura, b.y + b.altura) - y0
  }
  return itens
}

export const MODELOS = [
  { valor: '', nome: 'Em branco', descricao: 'Mural vazio' },
  {
    valor: 'fluxograma',
    nome: 'Fluxograma',
    descricao: 'Início, etapas, uma decisão com Sim/Não e o fim',
    itens: () =>
      montar([
        { chave: 'titulo', tipo: 'texto', x: -120, y: -150, largura: 820, texto: 'Fluxograma: troque os textos com dois cliques', tamanho: 'titulo' },
        { chave: 'inicio', tipo: 'forma', x: 40, y: -40, largura: 180, altura: 64, forma: 'pilula', texto: 'Início', cor: 'verde' },
        { chave: 'etapa1', tipo: 'forma', x: 40, y: 110, largura: 180, altura: 72, texto: 'Primeira etapa' },
        { chave: 'decisao', tipo: 'forma', x: 30, y: 260, largura: 200, altura: 120, forma: 'losango', texto: 'Deu certo?', cor: 'azul' },
        { chave: 'acao', tipo: 'forma', x: 360, y: 284, largura: 180, altura: 72, texto: 'Corrigir e tentar de novo', cor: 'brasa' },
        { chave: 'fim', tipo: 'forma', x: 40, y: 460, largura: 180, altura: 64, forma: 'pilula', texto: 'Fim', cor: 'verde' },
        { chave: 's1', tipo: 'seta', de: 'inicio', para: 'etapa1' },
        { chave: 's2', tipo: 'seta', de: 'etapa1', para: 'decisao' },
        { chave: 's3', tipo: 'seta', de: 'decisao', para: 'fim', rotulo: 'Sim', cor: 'verde' },
        { chave: 's4', tipo: 'seta', de: 'decisao', para: 'acao', rotulo: 'Não', cor: 'brasa' },
        { chave: 's5', tipo: 'seta', de: 'acao', para: 'etapa1', estilo: 'cotovelo', tracejada: true }
      ])
  },
  {
    valor: 'estudo',
    nome: 'Plano de estudo',
    descricao: 'Colunas A estudar, Estudando e Revisar, com notas de exemplo',
    itens: () =>
      montar([
        { chave: 'titulo', tipo: 'texto', x: 0, y: -150, largura: 980, texto: 'Plano de estudo: mova as notas entre as colunas', tamanho: 'titulo' },
        { chave: 'col1', tipo: 'moldura', x: 0, y: 0, largura: 300, altura: 520, titulo: 'A estudar', cor: 'pergaminho' },
        { chave: 'col2', tipo: 'moldura', x: 340, y: 0, largura: 300, altura: 520, titulo: 'Estudando', cor: 'azul' },
        { chave: 'col3', tipo: 'moldura', x: 680, y: 0, largura: 300, altura: 520, titulo: 'Revisar', cor: 'verde' },
        { chave: 'n1', tipo: 'nota', x: 50, y: 40, texto: 'Assunto 1\n(ex.: laços de repetição)', cor: 'pergaminho' },
        { chave: 'n2', tipo: 'nota', x: 50, y: 210, texto: 'Assunto 2', cor: 'pergaminho' },
        { chave: 'n3', tipo: 'nota', x: 390, y: 40, texto: 'Assunto em andamento\nmeta: 1 aula por dia', cor: 'azul' },
        { chave: 'n4', tipo: 'nota', x: 730, y: 40, texto: 'Assunto para revisar\nrefazer os exercícios', cor: 'verde' },
        { chave: 'dica', tipo: 'texto', x: 0, y: 560, largura: 640, texto: 'Dica: puxe uma missão do painel Missões (M) para ligar o estudo ao seu dia.', tamanho: 'p' }
      ])
  }
]
