import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useMural } from '../../lib/useMural.js'
import { CONTEXTOS } from '../../lib/contextos.js'
import { CAMPO_TEXTO, CORES_FORMA, CORES_NOTA, ESPESSURAS, FORMAS, GRADE, LARGURA_CARTAO_MISSAO, MINIMO, NOVO, PONTAS, TAMANHOS_FONTE, TAMANHOS_TEXTO, ZOOM_MAX, ZOOM_MIN, corDaForma, formaPorValor } from './constantes.js'
import ElementoMural from './ElementoMural.jsx'
import CamadaSetas from './CamadaSetas.jsx'
import PainelMissoes, { TIPO_ARRASTE_MISSAO } from './PainelMissoes.jsx'
import EditarMissao from '../EditarMissao.jsx'
import { apagarMissaoDoMural, criarMissaoDoTexto, salvarMissaoDoMural, useMissoesMural } from '../../lib/useMissoesMural.js'
import { geometriaSeta, ladoPeloPonto, pontoDoLado } from './setas.js'
import { caminhoSuave, tracoParaElemento } from './caneta.js'
import Minimapa from './Minimapa.jsx'
import { exportarMuralPng } from '../../lib/exportarMural.js'
import { EVENTO_FOCAR } from '../../lib/foco.js'
import { IconeCaneta, IconeForma, IconeImagem, IconeMissao, IconeMoldura, IconeNota, IconeSelecionar, IconeSeta, IconeTexto, MiniForma } from './IconesMural.jsx'
import { SEM_INTERNET_IMAGEM, comprimirImagem, enviarImagem, limparImagensOrfas } from '../../lib/imagensMural.js'

const limitar = (v, a, b) => Math.min(b, Math.max(a, v))
const ehCampo = (el) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const meio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const DUPLO_TOQUE_MS = 350

const STATUS = {
  salvo: 'Salvo',
  salvando: 'Salvando…',
  offline: 'Sem internet · guardado no aparelho',
  erro: 'Não salvo'
}

export const EVENTO_CRIAR = 'mural:criar'

// Editor de um mural: tela infinita com zoom, notas e textos.
// Gestos que guardam um passo no desfazer (fechados se um segundo dedo começa uma pinça)
const GESTOS_COM_HISTORICO = ['mover', 'redim', 'curva', 'ponta']

export default function EditorMural({ muralId, aoVoltar, avisar }) {
  const m = useMural(muralId)
  const { mural, itens, itensRef, mudar, iniciarGesto, moverGesto, terminarGesto, desfazer, refazer, salvarVista } = m

  const [vista, setVista] = useState(() => mural?.vista ?? { x: 0, y: 0, zoom: 1 })
  const vistaRef = useRef(vista)
  vistaRef.current = vista
  const vistaPronta = useRef(!!mural)
  useEffect(() => {
    if (mural && !vistaPronta.current) {
      vistaPronta.current = true
      setVista(mural.vista ?? { x: 0, y: 0, zoom: 1 })
    }
  }, [mural])

  const [ferramenta, setFerramenta] = useState('selecionar')
  const [formaAtual, setFormaAtual] = useState('retangulo')
  const [caneta, setCaneta] = useState({ cor: 'ouro', espessura: 4 })
  const [traco, setTraco] = useState(null) // pontos do desenho em andamento
  const [busca, setBusca] = useState(null) // { termo, indice } quando a busca está aberta
  const [ajuda, setAjuda] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [mostrarMapa, setMostrarMapa] = useState(() => localStorage.getItem('dm-mural-mapa') !== 'nao')
  const [tamTela, setTamTela] = useState(null)
  const mundoRef = useRef(null)
  const [enviandoImagens, setEnviandoImagens] = useState(0)
  const arquivoRef = useRef(null)
  const pontoDoArquivo = useRef(null)
  const [selecao, setSelecaoEstado] = useState([])
  const selecaoRef = useRef(selecao)
  const setSelecao = useCallback((s) => {
    selecaoRef.current = s
    setSelecaoEstado(s)
  }, [])
  const [editando, setEditandoEstado] = useState(null)
  const editandoRef = useRef(null)
  const setEditando = useCallback((id) => {
    editandoRef.current = id
    setEditandoEstado(id)
  }, [])
  const [caixa, setCaixa] = useState(null)
  const [espaco, setEspaco] = useState(false)
  const [puxandoTela, setPuxandoTela] = useState(false)
  const [renomeando, setRenomeando] = useState(false)
  const [barraPos, setBarraPos] = useState(null)
  const [painelMissoes, setPainelMissoes] = useState(false)
  const [missaoAberta, setMissaoAberta] = useState(null) // id da missão aberta para editar
  const [hover, setHover] = useState(null)
  const hoverRef = useRef(null)
  const [ligacao, setLigacao] = useState(null) // seta sendo puxada: { d, alvo }
  // Altura real dos elementos que crescem com o conteúdo (texto solto, imagem com legenda)
  const [alturas, setAlturasEstado] = useState({})
  const alturasRef = useRef(alturas)
  const [alturaEditor, setAlturaEditor] = useState(560)

  const editorRef = useRef(null)
  const telaRef = useRef(null)
  const barraRef = useRef(null)
  const gestoRef = useRef(null)
  const ponteiros = useRef(new Map())
  const ultimoToque = useRef({ alvo: null, t: 0, x: 0, y: 0 })
  const mouseMundo = useRef(null)

  // ---------- vista (posição e zoom) ----------
  const mudarVista = useCallback(
    (v) => {
      vistaPronta.current = true
      vistaRef.current = v
      setVista(v)
      salvarVista(v)
    },
    [salvarVista]
  )

  const paraMundo = useCallback((cx, cy) => {
    const r = telaRef.current.getBoundingClientRect()
    const v = vistaRef.current
    return { x: (cx - r.left - v.x) / v.zoom, y: (cy - r.top - v.y) / v.zoom }
  }, [])

  const zoomEm = useCallback(
    (cx, cy, zoomNovo) => {
      const r = telaRef.current.getBoundingClientRect()
      const v = vistaRef.current
      const z = limitar(zoomNovo, ZOOM_MIN, ZOOM_MAX)
      const wx = (cx - r.left - v.x) / v.zoom
      const wy = (cy - r.top - v.y) / v.zoom
      mudarVista({ x: cx - r.left - wx * z, y: cy - r.top - wy * z, zoom: z })
    },
    [mudarVista]
  )

  const zoomNoCentro = useCallback(
    (fator) => {
      const r = telaRef.current.getBoundingClientRect()
      zoomEm(r.left + r.width / 2, r.top + r.height / 2, vistaRef.current.zoom * fator)
    },
    [zoomEm]
  )

  const centroDaTela = useCallback(() => {
    const r = telaRef.current.getBoundingClientRect()
    return paraMundo(r.left + r.width / 2, r.top + r.height / 2)
  }, [paraMundo])

  // Retângulo de um elemento (o texto solto e a imagem com legenda crescem com o conteúdo)
  const retDoItem = (i, alt = alturasRef.current) => ({ x: i.x, y: i.y, largura: i.largura, altura: alt[i.id] ?? i.altura })

  const geometriaDe = useCallback((seta, mapa, alt) => {
    const d = seta.dados
    const de = d.de?.id && mapa[d.de.id] ? retDoItem(mapa[d.de.id], alt) : null
    const para = d.para?.id && mapa[d.para.id] ? retDoItem(mapa[d.para.id], alt) : null
    return geometriaSeta(d, de, para)
  }, [])

  const retangulo = useCallback(
    (id) => {
      const i = itensRef.current[id]
      if (!i) return null
      if (i.tipo === 'seta') return geometriaDe(i, itensRef.current, alturasRef.current).caixa
      return retDoItem(i)
    },
    [itensRef, geometriaDe]
  )

  const verTudo = useCallback(() => {
    const r = telaRef.current.getBoundingClientRect()
    const ids = Object.keys(itensRef.current)
    if (ids.length === 0) return mudarVista({ x: r.width / 2, y: r.height / 2, zoom: 1 })
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const id of ids) {
      const q = retangulo(id)
      x0 = Math.min(x0, q.x)
      y0 = Math.min(y0, q.y)
      x1 = Math.max(x1, q.x + q.largura)
      y1 = Math.max(y1, q.y + q.altura)
    }
    const z = limitar(Math.min((r.width - 96) / (x1 - x0), (r.height - 96) / (y1 - y0)), ZOOM_MIN, 1.5)
    mudarVista({ x: r.width / 2 - ((x0 + x1) / 2) * z, y: r.height / 2 - ((y0 + y1) / 2) * z, zoom: z })
  }, [itensRef, retangulo, mudarVista])

  // ---------- criar, apagar, duplicar ----------
  const maiorZ = () => Object.values(itensRef.current).reduce((mx, i) => Math.max(mx, i.z), 0)

  const criarItem = useCallback(
    (tipo, wx, wy, dadosExtra = {}, tamanho = null, campos = {}) => {
      const base = NOVO[tipo]
      const dim = tamanho ?? (tipo === 'forma' ? formaPorValor(dadosExtra.forma ?? 'retangulo') : base)
      const id = crypto.randomUUID()
      const item = {
        id,
        mural_id: muralId,
        tipo,
        x: Math.round(wx - dim.largura / 2),
        y: Math.round(wy - dim.altura / 2),
        largura: dim.largura,
        altura: dim.altura,
        z: maiorZ() + 1,
        dados: { ...base.dados, ...dadosExtra },
        ...campos
      }
      mudar((mapa) => ({ ...mapa, [id]: item }))
      setSelecao([id])
      return id
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [muralId, mudar, setSelecao]
  )

  const apagarSelecao = useCallback(() => {
    const ids = selecaoRef.current
    if (ids.length === 0) return
    const apagados = new Set(ids)
    mudar((mapa) => {
      const novo = { ...mapa }
      for (const id of ids) delete novo[id]
      // Setas presas a um elemento apagado vão junto
      for (const i of Object.values(mapa)) {
        if (i.tipo === 'seta' && (apagados.has(i.dados.de?.id) || apagados.has(i.dados.para?.id))) delete novo[i.id]
      }
      return novo
    })
    setSelecao([])
    setEditando(null)
  }, [mudar, setSelecao, setEditando])

  const duplicarSelecao = useCallback(() => {
    const ids = selecaoRef.current
    if (ids.length === 0) return
    let z = maiorZ()
    const novos = []
    mudar((mapa) => {
      const novo = { ...mapa }
      const mapaIds = {}
      for (const id of ids) if (mapa[id]) mapaIds[id] = crypto.randomUUID()
      const desloca = (p) => (p ? { x: p.x + GRADE, y: p.y + GRADE } : p)
      for (const id of ids) {
        const i = mapa[id]
        if (!i) continue
        const nid = mapaIds[id]
        const dados = { ...i.dados }
        if (i.tipo === 'seta') {
          // A cópia da seta liga as cópias dos elementos (se foram copiados juntos)
          if (dados.de?.id) dados.de = { id: mapaIds[dados.de.id] ?? dados.de.id }
          if (dados.para?.id) dados.para = { id: mapaIds[dados.para.id] ?? dados.para.id }
          dados.pontoDe = desloca(dados.pontoDe)
          dados.pontoPara = desloca(dados.pontoPara)
        }
        novo[nid] = { ...i, id: nid, x: i.x + GRADE, y: i.y + GRADE, z: ++z, dados }
        novos.push(nid)
      }
      return novo
    })
    setSelecao(novos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudar, setSelecao])

  // Seta nova entre dois elementos (ou com ponta solta num ponto)
  const criarSeta = useCallback(
    ({ de = null, para = null, pontoDe = null, pontoPara = null }) => {
      const id = crypto.randomUUID()
      const dados = { ...NOVO.seta.dados, de: de ? { id: de } : null, para: para ? { id: para } : null, pontoDe, pontoPara }
      const mapa = itensRef.current
      const caixa = geometriaDe({ dados }, mapa, alturasRef.current).caixa
      const item = { id, mural_id: muralId, tipo: 'seta', x: Math.round(caixa.x), y: Math.round(caixa.y), largura: Math.max(1, Math.round(caixa.largura)), altura: Math.max(1, Math.round(caixa.altura)), z: maiorZ() + 1, dados }
      mudar((m) => ({ ...m, [id]: item }))
      setSelecao([id])
      return id
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [muralId, mudar, setSelecao, itensRef, geometriaDe]
  )

  // ---------- missões no mural ----------
  const idsLigados = useMemo(() => Object.values(itens).filter((i) => i.tipo === 'missao' && i.missao_id).map((i) => i.missao_id), [itens])
  const missoes = useMissoesMural(idsLigados)
  const noMural = useMemo(() => new Set(idsLigados), [idsLigados])

  const adicionarMissao = useCallback(
    (missaoId, ponto = null) => {
      const p = ponto ?? centroDaTela()
      criarItem('missao', p.x, p.y, { modo: 'icone' }, null, { missao_id: missaoId })
    },
    [criarItem, centroDaTela]
  )

  // Missão apagada (aqui ou em outro aparelho): o cartão fica, mas sem vínculo
  useEffect(() => {
    if (missoes.ausentes.length === 0) return
    const sumiram = new Set(missoes.ausentes)
    const afetados = Object.values(itensRef.current).filter((i) => i.tipo === 'missao' && sumiram.has(i.missao_id))
    if (afetados.length === 0) return
    mudar((mapa) => {
      const novo = { ...mapa }
      for (const i of afetados) if (novo[i.id]) novo[i.id] = { ...novo[i.id], missao_id: null }
      return novo
    })
  }, [missoes.ausentes, itensRef, mudar])

  // Nota, texto ou forma vira uma missão no Quadro, e o elemento vira o cartão dela (setas continuam ligadas)
  const virarMissao = useCallback(async () => {
    const id = selecaoRef.current[0]
    const item = itensRef.current[id]
    if (!item || !['nota', 'texto', 'forma'].includes(item.tipo)) return
    try {
      const nova = await criarMissaoDoTexto(item.dados.texto, mural?.contexto)
      mudar((mapa) =>
        mapa[id]
          ? { ...mapa, [id]: { ...mapa[id], tipo: 'missao', missao_id: nova.id, largura: Math.max(LARGURA_CARTAO_MISSAO, mapa[id].largura), altura: 120, dados: { modo: 'cartao' } } }
          : mapa
      )
      missoes.carregar()
      avisar(`"${nova.titulo}" virou missão no Quadro.`)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }, [itensRef, mudar, mural, missoes, avisar])

  const abrirOuEditar = useCallback(
    (id) => {
      const item = itensRef.current[id]
      if (!item) return
      if (item.tipo === 'missao') {
        if (item.missao_id && missoes.porId[item.missao_id]) setMissaoAberta(item.missao_id)
        else avisar('Essa missão foi apagada.', 'erro')
        return
      }
      setEditando(id)
    },
    [itensRef, missoes.porId, setEditando, avisar]
  )

  // Moldura em volta do que está selecionado
  const molduraEmVolta = useCallback(() => {
    const ids = selecaoRef.current.filter((id) => itensRef.current[id] && itensRef.current[id].tipo !== 'seta')
    if (ids.length === 0) return
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const id of ids) {
      const q = retangulo(id)
      x0 = Math.min(x0, q.x)
      y0 = Math.min(y0, q.y)
      x1 = Math.max(x1, q.x + q.largura)
      y1 = Math.max(y1, q.y + q.altura)
    }
    const margem = 40
    const id = crypto.randomUUID()
    const item = {
      id,
      mural_id: muralId,
      tipo: 'moldura',
      x: Math.round(x0 - margem),
      y: Math.round(y0 - margem),
      largura: Math.round(x1 - x0 + margem * 2),
      altura: Math.round(y1 - y0 + margem * 2),
      z: maiorZ() + 1,
      dados: { ...NOVO.moldura.dados }
    }
    mudar((m) => ({ ...m, [id]: item }))
    setSelecao([id])
    setEditando(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muralId, mudar, retangulo, setSelecao, setEditando, itensRef])

  const alterarSelecao = useCallback(
    (fn) => {
      const ids = selecaoRef.current
      if (ids.length === 0) return
      mudar((mapa) => {
        const novo = { ...mapa }
        for (const id of ids) if (novo[id]) novo[id] = fn(novo[id])
        return novo
      })
    },
    [mudar]
  )

  const camada = useCallback(
    (paraFrente) => {
      const todos = Object.values(itensRef.current).map((i) => i.z)
      const alvo = paraFrente ? Math.max(0, ...todos) : Math.min(0, ...todos)
      let passo = 0
      alterarSelecao((i) => ({ ...i, z: paraFrente ? alvo + ++passo : alvo - ++passo }))
    },
    [alterarSelecao, itensRef]
  )

  const aoConfirmarTexto = useCallback(
    (id, texto, alturaMedida) => {
      const atual = itensRef.current[id]
      if (editandoRef.current === id) setEditando(null)
      if (!atual) return
      // Texto solto que ficou vazio some (como no Miro)
      if (atual.tipo === 'texto' && !texto.trim()) {
        mudar((mapa) => {
          const novo = { ...mapa }
          delete novo[id]
          return novo
        })
        setSelecao(selecaoRef.current.filter((s) => s !== id))
        return
      }
      const campo = CAMPO_TEXTO[atual.tipo] ?? 'texto'
      const altura = atual.tipo === 'texto' ? Math.max(MINIMO.texto.altura, Math.round(alturaMedida)) : atual.altura
      if (texto === (atual.dados[campo] ?? '') && altura === atual.altura) return
      mudar((mapa) => (mapa[id] ? { ...mapa, [id]: { ...mapa[id], altura, dados: { ...mapa[id].dados, [campo]: texto } } } : mapa))
    },
    [itensRef, mudar, setEditando, setSelecao]
  )

  // ---------- imagens ----------
  const adicionarImagens = useCallback(
    async (arquivos, ponto) => {
      const imagens = [...arquivos].filter((a) => a.type.startsWith('image/'))
      if (imagens.length === 0) return
      if (!navigator.onLine) {
        avisar(SEM_INTERNET_IMAGEM, 'erro')
        return
      }
      const p = ponto ?? centroDaTela()
      setEnviandoImagens((n) => n + imagens.length)
      let deslocamento = 0
      for (const arquivo of imagens) {
        try {
          const { blob, largura, altura } = await comprimirImagem(arquivo)
          const caminho = await enviarImagem(muralId, blob)
          const proporcao = altura / largura
          // Começa com no máximo 480 de largura e nunca maior que 70% da área visível (celular)
          const visivel = (telaRef.current.clientWidth * 0.7) / vistaRef.current.zoom
          const larguraNaTela = Math.round(Math.max(MINIMO.imagem.largura, Math.min(480, largura, visivel)))
          criarItem('imagem', p.x + deslocamento, p.y + deslocamento, { caminho, proporcao, legenda: '' }, { largura: larguraNaTela, altura: Math.round(larguraNaTela * proporcao) })
          deslocamento += GRADE
        } catch (e) {
          avisar(e.message, 'erro')
        } finally {
          setEnviandoImagens((n) => n - 1)
        }
      }
    },
    [muralId, avisar, criarItem, centroDaTela]
  )

  function escolherArquivos(ponto = null) {
    pontoDoArquivo.current = ponto
    arquivoRef.current?.click()
  }

  // Mural recém-criado a partir de um modelo: abre enquadrando tudo
  useEffect(() => {
    if (m.carregando || sessionStorage.getItem('dm-mural-enquadrar') !== muralId) return
    sessionStorage.removeItem('dm-mural-enquadrar')
    setTimeout(() => {
      if (!telaRef.current) return
      enquadrarRef.current.verTudo()
      enquadrarRef.current.salvarVista(vistaRef.current)
    }, 250)
  }, [m.carregando, muralId])
  const enquadrarRef = useRef(null)
  enquadrarRef.current = { verTudo, salvarVista }

  // Limpa imagens que ficaram sem uso (apagadas, desfeitas) depois que o mural carrega
  useEffect(() => {
    if (m.carregando) return
    const t = setTimeout(() => {
      const emUso = new Set(Object.values(itensRef.current).filter((i) => i.tipo === 'imagem' && i.dados.caminho).map((i) => i.dados.caminho))
      limparImagensOrfas(muralId, emUso).catch(() => {})
    }, 4000)
    return () => clearTimeout(t)
  }, [m.carregando, muralId, itensRef])

  // Elemento debaixo do ponteiro (atravessa a camada das setas)
  function alvoNoPonto(cx, cy, excluir) {
    for (const el of document.elementsFromPoint(cx, cy)) {
      const it = el.closest?.('[data-item]')
      const id = it?.dataset.item
      const item = id && itensRef.current[id]
      if (item && id !== excluir && item.tipo !== 'seta') return id
    }
    return null
  }

  // O que está inteiro dentro de uma moldura (vai junto quando ela anda)
  function dentroDaMoldura(idMoldura) {
    const mapa = itensRef.current
    const f = retangulo(idMoldura)
    const dentroPonto = (p) => p && p.x >= f.x && p.x <= f.x + f.largura && p.y >= f.y && p.y <= f.y + f.altura
    return Object.values(mapa)
      .filter((i) => {
        if (i.id === idMoldura) return false
        if (i.tipo === 'seta') {
          const soltas = [i.dados.pontoDe, i.dados.pontoPara].filter(Boolean)
          return soltas.length > 0 && soltas.every(dentroPonto)
        }
        const q = retangulo(i.id)
        return q.x >= f.x && q.y >= f.y && q.x + q.largura <= f.x + f.largura && q.y + q.altura <= f.y + f.altura
      })
      .map((i) => i.id)
  }

  const arredondarPonto = (p) => (p ? { x: Math.round(p.x), y: Math.round(p.y) } : null)

  // ---------- mouse e toque ----------
  function aoPressionar(e) {
    if (e.target.closest('[data-controle]')) return
    if (ehCampo(e.target)) return
    // Sem isso o navegador tira o foco do texto que acabou de abrir para edição
    e.preventDefault()
    const tela = telaRef.current
    // Mouse (ou o primeiro dedo) sempre começa do zero: um ponteiro "preso" de antes
    // faria o arraste virar pinça de zoom
    if (e.pointerType === 'mouse' || e.isPrimary) {
      if (gestoRef.current && GESTOS_COM_HISTORICO.includes(gestoRef.current.tipo)) terminarGesto()
      ponteiros.current.clear()
      gestoRef.current = null
    }
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    try {
      tela.setPointerCapture(e.pointerId)
    } catch {
      // ponteiro já solto
    }

    // Dois dedos: zoom de pinça
    if (ponteiros.current.size === 2) {
      const g = gestoRef.current
      if (g && GESTOS_COM_HISTORICO.includes(g.tipo)) terminarGesto()
      const [a, b] = [...ponteiros.current.values()]
      const c = meio(a, b)
      gestoRef.current = { tipo: 'pinca', dist0: distancia(a, b), zoom0: vistaRef.current.zoom, mundo0: paraMundo(c.x, c.y) }
      setCaixa(null)
      setTraco(null)
      return
    }
    if (ponteiros.current.size > 2) return
    if (editandoRef.current && !e.target.closest(`[data-item="${editandoRef.current}"]`)) {
      document.activeElement?.blur?.()
    }

    const v = vistaRef.current
    if (e.button === 1 || (espaco && e.button === 0)) {
      e.preventDefault()
      gestoRef.current = { tipo: 'pan', x0: e.clientX, y0: e.clientY, v0: v, moveu: false }
      return
    }
    if (e.button !== 0) return

    // Caneta: desenha por cima de tudo
    if (ferramenta === 'caneta') {
      const p = paraMundo(e.clientX, e.clientY)
      gestoRef.current = { tipo: 'desenhar', pontos: [[p.x, p.y]] }
      setTraco([[p.x, p.y]])
      return
    }

    // Bolinha de ligação: puxar cria uma seta
    const pontoLigar = e.target.closest('[data-ponto]')
    if (pontoLigar) {
      gestoRef.current = { tipo: 'ligar', de: pontoLigar.dataset.item, pontoDe: null, x0: e.clientX, y0: e.clientY }
      return
    }
    // Alça do meio de uma seta selecionada: curva a linha (reta) ou move o trecho do meio (cotovelo)
    const curvaSeta = e.target.closest('[data-curva]')
    if (curvaSeta) {
      iniciarGesto()
      gestoRef.current = { tipo: 'curva', id: curvaSeta.dataset.item, x0: e.clientX, y0: e.clientY, inicio: paraMundo(e.clientX, e.clientY) }
      return
    }
    // Ponta de uma seta selecionada: arrastar solta ou liga em outro elemento
    const pontaSeta = e.target.closest('[data-ponta]')
    if (pontaSeta) {
      iniciarGesto()
      gestoRef.current = { tipo: 'ponta', id: pontaSeta.dataset.item, qual: pontaSeta.dataset.ponta, x0: e.clientX, y0: e.clientY }
      return
    }
    // Ferramenta seta: arrasta de um elemento (ou de um ponto) até outro
    if (ferramenta === 'seta') {
      const idEl = e.target.closest('[data-item]')?.dataset.item
      const valido = idEl && itensRef.current[idEl] && itensRef.current[idEl].tipo !== 'seta'
      gestoRef.current = { tipo: 'ligar', de: valido ? idEl : null, pontoDe: valido ? null : paraMundo(e.clientX, e.clientY), x0: e.clientX, y0: e.clientY, daFerramenta: true }
      return
    }

    const alca = e.target.closest('[data-alca]')
    if (alca) {
      const id = alca.dataset.item
      const q = retangulo(id)
      iniciarGesto()
      const it = itensRef.current[id]
      gestoRef.current = { tipo: 'redim', id, canto: alca.dataset.alca, ini: q, iniFoto: { y: it.y, altura: it.altura }, x0: e.clientX, y0: e.clientY }
      return
    }

    const el = e.target.closest('[data-item]')
    if (el) {
      const id = el.dataset.item
      if (editandoRef.current === id) return
      let sel = selecaoRef.current
      if (e.shiftKey) {
        sel = sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id]
        setSelecao(sel)
        if (!sel.includes(id)) return
      } else if (!sel.includes(id)) {
        sel = [id]
        setSelecao(sel)
      }
      const mapa = itensRef.current
      // Moldura leva junto o que está dentro dela
      const mover = new Set(sel.filter((s) => mapa[s]))
      for (const s of [...mover]) if (mapa[s].tipo === 'moldura') for (const d of dentroDaMoldura(s)) mover.add(d)
      const ids = [...mover]
      iniciarGesto()
      gestoRef.current = {
        tipo: 'mover',
        ids,
        ini: Object.fromEntries(ids.map((s) => [s, { x: mapa[s].x, y: mapa[s].y, pontoDe: mapa[s].dados.pontoDe, pontoPara: mapa[s].dados.pontoPara }])),
        x0: e.clientX,
        y0: e.clientY,
        moveu: false,
        alvo: id,
        shift: e.shiftKey
      }
      return
    }

    // Fundo da tela
    if (ferramenta === 'nota' || ferramenta === 'texto' || ferramenta === 'forma' || ferramenta === 'moldura') {
      const p = paraMundo(e.clientX, e.clientY)
      const id = criarItem(ferramenta, p.x, p.y, ferramenta === 'forma' ? { forma: formaAtual } : {})
      setEditando(id)
      setFerramenta('selecionar')
      gestoRef.current = null
      return
    }
    if (e.shiftKey && e.pointerType !== 'touch') {
      gestoRef.current = { tipo: 'caixa', x0: e.clientX, y0: e.clientY, base: selecaoRef.current }
      setCaixa({ x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY })
      return
    }
    gestoRef.current = { tipo: 'pan', x0: e.clientX, y0: e.clientY, v0: v, moveu: false, fundo: true }
  }

  function aoMover(e) {
    if (telaRef.current) mouseMundo.current = paraMundo(e.clientX, e.clientY)
    // Mouse em cima de um elemento: mostra as bolinhas para ligar
    if (e.pointerType === 'mouse' && !gestoRef.current && ferramenta !== 'caneta') {
      const it = e.target.closest?.('[data-item]')
      const id = it && it.dataset.tipo !== 'seta' && it.dataset.tipo !== 'moldura' ? it.dataset.item : null
      if (id !== hoverRef.current) {
        hoverRef.current = id
        setHover(id)
      }
    }
    if (!ponteiros.current.has(e.pointerId)) return
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gestoRef.current
    if (!g) return
    const v = vistaRef.current
    if (g.tipo === 'pinca') {
      const [a, b] = [...ponteiros.current.values()]
      if (!b) return
      const c = meio(a, b)
      const r = telaRef.current.getBoundingClientRect()
      const z = limitar((g.zoom0 * distancia(a, b)) / g.dist0, ZOOM_MIN, ZOOM_MAX)
      mudarVista({ x: c.x - r.left - g.mundo0.x * z, y: c.y - r.top - g.mundo0.y * z, zoom: z })
      return
    }
    const dxTela = e.clientX - g.x0
    const dyTela = e.clientY - g.y0
    if (g.tipo === 'pan') {
      if (!g.moveu && Math.hypot(dxTela, dyTela) < 4) return
      g.moveu = true
      setPuxandoTela(true)
      mudarVista({ ...g.v0, x: g.v0.x + dxTela, y: g.v0.y + dyTela })
    } else if (g.tipo === 'mover') {
      if (!g.moveu && Math.hypot(dxTela, dyTela) < 4) return
      g.moveu = true
      const dx = dxTela / v.zoom
      const dy = dyTela / v.zoom
      const anda = (p) => (p ? { x: Math.round(p.x + dx), y: Math.round(p.y + dy) } : p)
      moverGesto((mapa) => {
        const novo = { ...mapa }
        for (const id of g.ids) {
          const it = novo[id]
          if (!it) continue
          const i0 = g.ini[id]
          if (it.tipo === 'seta') {
            // Só as pontas soltas andam; as presas seguem o elemento
            if (i0.pontoDe || i0.pontoPara) novo[id] = { ...it, dados: { ...it.dados, pontoDe: anda(i0.pontoDe), pontoPara: anda(i0.pontoPara) } }
          } else novo[id] = { ...it, x: Math.round(i0.x + dx), y: Math.round(i0.y + dy) }
        }
        return novo
      })
    } else if (g.tipo === 'redim') {
      const dx = dxTela / v.zoom
      const dy = dyTela / v.zoom
      const tipo = itensRef.current[g.id]?.tipo
      const i0 = tipo === 'imagem' ? { ...g.ini, altura: g.iniFoto.altura } : g.ini
      const min = MINIMO[tipo] ?? MINIMO.nota
      let { x, y, largura, altura } = i0
      if (g.canto.includes('e')) largura = Math.max(min.largura, i0.largura + dx)
      if (g.canto.includes('w')) {
        largura = Math.max(min.largura, i0.largura - dx)
        x = i0.x + i0.largura - largura
      }
      if (g.canto.includes('s')) altura = Math.max(min.altura, i0.altura + dy)
      if (g.canto.includes('n')) {
        altura = Math.max(min.altura, i0.altura - dy)
        y = i0.y + i0.altura - altura
      }
      if (tipo === 'texto' || tipo === 'missao') {
        altura = i0.altura
        y = i0.y
      }
      if (tipo === 'imagem') {
        // mantém a proporção da foto: manda a largura
        const proporcao = itensRef.current[g.id].dados.proporcao || i0.altura / i0.largura
        altura = Math.round(largura * proporcao)
        y = g.canto.includes('n') ? g.iniFoto.y + g.iniFoto.altura - altura : g.iniFoto.y
      }
      moverGesto((mapa) =>
        mapa[g.id] ? { ...mapa, [g.id]: { ...mapa[g.id], x: Math.round(x), y: Math.round(y), largura: Math.round(largura), altura: Math.round(altura) } } : mapa
      )
    } else if (g.tipo === 'caixa') {
      setCaixa({ x0: g.x0, y0: g.y0, x1: e.clientX, y1: e.clientY })
    } else if (g.tipo === 'desenhar') {
      const p = paraMundo(e.clientX, e.clientY)
      const ultimo = g.pontos.at(-1)
      if (Math.hypot(p.x - ultimo[0], p.y - ultimo[1]) < 1.5 / v.zoom) return
      g.pontos.push([p.x, p.y])
      setTraco([...g.pontos])
    } else if (g.tipo === 'ligar') {
      if (!g.moveu && Math.hypot(dxTela, dyTela) < 6) return
      g.moveu = true
      g.ponto = paraMundo(e.clientX, e.clientY)
      g.alvo = alvoNoPonto(e.clientX, e.clientY, g.de)
      const mapa = itensRef.current
      const geo = geometriaSeta(
        { estilo: 'reta', pontoDe: g.pontoDe, pontoPara: g.ponto },
        g.de && mapa[g.de] ? retDoItem(mapa[g.de]) : null,
        g.alvo ? retDoItem(mapa[g.alvo]) : null
      )
      setLigacao({ d: geo.d, alvo: g.alvo })
    } else if (g.tipo === 'curva') {
      const p = paraMundo(e.clientX, e.clientY)
      moverGesto((mapa) => {
        const s = mapa[g.id]
        if (!s) return mapa
        const geo = geometriaDe(s, mapa, alturasRef.current)
        let dados
        if (s.dados.estilo === 'cotovelo') {
          // Arrastar mais para o lado move um trecho vertical; mais para cima/baixo, um horizontal
          const eixo = Math.abs(p.x - g.inicio.x) >= Math.abs(p.y - g.inicio.y) ? 'x' : 'y'
          const valor = Math.round(eixo === 'x' ? p.x - geo.base.x : p.y - geo.base.y)
          dados = { ...s.dados, desvio: { eixo, valor } }
        } else {
          const dx = Math.round(p.x - geo.base.x)
          const dy = Math.round(p.y - geo.base.y)
          // Perto da linha reta, volta a ser reta
          dados = { ...s.dados, curva: Math.hypot(dx, dy) < 8 ? null : { dx, dy } }
        }
        return { ...mapa, [g.id]: { ...s, dados } }
      })
    } else if (g.tipo === 'ponta') {
      const p = arredondarPonto(paraMundo(e.clientX, e.clientY))
      const seta = itensRef.current[g.id]
      const outra = g.qual === 'de' ? seta?.dados.para?.id : seta?.dados.de?.id
      g.alvo = alvoNoPonto(e.clientX, e.clientY, outra)
      moverGesto((mapa) => {
        const s = mapa[g.id]
        if (!s) return mapa
        const dados = g.qual === 'de' ? { ...s.dados, de: null, pontoDe: p } : { ...s.dados, para: null, pontoPara: p }
        return { ...mapa, [g.id]: { ...s, dados } }
      })
      setLigacao(g.alvo ? { d: null, alvo: g.alvo } : null)
    }
  }

  function aoSoltar(e, cancelado = false) {
    if (!ponteiros.current.has(e.pointerId)) return
    ponteiros.current.delete(e.pointerId)
    const g = gestoRef.current
    // Sobrou um dedo depois da pinça: continua arrastando a tela
    if (g?.tipo === 'pinca') {
      if (ponteiros.current.size === 1) {
        const [p] = [...ponteiros.current.values()]
        gestoRef.current = { tipo: 'pan', x0: p.x, y0: p.y, v0: vistaRef.current, moveu: true }
      } else gestoRef.current = null
      return
    }
    if (ponteiros.current.size > 0) return
    gestoRef.current = null
    setPuxandoTela(false)
    if (!g) return
    const agora = Date.now()
    const u = ultimoToque.current

    if (g.tipo === 'mover') {
      terminarGesto()
      if (!g.moveu && !cancelado) {
        if (u.alvo === g.alvo && agora - u.t < DUPLO_TOQUE_MS && !g.shift) {
          setSelecao([g.alvo])
          abrirOuEditar(g.alvo)
          ultimoToque.current = { alvo: null, t: 0 }
        } else {
          ultimoToque.current = { alvo: g.alvo, t: agora }
          if (!g.shift && g.ids.length > 1) setSelecao([g.alvo])
        }
      }
    } else if (g.tipo === 'redim') {
      terminarGesto()
    } else if (g.tipo === 'desenhar') {
      setTraco(null)
      if (!cancelado) {
        const { caixa, pontos } = tracoParaElemento(g.pontos, caneta.espessura)
        criarItem(
          'desenho',
          caixa.x + caixa.largura / 2,
          caixa.y + caixa.altura / 2,
          { pontos, cor: caneta.cor, espessura: caneta.espessura, larguraBase: caixa.largura, alturaBase: caixa.altura },
          { largura: Math.round(caixa.largura * 10) / 10, altura: Math.round(caixa.altura * 10) / 10 }
        )
        setSelecao([]) // continua desenhando sem a barra de opções aparecer
      }
    } else if (g.tipo === 'ligar') {
      setLigacao(null)
      if (g.moveu && !cancelado) {
        const solta = !g.alvo
        const curta = !g.de && solta && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 20
        if (!curta) criarSeta({ de: g.de, para: g.alvo, pontoDe: arredondarPonto(g.pontoDe), pontoPara: solta ? arredondarPonto(g.ponto) : null })
        if (g.daFerramenta) setFerramenta('selecionar')
      }
    } else if (g.tipo === 'curva') {
      terminarGesto()
    } else if (g.tipo === 'ponta') {
      setLigacao(null)
      if (g.alvo && !cancelado) {
        // Solta perto de uma borda: a seta fica presa naquele lado; no meio, o lado é automático
        const lado = ladoPeloPonto(retangulo(g.alvo), paraMundo(e.clientX, e.clientY))
        const ponta = lado ? { id: g.alvo, lado } : { id: g.alvo }
        moverGesto((mapa) => {
          const s = mapa[g.id]
          if (!s) return mapa
          const dados = g.qual === 'de' ? { ...s.dados, de: ponta, pontoDe: null } : { ...s.dados, para: ponta, pontoPara: null }
          return { ...mapa, [g.id]: { ...s, dados } }
        })
      }
      terminarGesto()
    } else if (g.tipo === 'caixa') {
      setCaixa(null)
      const a = paraMundo(Math.min(g.x0, e.clientX), Math.min(g.y0, e.clientY))
      const b = paraMundo(Math.max(g.x0, e.clientX), Math.max(g.y0, e.clientY))
      const dentro = Object.keys(itensRef.current).filter((id) => {
        const q = retangulo(id)
        // Moldura só entra se estiver inteira dentro da caixa
        if (itensRef.current[id].tipo === 'moldura') return q.x >= a.x && q.y >= a.y && q.x + q.largura <= b.x && q.y + q.altura <= b.y
        return q.x < b.x && q.x + q.largura > a.x && q.y < b.y && q.y + q.altura > a.y
      })
      setSelecao([...new Set([...g.base, ...dentro])])
    } else if (g.tipo === 'pan' && g.fundo && !g.moveu && !cancelado) {
      setSelecao([])
      // Dois toques no fundo: nota nova ali
      if (u.alvo === 'fundo' && agora - u.t < DUPLO_TOQUE_MS && Math.hypot(e.clientX - u.x, e.clientY - u.y) < 24) {
        const p = paraMundo(e.clientX, e.clientY)
        const id = criarItem('nota', p.x, p.y)
        setEditando(id)
        ultimoToque.current = { alvo: null, t: 0 }
      } else {
        ultimoToque.current = { alvo: 'fundo', t: agora, x: e.clientX, y: e.clientY }
      }
    }
  }

  // Roda do mouse: anda pela tela; com Ctrl (ou pinça no touchpad), zoom no ponto do mouse
  useEffect(() => {
    const tela = telaRef.current
    if (!tela) return
    const aoRolar = (e) => {
      if (ehCampo(e.target) && !e.ctrlKey) return
      e.preventDefault()
      const escala = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
      if (e.ctrlKey || e.metaKey) {
        zoomEm(e.clientX, e.clientY, vistaRef.current.zoom * Math.exp(-e.deltaY * escala * 0.0025))
      } else {
        let dx = e.deltaX * escala
        let dy = e.deltaY * escala
        if (e.shiftKey && !dx) {
          dx = dy
          dy = 0
        }
        const v = vistaRef.current
        mudarVista({ ...v, x: v.x - dx, y: v.y - dy })
      }
    }
    tela.addEventListener('wheel', aoRolar, { passive: false })
    return () => tela.removeEventListener('wheel', aoRolar)
  }, [zoomEm, mudarVista])

  // ---------- teclado e colar ----------
  useEffect(() => {
    function aoTeclar(e) {
      if (ehCampo(document.activeElement) || ehCampo(e.target)) return
      if (document.querySelector('dialog[open]')) return
      const ctrl = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) setEspaco(true)
        return
      }
      if (ctrl && k === 'z') {
        e.preventDefault()
        if (e.shiftKey) refazer()
        else desfazer()
        return
      }
      if (ctrl && k === 'y') return e.preventDefault(), refazer()
      if (ctrl && k === 'f') return e.preventDefault(), setBusca((b) => b ?? { termo: '', indice: -1 })
      if (ctrl && k === 'd') return e.preventDefault(), duplicarSelecao()
      if (ctrl && k === 'a') return e.preventDefault(), setSelecao(Object.keys(itensRef.current))
      if (ctrl && k === '0') return e.preventDefault(), verTudo()
      if (ctrl && (k === '=' || k === '+')) return e.preventDefault(), zoomNoCentro(1.25)
      if (ctrl && k === '-') return e.preventDefault(), zoomNoCentro(0.8)
      if (ctrl || e.altKey) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selecaoRef.current.length) {
          e.preventDefault()
          apagarSelecao()
        }
      } else if (e.key === 'Escape') {
        setSelecao([])
        setFerramenta('selecionar')
        setAjuda(false)
      } else if (k === 'n') setFerramenta('nota')
      else if (k === 't') setFerramenta('texto')
      else if (k === 'r') setFerramenta('forma')
      else if (k === 'l') setFerramenta('seta')
      else if (k === 'p') setFerramenta('caneta')
      else if (k === 'f') setFerramenta('moldura')
      else if (k === 'v') setFerramenta('selecionar')
      else if (k === 'm') setPainelMissoes((v) => !v)
      else if (e.key === '?') setAjuda((v) => !v)
      else if (e.key === 'Enter' && selecaoRef.current.length === 1) {
        e.preventDefault()
        abrirOuEditar(selecaoRef.current[0])
      } else if (e.key.startsWith('Arrow') && selecaoRef.current.length) {
        e.preventDefault()
        const passo = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -passo : e.key === 'ArrowRight' ? passo : 0
        const dy = e.key === 'ArrowUp' ? -passo : e.key === 'ArrowDown' ? passo : 0
        alterarSelecao((i) => ({ ...i, x: i.x + dx, y: i.y + dy }))
      }
    }
    function aoSoltarTecla(e) {
      if (e.key === ' ') setEspaco(false)
    }
    function aoColar(e) {
      if (ehCampo(e.target) || ehCampo(document.activeElement)) return
      const dados = e.clipboardData
      if (!dados) return
      const arquivos = [...dados.items].filter((i) => i.kind === 'file' && i.type.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean)
      const texto = dados.getData('text/plain')
      if (arquivos.length) {
        e.preventDefault()
        adicionarImagens(arquivos, mouseMundo.current ?? centroDaTela())
        return
      }
      if (!texto.trim()) return
      e.preventDefault()
      const p = mouseMundo.current ?? centroDaTela()
      criarItem('nota', p.x, p.y, { texto: texto.trim().slice(0, 2000) })
    }
    function aoCriarPorFora(e) {
      if (e.detail === 'foto') return escolherArquivos()
      if (e.detail === 'missao') return setPainelMissoes(true)
      const p = centroDaTela()
      const tipo = ['texto', 'forma'].includes(e.detail) ? e.detail : 'nota'
      const id = criarItem(tipo, p.x, p.y, tipo === 'forma' ? { forma: 'retangulo' } : {})
      setEditando(id)
    }
    window.addEventListener('keydown', aoTeclar)
    window.addEventListener('keyup', aoSoltarTecla)
    window.addEventListener('paste', aoColar)
    window.addEventListener(EVENTO_CRIAR, aoCriarPorFora)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      window.removeEventListener('keyup', aoSoltarTecla)
      window.removeEventListener('paste', aoColar)
      window.removeEventListener(EVENTO_CRIAR, aoCriarPorFora)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desfazer, refazer, duplicarSelecao, apagarSelecao, alterarSelecao, verTudo, zoomNoCentro, criarItem, centroDaTela, setSelecao, setEditando, itensRef, avisar, adicionarImagens, abrirOuEditar])

  // ---------- altura do editor (ocupa o resto da tela) ----------
  useLayoutEffect(() => {
    function medir() {
      if (!editorRef.current) return
      const topo = editorRef.current.getBoundingClientRect().top + window.scrollY
      const celular = window.matchMedia('(max-width: 860px)').matches
      setAlturaEditor(Math.max(360, window.innerHeight - topo - (celular ? 96 : 24)))
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])

  useEffect(() => {
    const tela = telaRef.current
    if (!tela) return
    const medir = () => setTamTela({ largura: tela.clientWidth, altura: tela.clientHeight })
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(tela)
    return () => obs.disconnect()
  }, [])

  // ---------- barra rápida em cima da seleção ----------
  useLayoutEffect(() => {
    if (selecao.length === 0 || editando || puxandoTela || !telaRef.current) {
      setBarraPos(null)
      return
    }
    const r = telaRef.current.getBoundingClientRect()
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const id of selecao) {
      const el = telaRef.current.querySelector(`[data-item="${id}"]`)
      if (!el) continue
      const q = el.getBoundingClientRect()
      x0 = Math.min(x0, q.left)
      y0 = Math.min(y0, q.top)
      x1 = Math.max(x1, q.right)
      y1 = Math.max(y1, q.bottom)
    }
    if (x0 === Infinity) return setBarraPos(null)
    const centro = (x0 + x1) / 2 - r.left
    const acima = y0 - r.top - 56
    setBarraPos({ centro, topo: acima >= 8 ? acima : Math.min(y1 - r.top + 16, r.height - 56) })
  }, [selecao, itens, vista, editando, puxandoTela, alturaEditor])

  // Mantém a barra rápida inteira dentro da tela e longe da barra de ferramentas
  useLayoutEffect(() => {
    const barra = barraRef.current
    if (!barra || !barraPos || !telaRef.current) return
    const largura = barra.offsetWidth
    const telaLargura = telaRef.current.clientWidth
    const esquerdaMin = (telaRef.current.querySelector('.ferramentas-mural')?.offsetWidth ?? 0) + 20
    const centro = Math.min(Math.max(barraPos.centro, esquerdaMin + largura / 2), telaLargura - 8 - largura / 2)
    barra.style.left = `${Math.max(centro, largura / 2 + 4)}px`
  }, [barraPos, selecao])

  // ---------- ir para um ponto / elemento ----------
  const irPara = useCallback(
    (wx, wy, zoom = vistaRef.current.zoom) => {
      const tela = telaRef.current
      mudarVista({ x: tela.clientWidth / 2 - wx * zoom, y: tela.clientHeight / 2 - wy * zoom, zoom })
    },
    [mudarVista]
  )

  const irParaItem = useCallback(
    (id) => {
      const q = retangulo(id)
      if (!q) return
      const z = Math.max(vistaRef.current.zoom, 0.8)
      irPara(q.x + q.largura / 2, q.y + q.altura / 2, Math.min(z, 1.5))
      setSelecao([id])
    },
    [retangulo, irPara, setSelecao]
  )

  // ---------- busca ----------
  const normalizar = (t) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const textoDoItem = (i) =>
    i.tipo === 'missao' ? missoes.porId[i.missao_id]?.titulo : i.tipo === 'imagem' ? i.dados.legenda : i.tipo === 'seta' ? i.dados.rotulo : i.tipo === 'moldura' ? i.dados.titulo : i.dados.texto
  const resultadosBusca = useMemo(() => {
    const termo = normalizar(busca?.termo).trim()
    if (!termo) return []
    return Object.values(itens)
      .filter((i) => normalizar(textoDoItem(i)).includes(termo))
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((i) => i.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca?.termo, itens, missoes.porId])

  function passoBusca(delta) {
    if (resultadosBusca.length === 0) return
    const indice = ((busca?.indice ?? -1) + delta + resultadosBusca.length) % resultadosBusca.length
    setBusca((b) => ({ ...b, indice }))
    irParaItem(resultadosBusca[indice])
  }

  // ---------- exportar ----------
  async function exportar() {
    if (Object.keys(itensRef.current).length === 0) return avisar('O mural está vazio.', 'erro')
    setExportando(true)
    setSelecao([])
    setEditando(null)
    setHover(null)
    hoverRef.current = null
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
    try {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (const id of Object.keys(itensRef.current)) {
        const q = retangulo(id)
        x0 = Math.min(x0, q.x)
        y0 = Math.min(y0, q.y)
        x1 = Math.max(x1, q.x + q.largura)
        y1 = Math.max(y1, q.y + q.altura)
      }
      // títulos de moldura ficam acima da moldura
      y0 -= 48
      const nome = `${(mural?.titulo ?? 'Mural').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Mural'}.png`
      const tam = await exportarMuralPng(mundoRef.current, { x: x0, y: y0, largura: x1 - x0, altura: y1 - y0 }, nome)
      avisar(`Imagem exportada (${tam.largura} × ${tam.altura} px).`)
    } catch (e) {
      avisar(`Não consegui exportar: ${e.message ?? e}`, 'erro')
    } finally {
      setExportando(false)
    }
  }

  // ---------- desenho ----------
  // Mede a altura real de textos e imagens (crescem com o conteúdo) para as setas encaixarem
  useLayoutEffect(() => {
    const tela = telaRef.current
    if (!tela) return
    let mudou = false
    const novas = { ...alturasRef.current }
    for (const el of tela.querySelectorAll('.el-texto[data-item], .el-imagem[data-item], .el-missao[data-item]')) {
      const h = el.offsetHeight
      if (Math.abs((novas[el.dataset.item] ?? -10) - h) > 1) {
        novas[el.dataset.item] = h
        mudou = true
      }
    }
    if (mudou) {
      alturasRef.current = novas
      setAlturasEstado(novas)
    }
  })

  const ordenados = useMemo(() => Object.values(itens).filter((i) => i.tipo !== 'seta').sort((a, b) => a.z - b.z), [itens])
  // Ordem estável (a de criação) para as setas não trocarem de camada ao recarregar
  const setas = useMemo(() => Object.values(itens).filter((i) => i.tipo === 'seta').sort((a, b) => a.z - b.z || a.id.localeCompare(b.id)), [itens])
  const geometrias = useMemo(() => Object.fromEntries(setas.map((s) => [s.id, geometriaDe(s, itens, alturas)])), [setas, itens, alturas, geometriaDe])
  const selecionados = useMemo(() => selecao.map((id) => itens[id]).filter(Boolean), [selecao, itens])
  const todosNotas = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'nota')
  const todosTextos = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'texto')
  const todasFormas = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'forma')
  const todosComFonte = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'nota' || i.tipo === 'forma')
  const todasImagens = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'imagem')
  const todasSetas = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'seta')
  const todasMolduras = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'moldura')
  const todasMissoes = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'missao')
  const todosDesenhos = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'desenho')
  const podeVirarMissao = selecionados.length === 1 && ['nota', 'texto', 'forma'].includes(selecionados[0].tipo) && !!selecionados[0].dados.texto?.trim()
  const podeEmoldurar = selecionados.length > 1 && selecionados.some((i) => i.tipo !== 'seta' && i.tipo !== 'moldura')
  const mostraPontos = (ferramenta === 'selecionar' || ferramenta === 'seta') && !editando
  const unico = selecao.length === 1
  const conjuntoSelecao = useMemo(() => new Set(selecao), [selecao])
  const statusTexto = m.status.tipo === 'erro' ? `${STATUS.erro}: ${m.status.mensagem}` : STATUS[m.status.tipo]

  async function salvarNome(e) {
    e.preventDefault()
    const titulo = new FormData(e.target).get('titulo')?.toString().trim()
    setRenomeando(false)
    if (!titulo || titulo === mural?.titulo) return
    try {
      await m.alterarMural({ titulo })
    } catch (erro) {
      avisar(erro.message, 'erro')
    }
  }

  const cursor = espaco || puxandoTela ? (puxandoTela ? 'grabbing' : 'grab') : ferramenta !== 'selecionar' ? 'crosshair' : 'default'

  return (
    <div className="mural-editor" ref={editorRef} style={{ height: alturaEditor }}>
      <div className="mural-barra">
        <button type="button" className="mural-voltar" onClick={aoVoltar} aria-label="Voltar para a lista de murais">
          ‹ <span className="so-pc-inline">Murais</span>
        </button>
        {renomeando ? (
          <form onSubmit={salvarNome} className="mural-renomear">
            <input name="titulo" defaultValue={mural?.titulo ?? ''} maxLength={120} autoFocus onBlur={(e) => e.target.form.requestSubmit()} aria-label="Nome do mural" />
          </form>
        ) : (
          <button type="button" className="mural-nome" title="Renomear" onClick={() => setRenomeando(true)}>
            {mural?.titulo ?? 'Carregando…'}
          </button>
        )}
        {mural && (
          <select
            className="mural-contexto"
            aria-label="Contexto do mural"
            value={mural.contexto ?? ''}
            onChange={async (e) => {
              try {
                await m.alterarMural({ contexto: e.target.value || null })
              } catch (erro) {
                avisar(erro.message, 'erro')
              }
            }}
          >
            <option value="">SEM CONTEXTO</option>
            {CONTEXTOS.map((c) => (
              <option key={c} value={c}>
                {c.toUpperCase()}
              </option>
            ))}
          </select>
        )}
        <div className="mural-acoes">
          <button type="button" className="mural-acao" onClick={() => setBusca((b) => (b ? null : { termo: '', indice: -1 }))} title="Buscar no mural (Ctrl+F)" aria-pressed={!!busca}>
            Buscar
          </button>
          <button type="button" className="mural-acao" onClick={exportar} disabled={exportando} title="Baixar o mural inteiro como imagem PNG">
            {exportando ? 'Exportando…' : 'Exportar PNG'}
          </button>
          <button type="button" className="mural-acao mural-acao-pc" onClick={() => setAjuda((v) => !v)} title="Atalhos do teclado (?)" aria-label="Atalhos do teclado" aria-pressed={ajuda}>
            ?
          </button>
        </div>
        <span className={`mural-salvo mural-salvo-${m.status.tipo}`} role="status" title={statusTexto}>
          {statusTexto}
        </span>
      </div>

      <div
        ref={telaRef}
        className={`tela-mural ${espaco ? 'tela-espaco' : ''} ${ferramenta === 'caneta' ? 'tela-caneta' : ''}`}
        style={{
          cursor,
          backgroundSize: `${GRADE * vista.zoom}px ${GRADE * vista.zoom}px`,
          backgroundPosition: `${vista.x}px ${vista.y}px`,
          backgroundImage: vista.zoom < 0.35 ? 'none' : undefined
        }}
        onPointerDown={aoPressionar}
        onPointerMove={aoMover}
        onPointerUp={(e) => aoSoltar(e)}
        onPointerCancel={(e) => aoSoltar(e, true)}
        onLostPointerCapture={(e) => aoSoltar(e, true)}
        onPointerLeave={() => {
          hoverRef.current = null
          setHover(null)
        }}
        onContextMenu={(e) => e.target.closest('textarea') || e.preventDefault()}
        onDragOver={(e) => {
          if ([...e.dataTransfer.types].some((t) => t === 'Files' || t === TIPO_ARRASTE_MISSAO)) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
          }
        }}
        onDrop={(e) => {
          const idMissao = e.dataTransfer.getData(TIPO_ARRASTE_MISSAO)
          if (idMissao) {
            e.preventDefault()
            adicionarMissao(idMissao, paraMundo(e.clientX, e.clientY))
            return
          }
          if (!e.dataTransfer.files?.length) return
          e.preventDefault()
          adicionarImagens(e.dataTransfer.files, paraMundo(e.clientX, e.clientY))
        }}
        aria-label="Mural"
      >
        <div ref={mundoRef} className="mundo-mural" style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.zoom})`, '--inv': 1 / vista.zoom }}>
          {ordenados.map((item) => (
            <ElementoMural
              key={item.id}
              item={item}
              selecionado={conjuntoSelecao.has(item.id)}
              comAlcas={unico && conjuntoSelecao.has(item.id)}
              comPontos={mostraPontos && item.tipo !== 'moldura' && (hover === item.id || (unico && conjuntoSelecao.has(item.id)))}
              alvoLigacao={ligacao?.alvo === item.id}
              editando={editando === item.id}
              aoConfirmarTexto={aoConfirmarTexto}
              missao={item.tipo === 'missao' ? missoes.porId[item.missao_id] : undefined}
              missoesCarregando={missoes.carregando}
            />
          ))}
          {traco && traco.length > 0 && (() => {
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
            for (const [x, y] of traco) {
              x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
            }
            const f = caneta.espessura + 20
            return (
              <svg className="traco-andamento" style={{ left: x0 - f, top: y0 - f, width: x1 - x0 + f * 2, height: y1 - y0 + f * 2 }} viewBox={`${x0 - f} ${y0 - f} ${x1 - x0 + f * 2} ${y1 - y0 + f * 2}`} aria-hidden="true">
                <path d={caminhoSuave(traco)} stroke={corDaForma(caneta.cor).cor} strokeWidth={caneta.espessura} />
              </svg>
            )
          })()}
          <CamadaSetas
            setas={setas}
            geometrias={geometrias}
            selecao={conjuntoSelecao}
            unica={unico}
            editando={editando}
            temporaria={ligacao?.d ?? null}
            aoConfirmarTexto={aoConfirmarTexto}
          />
        </div>

        {!m.carregando && ordenados.length === 0 && (
          <p className="mural-vazio">
            Mural vazio. Aperte <b>N</b> e clique para criar uma nota, toque duas vezes na tela ou cole uma imagem (<b>Ctrl+V</b>).
          </p>
        )}

        {caixa && (
          <div
            className="caixa-selecao"
            style={{
              left: Math.min(caixa.x0, caixa.x1) - telaRef.current.getBoundingClientRect().left,
              top: Math.min(caixa.y0, caixa.y1) - telaRef.current.getBoundingClientRect().top,
              width: Math.abs(caixa.x1 - caixa.x0),
              height: Math.abs(caixa.y1 - caixa.y0)
            }}
          />
        )}

        {barraPos && (
          <div ref={barraRef} className="barra-rapida" data-controle style={{ left: barraPos.centro, top: barraPos.topo }} role="toolbar" aria-label="Opções da seleção">
            {todosNotas &&
              CORES_NOTA.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  className={`cor ${selecionados.every((i) => i.dados.cor === c.valor) ? 'cor-atual' : ''}`}
                  style={{ background: c.fundo }}
                  title={c.nome}
                  aria-label={`Cor ${c.nome}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, cor: c.valor } }))}
                />
              ))}
            {todosComFonte && (
              <span className="barra-fontes" role="group" aria-label="Tamanho da letra">
                <span className="barra-fontes-rotulo" aria-hidden="true">Aa</span>
                {TAMANHOS_FONTE.map((t) => (
                  <button
                    key={t.valor}
                    type="button"
                    className={`tamanho ${selecionados.every((i) => (i.dados.fonte ?? 'm') === t.valor) ? 'tamanho-atual' : ''}`}
                    title={t.rotulo}
                    aria-label={t.rotulo}
                    onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, fonte: t.valor } }))}
                  >
                    {t.nome}
                  </button>
                ))}
              </span>
            )}
            {todosTextos &&
              TAMANHOS_TEXTO.map((t) => (
                <button
                  key={t.valor}
                  type="button"
                  className={`tamanho ${selecionados.every((i) => (i.dados.tamanho ?? 'm') === t.valor) ? 'tamanho-atual' : ''}`}
                  title={t.rotulo}
                  aria-label={`Tamanho ${t.rotulo}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, tamanho: t.valor } }))}
                >
                  {t.nome}
                </button>
              ))}
            {todasFormas &&
              CORES_FORMA.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  className={`cor cor-borda ${selecionados.every((i) => (i.dados.cor ?? 'ouro') === c.valor) ? 'cor-atual' : ''}`}
                  style={{ '--cor-forma': c.cor }}
                  title={c.nome}
                  aria-label={`Cor ${c.nome}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, cor: c.valor } }))}
                />
              ))}
            {todasFormas && <span className="sep" />}
            {todasFormas &&
              FORMAS.map((f) => (
                <button
                  key={f.valor}
                  type="button"
                  className={`tamanho ${selecionados.every((i) => i.dados.forma === f.valor) ? 'tamanho-atual' : ''}`}
                  title={f.nome}
                  aria-label={`Forma ${f.nome}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, forma: f.valor } }))}
                >
                  <MiniForma forma={f.valor} />
                </button>
              ))}
            {todasFormas && (
              <button
                type="button"
                className={selecionados.every((i) => i.dados.preenchida) ? 'tamanho-atual' : ''}
                title="Fundo colorido"
                aria-pressed={selecionados.every((i) => i.dados.preenchida)}
                onClick={() => {
                  const todas = selecionados.every((i) => i.dados.preenchida)
                  alterarSelecao((i) => ({ ...i, dados: { ...i.dados, preenchida: !todas } }))
                }}
              >
                Fundo
              </button>
            )}
            {todosDesenhos && (
              <>
                {CORES_FORMA.map((c) => (
                  <button
                    key={c.valor}
                    type="button"
                    className={`cor cor-linha ${selecionados.every((i) => (i.dados.cor ?? 'ouro') === c.valor) ? 'cor-atual' : ''}`}
                    style={{ '--cor-forma': c.cor }}
                    title={c.nome}
                    aria-label={`Cor ${c.nome}`}
                    onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, cor: c.valor } }))}
                  />
                ))}
                <span className="sep" />
                {ESPESSURAS.map((t) => (
                  <button
                    key={t.valor}
                    type="button"
                    className={selecionados.every((i) => (i.dados.espessura ?? 4) === t.valor) ? 'tamanho-atual' : ''}
                    title={`Traço ${t.nome.toLowerCase()}`}
                    aria-label={`Traço ${t.nome.toLowerCase()}`}
                    onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, espessura: t.valor } }))}
                  >
                    {t.nome}
                  </button>
                ))}
                <span className="sep" />
              </>
            )}
            {(todasSetas || todasMolduras) &&
              CORES_FORMA.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  className={`cor cor-linha ${selecionados.every((i) => (i.dados.cor ?? 'ouro') === c.valor) ? 'cor-atual' : ''}`}
                  style={{ '--cor-forma': c.cor }}
                  title={c.nome}
                  aria-label={`Cor ${c.nome}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, cor: c.valor } }))}
                />
              ))}
            {todasSetas && (
              <>
                <span className="sep" />
                {[
                  ['reta', 'Reta', 'Seta reta'],
                  ['cotovelo', '⌐', 'Seta em cotovelo']
                ].map(([valor, rotulo, titulo]) => (
                  <button
                    key={valor}
                    type="button"
                    className={selecionados.every((i) => (i.dados.estilo ?? 'reta') === valor) ? 'tamanho-atual' : ''}
                    title={titulo}
                    aria-label={titulo}
                    onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, estilo: valor, curva: null, desvio: null } }))}
                  >
                    {rotulo}
                  </button>
                ))}
                {selecionados.some((i) => i.dados.curva || i.dados.desvio || i.dados.de?.lado || i.dados.para?.lado) && (
                  <button
                    type="button"
                    title="Volta a linha ao caminho automático (tira curva, desvio e lados presos)"
                    onClick={() =>
                      alterarSelecao((i) => ({
                        ...i,
                        dados: {
                          ...i.dados,
                          curva: null,
                          desvio: null,
                          de: i.dados.de ? { id: i.dados.de.id } : i.dados.de,
                          para: i.dados.para ? { id: i.dados.para.id } : i.dados.para
                        }
                      }))
                    }
                  >
                    Endireitar
                  </button>
                )}
                {PONTAS.map((pt) => (
                  <button
                    key={pt.valor}
                    type="button"
                    className={selecionados.every((i) => (i.dados.ponta ?? 'fim') === pt.valor) ? 'tamanho-atual' : ''}
                    title={pt.nome}
                    aria-label={pt.nome}
                    onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, ponta: pt.valor } }))}
                  >
                    {pt.simbolo}
                  </button>
                ))}
                <button
                  type="button"
                  className={selecionados.every((i) => i.dados.tracejada) ? 'tamanho-atual' : ''}
                  title="Linha tracejada"
                  aria-pressed={selecionados.every((i) => i.dados.tracejada)}
                  onClick={() => {
                    const todas = selecionados.every((i) => i.dados.tracejada)
                    alterarSelecao((i) => ({ ...i, dados: { ...i.dados, tracejada: !todas } }))
                  }}
                >
                  - -
                </button>
              </>
            )}
            {todasMissoes &&
              [
                ['icone', 'Ícone'],
                ['cartao', 'Cartão']
              ].map(([modo, nome]) => (
                <button
                  key={modo}
                  type="button"
                  className={selecionados.every((i) => (i.dados.modo ?? 'icone') === modo) ? 'tamanho-atual' : ''}
                  title={modo === 'icone' ? 'Mostrar só o ícone da missão' : 'Mostrar o cartão completo'}
                  onClick={() =>
                    alterarSelecao((i) => ({ ...i, largura: modo === 'cartao' ? Math.max(LARGURA_CARTAO_MISSAO, i.largura) : i.largura, dados: { ...i.dados, modo } }))
                  }
                >
                  {nome}
                </button>
              ))}
            {podeVirarMissao && (
              <button type="button" className="botao-destaque" onClick={virarMissao} title="Cria uma missão no Quadro com este texto">
                Virar missão
              </button>
            )}
            {podeEmoldurar && (
              <button type="button" onClick={molduraEmVolta} title="Colocar os selecionados dentro de uma moldura">
                Moldura
              </button>
            )}
            {(todosNotas || todosTextos || todasFormas || todasSetas || todasMolduras || todasMissoes) && <span className="sep" />}
            {unico && !todosDesenhos && (
              <button
                type="button"
                onClick={() => abrirOuEditar(selecao[0])}
                title={todasMissoes ? 'Abrir a missão para editar' : todasImagens ? 'Escrever legenda' : todasSetas ? 'Escrever rótulo (ex.: sim, não)' : todasMolduras ? 'Mudar o título' : 'Editar texto (Enter)'}
              >
                {todasMissoes ? 'Abrir missão' : todasImagens ? 'Legenda' : todasSetas ? 'Rótulo' : todasMolduras ? 'Título' : 'Editar'}
              </button>
            )}
            {unico && todasMissoes && missoes.porId[selecionados[0].missao_id] && missoes.porId[selecionados[0].missao_id].status !== 'concluida' && (
              <button
                type="button"
                title="Começar um bloco de foco nesta missão (vem para hoje se precisar)"
                onClick={() => window.dispatchEvent(new CustomEvent(EVENTO_FOCAR, { detail: { missaoId: selecionados[0].missao_id } }))}
              >
                Focar
              </button>
            )}
            {!todasSetas && !todasMolduras && (
              <>
                <button type="button" onClick={() => camada(true)} title="Trazer para frente">
                  Frente
                </button>
                <button type="button" onClick={() => camada(false)} title="Enviar para trás">
                  Trás
                </button>
              </>
            )}
            <button type="button" onClick={duplicarSelecao} title="Duplicar (Ctrl+D)">
              Duplicar
            </button>
            <button type="button" onClick={apagarSelecao} title="Apagar (Delete)" aria-label="Apagar">
              ✕
            </button>
          </div>
        )}

        <div className="ferramentas-mural" data-controle role="toolbar" aria-label="Ferramentas">
          {[
            ['selecionar', 'Selecionar e mover (V)', IconeSelecionar, 'V'],
            ['nota', 'Nota (N)', IconeNota, 'N'],
            ['texto', 'Texto (T)', IconeTexto, 'T'],
            ['forma', 'Forma de fluxograma (R)', IconeForma, 'R'],
            ['seta', 'Seta (L): arraste de um elemento até outro', IconeSeta, 'L'],
            ['moldura', 'Moldura (F)', IconeMoldura, 'F'],
            ['caneta', 'Caneta (P): desenho livre', IconeCaneta, 'P']
          ].map(([valor, titulo, Icone, tecla]) => (
            <button
              key={valor}
              type="button"
              className={`ferramenta ${ferramenta === valor ? 'ferramenta-ativa' : ''}`}
              title={titulo}
              aria-label={titulo}
              aria-pressed={ferramenta === valor}
              onClick={() => setFerramenta(valor)}
            >
              <Icone />
              <span className="tecla">{tecla}</span>
            </button>
          ))}
          <button type="button" className="ferramenta" title="Imagem (ou cole com Ctrl+V)" aria-label="Enviar imagem" onClick={() => escolherArquivos()}>
            <IconeImagem />
          </button>
          <button
            type="button"
            className={`ferramenta ${painelMissoes ? 'ferramenta-ativa' : ''}`}
            title="Missões (M): ligar missões que já existem"
            aria-label="Painel de missões"
            aria-pressed={painelMissoes}
            onClick={() => setPainelMissoes((v) => !v)}
          >
            <IconeMissao />
            <span className="tecla">M</span>
          </button>
          <div className="ferramenta-sep" />
          <button type="button" className="ferramenta" title="Desfazer (Ctrl+Z)" aria-label="Desfazer" disabled={!m.podeDesfazer} onClick={desfazer}>
            ↶
          </button>
          <button type="button" className="ferramenta" title="Refazer (Ctrl+Y)" aria-label="Refazer" disabled={!m.podeRefazer} onClick={refazer}>
            ↷
          </button>
        </div>

        {ferramenta === 'caneta' && (
          <div className="formas-mural caneta-mural" data-controle role="toolbar" aria-label="Cor e espessura da caneta">
            {CORES_FORMA.map((c) => (
              <button
                key={c.valor}
                type="button"
                className={`ferramenta cor-caneta ${caneta.cor === c.valor ? 'ferramenta-ativa' : ''}`}
                style={{ '--cor-forma': c.cor }}
                title={`Caneta ${c.nome.toLowerCase()}`}
                aria-label={`Caneta ${c.nome.toLowerCase()}`}
                aria-pressed={caneta.cor === c.valor}
                onClick={() => setCaneta((cn) => ({ ...cn, cor: c.valor }))}
              />
            ))}
            <div className="ferramenta-sep" />
            {ESPESSURAS.map((t) => (
              <button
                key={t.valor}
                type="button"
                className={`ferramenta ${caneta.espessura === t.valor ? 'ferramenta-ativa' : ''}`}
                title={`Traço ${t.nome.toLowerCase()}`}
                aria-label={`Traço ${t.nome.toLowerCase()}`}
                aria-pressed={caneta.espessura === t.valor}
                onClick={() => setCaneta((cn) => ({ ...cn, espessura: t.valor }))}
              >
                <span className="amostra-traco" style={{ height: t.valor }} />
              </button>
            ))}
          </div>
        )}

        {ferramenta === 'forma' && (
          <div className="formas-mural" data-controle role="toolbar" aria-label="Tipo de forma">
            {FORMAS.map((f) => (
              <button
                key={f.valor}
                type="button"
                className={`ferramenta ${formaAtual === f.valor ? 'ferramenta-ativa' : ''}`}
                title={f.nome}
                aria-label={f.nome}
                aria-pressed={formaAtual === f.valor}
                onClick={() => setFormaAtual(f.valor)}
              >
                <MiniForma forma={f.valor} tamanho={22} />
              </button>
            ))}
          </div>
        )}

        {busca && (
          <div className="busca-mural" data-controle role="search">
            <input
              autoFocus
              type="search"
              value={busca.termo}
              placeholder="Buscar texto, título, rótulo…"
              aria-label="Buscar no mural"
              onChange={(e) => setBusca({ termo: e.target.value, indice: -1 })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  passoBusca(e.shiftKey ? -1 : 1)
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setBusca(null)
                }
                e.stopPropagation()
              }}
            />
            <span className="busca-contagem" aria-live="polite">
              {busca.termo.trim() ? (resultadosBusca.length ? `${busca.indice >= 0 ? busca.indice + 1 : 0} de ${resultadosBusca.length}` : 'nada') : ''}
            </span>
            <button type="button" aria-label="Resultado anterior" onClick={() => passoBusca(-1)} disabled={!resultadosBusca.length}>
              ‹
            </button>
            <button type="button" aria-label="Próximo resultado" onClick={() => passoBusca(1)} disabled={!resultadosBusca.length}>
              ›
            </button>
            <button type="button" aria-label="Fechar busca" onClick={() => setBusca(null)}>
              ✕
            </button>
          </div>
        )}

        {ajuda && (
          <div className="ajuda-mural" data-controle role="dialog" aria-label="Atalhos do Mural">
            <div className="ajuda-topo">
              <strong>ATALHOS</strong>
              <button type="button" aria-label="Fechar atalhos" onClick={() => setAjuda(false)}>
                ✕
              </button>
            </div>
            <dl>
              {[
                ['V', 'Selecionar e mover'],
                ['N', 'Nota'],
                ['T', 'Texto'],
                ['R', 'Forma de fluxograma'],
                ['L', 'Seta'],
                ['F', 'Moldura'],
                ['P', 'Caneta'],
                ['M', 'Painel de missões'],
                ['Dois cliques', 'Editar / nota nova no fundo'],
                ['Shift + clique', 'Selecionar vários'],
                ['Shift + arrastar', 'Caixa de seleção'],
                ['Espaço + arrastar', 'Andar pela tela'],
                ['Ctrl + roda', 'Zoom'],
                ['Ctrl+0', 'Ver tudo'],
                ['Ctrl+F', 'Buscar'],
                ['Ctrl+Z / Ctrl+Y', 'Desfazer / refazer'],
                ['Ctrl+D', 'Duplicar'],
                ['Ctrl+V', 'Colar texto ou imagem'],
                ['Delete', 'Apagar'],
                ['Setas', 'Mover 1 px (Shift: 10)']
              ].map(([tecla, acao]) => (
                <div key={tecla}>
                  <dt>{tecla}</dt>
                  <dd>{acao}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {mostrarMapa && (
          <Minimapa
            retangulos={ordenados.map((i) => ({ id: i.id, tipo: i.tipo, cor: i.dados.cor, ...retDoItem(i, alturas) }))}
            vista={vista}
            tela={tamTela}
            aoIrPara={(wx, wy) => irPara(wx, wy)}
          />
        )}

        {painelMissoes && (
          <PainelMissoes
            lista={missoes.lista}
            noMural={noMural}
            carregando={missoes.carregando}
            aoAdicionar={(id) => {
              adicionarMissao(id)
              // No celular o painel cobre a tela: fecha para mostrar a missão que entrou
              if (telaRef.current && telaRef.current.clientWidth < 600) setPainelMissoes(false)
            }}
            aoFechar={() => setPainelMissoes(false)}
          />
        )}

        {enviandoImagens > 0 && <div className="mural-enviando" role="status">Enviando {enviandoImagens === 1 ? 'imagem' : `${enviandoImagens} imagens`}…</div>}

        <input
          ref={arquivoRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          data-controle
          aria-label="Escolher imagem"
          onChange={(e) => {
            const arquivos = [...e.target.files]
            e.target.value = ''
            adicionarImagens(arquivos, pontoDoArquivo.current)
          }}
        />

        <div className="zoom-mural" data-controle>
          <button type="button" aria-label="Diminuir zoom" onClick={() => zoomNoCentro(0.8)}>
            −
          </button>
          <span aria-live="polite">{Math.round(vista.zoom * 100)}%</span>
          <button type="button" aria-label="Aumentar zoom" onClick={() => zoomNoCentro(1.25)}>
            +
          </button>
          <button type="button" className="ver-tudo" onClick={verTudo} title="Ver tudo (Ctrl+0)">
            Ver tudo
          </button>
          <button
            type="button"
            className="ver-tudo botao-mapa"
            aria-pressed={mostrarMapa}
            title={mostrarMapa ? 'Esconder o minimapa' : 'Mostrar o minimapa'}
            onClick={() =>
              setMostrarMapa((v) => {
                localStorage.setItem('dm-mural-mapa', v ? 'nao' : 'sim')
                return !v
              })
            }
          >
            Mapa
          </button>
        </div>
      </div>

      {/* Fora da tela do mural: a tela segura o ponteiro para arrastar e "roubaria" os cliques da janela */}
      {missaoAberta && missoes.porId[missaoAberta] && (
        <EditarMissao
          missao={missoes.porId[missaoAberta]}
          aoFechar={() => setMissaoAberta(null)}
          aoSalvar={async (id, campos) => {
            const r = await salvarMissaoDoMural(missoes.porId[id], campos)
            if (r === true) {
              missoes.carregar()
              avisar('Missão atualizada.')
            }
            return r
          }}
          aoExcluir={async (id) => {
            try {
              await apagarMissaoDoMural(id)
              mudar((mapa) => {
                const novo = { ...mapa }
                for (const i of Object.values(mapa)) if (i.missao_id === id) novo[i.id] = { ...i, missao_id: null }
                return novo
              })
              missoes.carregar()
              avisar('Missão apagada. O cartão ficou no mural como lembrança.')
              return true
            } catch (e) {
              avisar(e.message, 'erro')
              return false
            }
          }}
        />
      )}

    </div>
  )
}
