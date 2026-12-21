import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export const googleAccess = Platform.OS === 'android';

export async function chooseGoogleAccount(clientId: string, nonce: string) {
  const picker = requireOptionalNativeModule<{
    chooseAccount(clientId: string, nonce: string): Promise<string | null>;
  }>('VimaGoogle');
  if (!picker) throw new Error('google_build_required');
  try {
    return await picker.chooseAccount(clientId, nonce);
  } catch {
    throw new Error('google_picker_unavailable');
  }
}
