import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import {
  CANAIS,
  CORES_RAMO,
  ETAPAS,
  ORIGENS,
  RESULTADOS,
  acharRepetidas,
  agruparPorRamo,
  contarPorEtapa,
  corDoRamo,
  diasSemResposta,
  etapaVizinha,
  filtrarEmpresas,
  linkInstagram,
  linkSite,
  linkWhatsApp,
  nomeCanal,
  nomeEtapa,
  nomeResultado,
  ordenarRamos,
  registrarRetorno,
  ultimosContatos,
  useContratos
} from '../lib/contratos.js'
import { SelectPixel } from './SelectPixel.jsx'
import Referencias, { CHAVE_COMPARTILHADO, CartaoReferencia, DialogoReferencia } from './Referencias.jsx'
import Projetos, { CartaoProjeto, DialogoFechou, DialogoProjeto } from './Projetos.jsx'
import PublicarPortfolio from './PublicarPortfolio.jsx'
import { conceitoParaConverter } from '../lib/contratosRegras.js'
import { dataHoraCurta, hojeISO, isoParaCampoDataHora, nomeDoDia, somarDias } from '../lib/tempo.js'

const CLASSE_ETAPA = { a_contatar: '', contatado: 'etapa-azul', respondeu: 'etapa-verde', proposta: 'etapa-ouro', fechado: 'etapa-fechado', perdido: 'etapa-perdido' }

function EtiquetaEtapa({ etapa }) {
  return <span className={`etiqueta etiqueta-etapa ${CLASSE_ETAPA[etapa] ?? ''}`}>{nomeEtapa(etapa)}</span>
}

// "há 3 dias", "hoje", "ontem"
function haQuanto(iso) {
  const dias = Math.round((new Date(hojeISO()) - new Date(hojeISO(new Date(iso)))) / 86400000)
  if (dias <= 0) return 'hoje'
  if (dias === 1) return 'ontem'
  return `há ${dias} dias`
}

export default function Contratos({ parte = 'empresas', avisar, aoAbrirMural }) {
  const { ramos, empresas, registros, referencias, projetos, portfolio, carregando, erro, acoes: acoesBase } = useContratos()
  const [publicando, setPublicando] = useState(null) // id do projeto sendo publicado no portfólio
  const [projeto, setProjeto] = useState(null) // projeto aberto (ou dados iniciais de um novo)
  const [fechou, setFechou] = useState(null) // empresa que acabou de ir para "Fechado"
  // Mudar a etapa para "Fechado" (na ficha, no funil ou pelo histórico) oferece transformar o conceito em cliente
  const acoes = useMemo(() => {
    const aoFechar = (id, antes, depois) => {
      if (depois === 'fechado' && antes !== 'fechado') setFechou(id)
    }
    return {
      ...acoesBase,
      async mudarEtapa(id, etapa) {
        const antes = empresas.find((e) => e.id === id)?.etapa
        await acoesBase.mudarEtapa(id, etapa)
        aoFechar(id, antes, etapa)
      },
      async salvarEmpresa(empresa) {
        const antes = empresa.id ? empresas.find((e) => e.id === empresa.id)?.etapa : null
        const r = await acoesBase.salvarEmpresa(empresa)
        aoFechar(r.id, antes, empresa.etapa)
        return r
      },
      async registrarContato(empresa, dados) {
        const nova = await acoesBase.registrarContato(empresa, dados)
        aoFechar(empresa.id, empresa.etapa, nova)
        return nova
      }
    }
  }, [acoesBase, empresas])
  const [referencia, setReferencia] = useState(null) // referência aberta (ou dados iniciais de uma nova)

  // Link que chegou pelo "Compartilhar" do celular: abre a nova referência já preenchida
  useEffect(() => {
    if (parte !== 'referencias') return
    try {
      const guardado = JSON.parse(sessionStorage.getItem(CHAVE_COMPARTILHADO) || 'null')
      sessionStorage.removeItem(CHAVE_COMPARTILHADO)
      if (guardado?.url) setReferencia({ url: guardado.url, titulo: guardado.titulo ?? '', notas: guardado.notas ?? '' })
    } catch {
      // nada guardado
    }
  }, [parte])
  const [busca, setBusca] = useState('')
  const buscaAdiada = useDeferredValue(busca)
  const [etapa, setEtapa] = useState('')
  const [arquivadas, setArquivadas] = useState(false)
  const [ficha, setFicha] = useState(null) // { id } de uma empresa ou { nova: true, ramo_id }
  const [editandoRamo, setEditandoRamo] = useState(null) // ramo ou { novo: true }
  const [soSemResposta, setSoSemResposta] = useState(false)

  const ultimos = useMemo(() => ultimosContatos(registros), [registros])
  const contagem = useMemo(() => contarPorEtapa(empresas), [empresas])
  const hoje = hojeISO()
  const semResposta = useMemo(() => Object.fromEntries(empresas.map((e) => [e.id, diasSemResposta(e, ultimos[e.id], hoje)]).filter(([, d]) => d != null)), [empresas, ultimos, hoje])
  const quantasSemResposta = Object.keys(semResposta).length
  const visiveis = useMemo(
    () => filtrarEmpresas(empresas, { busca: buscaAdiada, etapa, arquivadas }).filter((e) => !soSemResposta || semResposta[e.id] != null),
    [empresas, buscaAdiada, etapa, arquivadas, soSemResposta, semResposta]
  )
  const grupos = useMemo(() => agruparPorRamo(visiveis, ramos), [visiveis, ramos])
  const filtrando = !!(buscaAdiada.trim() || etapa || arquivadas || soSemResposta)
  const totalAtivas = empresas.filter((e) => !e.arquivada).length
  const totalArquivadas = empresas.length - totalAtivas
  const empresaAberta = ficha?.id ? empresas.find((e) => e.id === ficha.id) : null

  async function tentar(fn, ok) {
    try {
      const r = await fn()
      if (ok) avisar(typeof ok === 'function' ? ok(r) : ok)
      return r ?? true
    } catch (e) {
      avisar(/^(Limite de|Já existe|Dê um nome)/.test(e.message ?? '') ? e.message : `Algo deu errado: ${e.message}`, 'erro')
      return false
    }
  }

  return (
    <div className="contratos">
      {erro && !empresas.length && (
        <p className="msg msg-erro" role="alert">
          Não consegui carregar os contratos: {erro}
        </p>
      )}

      {parte !== 'referencias' && parte !== 'projetos' && (
      <div className="contratos-barra">
        <input type="search" className="campo-busca contratos-busca" placeholder="Buscar empresa, contato, telefone…" aria-label="Buscar empresa" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="contratos-botoes">
          <button type="button" className="botao botao-ouro" onClick={() => setFicha({ nova: true, ramo_id: null })}>
            + Nova empresa
          </button>
          <button type="button" className="botao botao-contorno" onClick={() => setEditandoRamo({ novo: true })}>
            + Adicionar ramo
          </button>
        </div>
      </div>
      )}

      {parte === 'empresas' && quantasSemResposta > 0 && (
        <div className="msg msg-aviso aviso-sem-resposta" role="status">
          <span>
            {quantasSemResposta === 1 ? '1 empresa está' : `${quantasSemResposta} empresas estão`} sem resposta há mais de {7} dias.
          </span>
          <button type="button" className="botao botao-contorno botao-pequeno" aria-pressed={soSemResposta} onClick={() => setSoSemResposta(!soSemResposta)}>
            {soSemResposta ? 'Mostrar todas' : 'Ver quais'}
          </button>
        </div>
      )}

      {parte === 'projetos' ? (
        <Projetos projetos={projetos} portfolio={portfolio} empresas={empresas} ramos={ramos} aoNovo={(d) => setProjeto(d)} aoAbrir={(p) => setProjeto(p)} />
      ) : parte === 'referencias' ? (
        <Referencias referencias={referencias} ramos={ramos} empresas={empresas} aoNova={(dados) => setReferencia(dados)} aoEditar={(r) => setReferencia(r)} />
      ) : parte === 'funil' ? (
        <Funil empresas={visiveis.filter((e) => !e.arquivada)} ramos={ramos} semResposta={semResposta} acoes={acoes} tentar={tentar} aoAbrir={(id) => setFicha({ id })} />
      ) : (
      <>
      <div className="filtro-linha" role="group" aria-label="Filtrar por etapa">
        <button type="button" className={`filtro ${etapa === '' ? 'filtro-ativo' : ''}`} aria-pressed={etapa === ''} onClick={() => setEtapa('')}>
          Todas · {totalAtivas}
        </button>
        {ETAPAS.map((e) => (
          <button key={e.valor} type="button" className={`filtro ${etapa === e.valor ? 'filtro-ativo' : ''}`} aria-pressed={etapa === e.valor} onClick={() => setEtapa(etapa === e.valor ? '' : e.valor)}>
            {e.nome} · {contagem[e.valor] ?? 0}
          </button>
        ))}
        {totalArquivadas > 0 && (
          <button type="button" className={`filtro ${arquivadas ? 'filtro-ativo' : ''}`} aria-pressed={arquivadas} onClick={() => setArquivadas(!arquivadas)}>
            Arquivadas · {totalArquivadas}
          </button>
        )}
      </div>

      {carregando && !empresas.length ? (
        <p className="texto-suave">Carregando…</p>
      ) : !empresas.length && !ramos.length ? (
        <section className="painel contratos-vazio">
          <h2 className="painel-titulo">COMECE PELOS RAMOS</h2>
          <p>Crie um ramo para cada tipo de negócio que você vai abordar (ex.: Doceria, Pet shop, Oficina). As empresas ficam agrupadas por ramo.</p>
          <div className="dialogo-botoes">
            <button type="button" className="botao botao-ouro" onClick={() => setEditandoRamo({ novo: true })}>
              + Adicionar ramo
            </button>
            <button type="button" className="botao botao-contorno" onClick={() => setFicha({ nova: true, ramo_id: null })}>
              + Nova empresa sem ramo
            </button>
          </div>
        </section>
      ) : (
        <div className="contratos-grupos">
          {grupos.map(({ ramo, empresas: lista }) => {
            if (!ramo && !lista.length) return null
            if (ramo && filtrando && !lista.length) return null
            const nome = ramo?.nome ?? 'Sem ramo'
            const idTitulo = `ramo-${ramo?.id ?? 'sem'}`
            return (
              <section key={ramo?.id ?? 'sem-ramo'} className="painel contratos-ramo" aria-labelledby={idTitulo} style={{ '--cor-ramo': ramo ? corDoRamo(ramo.cor) : 'var(--borda-forte)' }}>
                <div className="contratos-ramo-topo">
                  <h2 id={idTitulo} className="painel-titulo contratos-ramo-titulo">
                    <span className="ramo-marca" aria-hidden="true" />
                    {nome} <span className="texto-fraco">· {lista.length}</span>
                  </h2>
                  {ramo && (
                    <div className="contratos-ramo-acoes">
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setFicha({ nova: true, ramo_id: ramo.id })} aria-label={`Nova empresa em ${nome}`}>
                        + Empresa
                      </button>
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditandoRamo(ramo)} aria-label={`Editar ramo ${nome}`}>
                        Editar
                      </button>
                    </div>
                  )}
                </div>
                {lista.length ? (
                  <ul className="contratos-lista">
                    {lista.map((e) => {
                      const ultimo = ultimos[e.id]
                      const atrasado = e.proximo_retorno && e.proximo_retorno <= hojeISO() && !['fechado', 'perdido'].includes(e.etapa)
                      return (
                        <li key={e.id}>
                          <button type="button" className="empresa-item" onClick={() => setFicha({ id: e.id })}>
                            <span className="empresa-item-principal">
                              <span className="empresa-nome">{e.nome}</span>
                              <span className="texto-fraco empresa-detalhe">{[e.contato_nome, e.whatsapp].filter(Boolean).join(' · ') || 'Sem contato anotado'}</span>
                            </span>
                            <span className="empresa-item-lado">
                              <EtiquetaEtapa etapa={e.etapa} />
                              {semResposta[e.id] != null ? (
                                <span className="etiqueta etiqueta-brasa">Sem resposta há {semResposta[e.id]} dias</span>
                              ) : e.proximo_retorno && !['fechado', 'perdido'].includes(e.etapa) ? (
                                <span className={`etiqueta ${atrasado ? 'etiqueta-brasa' : 'etiqueta-prazo'}`}>Retorno: {nomeDoDia(e.proximo_retorno)}</span>
                              ) : ultimo ? (
                                <span className="texto-fraco empresa-ultimo">
                                  {nomeCanal(ultimo.canal)} {haQuanto(ultimo.quando)}
                                </span>
                              ) : null}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="texto-fraco contratos-ramo-vazio">Nenhuma empresa neste ramo ainda.</p>
                )}
              </section>
            )
          })}
          {filtrando && !visiveis.length && <p className="texto-suave">Nenhuma empresa encontrada com esse filtro.</p>}
        </div>
      )}
      </>
      )}

      {ficha && (ficha.nova || empresaAberta) && (
        <FichaEmpresa
          key={ficha.id ?? 'nova'}
          empresa={empresaAberta}
          ramoInicial={ficha.ramo_id ?? null}
          ramos={ramos}
          empresas={empresas}
          registros={registros}
          referencias={referencias}
          aoReferencia={(r) => setReferencia(r)}
          projetos={projetos}
          aoProjeto={(p) => setProjeto(p)}
          acoes={acoes}
          tentar={tentar}
          aoAbrir={(id) => setFicha({ id })}
          aoFechar={() => setFicha(null)}
        />
      )}
      {projeto && (
        <DialogoProjeto
          key={projeto.id ?? 'novo'}
          inicial={projetos.find((p) => p.id === projeto.id) ?? projeto}
          item={projeto.id ? portfolio.find((x) => x.projeto_id === projeto.id) : null}
          aoPublicar={(id) => {
            setProjeto(null)
            setPublicando(id)
          }}
          empresas={empresas}
          ramos={ramos}
          acoes={acoes}
          tentar={tentar}
          aoAbrirMural={(id) => aoAbrirMural?.(id)}
          aoFechar={() => setProjeto(null)}
        />
      )}
      {publicando && projetos.some((p) => p.id === publicando) && (() => {
        const pr = projetos.find((p) => p.id === publicando)
        return (
          <PublicarPortfolio
            projeto={pr}
            item={portfolio.find((x) => x.projeto_id === pr.id)}
            empresa={empresas.find((e) => e.id === pr.empresa_id)}
            ramo={ramos.find((r) => r.id === pr.ramo_id)}
            acoes={acoes}
            tentar={tentar}
            avisar={avisar}
            aoFechar={() => setPublicando(null)}
          />
        )
      })()}
      {fechou && !projeto && empresas.some((e) => e.id === fechou) && (
        <DialogoFechou
          empresa={empresas.find((e) => e.id === fechou)}
          conceito={conceitoParaConverter(projetos, fechou)}
          acoes={acoes}
          tentar={tentar}
          aoNovoCliente={() => {
            const e = empresas.find((x) => x.id === fechou)
            setFechou(null)
            setProjeto({ tipo: 'cliente', empresa_id: e.id, ramo_id: e.ramo_id, status: 'construcao' })
          }}
          aoFechar={() => setFechou(null)}
        />
      )}
      {referencia && (
        <DialogoReferencia key={referencia.id ?? 'nova'} inicial={referencia} ramos={ramos} empresas={empresas} acoes={acoes} tentar={tentar} avisar={avisar} aoFechar={() => setReferencia(null)} />
      )}
      {editandoRamo && <DialogoRamo ramo={editandoRamo.novo ? null : editandoRamo} ramos={ramos} empresas={empresas} acoes={acoes} tentar={tentar} aoFechar={() => setEditandoRamo(null)} />}
    </div>
  )
}

// ---------- Ramo: criar, renomear, trocar a cor, mudar a posição, apagar ----------
function DialogoRamo({ ramo, ramos, empresas, acoes, tentar, aoFechar }) {
  const dialogo = useRef(null)
  const [nome, setNome] = useState(ramo?.nome ?? '')
  const [cor, setCor] = useState(ramo?.cor ?? CORES_RAMO[ramos.length % CORES_RAMO.length].valor)
  const [confirmar, setConfirmar] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const quantas = ramo ? empresas.filter((e) => e.ramo_id === ramo.id).length : 0
  const lista = ordenarRamos(ramos)
  const posicao = ramo ? lista.findIndex((r) => r.id === ramo.id) : -1

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    const ok = await tentar(() => acoes.salvarRamo({ id: ramo?.id, nome, cor }), ramo ? 'Ramo atualizado.' : `Ramo "${nome.trim()}" criado.`)
    setSalvando(false)
    if (ok) aoFechar()
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura" onClose={aoFechar} aria-labelledby="ramo-titulo">
      <form onSubmit={salvar} className="dialogo-form">
        <h2 id="ramo-titulo" className="dialogo-titulo">
          {ramo ? 'Editar ramo' : 'Novo ramo'}
        </h2>
        <label className="campo">
          <span className="rotulo">NOME DO RAMO</span>
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} placeholder="Ex.: Doceria, Pet shop, Oficina" autoFocus required />
        </label>
        <div className="campo">
          <span className="rotulo">COR</span>
          <div className="cores-ramo" role="radiogroup" aria-label="Cor do ramo">
            {CORES_RAMO.map((c) => (
              <button key={c.valor} type="button" role="radio" aria-checked={cor === c.valor} aria-label={c.nome} title={c.nome} className={`cor-ramo ${cor === c.valor ? 'cor-ramo-atual' : ''}`} style={{ background: c.cor }} onClick={() => setCor(c.valor)} />
            ))}
          </div>
        </div>
        {ramo && lista.length > 1 && (
          <div className="campo">
            <span className="rotulo">POSIÇÃO NA LISTA</span>
            <div className="dialogo-botoes">
              <button type="button" className="botao botao-contorno botao-pequeno" disabled={posicao <= 0} onClick={() => tentar(() => acoes.moverRamo(ramo.id, -1))}>
                ↑ Subir
              </button>
              <button type="button" className="botao botao-contorno botao-pequeno" disabled={posicao >= lista.length - 1} onClick={() => tentar(() => acoes.moverRamo(ramo.id, 1))}>
                ↓ Descer
              </button>
              <span className="texto-fraco">
                {posicao + 1} de {lista.length}
              </span>
            </div>
          </div>
        )}
        {confirmar && (
          <p className="msg msg-aviso" role="alert">
            Apagar o ramo "{ramo.nome}"? {quantas ? `As ${quantas} empresas dele continuam salvas, em "Sem ramo".` : 'Ele não tem empresas.'}
          </p>
        )}
        <div className="dialogo-botoes">
          <button type="submit" className="botao botao-ouro" disabled={salvando || !nome.trim()}>
            Salvar
          </button>
          <button type="button" className="botao botao-contorno" onClick={aoFechar}>
            Cancelar
          </button>
          <span className="espaco" />
          {ramo &&
            (confirmar ? (
              <button
                type="button"
                className="botao botao-perigo"
                onClick={async () => {
                  if (await tentar(() => acoes.apagarRamo(ramo.id), 'Ramo apagado.')) aoFechar()
                }}
              >
                Sim, apagar ramo
              </button>
            ) : (
              <button type="button" className="botao botao-contorno" onClick={() => setConfirmar(true)}>
                Apagar ramo
              </button>
            ))}
        </div>
      </form>
    </dialog>
  )
}

// ---------- Ficha da empresa ----------
const VAZIA = { nome: '', ramo_id: '', contato_nome: '', whatsapp: '', instagram: '', email: '', site_atual: '', endereco: '', origem: '', etapa: 'a_contatar', proximo_retorno: '', notas: '' }
const NOVO_RAMO = '__novo__'

function FichaEmpresa({ empresa, ramoInicial, ramos, empresas, registros, referencias, aoReferencia, projetos, aoProjeto, acoes, tentar, aoAbrir, aoFechar }) {
  const dialogo = useRef(null)
  const [f, setF] = useState(() => {
    const base = { ...VAZIA, ramo_id: ramoInicial ?? '' }
    if (!empresa) return base
    return Object.fromEntries(Object.keys(VAZIA).map((k) => [k, empresa[k] ?? '']))
  })
  const [novoRamo, setNovoRamo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const mudar = (campo) => (e) => setF((x) => ({ ...x, [campo]: e?.target ? e.target.value : e }))
  const repetidas = useMemo(() => (f.nome.trim() || f.whatsapp.trim() ? acharRepetidas(empresas, { id: empresa?.id, nome: f.nome, whatsapp: f.whatsapp }) : []), [empresas, empresa?.id, f.nome, f.whatsapp])
  const historico = useMemo(() => (empresa ? registros.filter((r) => r.empresa_id === empresa.id).sort((a, b) => (a.quando < b.quando ? 1 : -1)) : []), [registros, empresa])
  const wa = linkWhatsApp(f.whatsapp)
  const ig = linkInstagram(f.instagram)
  const site = linkSite(f.site_atual)

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])
  // Registrar um contato pode avançar a etapa: o campo acompanha
  const etapaSalva = empresa?.etapa
  useEffect(() => {
    if (etapaSalva) setF((x) => ({ ...x, etapa: etapaSalva }))
  }, [etapaSalva])

  async function salvar(e) {
    e.preventDefault()
    if (!f.nome.trim()) return
    setSalvando(true)
    let ramo_id = f.ramo_id || null
    if (ramo_id === NOVO_RAMO) {
      const criado = await tentar(() => acoes.salvarRamo({ nome: novoRamo }))
      if (!criado) {
        setSalvando(false)
        return
      }
      ramo_id = criado.id
    }
    const salvo = await tentar(() => acoes.salvarEmpresa({ ...(empresa ? { id: empresa.id } : {}), ...f, ramo_id, origem: f.origem || null, proximo_retorno: f.proximo_retorno || null }), empresa ? 'Ficha salva.' : `"${f.nome.trim()}" adicionada.`)
    setSalvando(false)
    if (!salvo) return
    if (empresa) aoFechar()
    else aoAbrir(salvo.id) // continua na ficha, já com o histórico para registrar o primeiro contato
  }

  const titulo = empresa ? empresa.nome : 'Nova empresa'
  return (
    <dialog ref={dialogo} className="dialogo moldura dialogo-empresa" onClose={aoFechar} aria-labelledby="empresa-titulo">
      <form onSubmit={salvar} className="dialogo-form">
        <h2 id="empresa-titulo" className="dialogo-titulo dialogo-titulo-empresa">
          {titulo}
        </h2>

        {(wa || ig || site) && (
          <div className="dialogo-botoes empresa-atalhos">
            {wa && (
              <a className="botao botao-contorno botao-pequeno" href={wa} target="_blank" rel="noreferrer">
                Abrir WhatsApp
              </a>
            )}
            {ig && (
              <a className="botao botao-contorno botao-pequeno" href={ig} target="_blank" rel="noreferrer">
                Abrir Instagram
              </a>
            )}
            {site && (
              <a className="botao botao-contorno botao-pequeno" href={site} target="_blank" rel="noreferrer">
                Abrir site atual
              </a>
            )}
          </div>
        )}

        <label className="campo">
          <span className="rotulo">NOME DA EMPRESA *</span>
          <input value={f.nome} onChange={mudar('nome')} maxLength={120} required autoFocus={!empresa} />
        </label>
        {repetidas.length > 0 && (
          <div className="msg msg-aviso" role="status">
            {repetidas.length === 1 ? 'Já existe uma empresa parecida:' : 'Já existem empresas parecidas:'}
            <ul className="lista-repetidas">
              {repetidas.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <strong>{r.nome}</strong> · {nomeEtapa(r.etapa)}
                  {r.arquivada ? ' · arquivada' : ''}{' '}
                  <button type="button" className="botao-link" onClick={() => aoAbrir(r.id)}>
                    Abrir
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">RAMO</span>
            <SelectPixel value={f.ramo_id ?? ''} onChange={mudar('ramo_id')} aria-label="Ramo">
              <option value="">Sem ramo</option>
              {ordenarRamos(ramos).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
              <option value={NOVO_RAMO}>+ Novo ramo…</option>
            </SelectPixel>
          </label>
          <label className="campo">
            <span className="rotulo">ETAPA</span>
            <SelectPixel value={f.etapa} onChange={mudar('etapa')} aria-label="Etapa">
              {ETAPAS.map((e) => (
                <option key={e.valor} value={e.valor}>
                  {e.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
        </div>
        {f.ramo_id === NOVO_RAMO && (
          <label className="campo">
            <span className="rotulo">NOME DO NOVO RAMO</span>
            <input value={novoRamo} onChange={(e) => setNovoRamo(e.target.value)} maxLength={60} placeholder="Ex.: Doceria" required />
          </label>
        )}

        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">PESSOA DE CONTATO</span>
            <input value={f.contato_nome} onChange={mudar('contato_nome')} maxLength={120} placeholder="Nome do dono ou responsável" />
          </label>
          <label className="campo">
            <span className="rotulo">WHATSAPP</span>
            <input value={f.whatsapp} onChange={mudar('whatsapp')} maxLength={40} inputMode="tel" placeholder="(11) 90000-0000" />
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">INSTAGRAM</span>
            <input value={f.instagram} onChange={mudar('instagram')} maxLength={120} placeholder="@perfil" />
          </label>
          <label className="campo">
            <span className="rotulo">E-MAIL</span>
            <input value={f.email} onChange={mudar('email')} maxLength={200} type="email" />
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">SITE ATUAL</span>
            <input value={f.site_atual} onChange={mudar('site_atual')} maxLength={500} placeholder="Se já tiver um" />
          </label>
          <label className="campo">
            <span className="rotulo">COMO CHEGOU NELA</span>
            <SelectPixel value={f.origem ?? ''} onChange={mudar('origem')} aria-label="Como chegou nela">
              <option value="">Não anotado</option>
              {ORIGENS.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">ENDEREÇO</span>
            <input value={f.endereco} onChange={mudar('endereco')} maxLength={300} />
          </label>
          <label className="campo">
            <span className="rotulo">PRÓXIMO RETORNO</span>
            <input type="date" value={f.proximo_retorno ?? ''} onChange={mudar('proximo_retorno')} />
          </label>
        </div>
        <label className="campo">
          <span className="rotulo">NOTAS</span>
          <textarea rows={3} value={f.notas} onChange={mudar('notas')} maxLength={5000} placeholder="O que a empresa precisa, ideias para o site, horário bom para falar…" />
        </label>

        {confirmarExclusao && (
          <p className="msg msg-aviso" role="alert">
            Excluir "{empresa.nome}" e todo o histórico dela? Isso não tem volta. Se só quer tirar da lista, use Arquivar.
          </p>
        )}
        <div className="dialogo-botoes">
          <button type="submit" className="botao botao-ouro" disabled={salvando || !f.nome.trim() || (f.ramo_id === NOVO_RAMO && !novoRamo.trim())}>
            {empresa ? 'Salvar' : 'Adicionar'}
          </button>
          <button type="button" className="botao botao-contorno" onClick={aoFechar}>
            {empresa ? 'Fechar' : 'Cancelar'}
          </button>
          <span className="espaco" />
          {empresa && (
            <button
              type="button"
              className="botao botao-contorno"
              onClick={async () => {
                if (await tentar(() => acoes.arquivarEmpresa(empresa.id, !empresa.arquivada), empresa.arquivada ? 'Empresa de volta na lista.' : 'Empresa arquivada.')) aoFechar()
              }}
            >
              {empresa.arquivada ? 'Desarquivar' : 'Arquivar'}
            </button>
          )}
          {empresa &&
            (confirmarExclusao ? (
              <button
                type="button"
                className="botao botao-perigo"
                onClick={async () => {
                  if (await tentar(() => acoes.apagarEmpresa(empresa.id), 'Empresa excluída.')) aoFechar()
                }}
              >
                Sim, excluir
              </button>
            ) : (
              <button type="button" className="botao botao-contorno" onClick={() => setConfirmarExclusao(true)}>
                Excluir
              </button>
            ))}
        </div>
      </form>

      {empresa && <Historico empresa={empresa} historico={historico} acoes={acoes} tentar={tentar} />}
      {empresa && (
        <section className="historico-contatos" aria-labelledby="projetos-empresa-titulo">
          <div className="contratos-ramo-topo">
            <h3 id="projetos-empresa-titulo" className="painel-titulo">
              PROJETOS DESTA EMPRESA
            </h3>
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoProjeto({ tipo: f.etapa === 'fechado' ? 'cliente' : 'conceito', empresa_id: empresa.id, ramo_id: empresa.ramo_id })}>
              + Projeto
            </button>
          </div>
          {projetos.some((p) => p.empresa_id === empresa.id) ? (
            <ul className="referencias-grade referencias-grade-ficha">
              {projetos
                .filter((p) => p.empresa_id === empresa.id)
                .map((p) => (
                  <CartaoProjeto key={p.id} projeto={p} empresa={empresa} ramo={ramos.find((x) => x.id === p.ramo_id)} aoAbrir={aoProjeto} />
                ))}
            </ul>
          ) : (
            <p className="texto-fraco">Nenhum ainda. Crie o site conceito para mostrar a ela.</p>
          )}
        </section>
      )}
      {empresa && (
        <section className="historico-contatos" aria-labelledby="refs-empresa-titulo">
          <div className="contratos-ramo-topo">
            <h3 id="refs-empresa-titulo" className="painel-titulo">
              REFERÊNCIAS PARA ESTA EMPRESA
            </h3>
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoReferencia({ empresa_id: empresa.id, ramo_id: empresa.ramo_id })}>
              + Referência
            </button>
          </div>
          {referencias.some((r) => r.empresa_id === empresa.id) ? (
            <ul className="referencias-grade referencias-grade-ficha">
              {referencias
                .filter((r) => r.empresa_id === empresa.id)
                .map((r) => (
                  <CartaoReferencia key={r.id} refe={r} ramo={ramos.find((x) => x.id === r.ramo_id)} aoEditar={aoReferencia} />
                ))}
            </ul>
          ) : (
            <p className="texto-fraco">Nenhuma ainda. Guarde sites de exemplo que combinam com o que essa empresa precisa.</p>
          )}
        </section>
      )}
    </dialog>
  )
}

// ---------- Histórico de contatos ----------
function Historico({ empresa, historico, acoes, tentar }) {
  const [canal, setCanal] = useState(() => historico[0]?.canal ?? 'whatsapp')
  const [resultado, setResultado] = useState('')
  const [resumo, setResumo] = useState('')
  const [quando, setQuando] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function registrar(e) {
    e.preventDefault()
    setSalvando(true)
    const nova = await tentar(
      () => acoes.registrarContato(empresa, { canal, resultado, resumo, quando: quando ? new Date(quando).toISOString() : undefined }),
      (etapaNova) => (etapaNova ? `Contato registrado. Etapa: ${nomeEtapa(etapaNova)}.` : 'Contato registrado.')
    )
    setSalvando(false)
    if (nova === false) return
    setResumo('')
    setResultado('')
    setQuando('')
  }

  return (
    <section className="historico-contatos" aria-labelledby="historico-titulo">
      <h3 id="historico-titulo" className="painel-titulo">
        HISTÓRICO DE CONTATOS
      </h3>
      <form className="registrar-contato" onSubmit={registrar} aria-label="Registrar contato">
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">CANAL</span>
            <SelectPixel value={canal} onChange={setCanal} aria-label="Canal">
              {CANAIS.map((c) => (
                <option key={c.valor} value={c.valor}>
                  {c.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
          <label className="campo">
            <span className="rotulo">RESULTADO</span>
            <SelectPixel value={resultado} onChange={setResultado} aria-label="Resultado">
              <option value="">Não anotado</option>
              {RESULTADOS.map((r) => (
                <option key={r.valor} value={r.valor}>
                  {r.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
          <label className="campo">
            <span className="rotulo">QUANDO</span>
            <input type="datetime-local" value={quando} max={isoParaCampoDataHora(new Date().toISOString())} onChange={(e) => setQuando(e.target.value)} aria-label="Quando (vazio = agora)" />
          </label>
        </div>
        <label className="campo">
          <span className="rotulo">O QUE FOI CONVERSADO</span>
          <textarea rows={2} value={resumo} onChange={(e) => setResumo(e.target.value)} maxLength={2000} placeholder="Ex.: falei com a dona, pediu para mandar exemplos na sexta" />
        </label>
        <div className="dialogo-botoes">
          <button type="submit" className="botao botao-ouro botao-pequeno" disabled={salvando}>
            Registrar contato
          </button>
          <span className="texto-fraco">Vazio em "quando" = agora.</span>
        </div>
      </form>
      {historico.length ? (
        <ul className="lista-contatos">
          {historico.map((r) => (
            <li key={r.id} className="contato-item">
              <div className="contato-item-topo">
                <span className="etiqueta etiqueta-azul">{nomeCanal(r.canal)}</span>
                {r.resultado && <span className="etiqueta etiqueta-ouro">{nomeResultado(r.resultado)}</span>}
                <span className="texto-fraco">{dataHoraCurta(r.quando)}</span>
                <span className="espaco" />
                <button
                  type="button"
                  className="botao-link texto-fraco"
                  aria-label={`Apagar contato de ${dataHoraCurta(r.quando)}`}
                  onClick={() => {
                    if (window.confirm('Apagar este registro de contato?')) tentar(() => acoes.apagarContato(r.id))
                  }}
                >
                  apagar
                </button>
              </div>
              {r.resumo && <p className="contato-resumo">{r.resumo}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="texto-fraco">Nenhum contato registrado ainda.</p>
      )}
    </section>
  )
}

// ---------- Funil: uma coluna por etapa; arrastar (PC) ou usar as setas (celular) ----------
function Funil({ empresas, ramos, semResposta, acoes, tentar, aoAbrir }) {
  const [sobre, setSobre] = useState(null) // etapa sob o cartão arrastado
  const porEtapa = useMemo(() => {
    const m = Object.fromEntries(ETAPAS.map((e) => [e.valor, []]))
    for (const e of empresas) m[e.etapa]?.push(e)
    for (const l of Object.values(m)) l.sort((a, b) => (a.atualizado_em < b.atualizado_em ? 1 : -1))
    return m
  }, [empresas])
  const ramoDe = (id) => ramos.find((r) => r.id === id)

  const mover = (empresa, etapa) => {
    if (!etapa || etapa === empresa.etapa) return
    tentar(() => acoes.mudarEtapa(empresa.id, etapa), `"${empresa.nome}" agora está em ${nomeEtapa(etapa)}.`)
  }

  return (
    <div className="funil" role="list" aria-label="Funil por etapa">
      {ETAPAS.map((et) => (
        <section
          key={et.valor}
          role="listitem"
          className={`funil-coluna ${sobre === et.valor ? 'funil-coluna-alvo' : ''}`}
          aria-labelledby={`funil-${et.valor}`}
          onDragOver={(ev) => {
            ev.preventDefault()
            ev.dataTransfer.dropEffect = 'move'
            if (sobre !== et.valor) setSobre(et.valor)
          }}
          onDragLeave={(ev) => {
            if (!ev.currentTarget.contains(ev.relatedTarget)) setSobre(null)
          }}
          onDrop={(ev) => {
            ev.preventDefault()
            setSobre(null)
            const empresa = empresas.find((x) => x.id === ev.dataTransfer.getData('text/plain'))
            if (empresa) mover(empresa, et.valor)
          }}
        >
          <h2 id={`funil-${et.valor}`} className={`funil-titulo ${CLASSE_ETAPA[et.valor]}`}>
            {et.nome} <span className="texto-fraco">· {porEtapa[et.valor].length}</span>
          </h2>
          <ul className="funil-cartoes">
            {porEtapa[et.valor].map((e) => {
              const ramo = ramoDe(e.ramo_id)
              const antes = etapaVizinha(e.etapa, -1)
              const depois = etapaVizinha(e.etapa, 1)
              return (
                <li
                  key={e.id}
                  className="funil-cartao"
                  draggable
                  data-empresa={e.nome}
                  onDragStart={(ev) => {
                    ev.dataTransfer.setData('text/plain', e.id)
                    ev.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragEnd={() => setSobre(null)}
                  style={{ '--cor-ramo': ramo ? corDoRamo(ramo.cor) : 'var(--borda-forte)' }}
                >
                  <button type="button" className="funil-cartao-abrir" onClick={() => aoAbrir(e.id)}>
                    <span className="empresa-nome">{e.nome}</span>
                    <span className="texto-fraco funil-ramo">{ramo?.nome ?? 'Sem ramo'}</span>
                    {semResposta[e.id] != null ? (
                      <span className="etiqueta etiqueta-brasa">Sem resposta há {semResposta[e.id]} dias</span>
                    ) : e.proximo_retorno && !['fechado', 'perdido'].includes(e.etapa) ? (
                      <span className={`etiqueta ${e.proximo_retorno <= hojeISO() ? 'etiqueta-brasa' : 'etiqueta-prazo'}`}>Retorno: {nomeDoDia(e.proximo_retorno)}</span>
                    ) : null}
                  </button>
                  <span className="funil-setas">
                    <button type="button" className="botao botao-contorno botao-pequeno" disabled={!antes} aria-label={antes ? `Mover ${e.nome} para ${nomeEtapa(antes)}` : 'Primeira etapa'} onClick={() => mover(e, antes)}>
                      ‹
                    </button>
                    <button type="button" className="botao botao-contorno botao-pequeno" disabled={!depois} aria-label={depois ? `Mover ${e.nome} para ${nomeEtapa(depois)}` : 'Última etapa'} onClick={() => mover(e, depois)}>
                      ›
                    </button>
                  </span>
                </li>
              )
            })}
            {!porEtapa[et.valor].length && <li className="funil-vazio texto-fraco">Nenhuma</li>}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ---------- Retorno feito (abre no Hoje ao concluir "Retornar: …") ----------
export function RetornoFeito({ empresa, avisar, aoFechar }) {
  const dialogo = useRef(null)
  const [canal, setCanal] = useState('whatsapp')
  const [resultado, setResultado] = useState('')
  const [resumo, setResumo] = useState('')
  const [proximo, setProximo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const hoje = hojeISO()
  const atalhos = [
    ['', 'Sem novo retorno'],
    [somarDias(hoje, 2), 'Em 2 dias'],
    [somarDias(hoje, 7), 'Em 1 semana'],
    [somarDias(hoje, 14), 'Em 2 semanas']
  ]

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  async function registrar(e) {
    e.preventDefault()
    setSalvando(true)
    try {
      const nova = await registrarRetorno(empresa, { canal, resultado, resumo, proximo })
      avisar(
        ['Conversa registrada.', nova ? `Etapa: ${nomeEtapa(nova)}.` : '', proximo ? `Próximo retorno: ${nomeDoDia(proximo).toLowerCase()}.` : '']
          .filter(Boolean)
          .join(' ')
      )
      aoFechar()
    } catch (erro) {
      avisar(`Algo deu errado: ${erro.message}`, 'erro')
      setSalvando(false)
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura" onClose={aoFechar} aria-labelledby="retorno-titulo">
      <form onSubmit={registrar} className="dialogo-form">
        <h2 id="retorno-titulo" className="dialogo-titulo">
          Como foi o retorno?
        </h2>
        <p className="texto-suave retorno-empresa">
          {empresa.nome}
          {empresa.contato_nome ? ` · ${empresa.contato_nome}` : ''} · {nomeEtapa(empresa.etapa)}
        </p>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">CANAL</span>
            <SelectPixel value={canal} onChange={setCanal} aria-label="Canal">
              {CANAIS.map((c) => (
                <option key={c.valor} value={c.valor}>
                  {c.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
          <label className="campo">
            <span className="rotulo">RESULTADO</span>
            <SelectPixel value={resultado} onChange={setResultado} aria-label="Resultado">
              <option value="">Não anotado</option>
              {RESULTADOS.map((r) => (
                <option key={r.valor} value={r.valor}>
                  {r.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
        </div>
        <label className="campo">
          <span className="rotulo">O QUE FOI CONVERSADO</span>
          <textarea rows={2} value={resumo} onChange={(e) => setResumo(e.target.value)} maxLength={2000} />
        </label>
        <div className="campo">
          <span className="rotulo">PRÓXIMO RETORNO</span>
          <div className="filtro-linha" role="radiogroup" aria-label="Próximo retorno">
            {atalhos.map(([data, nome]) => (
              <button key={nome} type="button" role="radio" aria-checked={proximo === data} className={`filtro ${proximo === data ? 'filtro-ativo' : ''}`} onClick={() => setProximo(data)}>
                {nome}
              </button>
            ))}
          </div>
          <input type="date" value={proximo} min={hoje} onChange={(e) => setProximo(e.target.value)} aria-label="Outra data de retorno" />
        </div>
        <div className="dialogo-botoes">
          <button type="submit" className="botao botao-ouro" disabled={salvando}>
            Registrar
          </button>
          <button type="button" className="botao botao-contorno" onClick={aoFechar}>
            Pular
          </button>
        </div>
      </form>
    </dialog>
  )
}
