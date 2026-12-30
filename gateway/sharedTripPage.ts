import { randomBytes } from 'node:crypto';
import type { ServerResponse } from 'node:http';

export function sharedTripPage(response: ServerResponse) {
  const nonce = randomBytes(18).toString('base64');
  response.writeHead(200, {
    'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff',
    'Permissions-Policy':'geolocation=(), camera=(), microphone=()',
  });
  response.end(`<!doctype html><html lang="es-MX"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Viaje compartido · Vima</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;font:17px/1.5 system-ui,sans-serif;background:#e8f3ef;color:#103d36;min-height:100svh;display:grid;place-items:center;padding:18px}
main{width:min(100%,440px);border-radius:36px;background:#fff;text-align:center;overflow:hidden;box-shadow:0 20px 60px #073d381c}
header{background:#c9ede5;padding-top:28px}strong{font:italic 900 40px Georgia,serif;letter-spacing:-2px;color:#063d39}
svg{display:block;width:100%}section{padding:14px 24px 32px}h1{font-size:26px;line-height:1.18;letter-spacing:-.8px;margin:8px 0}
p{margin:12px 0 20px}a{background:#00634f;color:white;display:block;padding:14px;border-radius:32px;font-weight:650;text-decoration:none}
[hidden]{display:none}small{display:block;font-size:14px;margin-top:18px;color:#4c6963}
@media(prefers-color-scheme:dark){body{background:#071d22;color:#f3fff8}main{background:#0b3031}header{background:#144649}strong,small{color:#d2f4e9}a{background:#78edd0;color:#042f29}}
</style><main><header><strong>Vima</strong><div>Viaje compartido</div>
<svg aria-hidden="true" viewBox="0 0 440 110"><circle fill="#ffac80" cx="301" cy="55" r="30"/>
<path fill="#7bc7b6" d="M0 105Q72 94 180 25Q220-3 260 25Q350 88 440 100V110H0Z"/>
<path fill="#369985" d="M0 88Q121 7 162 48L283 110H0Z"/><path fill="#21806f" d="M160 110L298 40Q338 17 440 89V110Z"/>
<path fill="#075e53" d="M0 110Q83 104 189 55Q220 39 251 55Q357 104 440 110Z"/></svg></header>
<section><h1 id="title" role="status">Consultando el viaje…</h1><p id="status">Espera un momento.</p>
<a id="map" hidden rel="noreferrer noopener" target="_blank">Abrir en OpenStreetMap</a>
<small>El enlace es privado. Deja de funcionar al terminar el recorrido, al revocarlo o cuando vence.</small></section></main>
<script nonce="${nonce}">
const token=location.hash.slice(1), title=document.querySelector('#title'), detail=document.querySelector('#status'), map=document.querySelector('#map');
history.replaceState(null,'','/viaje');
let timer, active, expiry, ended=false;
function clear(){map.hidden=true;map.removeAttribute('href');clearTimeout(expiry);}
function message(t,d){clear();title.textContent=t;detail.textContent=d;}
function end(){ended=true;clearTimeout(timer);active?.abort();message('Enlace inactivo','Solicita un enlace nuevo a quien te compartió el viaje.');}
async function refresh(){
 if(ended||document.hidden||active)return;
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return end();
 const task=new AbortController();active=task;
 const timeout=setTimeout(()=>task.abort(),9000),start=Date.now();
 try{
  const res=await fetch('/v1/shared-trip/read',{method:'POST',signal:task.signal,cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});
  if(res.status===410)return end();
  if(!res.ok)throw Error();
  const data=await res.json();
  if(document.hidden||ended||task.signal.aborted)return;
  const delay=Date.now()-start, remaining=data.remaining-delay;
  if(remaining<=0)return end();
  clearTimeout(timer);
  const fresh=30000-data.age-delay;
  message('Viaje en curso','Esperando una señal reciente del vehículo.');
  if(data.point&&fresh>0){
   const [lon,lat]=data.point;
   detail.textContent='Posición aproximada del vehículo. Se actualiza automáticamente.';
   map.href='https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon;
   map.hidden=false;
   expiry=setTimeout(()=>message('Viaje en curso','Esperando una señal reciente del vehículo.'),fresh);
  }
  timer=setTimeout(remaining<=15000?end:refresh,Math.min(15000,remaining));
 }catch{if(active===task&&!ended&&!document.hidden){message('Sin conexión','Volveremos a intentar en unos segundos.');timer=setTimeout(refresh,20000);}}
 finally{clearTimeout(timeout);if(active===task)active=null;}
}
document.addEventListener('visibilitychange',()=>{if(ended)return;if(document.hidden){clearTimeout(timer);active?.abort();active=null;message('Consultando el viaje…','Espera un momento.');}else refresh();});
refresh();
</script></html>`);
}
