import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { hojeISO, nomeDoDiaFrase } from '../lib/tempo.js'
import { SelectContexto, SelectPixel, SelectRank } from './SelectPixel.jsx'
import SeletorEstimativa from './SeletorEstimativa.jsx'
import { useGruposUsados, useNomesPedidoPor } from '../lib/pedidoPor.js'

// Organiza a Caixa de entrada um item por vez: define rank, contexto e prioridade,
// e escolhe o destino (Hoje, um dia, Quadro, passo de outra missão, ou apagar).
export default function OrganizarCaixa({ itens, inicialId, caixa, conferirDia, avisar, aoMudarHoje, aoFechar }) {
  const dialogo = useRef(null)
  const [atualId, setAtualId] = useState(inicialId ?? itens[0]?.id)
  const item = itens.find((i) => i.id === atualId) ?? itens[0]
  const posicao = item ? itens.indexOf(item) + 1 : 0

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  // A caixa esvaziou: fecha
  useEffect(() => {
    if (itens.length === 0) {
      avisar('Caixa de entrada vazia. Tudo organizado!')
      dialogo.current?.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens.length])

  // Vai para o próximo item (o atual sai da lista ou fica para depois); no fim, volta ao começo
  const proximo = () => {
    const resto = itens.filter((i) => i.id !== item.id)
    setAtualId(resto.length ? resto[(posicao - 1) % resto.length].id : null)
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura dialogo-caixa" onClose={aoFechar} aria-labelledby="titulo-organizar">
      {item && (
        <ItemDaCaixa
          key={item.id}
          item={item}
          posicao={posicao}
          total={itens.length}
          caixa={caixa}
          conferirDia={conferirDia}
          avisar={avisar}
          aoMudarHoje={aoMudarHoje}
          proximo={proximo}
          fechar={() => dialogo.current.close()}
        />
      )}
    </dialog>
  )
}

// Um item por vez: o estado do formulário nasce com o item (key = id), sem sobras do anterior
function ItemDaCaixa({ item, posicao, total, caixa, conferirDia, avisar, aoMudarHoje, proximo, fechar }) {
  const nomes = useNomesPedidoPor()
  const grupos = useGruposUsados()
  const [campos, setCampos] = useState(() => ({
    titulo: item.titulo,
    rank: item.rank ?? 'C',
    contexto: item.contexto ?? '',
    importante: item.importante ?? true,
    urgente: item.urgente ?? false,
    pedido_por: item.pedido_por ?? '',
    grupo: item.grupo ?? '',
    estimativa_min: item.estimativa_min ?? ''
  }))
  const [modo, setModo] = useState(null) // 'dia' | 'passo' | 'apagar'
  const [data, setData] = useState(item.dia_sugerido && item.dia_sugerido > hojeISO() ? item.dia_sugerido : '')
  const [hora, setHora] = useState('')
  const [missoes, setMissoes] = useState(null)
  const [missaoAlvo, setMissaoAlvo] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const mudar = (k, v) => setCampos((c) => ({ ...c, [k]: v }))

  const basicos = () => ({
    titulo: campos.titulo.trim().slice(0, 200) || item.titulo,
    rank: campos.rank,
    contexto: campos.contexto || null,
    importante: campos.importante,
    urgente: campos.urgente,
    pedido_por: campos.pedido_por.trim().slice(0, 60) || null,
    grupo: campos.grupo.trim().slice(0, 40) || null,
    estimativa_min: Number(campos.estimativa_min) > 0 ? Number(campos.estimativa_min) : null
  })

  async function rodar(fn, mensagem) {
    setSalvando(true)
    setErro('')
    try {
      await fn()
      avisar(mensagem)
      proximo()
    } catch (e) {
      setErro(e.message)
    } finally {
      setSalvando(false)
    }
  }

  async function paraDia(dia) {
    const problema = await conferirDia(dia, campos.rank)
    if (problema) return setErro(problema)
    rodar(
      () => caixa.organizar(item.id, { ...basicos(), data_planejada: dia, hora_planejada: dia && hora ? hora : null, ordem: 999 }),
      dia === hojeISO() ? `"${basicos().titulo}" foi para Hoje.` : `"${basicos().titulo}" agendada para ${nomeDoDiaFrase(dia).toLowerCase()}.`
    ).then(() => dia === hojeISO() && aoMudarHoje?.())
  }

  async function abrirPasso() {
    setModo('passo')
    if (missoes) return
    const { data: lista, error } = await supabase
      .from('missoes')
      .select('id, titulo, data_planejada')
      .eq('na_caixa', false)
      .neq('status', 'concluida')
      .order('data_planejada', { ascending: true, nullsFirst: false })
      .limit(300)
    if (error) return setErro(navigator.onLine ? error.message : 'Sem internet: para virar passo, conecte-se primeiro.')
    setMissoes(lista)
  }

  const sugerido = item.dia_sugerido === hojeISO() ? 'hoje' : item.dia_sugerido > hojeISO() ? nomeDoDiaFrase(item.dia_sugerido).toLowerCase() : null

  return (
      <div className="dialogo-form">
        <h2 id="titulo-organizar" className="dialogo-titulo">
          Organizar caixa <span className="contador">{posicao} de {total}</span>
        </h2>
        <label className="campo">
          <span className="rotulo">O QUE É</span>
          <input type="text" maxLength={200} value={campos.titulo} onChange={(e) => mudar('titulo', e.target.value)} />
        </label>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">RANK</span>
            <SelectRank value={campos.rank} onChange={(v) => mudar('rank', v)} />
          </label>
          <label className="campo">
            <span className="rotulo">CONTEXTO</span>
            <SelectContexto value={campos.contexto} onChange={(v) => mudar('contexto', v)} />
          </label>
          <label className="campo">
            <span className="rotulo">PEDIDO POR</span>
            <input type="text" maxLength={60} list="nomes-pedido-caixa" value={campos.pedido_por} onChange={(e) => mudar('pedido_por', e.target.value)} />
            <datalist id="nomes-pedido-caixa">
              {nomes.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <label className="campo">
            <span className="rotulo">GRUPO</span>
            <input type="text" maxLength={40} list="grupos-caixa" value={campos.grupo} placeholder="Opcional" onChange={(e) => mudar('grupo', e.target.value)} />
            <datalist id="grupos-caixa">
              {grupos.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
        </div>
        <SeletorEstimativa valor={campos.estimativa_min} aoMudar={(v) => mudar('estimativa_min', v)} rank={campos.rank} />
        <div className="grupo-toggles">
          <label className="toggle toggle-ouro">
            <input type="checkbox" className="check-pixel" checked={campos.importante} onChange={(e) => mudar('importante', e.target.checked)} />
            IMPORTANTE
          </label>
          <label className="toggle toggle-azul">
            <input type="checkbox" className="check-pixel" checked={campos.urgente} onChange={(e) => mudar('urgente', e.target.checked)} />
            URGENTE
          </label>
        </div>
        {sugerido && <p className="texto-suave">Sugerido na hora de anotar: <strong>{sugerido}</strong>.</p>}

        <span className="rotulo">PARA ONDE VAI?</span>
        <div className="caixa-destinos">
          <button type="button" className={`botao ${sugerido === 'hoje' ? 'botao-ouro' : 'botao-contorno'}`} disabled={salvando} onClick={() => paraDia(hojeISO())}>
            Hoje
          </button>
          <button type="button" className={`botao ${modo === 'dia' || (sugerido && sugerido !== 'hoje') ? 'botao-ouro' : 'botao-contorno'}`} disabled={salvando} onClick={() => setModo(modo === 'dia' ? null : 'dia')}>
            Escolher dia
          </button>
          <button type="button" className="botao botao-contorno" disabled={salvando} onClick={() => rodar(() => caixa.organizar(item.id, basicos()), `"${basicos().titulo}" guardada no Quadro.`)}>
            Quadro
          </button>
          <button type="button" className={`botao ${modo === 'passo' ? 'botao-ouro' : 'botao-contorno'}`} disabled={salvando} onClick={() => (modo === 'passo' ? setModo(null) : abrirPasso())}>
            Virar passo de…
          </button>
          <button
            type="button"
            className="botao botao-perigo"
            disabled={salvando}
            onClick={() => (modo === 'apagar' ? rodar(() => caixa.apagar(item.id), 'Item apagado da caixa.') : setModo('apagar'))}
          >
            {modo === 'apagar' ? 'Confirmar' : 'Apagar'}
          </button>
        </div>

        {modo === 'dia' && (
          <div className="linha-campos caixa-escolha">
            <label className="campo">
              <span className="rotulo">DIA</span>
              <input type="date" min={hojeISO()} value={data} onChange={(e) => setData(e.target.value)} />
            </label>
            <label className="campo">
              <span className="rotulo">HORA (OPCIONAL)</span>
              <input type="time" value={hora} disabled={!data} onChange={(e) => setHora(e.target.value)} />
            </label>
            <button type="button" className="botao botao-ouro" disabled={!data || salvando} onClick={() => paraDia(data)}>
              Agendar
            </button>
          </div>
        )}

        {modo === 'passo' && (
          <div className="linha-campos caixa-escolha">
            <label className="campo campo-largo">
              <span className="rotulo">VIRA PASSO DA MISSÃO</span>
              <SelectPixel value={missaoAlvo} onChange={setMissaoAlvo} aria-label="Missão que recebe o passo">
                <option value="">{missoes ? 'Escolha a missão…' : 'Carregando…'}</option>
                {(missoes ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.titulo}
                    {m.data_planejada ? ` (${m.data_planejada === hojeISO() ? 'hoje' : nomeDoDiaFrase(m.data_planejada).toLowerCase()})` : ' (Quadro)'}
                  </option>
                ))}
              </SelectPixel>
            </label>
            <button
              type="button"
              className="botao botao-ouro"
              disabled={!missaoAlvo || salvando}
              onClick={() => rodar(() => caixa.virarPasso(item.id, missaoAlvo), 'Virou passo da missão.')}
            >
              Virar passo
            </button>
          </div>
        )}

        {erro && <p className="msg msg-erro" role="alert">{erro}</p>}
        <div className="dialogo-botoes">
          <span className="espaco" />
          <button type="button" className="botao botao-contorno" onClick={fechar}>
            Fechar
          </button>
          {total > 1 && (
            <button type="button" className="botao botao-contorno" onClick={proximo} disabled={salvando} title="Deixa este para depois">
              Pular
            </button>
          )}
        </div>
      </div>
  )
}
