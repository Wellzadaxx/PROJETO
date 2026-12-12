// Não abre uma janela de terminal junto com o programa no Windows
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    diario_de_missoes_lib::run()
}
