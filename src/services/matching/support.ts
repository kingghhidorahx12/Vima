export type SupportArea = 'trip' | 'cash';
export type SupportStatus = 'open' | 'reviewing' | 'resolved';
export type SupportReceipt = { readonly id: string; readonly status: SupportStatus };

export function isSupportStatus(value: unknown): value is SupportStatus {
  return value === 'open' || value === 'reviewing' || value === 'resolved';
}

export function decodeSupportReceipt(value: unknown): SupportReceipt | null {
  if (value === null) return null;
  const receipt = value as Partial<SupportReceipt> | undefined;
  if (typeof receipt?.id !== 'string' || !/^[0-9a-f-]{36}$/.test(receipt.id) || !isSupportStatus(receipt.status)) {
    throw new Error('invalid_support_receipt');
  }
  return { id: receipt.id, status: receipt.status };
}
