/**
 * Va en el <head> de todas las páginas y corre antes de que la pantalla termine de cargar: anota las teclas fuera de los campos
 * de texto para que un código escaneado en esos segundos no se pierda (auditoría 20/12, A-01). `LectorGlobal` las
 * toma al arrancar; si nadie las toma en 20 segundos, se descartan.
 */
export const SCRIPT_TECLAS = `try{if(window.__teclasPrevias===undefined){var l=window.__teclasPrevias=[];var f=function(e){if(window.__teclasPrevias!==l){removeEventListener("keydown",f,true);return}var d=e.target;if(d&&(d.tagName==="INPUT"||d.tagName==="TEXTAREA"||d.isContentEditable))return;if(e.ctrlKey||e.metaKey||e.altKey)return;if(l.length<80)l.push({k:e.key,t:e.timeStamp})};addEventListener("keydown",f,true);setTimeout(function(){if(window.__teclasPrevias===l)window.__teclasPrevias=null},20000)}}catch(e){}`;
