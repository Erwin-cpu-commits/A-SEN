import type {
  BillScanResponse,
  DonationScanResponse,
  ImagePayload,
  PackagingScanResponse,
  TruckScanResponse,
  VerifyDisposalResponse,
  WasteScanResponse,
} from '../types';

async function postJson<T>(endpoint: string, body: unknown): Promise<T> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status}).`);
  }
  return data;
}

export function scanWasteImage(image: ImagePayload): Promise<WasteScanResponse> {
  return postJson<WasteScanResponse>('/api/scan/waste', { image });
}

export function verifyDisposalVideo(
  frames: ImagePayload[],
  itemName: string
): Promise<VerifyDisposalResponse> {
  return postJson<VerifyDisposalResponse>('/api/verify/disposal', {
    frames,
    itemName,
  });
}

export function scanTruckImage(image: ImagePayload): Promise<TruckScanResponse> {
  return postJson<TruckScanResponse>('/api/scan/truck', { image });
}

export function scanBillImage(image: ImagePayload): Promise<BillScanResponse> {
  return postJson<BillScanResponse>('/api/scan/bill', { image });
}

export function scanPackagingImage(image: ImagePayload): Promise<PackagingScanResponse> {
  return postJson<PackagingScanResponse>('/api/scan/packaging', { image });
}

export function scanDonationImage(image: ImagePayload): Promise<DonationScanResponse> {
  return postJson<DonationScanResponse>('/api/scan/donation', { image });
}

export async function checkServerHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, aiConfigured: false };
    return (await res.json()) as { ok: boolean; aiConfigured: boolean };
  } catch {
    return { ok: false, aiConfigured: false };
  }
}
