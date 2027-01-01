import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import type { MatchingClient } from '../../services/matching/client';
import type { SupportArea, SupportReceipt } from '../../services/matching/support';

export const supportStatusLabels = { open: 'Abierto', reviewing: 'En revisión', resolved: 'Resuelto' } as const;

export function ReportIssue({ client, tripId, area }: { client: MatchingClient; tripId: string; area: SupportArea }) {
  const [expanded, setExpanded] = useState(false);
  return expanded ? <ReportForm client={client} tripId={tripId} area={area} close={() => setExpanded(false)} />
    : <VimaButton compact secondary label={area === 'cash' ? 'Ayuda con este pago' : 'Ayuda con este viaje'}
      onPress={() => setExpanded(true)} />;
}

function ReportForm({ client, tripId, area, close }: { client: MatchingClient; tripId: string; area: SupportArea; close: () => void }) {
  const { roles } = useVimaTheme();
  const [details, setDetails] = useState('');
  const [report, setReport] = useState<SupportReceipt | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const request = useCallback(async (detailsToSend?: string) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const value = await client.tripSupport(tripId, area, controller.signal, detailsToSend);
      if (!controller.signal.aborted) setReport(value);
    } catch {
      if (!controller.signal.aborted) setError(detailsToSend !== undefined
        ? 'No pudimos confirmar el envío. Conservamos tu texto para que puedas reintentar.'
        : 'No pudimos consultar el reporte. Revisa tu conexión y reintenta.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }, [client, tripId, area]);
  useEffect(() => {
    void Promise.resolve().then(() => { if (active) return request(); });
    let active = true;
    return () => {
      active = false;
      const own = pending.current;
      pending.current = null;
      own?.abort();
    };
  }, [request]);
  return <View style={styles.form}>
    <VimaText variant="bodyMedium" style={styles.center}>{area === 'cash' ? 'Ayuda con el pago' : 'Ayuda con el viaje'}</VimaText>
    {report === undefined && (error ? <VimaButton compact secondary label="Reintentar consulta" onPress={() => { void request(); }} />
      : <VimaText variant="bodySmall" accessibilityLiveRegion="polite" style={styles.center}>Consultando reporte…</VimaText>)}
    {report === null && <>
      <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>
        Cuéntanos qué pasó. Soporte recibirá el folio del viaje junto con tu mensaje. Evita incluir PIN, datos bancarios o direcciones.
      </VimaText>
      <TextInput accessibilityLabel="Descripción del problema" value={details} onChangeText={setDetails}
        multiline editable={!busy} maxLength={500} style={[styles.input, { color: roles.textPrimary, borderColor: roles.border }]} />
      <VimaButton compact label="Enviar reporte" loading={busy} disabled={details.trim().length < 8}
        onPress={() => { void request(details); }} />
    </>}
    {report && <>
      <VimaText variant="bodyMedium" accessibilityLiveRegion="polite" style={styles.center}>{supportStatusLabels[report.status]}</VimaText>
      <VimaText variant="bodySmall" selectable style={styles.center}>Folio · {report.id}</VimaText>
      <VimaButton compact secondary label="Actualizar estado" loading={busy} onPress={() => { void request(); }} />
    </>}
    {error ? <VimaText variant="bodySmall" accessibilityLiveRegion="polite" style={{ color: roles.danger }}>{error}</VimaText> : null}
    <VimaButton compact secondary label="Cerrar ayuda" disabled={busy} onPress={close} />
  </View>;
}

const styles = StyleSheet.create({
  form: { gap: 8, paddingVertical: 6 },
  center: { textAlign: 'center' },
  input: { minHeight: 90, borderRadius: 14, borderWidth: 1, padding: 12, textAlignVertical: 'top' },
});
