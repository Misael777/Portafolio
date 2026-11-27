/** Clave de sesión y script previo al primer pintado (ver EntryProvider y Effects). */
export const ENTRY_KEY = "cover_entered";

// 1) <html class="js">: habilita los reveal por CSS solo si hay JS (sin JS todo queda visible).
// 2) <html data-entered>: el visitante ya pasó la portada en esta sesión → el CSS la oculta sin parpadeo.
export const ENTRY_BOOT_SCRIPT = `document.documentElement.classList.add("js");try{if(sessionStorage.getItem("${ENTRY_KEY}")==="1")document.documentElement.dataset.entered="1"}catch(e){}`;
