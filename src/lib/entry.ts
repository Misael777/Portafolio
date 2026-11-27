/** Clave de sesión y script previo al primer pintado para "ya pasó la portada" (ver EntryProvider). */
export const ENTRY_KEY = "cover_entered";
export const ENTRY_BOOT_SCRIPT = `try{if(sessionStorage.getItem("${ENTRY_KEY}")==="1")document.documentElement.dataset.entered="1"}catch(e){}`;
