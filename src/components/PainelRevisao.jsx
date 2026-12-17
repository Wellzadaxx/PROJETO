import { useState } from 'react'
import { NOMES_DIA_SEMANA } from '../lib/revisao.js'
import { formatarDuracao, somarDias } from '../lib/tempo.js'
import { SelectPixel } from './SelectPixel.jsx'

const br = (d) => d.split('-').reverse().slice(0, 2).join('/')

// Histórico das revisões e o dia/hora do lembrete
// parte: 'tudo' | 'registro' (sem o lembrete) | 'lembrete' (só o lembrete, para Ajustes)
export default function PainelRevisao({ revisoes, avisar, aoAbrir, parte = 'tudo' }) {
  const [salvando, setSalvando] = useState(false)
  async function mudar(campos) {
    setSalvando(true)
    try {
      await revisoes.salvarPrefs(campos)
      avisar('Lembrete da revisão atualizado.')
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }
  const lembrete = (
      <div className="diario-lembrete">
        <label className="toggle toggle-azul pref-toggle">
          <input type="checkbox" className="check-pixel" checked={revisoes.prefs.revisao_ativo} disabled={salvando} onChange={(e) => mudar({ revisao_ativo: e.target.checked })} />
          Lembrar
        </label>
        <SelectPixel value={String(revisoes.prefs.revisao_dia)} aria-label="Dia da revisão" disabled={salvando || !revisoes.prefs.revisao_ativo} onChange={(v) => mudar({ revisao_dia: Number(v) })}>
          {NOMES_DIA_SEMANA.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </SelectPixel>
        <input
          type="time"
          className="diario-hora"
          aria-label="Horário da revisão"
          value={revisoes.prefs.revisao_hora}
          disabled={salvando || !revisoes.prefs.revisao_ativo}
          onChange={(e) => e.target.value && mudar({ revisao_hora: e.target.value })}
        />
      </div>
  )
  if (parte === 'lembrete') return lembrete
  return (
    <section className="painel painel-diario" aria-labelledby="titulo-painel-revisao">
      <h2 id="titulo-painel-revisao" className="painel-titulo">REVISÕES DA SEMANA</h2>
      <div className="diario-acoes">
        <button type="button" className="botao botao-ouro botao-pequeno" onClick={aoAbrir}>
          {revisoes.feita ? 'Rever esta semana' : 'Começar a revisão'}
        </button>
      </div>
      {parte === 'tudo' && lembrete}
      {revisoes.revisoes.length === 0 ? (
        <p className="texto-fraco painel-nota">Nenhuma revisão ainda. A primeira de cada semana dá +15 XP.</p>
      ) : (
        <ul className="diario-lista">
          {revisoes.revisoes.slice(0, 12).map((r) => (
            <li key={r.semana} className="diario-entrada revisao-historico">
              <span className="rotulo">
                {br(r.semana)} A {br(somarDias(r.semana, 6))}
              </span>
              {r.foco_semana && <p>Foco: {r.foco_semana}</p>}
              <span className="texto-fraco">
                {[
                  r.resumo?.concluidas != null ? `${r.resumo.concluidas} concluídas` : null,
                  r.resumo?.foco ? `${formatarDuracao(r.resumo.foco)} de foco` : null,
                  r.resumo?.xp != null ? `+${r.resumo.xp} XP` : null
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
