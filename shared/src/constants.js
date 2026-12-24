export const NODE_TYPES = Object.freeze({
  CLIENT: "client",
  LOAD_BALANCER: "load_balancer",
  API_GATEWAY: "api_gateway",
  SERVER: "server",
  DATABASE: "database",
  CACHE: "cache",
  QUEUE: "queue",
  EXTERNAL_API: "external_api",
  STORAGE: "storage",
  NOTE: "note",
  ZONE: "zone"
});

export const NODE_TYPE_LIST = Object.freeze(Object.values(NODE_TYPES));

export const NODE_META = Object.freeze({
  client: {
    label: "Client / Browser",
    shortLabel: "Client",
    tier: "Edge",
    accent: "#38BDF8",
    defaultTag: "HTTPS · SPA"
  },
  load_balancer: {
    label: "Load Balancer",
    shortLabel: "Load Balancer",
    tier: "Edge",
    accent: "#22D3EE",
    defaultTag: "L7 · TLS"
  },
  api_gateway: {
    label: "API Gateway",
    shortLabel: "API Gateway",
    tier: "Edge",
    accent: "#818CF8",
    defaultTag: "AUTH · RATE"
  },
  server: {
    label: "Backend Server",
    shortLabel: "Server",
    tier: "Compute",
    accent: "#6366F1",
    defaultTag: "REST · NODE"
  },
  database: {
    label: "Database",
    shortLabel: "Database",
    tier: "Data",
    accent: "#10B981",
    defaultTag: "PRIMARY · DB"
  },
  cache: {
    label: "Redis Cache",
    shortLabel: "Cache",
    tier: "Data",
    accent: "#F43F5E",
    defaultTag: "IN-MEM · TTL"
  },
  queue: {
    label: "Message Queue",
    shortLabel: "Queue",
    tier: "Async & AI",
    accent: "#F59E0B",
    defaultTag: "ASYNC · PUBSUB"
  },
  external_api: {
    label: "External AI / API",
    shortLabel: "AI / API",
    tier: "Async & AI",
    accent: "#A855F7",
    defaultTag: "EXT · LLM"
  },
  storage: {
    label: "Object Storage",
    shortLabel: "Storage",
    tier: "Data",
    accent: "#14B8A6",
    defaultTag: "BLOB · S3"
  },
  note: {
    label: "Architecture Note",
    shortLabel: "Note",
    tier: "Annotations",
    accent: "#94A3B8",
    defaultTag: "NOTE"
  },
  zone: {
    label: "Cloud VPC Zone",
    shortLabel: "VPC Zone",
    tier: "Annotations",
    accent: "#6366F1",
    defaultTag: "SUBNET · VPC"
  }
});

export const FOCUS_MODES = Object.freeze([
  "general",
  "scalability",
  "security",
  "boilerplate"
]);

export const BOARD_ROLES = Object.freeze(["owner", "editor", "viewer"]);
export const COLLABORATOR_ROLES = Object.freeze(["editor", "viewer"]);
export const SEVERITIES = Object.freeze(["high", "medium", "low"]);
export const ISSUE_CATEGORIES = Object.freeze([
  "scalability",
  "security",
  "reliability",
  "performance",
  "maintainability"
]);
export const AI_PROVIDERS = Object.freeze([
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "static-fallback"
]);
export const DELTA_OP_TYPES = Object.freeze([
  "node-move",
  "node-upsert",
  "node-delete",
  "edge-upsert",
  "edge-delete",
  "batch-sync"
]);

export const LIMITS = Object.freeze({
  MAX_NODES_PER_BOARD: 150,
  MAX_EDGES_PER_BOARD: 300,
  MAX_NODE_LABEL_LENGTH: 80,
  MAX_NODE_NOTES_LENGTH: 400,
  MAX_EDGE_LABEL_LENGTH: 60,
  MAX_BOARD_TITLE_LENGTH: 120,
  MAX_SNAPSHOT_LABEL_LENGTH: 80,
  MAX_CUSTOM_PROMPT_LENGTH: 500,
  MAX_SNAPSHOTS_PER_BOARD: 10,
  MAX_REVIEWS_PER_BOARD: 25,
  MAX_BOARDS_PER_USER: 25,
  MAX_HTTP_BODY_SIZE: "100kb",
  MAX_CHAT_MESSAGE_LENGTH: 500,
  MAX_UNDO_HISTORY: 40,
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,
  MAX_NAME_LENGTH: 80
});

export const AVATAR_COLORS = Object.freeze([
  "#38BDF8",
  "#818CF8",
  "#34D399",
  "#FB7185",
  "#FBBF24",
  "#C084FC",
  "#2DD4BF",
  "#F97316"
]);
