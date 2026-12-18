/* global __VERSAO_SITE__ */
import { Component } from 'react'
import { supabase } from '../lib/supabase.js'

const VERSAO = typeof __VERSAO_SITE__ !== 'undefined' ? __VERSAO_SITE__.commit : 'dev'
let enviados = 0

// Guarda o erro no banco (no máximo 10 por sessão) para dar para investigar depois
export async function registrarErro({ tela = null, mensagem, pilha = null, componente = null }) {
  try {
    if (enviados >= 10 || !navigator.onLine) return
    enviados += 1
    const { data } = await supabase.auth.getSession()
    if (!data?.session) return
    await supabase.from('erros_app').insert({
      tela: tela ? String(tela).slice(0, 100) : null,
      mensagem: String(mensagem ?? 'erro sem mensagem').slice(0, 1000),
      pilha: pilha ? String(pilha).slice(0, 6000) : null,
      componente: componente ? String(componente).slice(0, 4000) : null,
      url: location.href.slice(0, 500),
      navegador: navigator.userAgent.slice(0, 400),
      versao: VERSAO
    })
  } catch {
    // registrar o erro nunca pode causar outro erro
  }
}

// Erros fora da tela (promessas e scripts) também vão para o registro
export function ouvirErrosGlobais() {
  window.addEventListener('error', (e) => registrarErro({ tela: 'global', mensagem: e.message, pilha: e.error?.stack }))
  window.addEventListener('unhandledrejection', (e) => {
    const motivo = e.reason
    // falhas de rede (sem internet) não são erro do app
    if (/failed to fetch|networkerror|load failed/i.test(String(motivo?.message ?? motivo))) return
    registrarErro({ tela: 'promessa', mensagem: motivo?.message ?? String(motivo), pilha: motivo?.stack })
  })
}

// Apaga só os dados guardados para abrir rápido (cache); a fila de ações sem internet e o login ficam
export function limparCacheEReabrir() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('dm-cache-') || k === 'dm-treino-atual-v1') localStorage.removeItem(k)
    sessionStorage.clear()
  } catch {
    // segue para recarregar
  }
  location.reload()
}

// Em vez de a tela ficar preta quando algo quebra, mostra o erro e caminhos para sair
export default class ProtecaoErro extends Component {
  constructor(props) {
    super(props)
    this.state = { erro: null }
  }

  static getDerivedStateFromError(erro) {
    return { erro }
  }

  componentDidCatch(erro, info) {
    registrarErro({ tela: this.props.tela, mensagem: erro?.message ?? String(erro), pilha: erro?.stack, componente: info?.componentStack })
  }

  render() {
    const { erro } = this.state
    if (!erro) return this.props.children
    return (
      <section className={`painel protecao-erro ${this.props.telaCheia ? 'protecao-erro-cheia' : ''}`} role="alert">
        <h2 className="painel-titulo">ALGO DEU ERRADO NESTA TELA</h2>
        <p className="texto-suave">O erro já foi registrado para eu investigar. Enquanto isso, tente de novo ou limpe os dados guardados neste aparelho (suas missões, treinos e registros ficam salvos na conta).</p>
        <p className="protecao-erro-mensagem">{erro?.message ?? String(erro)}</p>
        <div className="linha-botoes">
          <button type="button" className="botao botao-ouro" onClick={() => this.setState({ erro: null })}>
            Tentar de novo
          </button>
          <button type="button" className="botao botao-contorno" onClick={limparCacheEReabrir}>
            Limpar dados guardados e recarregar
          </button>
          {this.props.aoVoltar && (
            <button
              type="button"
              className="botao botao-contorno"
              onClick={() => {
                this.setState({ erro: null })
                this.props.aoVoltar()
              }}
            >
              Voltar ao Hoje
            </button>
          )}
        </div>
        {erro?.stack && (
          <details className="protecao-erro-detalhes">
            <summary>Detalhes técnicos</summary>
            <pre>{String(erro.stack).split('\n').slice(0, 8).join('\n')}</pre>
          </details>
        )}
      </section>
    )
  }
}
