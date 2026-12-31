import { useCallback, useRef, useState } from 'react';
import Storage from 'expo-sqlite/kv-store';
import type { DriverState } from '../../services/matching/contracts';
import type { MatchingClient } from '../../services/matching/client';
import type { LifecycleCommand, PostPinCommand } from '../../services/matching/lifecycle';
import { createDriverJournal } from '../../services/matching/driverJournal';
import { driverOperationId } from '../../services/matching/operationId';
import { ApiError } from '../../services/api/client';
import type { Coordinate } from '../../map/models';
import { lifecycleCommandMessage } from './lifecycleFeedback';

export function useDriverLifecycle(client: MatchingClient, accountId: string, received: (snapshot: DriverState) => void, namespace?: 'product') {
  const [journal] = useState(() => createDriverJournal(Storage, accountId, client, received, namespace));
  const [busy, setBusy] = useState(false); const busyRef = useRef(false);
  const [queued, setQueued] = useState(0); const [error, setError] = useState('');
  const [pendingCommands, setPendingCommands] = useState<PostPinCommand[]>([]);
  const pending = useRef<{ assignmentId: string; command: LifecycleCommand; id: string } | undefined>(undefined);
  const readPending = useCallback(async () => {
    const status = await journal.status();
    setQueued(status.count);
    setPendingCommands(status.commands);
  }, [journal]);
  const sync = useCallback(async (sampleOnly = false) => {
    try {
      if (!sampleOnly) await readPending();
      await journal.sync(); setError(''); }
    catch (e) { setError(e instanceof ApiError && e.code === 'destination_not_confirmed'
      ? 'Falta GPS reciente a 150 m del destino. Acércate o elige finalizar antes.' : 'No se pudo sincronizar el viaje. Reintentando…'); }
    finally { try { await readPending(); }
      catch { setError('No se pudo leer el registro local. No se ha borrado.'); } }
  }, [journal, readPending]);
  const command = async (snapshot: DriverState, input: LifecycleCommand) => {
    if (busyRef.current || !snapshot.assignment) return;
    busyRef.current = true; setBusy(true); setError('');
    const a = snapshot.assignment;
    try {
      if (['arrive', 'start', 'no_show'].includes(input.name)) {
        if (!pending.current || pending.current.assignmentId !== a.value.id || JSON.stringify(pending.current.command) !== JSON.stringify(input))
          pending.current = { assignmentId: a.value.id, command: input, id: driverOperationId('lifecycle') };
        received(await client.lifecycleCommand(a.requestId, a.value.id, pending.current.id, input)); pending.current = undefined;
      } else {
        const postPin = input as PostPinCommand;
        await journal.enqueueCommand(snapshot, driverOperationId('lifecycle'), postPin);
        await sync();
      }
    } catch (e) {
      if (e instanceof ApiError) pending.current = undefined;
      setError(lifecycleCommandMessage(e));
    } finally { busyRef.current = false; setBusy(false); }
  };
  const telemetry = async (snapshot: DriverState, coordinate: Coordinate, capturedAt: number, heading?: number) => {
    if (snapshot.assignment?.state !== 'IN_PROGRESS' || capturedAt < snapshot.assignment.lifecycle.startedAt!) return;
    try {
      await journal.enqueueTelemetry(snapshot, coordinate, capturedAt, heading);
    } catch (cause) {
      // A GPS callback may already be in flight when the user confirms the close.
      if (cause instanceof Error && cause.message === 'finish_already_queued') return;
      throw cause;
    }
    await sync(true);
  };
  return { busy, queued, pendingCommands, error, sync, command, telemetry };
}
