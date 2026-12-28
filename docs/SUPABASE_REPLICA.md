# Réplica privada de Vima en Supabase

Railway mantiene la autoridad de escritura en el volumen del Gateway productivo. Solo una réplica del Gateway. Supabase no participa en login, autorización, matching ni cobros.

El proceso con VIMA_REPLICA y autenticación productiva revisa cada 15 segundos los dos archivos de estado por reemplazo atómico. Si cambiaron, envía ambos a vima.save_checkpoint por TLS. Una transacción conserva initial sin sobrescribirlo, actualiza current y sincroniza accounts, drivers, sessions y trips. El rol vima_replica solo necesita uso del esquema y ejecución de la función. El certificado raíz es público. La clave del rol se mantiene en Railway.

Si falla, replica_retry anuncia el código sin datos de usuarios. Reintento después de 60 segundos. Cuando el servicio duerme o no hay red, la copia puede quedar retrasada hasta el siguiente arranque o reintento. No es un historial de todas las versiones ni una copia de tarifas, aportaciones o archivos multimedia.

Para detener la réplica, retirar la variable y reiniciar el Gateway conservando su volumen. No restaurar sesiones desde initial ni reemplazar el volumen en caliente. Ante pérdida del volumen, detener el escritor, validar current contra los esquemas de auth y matching y revisar revocaciones posteriores antes de recuperar. No hay conmutación automática.
