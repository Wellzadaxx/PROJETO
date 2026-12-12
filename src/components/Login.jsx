import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { Espada } from './Icones.jsx'

const MENSAGENS = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'Email not confirmed': 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).',
  'User already registered': 'Já existe uma conta com esse e-mail. Use "Entrar".'
}

export default function Login() {
  const [modo, setModo] = useState('entrar') // 'entrar' | 'criar'
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  async function enviar(e) {
    e.preventDefault()
    setErro('')
    setAviso('')
    setCarregando(true)
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL }
        })
        if (error) throw error
        if (!data.session) {
          setAviso('Conta criada! Abra o link que enviamos para o seu e-mail e depois entre aqui.')
          setModo('entrar')
        }
      }
    } catch (err) {
      setErro(MENSAGENS[err.message] || err.message)
    } finally {
      setCarregando(false)
    }
  }

  return (
    <main className="login">
      <div className="login-caixa moldura">
        <div className="login-marca">
          <Espada tamanho={40} />
          <h1 className="titulo-medieval">Diário de Missões</h1>
        </div>
        <p className="texto-suave">
          {modo === 'entrar' ? 'Entre para ver as missões do dia.' : 'Crie sua conta para começar.'}
        </p>
        <form onSubmit={enviar} className="login-form">
          <label className="campo">
            <span className="rotulo">E-MAIL</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="campo">
            <span className="rotulo">SENHA</span>
            <input
              type="password"
              autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              minLength={8}
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </label>
          {erro && <p className="msg msg-erro" role="alert">{erro}</p>}
          {aviso && <p className="msg msg-sistema" role="status">[SISTEMA] {aviso}</p>}
          <button type="submit" className="botao botao-ouro" disabled={carregando}>
            {carregando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>
        <button
          type="button"
          className="link-botao"
          onClick={() => {
            setModo(modo === 'entrar' ? 'criar' : 'entrar')
            setErro('')
          }}
        >
          {modo === 'entrar' ? 'Primeira vez? Criar conta' : 'Já tenho conta. Entrar'}
        </button>
      </div>
    </main>
  )
}
