import { useState } from 'react'
import { DIAS_PARA_TRAS, rotuloDia, textoDaSemana } from '../lib/diario.js'
import { copiarTexto } from '../lib/pedidoPor.js'
import { hojeISO, somarDias } from '../lib/tempo.js'

const normalizar = (t) => (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Histórico do diário de bordo, com busca, resumo da semana e o horário do lembrete
// parte: 'tudo' | 'registro' (sem o lembrete) | 'lembrete' (só o lembrete, para Ajustes)
export default function PainelDiario({ diario, avisar, aoEditar, parte = 'tudo' }) {
  const [busca, setBusca] = useState('')
  const [abertos, setAbertos] = useState(() => new Set())
  const [salvando, setSalvando] = useState(false)
  const termo = normalizar(busca.trim())
  const lista = diario.entradas.filter((e) => !termo || normalizar(`${e.fiz} ${e.travei} ${e.amanha}`).includes(termo))
  const limiteEdicao = somarDias(hojeISO(), -DIAS_PARA_TRAS)

  async function mudarPrefs(campos) {
    setSalvando(true)
    try {
      await diario.salvarPrefs(campos)
      avisar('Lembrete do diário atualizado.')
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  const lembrete = (
      <div className="diario-lembrete">
        <label className="toggle toggle-azul pref-toggle">
          <input type="checkbox" className="check-pixel" checked={diario.prefs.diario_ativo} disabled={salvando} onChange={(e) => mudarPrefs({ diario_ativo: e.target.checked })} />
          Lembrar de escrever às
        </label>
        <input
          type="time"
          className="diario-hora"
          aria-label="Horário do lembrete do diário"
          value={diario.prefs.diario_hora}
          disabled={salvando || !diario.prefs.diario_ativo}
          onChange={(e) => e.target.value && mudarPrefs({ diario_hora: e.target.value })}
        />
      </div>
  )
  if (parte === 'lembrete') return lembrete

  return (
    <section className="painel painel-diario" aria-labelledby="titulo-historico-diario">
      <h2 id="titulo-historico-diario" className="painel-titulo">DIÁRIO DE BORDO</h2>
      <div className="diario-acoes">
        <button type="button" className="botao botao-ouro botao-pequeno" onClick={() => aoEditar(hojeISO())}>
          {diario.escritoHoje ? 'Editar o de hoje' : 'Escrever o de hoje'}
        </button>
        <button
          type="button"
          className="botao botao-contorno botao-pequeno"
          onClick={async () => {
            const texto = textoDaSemana(diario.entradas)
            if (!texto) return avisar('Nenhuma entrada nesta semana ainda.', 'erro')
            avisar((await copiarTexto(texto)) ? 'Resumo da semana copiado. Cole onde quiser.' : 'Não consegui copiar.', 'sistema')
          }}
        >
          Copiar semana
        </button>
      </div>
      {parte === 'tudo' && lembrete}
      {diario.entradas.length > 3 && (
        <input type="search" className="diario-busca" placeholder="Buscar no diário…" aria-label="Buscar no diário" value={busca} onChange={(e) => setBusca(e.target.value)} />
      )}
      {diario.entradas.length === 0 ? (
        <p className="texto-fraco painel-nota">Nenhuma entrada ainda. No fim do dia, escreva o que fez, onde travou e por onde começa amanhã.</p>
      ) : lista.length === 0 ? (
        <p className="texto-fraco painel-nota">Nada encontrado para "{busca}".</p>
      ) : (
        <ul className="diario-lista">
          {lista.slice(0, 60).map((e) => {
            const aberto = abertos.has(e.dia) || Boolean(termo)
            return (
              <li key={e.dia} className="diario-entrada">
                <button
                  type="button"
                  className="diario-cabeca"
                  aria-expanded={aberto}
                  onClick={() =>
                    setAbertos((s) => {
                      const n = new Set(s)
                      n.has(e.dia) ? n.delete(e.dia) : n.add(e.dia)
                      return n
                    })
                  }
                >
                  <span className="rotulo">{e.dia === hojeISO() ? 'HOJE' : rotuloDia(e.dia).toUpperCase()}</span>
                  <span className="diario-previa">{(e.fiz ?? e.travei ?? e.amanha ?? '').split('\n')[0].replace(/^-\s*/, '')}</span>
                  <span aria-hidden="true">{aberto ? '▴' : '▾'}</span>
                </button>
                {aberto && (
                  <div className="diario-corpo">
                    {e.fiz && (
                      <>
                        <span className="rotulo">O QUE FIZ</span>
                        <p>{e.fiz}</p>
                      </>
                    )}
                    {e.travei && (
                      <>
                        <span className="rotulo">ONDE TRAVEI</span>
                        <p>{e.travei}</p>
                      </>
                    )}
                    {e.amanha && (
                      <>
                        <span className="rotulo">PRÓXIMO PASSO</span>
                        <p>{e.amanha}</p>
                      </>
                    )}
                    {e.dia >= limiteEdicao && (
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoEditar(e.dia)}>
                        Editar
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
