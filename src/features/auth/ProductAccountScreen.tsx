import { HorizonBanner } from '../../motion/JourneyHorizon';
import { JourneyLoading } from '../../motion/JourneyLoading';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, StyleSheet, TextInput, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';
import { VimaText } from '../../design/primitives';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaGlyph, type VimaGlyphName } from '../../design/components/VimaGlyph';
import { useVimaTheme, useVimaThemeControl } from '../../design/themes';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { productAuthClient, ProductAuthClientError, type ProductAccount } from '../../services/auth/productSession';
import { AccessAction, AccessCard, AccessFrame, AccessNotice } from './AccessSurface';
import { accessErrorMessage } from './accessModel';
import { AboutVima } from './AboutVima';
import { RideAlerts } from './RideAlerts';

export function ProductAccountScreen() {
  const router = useRouter(); const client = useQueryClient(); const theme = useVimaTheme();
  const control = useVimaThemeControl(); const policy = useMotionPolicy();
  const [account, setAccount] = useState<ProductAccount>(); const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0); const [busy, setBusy] = useState(false);
  const [nameDraft, setNameDraft] = useState<string>();
  const [nameError, setNameError] = useState('');
  const [savingName, setSavingName] = useState(false);
  const nameSave = useRef<AbortController | null>(null);
  useEffect(() => () => nameSave.current?.abort(), []);
  const [confirmLogout, setConfirmLogout] = useState(false); const lock = useRef(false);
  useEffect(() => {
    let active = true; const controller = new AbortController();
    void Promise.resolve().then(() => productAuthClient().current(controller.signal, true)).then(async value => {
      if (value && await Storage.getItem(`vima.product-context.v1.${value.accountId}`) === 'driver') {
        if (active) { router.dismissAll(); router.replace('/driver' as Href); }
        return;
      }
      if (!active) return;
      if (!value) router.replace('/auth' as Href); else { setAccount(value); setError(''); }
    }).catch(reason => { if (active) setError(accessErrorMessage(reason)); });
    return () => { active = false; controller.abort(); };
  }, [router, attempt]);
  const logout = async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    let unconfirmed = false;
    try { await productAuthClient().logout(); } catch (reason) {
      if (reason instanceof ProductAuthClientError && reason.code === 'session_storage_unavailable') {
        setError('No pudimos cerrar la sesión en este dispositivo. Inténtalo de nuevo.');
        setBusy(false); lock.current = false; return;
      }
      unconfirmed = true;
    }
    // Logout clears only the product namespace; no trip cancellation and no QA credential mutation.
    client.clear(); router.dismissAll();
    router.replace(unconfirmed ? '/auth?notice=local_logout' as Href : '/auth' as Href);
  };
  const saveName = async () => {
    if (nameSave.current || nameDraft === undefined || !account) return;
    const name = nameDraft.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 100 || /[\u0000-\u001f<>]/.test(name)) {
      setNameError('Escribe un nombre válido de entre 2 y 100 caracteres.');
      return;
    }
    const controller = new AbortController();
    nameSave.current = controller;
    setNameError(''); setSavingName(true);
    try {
      const updated = await productAuthClient().updateDisplayName(name, controller.signal);
      if (!controller.signal.aborted) { setAccount(updated); setNameDraft(undefined); }
    } catch {
      if (!controller.signal.aborted) setNameError('No pudimos confirmar el cambio. Reintenta con el mismo nombre.');
    } finally {
      if (!controller.signal.aborted) { nameSave.current = null; setSavingName(false); }
    }
  };
  if (!account) return <AccessFrame title="Mi perfil" passengerTab="Perfil">
    {error ? <><AccessNotice>{error}</AccessNotice><VimaButton label="Reintentar" onPress={() => {
      setError(''); setAttempt(value => value + 1);
    }} /></> : <AccessCard><JourneyLoading label="Cargando perfil…" /></AccessCard>}
  </AccessFrame>;
  const initials = account.displayName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const canDrive = account.capabilities.includes('driver');
  return <AccessFrame title="Mi perfil" passengerTab="Perfil">
    <AccessCard>
      <HorizonBanner />
      <View style={styles.identity}>
        <View accessibilityLabel="Avatar con tus iniciales" style={[styles.avatar, { backgroundColor: theme.roles.positiveWash }]}>
          <VimaText variant="h2" style={{ color: theme.roles.positiveStrong }}>{initials}</VimaText>
        </View>
        <View style={{alignItems:"center"}}><VimaText variant="h3" style={{textAlign:"center"}}>{account.displayName}</VimaText>
          <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>Cuenta de pasajero</VimaText>
          {account.signInProvider && <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>
            {account.signInProvider === 'google' ? 'Google vinculado' : 'Cuenta vinculada por teléfono'}
          </VimaText>}
        </View>
      </View>
      {nameDraft === undefined ? <VimaButton secondary compact label="Editar nombre" disabled={busy || confirmLogout}
        onPress={() => { setNameDraft(account.displayName); setNameError(''); }} /> : <>
        <VimaText variant="caption">Nombre visible en Vima</VimaText>
        <TextInput accessibilityLabel="Nombre visible en Vima" value={nameDraft} onChangeText={setNameDraft} editable={!savingName}
          autoCapitalize="words" maxLength={100} style={[styles.input, {color:theme.roles.textPrimary,borderColor:theme.roles.border}]} />
        {nameError && <AccessNotice>{nameError}</AccessNotice>}
        <VimaButton label="Guardar nombre" loading={savingName} onPress={() => { void saveName(); }} />
        <VimaButton secondary compact label="Cancelar edición" disabled={savingName} onPress={() => setNameDraft(undefined)} />
      </>}
    </AccessCard>
    <ProfileSection title="Tu actividad">
      <ProfileLink icon="clock" title="Viajes" detail="Historial y valoraciones" disabled={busy}
        onPress={() => router.replace('/trips' as Href)} />
      <ProfileLink icon="payment" title="Pagos" detail="Recibos de efectivo" disabled={busy}
        onPress={() => router.replace('/payments' as Href)} />
      <ProfileLink icon="star" title="Lugares guardados" detail="Edita Casa, Trabajo y Favoritos" disabled={busy}
        onPress={() => router.dismissTo({ pathname: '/passenger', params: { panel: 'saved' } } as Href)} />
    </ProfileSection>
    <VimaText variant="h3" accessibilityRole="header" style={styles.heading}>Preferencias</VimaText>
    <AccessCard>
      <AccessAction label="Cambiar apariencia" disabled={busy} onPress={control.toggleTheme} style={styles.row}>
        <VimaGlyph name={control.name === 'dark' ? 'sun' : 'moon'} color={theme.roles.control} />
        <View style={styles.fill}><VimaText variant="bodyMedium">Apariencia</VimaText>
          <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>{control.name === 'dark' ? 'Oscuro' : 'Claro'} · En toda Vima</VimaText></View>
        <VimaGlyph name="chevron" color={theme.roles.controlMuted} />
      </AccessAction>
      <View style={[styles.divider, { backgroundColor: theme.roles.border }]} />
      <View style={styles.row}><VimaGlyph name="info" color={theme.roles.control} />
        <View style={styles.fill}><VimaText variant="bodyMedium">Movimiento</VimaText>
          <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>
            {policy.reducedMotion ? 'Animaciones reducidas activas' : 'Se respetan los ajustes de tu dispositivo'}
          </VimaText></View></View>
    </AccessCard>
    <RideAlerts owner={account.accountId} />
    <ProfileSection title="Permisos">
      <ProfileLink icon="recenter" title="Ajustes del dispositivo" detail="Ubicación y notificaciones de Vima" disabled={busy}
        onPress={() => { void Linking.openSettings().catch(() =>
          Alert.alert('Ajustes de Vima', 'Abre Ajustes del dispositivo y busca Vima en Aplicaciones.')); }} />
    </ProfileSection>
    <VimaText variant="h3" accessibilityRole="header" style={styles.heading}>Cuenta y sesión</VimaText>
    <AccessCard>{canDrive ? <AccessAction label="Cambiar a modo conductor" disabled={busy || confirmLogout || savingName} onPress={() => {
      router.dismissAll(); router.replace('/driver' as Href);
    }} style={styles.row}>
      <VimaGlyph name="car" color={theme.roles.positiveStrong} />
      <View style={styles.fill}><VimaText variant="bodyMedium">Cambiar a modo conductor</VimaText>
        <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>Modo pasajero activo</VimaText></View>
      <VimaGlyph name="chevron" color={theme.roles.controlMuted} />
    </AccessAction> : <View style={styles.row}><VimaGlyph name="car" color={theme.roles.warning} />
      <View style={styles.fill}><VimaText variant="bodyMedium">Para conducir con Vima</VimaText>
        <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>Necesitas aprobación y un perfil vehicular completo.</VimaText>
      </View></View>}</AccessCard>
    {confirmLogout ? <AccessCard>
      <VimaText variant="bodyMedium">¿Cerrar sesión en este dispositivo?</VimaText>
      <VimaText variant="bodySmall">Podrás volver a entrar con la misma cuenta.</VimaText>
      <VimaButton danger label="Confirmar cierre de sesión" loading={busy} onPress={() => { void logout(); }} />
      <VimaButton secondary label="Conservar sesión" disabled={busy} onPress={() => setConfirmLogout(false)} />
    </AccessCard> : <VimaButton secondary danger label="Cerrar sesión" disabled={savingName} onPress={() => setConfirmLogout(true)} />}
    {error ? <AccessNotice>{error}</AccessNotice> : null}
    <AboutVima />
  </AccessFrame>;
}
function ProfileSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <>
    <VimaText variant="h3" accessibilityRole="header" style={styles.heading}>{title}</VimaText>
    <AccessCard>{children}</AccessCard>
  </>;
}

function ProfileLink({ icon, title, detail, disabled, onPress }: {
  icon: VimaGlyphName; title: string; detail: string; disabled: boolean; onPress: () => void;
}) {
  const { roles } = useVimaTheme();
  return <AccessAction label={title} onPress={onPress} disabled={disabled} style={styles.row}>
    <View style={[styles.shortcutIcon, { backgroundColor: roles.positiveWash }]}>
      <VimaGlyph name={icon} color={roles.positiveStrong} />
    </View>
    <View style={styles.fill}>
      <VimaText variant="bodyMedium">{title}</VimaText>
      <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>{detail}</VimaText>
    </View>
    <VimaGlyph name="chevron" color={roles.controlMuted} />
  </AccessAction>;
}

const styles = StyleSheet.create({
  input: {minHeight:48,borderWidth:1,borderRadius:12,paddingHorizontal:12,fontSize:16},
  heading: {textAlign:'center'},
  shortcutIcon:{width:40,height:40,borderRadius:14,alignItems:'center',justifyContent:'center'},
  fill: { flex: 1 }, identity: { alignItems: "center", gap: 8 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }, divider: { height: 1 },
});
