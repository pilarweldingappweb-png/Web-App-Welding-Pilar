"use client";

/**
 * Confirmación al leer un código (benchmarking UX 1.1): vibración donde exista y un "bip" corto, que se
 * puede apagar en Configuración (queda guardado en este celu).
 */
const CLAVE = "wp-sonido";

export function sonidoPrendido(): boolean {
  try {
    return localStorage.getItem(CLAVE) !== "no";
  } catch {
    return true;
  }
}

export function guardarSonido(prendido: boolean) {
  try {
    localStorage.setItem(CLAVE, prendido ? "si" : "no");
  } catch {
    // Sin almacenamiento (modo privado): queda como estaba.
  }
}

let contexto: AudioContext | null = null;

export function confirmarLectura() {
  navigator.vibrate?.(60);
  if (!sonidoPrendido()) return;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    contexto ??= new Ctx();
    const osc = contexto.createOscillator();
    const vol = contexto.createGain();
    osc.type = "sine";
    osc.frequency.value = 1320;
    vol.gain.setValueAtTime(0.15, contexto.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.001, contexto.currentTime + 0.12);
    osc.connect(vol).connect(contexto.destination);
    osc.start();
    osc.stop(contexto.currentTime + 0.12);
  } catch {
    // Sin sonido no pasa nada: queda la vibración y el tilde.
  }
}
