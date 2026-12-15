// Programa de Windows do Diário de Missões.
//
// Duas janelas carregam o site publicado (assim toda atualização chega sozinha):
// - "principal": o app completo, numa janela normal
// - "widget": só o assistente, sem barra, sempre por cima dos outros programas
//
// - "captura": barrinha de anotar rápido na Caixa de entrada (Ctrl+Shift+Espaço)
//
// Extras: ícone na bandeja, atalho Ctrl+Shift+M para mostrar/esconder o assistente
// e opção de iniciar junto com o Windows.

use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, LogicalPosition, Manager, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

fn alternar_widget(app: &AppHandle) {
    if let Some(janela) = app.get_webview_window("widget") {
        if janela.is_visible().unwrap_or(false) {
            let _ = janela.hide();
        } else {
            let _ = janela.show();
            let _ = janela.set_focus();
        }
    }
}

// Barrinha de anotar: aparece no centro da tela, por cima de tudo, já com o cursor no campo
fn mostrar_captura(app: &AppHandle) {
    if let Some(janela) = app.get_webview_window("captura") {
        if janela.is_visible().unwrap_or(false) {
            let _ = janela.hide();
        } else {
            let _ = janela.center();
            let _ = janela.show();
            let _ = janela.set_focus();
        }
    }
}

fn mostrar_principal(app: &AppHandle) {
    if let Some(janela) = app.get_webview_window("principal") {
        let _ = janela.show();
        let _ = janela.unminimize();
        let _ = janela.set_focus();
    }
}

// Coloca o ícone do assistente no canto inferior direito da tela
fn posicionar_widget(app: &AppHandle) {
    if let Some(janela) = app.get_webview_window("widget") {
        if let Ok(Some(monitor)) = janela.current_monitor() {
            let escala = monitor.scale_factor();
            let tela = monitor.size().to_logical::<f64>(escala);
            let x = tela.width - 64.0 - 24.0;
            let y = tela.height - 64.0 - 72.0;
            let _ = janela.set_position(LogicalPosition::new(x, y));
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let atalho = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyM);
    let atalho_captura = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);

    tauri::Builder::default()
        // Abrir o programa de novo só traz a janela existente para a frente
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            mostrar_principal(app);
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimizado"]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, atalho_apertado, evento| {
                    if evento.state() != ShortcutState::Pressed {
                        return;
                    }
                    if atalho_apertado == &atalho {
                        alternar_widget(app);
                    } else if atalho_apertado == &atalho_captura {
                        mostrar_captura(app);
                    }
                })
                .build(),
        )
        .setup(move |app| {
            let _ = app.global_shortcut().register(atalho);
            let _ = app.global_shortcut().register(atalho_captura);

            posicionar_widget(app.handle());

            // Menu da bandeja
            let item_assistente = MenuItem::with_id(app, "assistente", "Mostrar/esconder assistente (Ctrl+Shift+M)", true, None::<&str>)?;
            let item_captura = MenuItem::with_id(app, "captura", "Anotar na caixa (Ctrl+Shift+Espaço)", true, None::<&str>)?;
            let item_abrir = MenuItem::with_id(app, "abrir", "Abrir app completo", true, None::<&str>)?;
            let inicia_com_windows = app.autolaunch().is_enabled().unwrap_or(false);
            let item_autostart = CheckMenuItem::with_id(app, "autostart", "Iniciar com o Windows", true, inicia_com_windows, None::<&str>)?;
            let item_sair = MenuItem::with_id(app, "sair", "Sair", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[
                    &item_assistente,
                    &item_captura,
                    &item_abrir,
                    &PredefinedMenuItem::separator(app)?,
                    &item_autostart,
                    &PredefinedMenuItem::separator(app)?,
                    &item_sair,
                ],
            )?;

            TrayIconBuilder::with_id("bandeja")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Diário de Missões")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, evento| match evento.id().as_ref() {
                    "assistente" => alternar_widget(app),
                    "captura" => mostrar_captura(app),
                    "abrir" => mostrar_principal(app),
                    "autostart" => {
                        let auto = app.autolaunch();
                        let _ = if auto.is_enabled().unwrap_or(false) {
                            auto.disable()
                        } else {
                            auto.enable()
                        };
                    }
                    "sair" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|bandeja, evento| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = evento
                    {
                        alternar_widget(bandeja.app_handle());
                    }
                })
                .build(app)?;

            // Aberto pelo Windows ao ligar: só o assistente. Aberto por você: o app completo também.
            let ao_ligar = std::env::args().any(|arg| arg == "--minimizado");
            if !ao_ligar {
                mostrar_principal(app.handle());
            }
            Ok(())
        })
        // Fechar uma janela só esconde (o programa continua na bandeja). Para sair: bandeja → Sair.
        .on_window_event(|janela, evento| {
            if let WindowEvent::CloseRequested { api, .. } = evento {
                api.prevent_close();
                let _ = janela.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Diário de Missões");
}
