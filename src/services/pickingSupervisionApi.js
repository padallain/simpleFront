import { API_BASE_URL } from './auth';

export async function pickingRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}/picking-supervision${path}`, {
    credentials: 'include',
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || 'No se pudo consultar picking.');
  return result;
}