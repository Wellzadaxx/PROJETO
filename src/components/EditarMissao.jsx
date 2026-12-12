import { useEffect, useRef, useState } from 'react'
import { SelectContexto, SelectRank } from './SelectPixel.jsx'
import { isoParaCampoDataHora } from '../lib/tempo.js'

// Janela para editar ou excluir uma missão.
export default function EditarMissao({ missao, aoFechar, aoSalvar, aoExcluir }) {
  const dialogo = useRef(null)
  const [titulo, setTitulo] = useState(missao.titulo)
  const [rank, setRank] = useState(missao.rank)
  const [contexto, setContexto] = useState(missao.contexto ?? '')
  const [emergencia, setEmergencia] = useState(missao.emergencia)
  const [importante, setImportante] = useState(missao.importante)
  const [urgente, setUrgente] = useState(missao.urgente)
  const [estimativa, setEstimativa] = useState(missao.estimativa_min ?? '')
  const [data, setData] = useState(missao.data_planejada)
  const [notas, setNotas] = useState(missao.notas ?? '')
  const [lembrarEm, setLembrarEm] = useState(isoParaCampoDataHora(missao.lembrar_em))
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
      data_planejada: data,
      notas: notas.trim() || null,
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
          <label className="campo">
            <span className="rotulo">DIA</span>
            <input type="date" required value={data} onChange={(e) => setData(e.target.value)} />
          </label>
        </div>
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
        <label className="campo">
          <span className="rotulo">LEMBRAR EM (OPCIONAL)</span>
          <span className="campo-com-botao">
            <input type="datetime-local" value={lembrarEm} onChange={(e) => setLembrarEm(e.target.value)} />
            {lembrarEm && (
              <button type="button" className="botao botao-contorno" onClick={() => setLembrarEm('')}>
                Tirar
              </button>
            )}
          </span>
        </label>
        <label className="campo">
          <span className="rotulo">NOTAS</span>
          <textarea rows={3} maxLength={2000} value={notas} onChange={(e) => setNotas(e.target.value)} />
        </label>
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
