export interface FeatureContribution {
  feature: string;
  label: string;
  value: string | number | null;
  contribution: number;
  direction: "positive" | "negative";
}

export interface ModelInfo {
  name: string;
  test_accuracy: number;
  test_roc_auc_macro: number;
  baseline_accuracy: number;
}

export interface PlayerSummary {
  id: number;
  fullname: string;
  firstname: string;
  lastname: string;
  image_path?: string | null;
  has_photo: boolean;
  dateofbirth?: string | null;
  age?: number | null;
  gender?: string | null;
  battingstyle?: string | null;
  bowlingstyle?: string | null;
  position: string;
  continent_name?: string | null;
  country_name?: string | null;
  country_image_path?: string | null;
  source: string;
  predicted_role?: string | null;
  probabilities: Record<string, number>;
  confidence?: number | null;
  cluster_id?: number | null;
}

export interface PlayerDetail extends PlayerSummary {
  raw_position?: string | null;
  raw_playing_role?: string | null;
  cricinfo_id?: string | null;
  updated_at?: string | null;
  cluster_label?: string | null;
  top_features: FeatureContribution[];
  model_info?: ModelInfo | null;
}

export interface PaginatedPlayers {
  items: PlayerSummary[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface FilterOptions {
  countries: string[];
  continents: string[];
  roles: string[];
  batting_styles: string[];
  bowling_styles: string[];
  sources: string[];
}

export interface PredictRequest {
  battingstyle?: string | null;
  bowlingstyle?: string | null;
  dateofbirth?: string | null;
  age?: number | null;
  gender?: "m" | "f";
  country_name: string;
  continent_name?: string | null;
  has_photo?: boolean;
  include_similar?: boolean;
  similar_k?: number;
  /** Existing player's record timestamp; needed to reproduce their stored prediction. */
  updated_at?: string | null;
}

export interface SimilarPlayerItem {
  player: PlayerSummary;
  similarity: number;
}

export interface PredictResponse {
  predicted_role: string;
  confidence: number;
  probabilities: Record<string, number>;
  top_features: FeatureContribution[];
  model_info: ModelInfo;
  cluster_id?: number | null;
  cluster_label?: string | null;
  similar_players?: SimilarPlayerItem[] | null;
}

export interface BatchPredictRow {
  row_index: number;
  fullname?: string | null;
  country_name?: string | null;
  actual_position?: string | null;
  predicted_role: string;
  confidence: number;
  probabilities: Record<string, number>;
}

export interface BatchPredictResponse {
  count: number;
  predictions: BatchPredictRow[];
}

export interface SimilarPlayersResponse {
  player_id: number;
  cluster_id: number;
  cluster_label: string;
  similar_players: SimilarPlayerItem[];
}

export interface RadarPoint {
  metric: string;
  values: Record<string, number>;
}

export interface CompareResponse {
  players: PlayerSummary[];
  radar_data: RadarPoint[];
}

export interface SquadSuggestion {
  issue: string;
  recommendation: string;
  suggested_players: PlayerSummary[];
}

export interface SquadAnalyzeResponse {
  players: PlayerSummary[];
  balance_score: number;
  role_counts: Record<string, number>;
  predicted_role_counts: Record<string, number>;
  bowling_mix: Record<string, number>;
  handedness_mix: Record<string, number>;
  average_age?: number | null;
  strengths: string[];
  weaknesses: string[];
  suggestions: SquadSuggestion[];
}

export interface InsightsData {
  summary: {
    total_players: number;
    total_countries: number;
    total_teams: number;
    best_model: string;
    test_accuracy: number;
    test_roc_auc_macro: number;
    baseline_accuracy: number;
  };
  role_distribution: { role: string; count: number }[];
  source_distribution: { source: string; count: number }[];
  roles_by_country: {
    country: string;
    Batsman: number;
    Bowler: number;
    Allrounder: number;
    Wicketkeeper: number;
    total: number;
  }[];
  age_distribution: { bucket: string; count: number }[];
  bowling_styles: { bowling_style: string; count: number }[];
  model_comparison: {
    model: string;
    accuracy: number;
    balanced_accuracy: number;
    f1_macro: number;
    roc_auc_macro: number;
    mcc: number;
  }[];
  per_class_auc: Record<string, Record<string, number>>;
  feature_importance: { feature: string; importance: number }[];
  clustering: Record<string, Record<string, number>>;
  smote: Record<string, Record<string, number>>;
  figures: { filename: string; title: string; url: string }[];
}

export interface AssistantToolTrace {
  tool: string;
  arguments: Record<string, unknown>;
  summary: string;
}

export interface AssistantChatResponse {
  reply: string;
  tools_used: AssistantToolTrace[];
  cited_players: PlayerSummary[];
}

export interface AssistantStatusResponse {
  enabled: boolean;
  provider?: string | null;
  model?: string | null;
}

export interface HealthResponse {
  status: string;
  version: string;
  players_count: number;
  teams_count: number;
  model_loaded: boolean;
  assistant_enabled: boolean;
}
