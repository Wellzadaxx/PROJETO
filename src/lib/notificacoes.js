// Notificações push: inscrever este aparelho, cancelar e testar.
import { supabase } from './supabase.js'

export const suportaPush =
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
const instalado = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true

// No iPhone, só funciona com o app instalado na tela de início
export function precisaInstalarNoIOS() {
  return ehIOS() && !instalado()
}

function base64ParaBytes(base64) {
  const preenchido = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const bruto = atob(preenchido)
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0))
}

function descreverAparelho() {
  const ua = navigator.userAgent
  const sistema = /android/i.test(ua) ? 'Android' : ehIOS() ? 'iPhone' : /windows/i.test(ua) ? 'Windows' : /mac/i.test(ua) ? 'Mac' : 'Linux'
  const navegador = /edg\//i.test(ua) ? 'Edge' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Navegador'
  return `${navegador} · ${sistema}`
}

async function registroDoApp() {
  const registro = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('O app ainda está terminando de instalar. Recarregue a página e tente de novo.')), 8000))
  ])
  return registro
}

// 'ativadas' | 'desativadas' | 'bloqueadas' | 'sem-suporte' | 'instalar-ios'
export async function estadoNotificacoes() {
  if (!suportaPush) return precisaInstalarNoIOS() ? 'instalar-ios' : 'sem-suporte'
  if (Notification.permission === 'denied') return 'bloqueadas'
  try {
    const registro = await registroDoApp()
    const inscricao = await registro.pushManager.getSubscription()
    return inscricao && Notification.permission === 'granted' ? 'ativadas' : 'desativadas'
  } catch {
    return 'desativadas'
  }
}

export async function ativarNotificacoes() {
  if (!suportaPush) throw new Error(precisaInstalarNoIOS() ? 'No iPhone, instale o app na tela de início para receber notificações.' : 'Este navegador não recebe notificações.')
  if (!navigator.onLine) throw new Error('Sem internet: ative as notificações quando estiver conectado.')
  const permissao = await Notification.requestPermission()
  if (permissao !== 'granted') {
    throw new Error(
      permissao === 'denied'
        ? 'As notificações estão bloqueadas para este site. Libere no cadeado ao lado do endereço e tente de novo.'
        : 'Você não deu permissão para notificações.'
    )
  }
  const { data: chave, error } = await supabase.rpc('chave_publica_push')
  if (error || !chave) throw new Error('Não consegui preparar as notificações agora. Tente de novo em instantes.')
  const registro = await registroDoApp()
  let inscricao = await registro.pushManager.getSubscription()
  if (!inscricao) {
    try {
      inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(chave) })
    } catch (e) {
      console.warn('pushManager.subscribe:', e)
      throw new Error(
        'Este navegador não deixou ativar as notificações. Se estiver numa janela anônima, abra o app numa janela normal (ou instalado) e tente de novo.'
      )
    }
  }
  const { endpoint, keys } = inscricao.toJSON()
  const { error: erroSalvar } = await supabase
    .from('push_inscricoes')
    .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, aparelho: descreverAparelho() }, { onConflict: 'endpoint' })
  if (erroSalvar) throw new Error(`Não consegui salvar este aparelho: ${erroSalvar.message}`)
}

export async function desativarNotificacoes() {
  if (!suportaPush) return
  const registro = await registroDoApp()
  const inscricao = await registro.pushManager.getSubscription()
  if (!inscricao) return
  await supabase.from('push_inscricoes').delete().eq('endpoint', inscricao.endpoint)
  await inscricao.unsubscribe()
}

// Pede ao servidor uma notificação de teste para todos os aparelhos da conta
export async function testarNotificacao() {
  const { data, error } = await supabase.functions.invoke('enviar-lembretes', { body: {} })
  if (error) throw new Error('Não consegui enviar o teste agora.')
  return data // { aparelhos, enviados, falhas }
}
