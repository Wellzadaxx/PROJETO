import { useEffect, useRef, useState } from 'react'
import { enviarImagemPortfolio, linkImagemPortfolio, normalizarLink, removerImagensPortfolio } from '../lib/contratos.js'
import { comprimirImagem } from '../lib/imagensMural.js'

export const URL_DO_PORTFOLIO = 'https://wellzadaxx.github.io/PORTIFOLIO/'
const MAX_GALERIA = 8

// Título sugerido: conceito nunca usa o nome da empresa (ela não é cliente)
function tituloSugerido(projeto, empresa, ramo) {
  if (projeto.tipo === 'cliente' && projeto.autorizado && empresa) return `Site ${empresa.nome}`
  if (projeto.tipo === 'cliente') return ramo ? `Site para ${ramo.nome.toLowerCase()}` : projeto.nome
  return ramo ? `${ramo.nome} Modelo` : ''
}

// Prévia de como o cartão aparece no portfólio
function Previa({ f, projeto, ramo }) {
  const capa = linkImagemPortfolio(f.capa)
  return (
    <div className="previa-portfolio" aria-label="Prévia no portfólio">
      {capa ? <img src={capa} alt="" /> : <span className="previa-portfolio-sem">Sem capa</span>}
      <div className="previa-portfolio-corpo">
        <span className="previa-portfolio-topo">
          <span className={projeto.tipo === 'cliente' ? 'selo-cliente' : 'selo-conceito'}>{projeto.tipo === 'cliente' ? 'Cliente' : 'Projeto conceito'}</span>
          {ramo && <span>{ramo.nome}</span>}
        </span>
        <strong>{f.titulo || 'Título do projeto'}</strong>
        {projeto.tipo === 'cliente' && projeto.autorizado && f.empresa_nome && <span className="previa-portfolio-empresa">{f.empresa_nome}</span>}
        <span className="previa-portfolio-texto">{f.descricao || 'A descrição aparece aqui.'}</span>
      </div>
    </div>
  )
}

export default function PublicarPortfolio({ projeto, item, empresa, ramo, acoes, tentar, avisar, aoFechar }) {
  const dialogo = useRef(null)
  const ja = !!item
  const cliente = projeto.tipo === 'cliente'
  const autorizado = cliente && projeto.autorizado
  const [f, setF] = useState(() => ({
    titulo: item?.titulo ?? tituloSugerido(projeto, empresa, ramo),
    descricao: item?.descricao ?? '',
    tecnologias: (item?.tecnologias ?? ['HTML', 'CSS', 'JavaScript']).join(', '),
    link: item?.link ?? projeto.link_no_ar ?? projeto.link_demo ?? '',
    capa: item?.capa ?? null,
    imagens: item?.imagens ?? [],
    empresa_nome: item?.empresa_nome ?? (autorizado ? empresa?.nome ?? '' : ''),
    depoimento: item?.depoimento ?? (autorizado ? projeto.depoimento ?? '' : ''),
    depoimento_autor: item?.depoimento_autor ?? (autorizado ? projeto.depoimento_autor ?? '' : '')
  }))
  const [enviando, setEnviando] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const enviadas = useRef([])
  const salvou = useRef(false)
  const mudar = (campo) => (e) => setF((x) => ({ ...x, [campo]: e.target.value }))
  const link = f.link.trim() ? normalizarLink(f.link) : null
  const linkOk = !f.link.trim() || (link && link.startsWith('https://'))
  const pronto = f.titulo.trim() && f.descricao.trim() && linkOk && !enviando

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  const fechar = () => {
    if (!salvou.current) removerImagensPortfolio(enviadas.current)
    aoFechar()
  }

  async function enviar(arquivos, campo) {
    const lista = [...arquivos]
    for (const arq of campo === 'capa' ? lista.slice(0, 1) : lista.slice(0, MAX_GALERIA - f.imagens.length)) {
      setEnviando((n) => n + 1)
      try {
        const { blob } = await comprimirImagem(arq)
        const caminho = await enviarImagemPortfolio(blob)
        enviadas.current.push(caminho)
        setF((x) => (campo === 'capa' ? { ...x, capa: caminho } : { ...x, imagens: [...x.imagens, caminho] }))
      } catch (e) {
        avisar(e.message, 'erro')
      } finally {
        setEnviando((n) => n - 1)
      }
    }
  }

  async function publicar(e) {
    e.preventDefault()
    if (!pronto) return
    setSalvando(true)
    const linha = {
      ...(item ? { id: item.id } : {}),
      projeto_id: projeto.id,
      titulo: f.titulo.trim(),
      ramo: ramo?.nome ?? null,
      descricao: f.descricao.trim(),
      tecnologias: f.tecnologias.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10),
      link,
      capa: f.capa,
      imagens: f.imagens,
      empresa_nome: autorizado ? f.empresa_nome.trim() || null : null,
      depoimento: autorizado ? f.depoimento.trim() || null : null,
      depoimento_autor: autorizado ? f.depoimento_autor.trim() || null : null,
      publicado: true
    }
    const ok = await tentar(() => acoes.publicarNoPortfolio(linha), ja ? 'Portfólio atualizado.' : 'Publicado no portfólio!')
    setSalvando(false)
    if (!ok) return
    salvou.current = true
    // imagens trocadas ou tiradas saem do armazenamento público
    const usadas = new Set([f.capa, ...f.imagens])
    removerImagensPortfolio([item?.capa, ...(item?.imagens ?? []), ...enviadas.current].filter((c) => c && !usadas.has(c)))
    aoFechar()
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura dialogo-empresa" onClose={fechar} aria-labelledby="publicar-titulo">
      <form onSubmit={publicar} className="dialogo-form">
        <h2 id="publicar-titulo" className="dialogo-titulo">
          {ja ? 'Projeto no portfólio' : 'Publicar no portfólio'}
        </h2>
        {ja && (
          <p className={`msg ${item.publicado ? 'msg-ok' : 'msg-aviso'}`} role="status">
            {item.publicado ? 'Publicado: aparece em ' : 'Fora do ar: não aparece em '}
            <a href={`${URL_DO_PORTFOLIO}#site-${item.id}`} target="_blank" rel="noreferrer">
              seu portfólio
            </a>
            .
          </p>
        )}
        {!cliente && empresa && (
          <p className="msg msg-aviso" role="note">
            {empresa.nome} não é cliente. No portfólio, use um nome fictício e imagens sem a marca dela.
          </p>
        )}
        {cliente && !projeto.autorizado && (
          <p className="msg msg-aviso" role="note">
            A autorização do cliente não está marcada no projeto: o nome da empresa e o depoimento não aparecem no portfólio.
          </p>
        )}

        <label className="campo">
          <span className="rotulo">TÍTULO NO PORTFÓLIO *</span>
          <input value={f.titulo} onChange={mudar('titulo')} maxLength={120} required />
        </label>
        <label className="campo">
          <span className="rotulo">DESCRIÇÃO *</span>
          <textarea rows={3} value={f.descricao} onChange={mudar('descricao')} maxLength={1200} required placeholder="O que o site resolve para o negócio: cardápio online, pedidos pelo WhatsApp, agenda…" />
        </label>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">LINK PARA VER O SITE</span>
            <input value={f.link} onChange={mudar('link')} inputMode="url" maxLength={2000} aria-invalid={!linkOk} />
          </label>
          <label className="campo">
            <span className="rotulo">TECNOLOGIAS</span>
            <input value={f.tecnologias} onChange={mudar('tecnologias')} maxLength={300} placeholder="Separe por vírgula" />
          </label>
        </div>
        {!linkOk && (
          <p className="msg msg-erro" role="alert">
            O link precisa começar com https:// (sites no GitHub Pages já são assim).
          </p>
        )}
        {autorizado && (
          <fieldset className="campo projeto-cliente">
            <legend className="rotulo">CLIENTE (AUTORIZADO)</legend>
            <label className="campo">
              <span className="rotulo">NOME DA EMPRESA</span>
              <input value={f.empresa_nome} onChange={mudar('empresa_nome')} maxLength={120} />
            </label>
            <label className="campo">
              <span className="rotulo">DEPOIMENTO NO PORTFÓLIO</span>
              <textarea rows={2} value={f.depoimento} onChange={mudar('depoimento')} maxLength={2000} />
            </label>
            <label className="campo">
              <span className="rotulo">QUEM DISSE (PORTFÓLIO)</span>
              <input value={f.depoimento_autor} onChange={mudar('depoimento_autor')} maxLength={150} />
            </label>
          </fieldset>
        )}

        <div className="campo">
          <span className="rotulo">CAPA</span>
          <span className="texto-fraco">Um print do site, de preferência na proporção de tela de computador.</span>
          <label className="botao botao-contorno botao-pequeno botao-arquivo">
            {f.capa ? 'Trocar capa' : '+ Escolher capa'}
            <input type="file" accept="image/*" className="sr-only" aria-label="Escolher capa" disabled={enviando > 0} onChange={(e) => (enviar(e.target.files, 'capa'), (e.target.value = ''))} />
          </label>
        </div>
        <div className="campo">
          <span className="rotulo">MAIS TELAS (ATÉ {MAX_GALERIA})</span>
          {f.imagens.length > 0 && (
            <ul className="referencia-imagens">
              {f.imagens.map((c) => (
                <li key={c}>
                  <img src={linkImagemPortfolio(c)} alt="" className="referencia-miniatura" />
                  <button type="button" className="botao-link texto-fraco" aria-label="Tirar esta tela" onClick={() => setF((x) => ({ ...x, imagens: x.imagens.filter((y) => y !== c) }))}>
                    tirar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="botao botao-contorno botao-pequeno botao-arquivo">
            {enviando ? `Enviando ${enviando}…` : '+ Adicionar telas'}
            <input type="file" accept="image/*" multiple className="sr-only" aria-label="Adicionar telas" disabled={enviando > 0 || f.imagens.length >= MAX_GALERIA} onChange={(e) => (enviar(e.target.files, 'galeria'), (e.target.value = ''))} />
          </label>
        </div>

        <span className="rotulo">PRÉVIA</span>
        <Previa f={f} projeto={projeto} ramo={ramo} />

        {confirmar && (
          <p className="msg msg-aviso" role="alert">
            Tirar este projeto do portfólio e apagar as imagens publicadas dele?
          </p>
        )}
        <div className="dialogo-botoes">
          <button type="submit" className="botao botao-ouro" disabled={salvando || !pronto}>
            {ja ? (item.publicado ? 'Salvar alterações' : 'Publicar de novo') : 'Publicar'}
          </button>
          <button type="button" className="botao botao-contorno" onClick={fechar}>
            Cancelar
          </button>
          <span className="espaco" />
          {ja && item.publicado && (
            <button
              type="button"
              className="botao botao-contorno"
              onClick={async () => {
                if (await tentar(() => acoes.despublicar(item), 'Saiu do ar no portfólio (continua salvo aqui).')) fechar()
              }}
            >
              Tirar do ar
            </button>
          )}
          {ja &&
            (confirmar ? (
              <button
                type="button"
                className="botao botao-perigo"
                onClick={async () => {
                  if (await tentar(() => acoes.removerDoPortfolio(item), 'Removido do portfólio.')) {
                    salvou.current = true
                    removerImagensPortfolio(enviadas.current)
                    aoFechar()
                  }
                }}
              >
                Sim, remover
              </button>
            ) : (
              <button type="button" className="botao botao-contorno" onClick={() => setConfirmar(true)}>
                Remover
              </button>
            ))}
        </div>
      </form>
    </dialog>
  )
}
