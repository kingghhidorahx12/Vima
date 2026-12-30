// Pipe the private operations response here on the operator's own computer.
// Only numeric fields are rendered. The output is self-contained and read-only.
const fs = require('node:fs');
const number = new Intl.NumberFormat('es-MX');
const currency = new Intl.NumberFormat('es-MX', {style:'currency',currency:'MXN'});
function checked(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error('invalid_count');
  return n;
}
const count = n => number.format(checked(n));
const money = n => currency.format(checked(n)/100);
const date = n => new Date(checked(n)).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'});
function report(data) {
  const t = data.totals;
  const p = data.provider;
  const artwork = fs.readFileSync(require.resolve('../assets/brand/road-day.jpg')).toString('base64');
  const list = items => '<dl>'+items.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
  return `<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Vima | Corte de operación</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#e9f1f2;color:#102f36;font:16px/1.45 'Segoe UI',sans-serif;font-variant-numeric:tabular-nums}
main{max-width:960px;margin:3vw auto;background:white;border-radius:28px;overflow:hidden}
header{position:relative;background:#063d39;color:white;padding:32px 6%;isolation:isolate}
header img{position:absolute;right:0;top:0;width:48%;height:100%;object-fit:cover;object-position:50% 62%;mask-image:linear-gradient(to right,transparent,#000 46%);z-index:-1}
header strong{font:bold italic 30px Georgia;color:#92f4d1}h1{margin:22px 0 6px;line-height:1.1;font-size:clamp(26px,4vw,40px);letter-spacing:-.035em}
section{padding:20px 6%}h2{margin:0 0 8px;font-size:21px}p{margin:5px 0;color:#476167;font-size:14px}
.cash{background:#e3f7f0;display:flex;align-items:center;justify-content:space-between;gap:22px;flex-wrap:wrap}
.cash strong{display:block;color:#00614f;font-size:clamp(27px,4vw,42px);letter-spacing:-.04em}
.cash dl{min-width:42%;flex:1;max-width:390px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:5%}
dl{margin:0}dl div{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #cfe0df}
dd{font-weight:650;text-align:right;margin:0;overflow-wrap:anywhere}.cash dd{color:#803c13}
footer{padding:18px 6%;background:#f4f8f8;color:#45636a;font-size:14px}
@media(max-width:680px){main{margin:0;border-radius:0}.grid{grid-template-columns:1fr;gap:18px}header img{opacity:.33;width:70%}.cash dl{min-width:100%;max-width:none}}
@media print{main{margin:0}header,header strong{color:#063d39}header img{display:none}section{break-inside:avoid}}
</style><main><header><img alt="" src="data:image/jpeg;base64,${artwork}"><strong>Vima</strong><h1>Corte de operación</h1>
<time>${date(data.generatedAt)} · Ciudad de México</time></header>
<section class="cash"><div>Efectivo recibido en MXN<strong>${money(t.receivedMinor)}</strong><p>Acumulado de viajes registrados</p></div>
${list([['Por cobrar',money(t.pendingMinor)],['En disputa',money(t.disputedMinor)],['Incidencias de pago',count(t.incidents)]])}</section>
<section class="grid"><div><h2>Viajes</h2>${list([['Solicitudes',count(data.requests)],['En proceso',count(data.active)],['Completados',count(data.completed)],['Cancelados',count(data.cancelled)],['Sin conductor',count(data.unmatched)],['Cierres anticipados',count(t.early)],['Distancia liquidada',number.format(checked(t.meters)/1000)+' km']])}</div>
<div><h2>Cuentas y lugares</h2>${list([['Cuentas',count(data.accounts)],['Conductores aprobados',count(data.approved)],['Suspendidos',count(data.suspended)],['Revocados',count(data.revoked)],['Bloqueados por seguridad',count(data.blocked)],['Lugares públicos',count(data.points)],['Propuestas por revisar',count(data.proposals)]])}</div></section>
${p ? '<section><h2>Consumo de TomTom</h2><p>Gateway desde '+date(p.since)+'</p>'+list([['Intentos de consulta',count(p.attempts)],['De ellos, rutas',count(p.routing)],['Fallos de consulta',count(p.failures)],['Datos de respuesta',number.format(checked(p.responseBytes)/1000000)+' MB']])+'<p>El conteo se reinicia con el servidor. Excluye el tráfico directo del teléfono y no representa la facturación.</p></section>' : ''}
<footer>Informe privado de solo lectura. Las incidencias y los cobros pendientes se excluyen del efectivo recibido.</footer></main></html>`;
}
module.exports={report};
if (require.main === module) {
  try {
    const data=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));
    const file=process.argv[2];
    if (!file?.endsWith('.html')) throw Error();
    fs.writeFileSync(file, report(data), {flag:'wx',mode:0o600});
  } catch {
    console.error('Se requiere un informe válido por entrada estándar y un archivo .html nuevo.');
    process.exitCode=1;
  }
}
