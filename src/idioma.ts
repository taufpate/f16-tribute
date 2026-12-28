export const CLAVE = 'f16-idioma';
/** Idioma que toca: el elegido a mano manda; si no, el primero del navegador que tengamos; si no hay ninguno, inglés */
export function preferido(elegido: string | null, navegador: readonly string[]): string {
  if (elegido === 'es' || elegido === 'en') return elegido;
  for (const l of navegador) { const c = l.slice(0, 2).toLowerCase(); if (c === 'es' || c === 'en') return c; }
  return 'en';
}
/** Corre antes de pintar la página. Los buscadores quedan fuera para que indexen los dos idiomas */
export const ELEGIR = `(function(){try{
var aqui=document.documentElement.lang,s=null;if(/bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|lighthouse/i.test(navigator.userAgent))return;
try{s=localStorage.getItem('${CLAVE}')}catch(e){}
var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||''],q=s==='es'||s==='en'?s:'';
for(var i=0;!q&&i<n.length;i++){var c=n[i].slice(0,2).toLowerCase();if(c==='es'||c==='en')q=c}
q=q||'en';if(q===aqui)return;
var a=document.querySelector('link[rel=alternate][hreflang='+q+']');if(!a)return;
location.replace(new URL(a.href).pathname+location.search+location.hash)}catch(e){}})()`;
