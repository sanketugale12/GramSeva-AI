import axios from 'axios';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

export function extractApiError(err: unknown, fallback = 'Operation failed. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: string; error?: string } | undefined)?.detail ||
      (err.response?.data as { error?: string } | undefined)?.error;
    if (detail) return detail;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
