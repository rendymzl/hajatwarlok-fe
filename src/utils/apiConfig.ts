// API configuration utility
// Use relative paths for API calls to avoid mixed content issues in development
// Vite will proxy these requests to the backend server

export function getApiEndpoint(endpoint: string): string {
  // Ensure endpoint starts with a slash
  if (!endpoint.startsWith('/')) {
    endpoint = '/' + endpoint;
  }
  
  // For development, use relative paths which will be proxied by Vite
  // For production, you might want to use the full URL
  if (import.meta.env.DEV) {
    // In development, use relative path for proxying
    return `/api${endpoint}`;
  } else {
    // In production, use full URL (you may need to adjust this)
    const API_BASE_URL = 'http://192.168.1.17:5000';
    return `${API_BASE_URL}${endpoint}`;
  }
}