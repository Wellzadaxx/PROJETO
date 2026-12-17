import { useState } from 'react'
import { OURO_POR_RANK } from '../lib/tesouro.js'
import { dataCurta } from '../lib/tempo.js'

const SUGESTOES = [
  { nome: 'Episódio de série', preco: 15, icone: '📺' },
  { nome: 'Lanche especial', preco: 40, icone: '🍔' },
  { nome: 'Uma hora de jogo', preco: 30, icone: '🎮' },
  { nome: 'Sábado livre', preco: 300, icone: '🏖' }
]
const VAZIO = { nome: '', preco: '', icone: '' }

function FormRecompensa({ inicial, aoSalvar, aoCancelar, salvando }) {
  const [d, setD] = useState(inicial)
  return (
    <form
      className="form-recompensa"
      onSubmit={(e) => {
        e.preventDefault()
        if (d.nome.trim() && Number(d.preco) > 0) aoSalvar(d)
      }}
    >
      <div className="linha-campos">
        <label className="campo campo-icone">
          <span className="rotulo">ÍCONE</span>
          <input type="text" maxLength={4} value={d.icone ?? ''} placeholder="🎁" onChange={(e) => setD({ ...d, icone: e.target.value })} />
        </label>
        <label className="campo">
          <span className="rotulo">RECOMPENSA</span>
          <input type="text" maxLength={60} required value={d.nome} placeholder="Ex.: Episódio de série" onChange={(e) => setD({ ...d, nome: e.target.value })} />
        </label>
        <label className="campo campo-preco">
          <span className="rotulo">PREÇO</span>
          <input type="number" min="1" max="100000" required inputMode="numeric" value={d.preco} onChange={(e) => setD({ ...d, preco: e.target.value })} />
        </label>
      </div>
      <div className="dialogo-botoes">
        <span className="espaco" />
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="submit" className="botao botao-ouro botao-pequeno" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}

// Tesouro: saldo de ouro, loja de recompensas criadas por você e compras recentes
export default function PainelTesouro({ ouro, recompensas, avisar }) {
  const [editando, setEditando] = useState(null) // null | 'novo' | recompensa
  const [salvando, setSalvando] = useState(false)
  const [comprando, setComprando] = useState(null)
  const nomes = new Set(recompensas.recompensas.map((r) => r.nome.toLowerCase()))

  async function salvar(d) {
    setSalvando(true)
    try {
      await recompensas.salvar(d, editando?.id ?? null)
      avisar(editando?.id ? 'Recompensa atualizada.' : 'Recompensa criada.', 'sucesso')
      setEditando(null)
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  async function comprar(r) {
    setComprando(r.id)
    try {
      const res = await recompensas.comprar(r)
      ouro.carregar()
      avisar(`${r.icone ?? '🎁'} ${r.nome}: aproveite! Restam ${res.saldo} de ouro.`, 'sucesso', {
        rotulo: 'Desfazer',
        fn: () =>
          recompensas
            .desfazer(res.compra)
            .then(() => {
              ouro.carregar()
              avisar('Compra desfeita. O ouro voltou.')
            })
            .catch((e) => avisar(e.message, 'erro'))
      })
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setComprando(null)
    }
  }

  return (
    <section className="painel painel-tesouro" aria-labelledby="titulo-tesouro">
      <h2 id="titulo-tesouro" className="painel-titulo">
        TESOURO
      </h2>
      <div className="tesouro-saldo">
        <span className="moeda" aria-hidden="true" />
        <strong>{ouro.saldo}</strong>
        <span className="texto-suave">de ouro{ouro.hoje ? ` · +${ouro.hoje} hoje` : ''}</span>
      </div>
      <p className="texto-fraco painel-nota">
        Missões dão ouro junto com o XP (S {OURO_POR_RANK.S} · A {OURO_POR_RANK.A} · B {OURO_POR_RANK.B} · C {OURO_POR_RANK.C}); foco, diário, planejamento e hábitos dão 1, a revisão 3 e o chefão 15. Gaste com as recompensas que você mesmo cria.
      </p>

      <div className="secao-titulo-linha">
        <h3 className="rotulo">LOJA DE RECOMPENSAS</h3>
        {!editando && (
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando('novo')}>
            + Nova recompensa
          </button>
        )}
      </div>
      {editando === 'novo' && (
        <>
          <div className="sugestoes-habito">
            {SUGESTOES.filter((s) => !nomes.has(s.nome.toLowerCase())).map((s) => (
              <button key={s.nome} type="button" className="filtro filtro-pequeno" onClick={() => setEditando({ ...s, sugestao: true })}>
                {s.icone} {s.nome} · {s.preco}
              </button>
            ))}
          </div>
          <FormRecompensa key="novo" inicial={VAZIO} aoSalvar={salvar} aoCancelar={() => setEditando(null)} salvando={salvando} />
        </>
      )}
      {editando?.sugestao && <FormRecompensa key={editando.nome} inicial={editando} aoSalvar={salvar} aoCancelar={() => setEditando(null)} salvando={salvando} />}

      {recompensas.recompensas.length === 0 && !editando ? (
        <p className="texto-fraco painel-nota">Nenhuma recompensa ainda. Crie algo que você gosta, como um episódio de série ou um lanche.</p>
      ) : (
        <ul className="lista lista-recompensas">
          {recompensas.recompensas.map((r) =>
            editando?.id === r.id && !editando.sugestao ? (
              <li key={r.id}>
                <FormRecompensa inicial={{ nome: r.nome, preco: r.preco, icone: r.icone ?? '' }} aoSalvar={salvar} aoCancelar={() => setEditando(null)} salvando={salvando} />
              </li>
            ) : (
              <li key={r.id} className="recompensa">
                <span className="recompensa-icone">{r.icone ?? '🎁'}</span>
                <span className="recompensa-nome">{r.nome}</span>
                <span className="recompensa-preco">
                  <span className="moeda moeda-pequena" aria-hidden="true" />
                  {r.preco}
                </span>
                <button
                  type="button"
                  className="botao botao-ouro botao-pequeno"
                  disabled={comprando === r.id || ouro.saldo < r.preco}
                  title={ouro.saldo < r.preco ? `Faltam ${r.preco - ouro.saldo} de ouro` : 'Comprar'}
                  onClick={() => comprar(r)}
                >
                  Comprar
                </button>
                <button type="button" className="botao-icone" aria-label={`Editar ${r.nome}`} onClick={() => setEditando(r)}>
                  ✎
                </button>
                <button
                  type="button"
                  className="botao-icone"
                  aria-label={`Tirar ${r.nome} da loja`}
                  onClick={() =>
                    recompensas
                      .arquivar(r)
                      .then(() => avisar('Recompensa tirada da loja.'))
                      .catch((e) => avisar(e.message, 'erro'))
                  }
                >
                  ✕
                </button>
              </li>
            )
          )}
        </ul>
      )}

      {recompensas.compras.length > 0 && (
        <details className="tesouro-compras">
          <summary className="rotulo">COMPRAS RECENTES ({recompensas.compras.length})</summary>
          <ul className="lista">
            {recompensas.compras.map((c) => (
              <li key={c.id} className="compra">
                <span>
                  {c.icone ?? '🎁'} {c.nome}
                </span>
                <span className="texto-fraco">
                  −{c.preco} · {dataCurta(c.criado_em.slice(0, 10))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
