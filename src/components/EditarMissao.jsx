import { useEffect, useRef, useState } from 'react'
import ListaSubtarefas from './ListaSubtarefas.jsx'
import { useGruposUsados, useNomesPedidoPor } from '../lib/pedidoPor.js'
import { SelectContexto, SelectRank } from './SelectPixel.jsx'
import { isoParaCampoDataHora, juntarDataHora } from '../lib/tempo.js'

// Janela para editar ou excluir uma missão.
export default function EditarMissao({ missao, aoFechar, aoSalvar, aoExcluir, aoConcluir }) {
  const dialogo = useRef(null)
  const [titulo, setTitulo] = useState(missao.titulo)
  const [rank, setRank] = useState(missao.rank)
  const [contexto, setContexto] = useState(missao.contexto ?? '')
  const [emergencia, setEmergencia] = useState(missao.emergencia)
  const [importante, setImportante] = useState(missao.importante)
  const [urgente, setUrgente] = useState(missao.urgente)
  const [estimativa, setEstimativa] = useState(missao.estimativa_min ?? '')
  const [data, setData] = useState(missao.data_planejada ?? '')
  const [hora, setHora] = useState(missao.hora_planejada ? missao.hora_planejada.slice(0, 5) : '')
  const [prazo, setPrazo] = useState(missao.prazo ?? '')
  const [notas, setNotas] = useState(missao.notas ?? '')
  const [pedidoPor, setPedidoPor] = useState(missao.pedido_por ?? '')
  const nomes = useNomesPedidoPor()
  const [grupo, setGrupo] = useState(missao.grupo ?? '')
  const grupos = useGruposUsados()
  const [avisoPassos, setAvisoPassos] = useState('')
  const [lembrarEm, setLembrarEm] = useState(isoParaCampoDataHora(missao.lembrar_em))
  // Se o lembrete era "no horário da missão" (ou não existia), ele acompanha o dia e a hora
  const [lembreteSegueHora, setLembreteSegueHora] = useState(
    () => !missao.lembrar_em || isoParaCampoDataHora(missao.lembrar_em) === juntarDataHora(missao.data_planejada, missao.hora_planejada)
  )

  function mudarDiaOuHora(novoDia, novaHora) {
    setData(novoDia)
    setHora(novaHora)
    if (lembreteSegueHora) setLembrarEm(juntarDataHora(novoDia, novaHora))
  }
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  async function salvar(e) {
    e.preventDefault()
    if (!titulo.trim()) return
    setSalvando(true)
    setErro('')
    const resultado = await aoSalvar(missao.id, {
      titulo: titulo.trim(),
      rank,
      contexto: contexto || null,
      emergencia,
      importante,
      urgente,
      estimativa_min: estimativa ? Number(estimativa) : null,
      data_planejada: data || null,
      hora_planejada: data && hora ? hora : null,
      prazo: prazo || null,
      notas: notas.trim() || null,
      pedido_por: pedidoPor.trim().slice(0, 60) || null,
      grupo: grupo.trim().slice(0, 40) || null,
      lembrar_em: lembrarEm ? new Date(lembrarEm).toISOString() : null
    })
    setSalvando(false)
    if (typeof resultado === 'string') setErro(resultado)
    else if (resultado !== false) aoFechar()
  }

  async function excluir() {
    if (!confirmarExclusao) {
      setConfirmarExclusao(true)
      return
    }
    const ok = await aoExcluir(missao.id)
    if (ok !== false) aoFechar()
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura" onClose={aoFechar} aria-labelledby="editar-titulo">
      <form onSubmit={salvar} className="dialogo-form">
        <h2 id="editar-titulo" className="dialogo-titulo">Editar missão</h2>
        <label className="campo">
          <span className="rotulo">TÍTULO</span>
          <input type="text" required maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">RANK</span>
            <SelectRank value={rank} onChange={setRank} />
          </label>
          <label className="campo">
            <span className="rotulo">CONTEXTO</span>
            <SelectContexto value={contexto} onChange={setContexto} />
          </label>
          <label className="campo">
            <span className="rotulo">ESTIMATIVA (MIN)</span>
            <input type="number" min="1" max="1440" inputMode="numeric" value={estimativa} onChange={(e) => setEstimativa(e.target.value)} />
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">DIA</span>
            <span className="campo-com-botao">
              <input type="date" required={!!missao.recorrencia_id} value={data} onChange={(e) => mudarDiaOuHora(e.target.value, e.target.value ? hora : '')} />
              {data && !missao.recorrencia_id && (
                <button type="button" className="botao botao-contorno" title="Tira o dia e guarda no Quadro" onClick={() => mudarDiaOuHora('', '')}>
                  Quadro
                </button>
              )}
            </span>
          </label>
          <label className="campo">
            <span className="rotulo">HORA</span>
            <input type="time" value={hora} disabled={!data} onChange={(e) => mudarDiaOuHora(data, e.target.value)} />
          </label>
          <label className="campo">
            <span className="rotulo">PRAZO</span>
            <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          </label>
        </div>
        {!data && <p className="texto-suave agendar-nota">Sem dia: a missão fica guardada no Quadro.</p>}
        <div className="grupo-toggles">
          <label className="toggle toggle-ouro">
            <input type="checkbox" className="check-pixel" checked={importante} onChange={(e) => setImportante(e.target.checked)} />
            IMPORTANTE
          </label>
          <label className="toggle toggle-azul">
            <input type="checkbox" className="check-pixel" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} />
            URGENTE
          </label>
          <label className="toggle toggle-emergencia">
            <input
              type="checkbox"
              className="check-pixel"
              checked={emergencia}
              onChange={(e) => {
                setEmergencia(e.target.checked)
                if (e.target.checked) {
                  setImportante(true)
                  setUrgente(true)
                }
              }}
            />
            EMERGÊNCIA
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">GRUPO (OPCIONAL)</span>
            <input type="text" maxLength={40} list="grupos-editar" value={grupo} placeholder="Ex.: Atendimento, Gestão, Folha de pedido" onChange={(e) => setGrupo(e.target.value)} />
            <datalist id="grupos-editar">
              {grupos.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <label className="campo">
            <span className="rotulo">PEDIDO POR (OPCIONAL)</span>
            <input type="text" maxLength={60} list="nomes-pedido-por" value={pedidoPor} placeholder="Quem pediu? Ex.: Carlos" onChange={(e) => setPedidoPor(e.target.value)} />
            <datalist id="nomes-pedido-por">
              {nomes.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
        </div>
        <label className="campo">
          <span className="rotulo">LEMBRAR EM (OPCIONAL)</span>
          <span className="campo-com-botao">
            <input
              type="datetime-local"
              value={lembrarEm}
              onChange={(e) => {
                setLembrarEm(e.target.value)
                setLembreteSegueHora(false)
              }}
            />
            {lembrarEm && (
              <button
                type="button"
                className="botao botao-contorno"
                onClick={() => {
                  setLembrarEm('')
                  setLembreteSegueHora(false)
                }}
              >
                Tirar
              </button>
            )}
          </span>
        </label>
        <label className="campo">
          <span className="rotulo">NOTAS</span>
          <textarea rows={3} maxLength={2000} value={notas} onChange={(e) => setNotas(e.target.value)} />
        </label>
        <ListaSubtarefas
          missao={missao}
          avisar={(t, tipo) => (tipo === 'erro' ? setErro(t) : setAvisoPassos(t))}
          aoConcluir={
            aoConcluir &&
            ((m) => {
              dialogo.current.close()
              aoConcluir(m)
            })
          }
        />
        {avisoPassos && <p className="msg" role="status">{avisoPassos}</p>}
        {erro && <p className="msg msg-erro" role="alert">{erro}</p>}
        <div className="dialogo-botoes">
          <button type="button" className="botao botao-perigo" onClick={excluir}>
            {confirmarExclusao ? 'Confirmar exclusão' : 'Excluir'}
          </button>
          <span className="espaco" />
          <button type="button" className="botao botao-contorno" onClick={() => dialogo.current.close()}>
            Cancelar
          </button>
          <button type="submit" className="botao botao-ouro" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
