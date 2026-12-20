import type {
  AssistantChatResponse,
  AssistantStatusResponse,
  BatchPredictResponse,
  CompareResponse,
  FilterOptions,
  HealthResponse,
  InsightsData,
  PaginatedPlayers,
  PlayerDetail,
  PredictRequest,
  PredictResponse,
  SimilarPlayersResponse,
  SquadAnalyzeResponse,
} from "@/types/pitchiq";

const RAW_API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/$/, "");
export const API_BASE = RAW_API.endsWith("/api/v1") ? RAW_API : `${RAW_API}/api/v1`;
export const SERVER_ORIGIN = API_BASE.replace(/\/api\/v1$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (typeof err?.detail === "string") detail = err.detail;
      else if (Array.isArray(err?.detail)) {
        detail = err.detail.map((e: { msg?: string }) => e.msg).join(", ");
      }
    } catch {
      // ignore JSON parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>("/health"),

  getFilterOptions: () => request<FilterOptions>("/players/filters"),

  getPlayers: (params: Record<string, string | number | undefined | null>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        qs.set(k, String(v));
      }
    });
    return request<PaginatedPlayers>(`/players?${qs.toString()}`);
  },

  getPlayer: (id: number) => request<PlayerDetail>(`/players/${id}`),

  getSimilarPlayers: (id: number, k = 5) =>
    request<SimilarPlayersResponse>(`/players/${id}/similar?k=${k}`),

  predict: (payload: PredictRequest) =>
    request<PredictResponse>("/predict", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  predictBatch: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<BatchPredictResponse>("/predict/batch", {
      method: "POST",
      body: fd,
    });
  },

  compare: (playerIds: number[]) =>
    request<CompareResponse>("/compare", {
      method: "POST",
      body: JSON.stringify({ player_ids: playerIds }),
    }),

  analyzeSquad: (playerIds: number[]) =>
    request<SquadAnalyzeResponse>("/squad/analyze", {
      method: "POST",
      body: JSON.stringify({ player_ids: playerIds }),
    }),

  getInsights: () => request<InsightsData>("/insights"),

  getAssistantStatus: () => request<AssistantStatusResponse>("/assistant/status"),

  chatAssistant: (
    message: string,
    history: { role: "user" | "assistant"; content: string }[]
  ) =>
    request<AssistantChatResponse>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ message, history }),
    }),
};
