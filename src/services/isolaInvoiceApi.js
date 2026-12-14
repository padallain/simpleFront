import { API_BASE_URL } from './auth';

export async function importIsolaPdf(file) {
  const form = new FormData();
  form.append('pdf', file);
  const response = await fetch(`${API_BASE_URL}/isola-invoices/import`, {
    method: 'POST',
    body: form,
    credentials: 'include',
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || 'No se pudo importar el PDF.');
  return result;
}

export async function listIsolaInvoices(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, String(value));
  });
  const response = await fetch(`${API_BASE_URL}/isola-invoices?${query}`, { credentials: 'include' });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || 'No se pudo consultar la facturación.');
  return result;
}

export async function registerIsolaReception(invoiceId, receivedAt) {
  const response = await fetch(`${API_BASE_URL}/isola-invoices/${encodeURIComponent(invoiceId)}/reception`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ receivedAt }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || 'No se pudo registrar la recepción.');
  return result;
}

export async function addIsolaNovelty(invoiceId, text) {
  const response = await fetch(`${API_BASE_URL}/isola-invoices/${encodeURIComponent(invoiceId)}/novelties`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ text }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || 'No se pudo registrar la novedad.');
  return result;
}
