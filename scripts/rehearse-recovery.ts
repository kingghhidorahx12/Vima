import { rehearseRecovery } from '../gateway/recovery.ts';

try {
  const source = process.argv[2];
  if (!source || process.argv.length!==3 || !process.env.VIMA_PRODUCT_AUTH_SECRET) throw Error();
  console.log(JSON.stringify(await rehearseRecovery(source,process.env.VIMA_PRODUCT_AUTH_SECRET)));
} catch {
  console.error('No se pudo validar la copia. Comprueba la carpeta, los tres archivos, el secreto y los esquemas. No restaures el volumen.');
  process.exitCode=1;
}
