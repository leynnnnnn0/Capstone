const API_BASE_URL_V1 = "http://localhost:8000";

export async function apiV1(endpoint: string) {
  const response = await fetch(`${API_BASE_URL_V1}${endpoint}`);

  if (!response.ok) {
    throw new Error(`API error (${response.status})`);
  }

  return response.json();
}
