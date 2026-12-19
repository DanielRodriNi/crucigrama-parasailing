// navigator.vibrate solo existe en Android (Chrome/Firefox). En iOS Safari no hace nada.
export function buzz(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* sin soporte */ }
}
