import { NODE_TYPES } from "./constants.js";

export const STARTER_TEMPLATES = Object.freeze({
  "mern-ecommerce": {
    id: "mern-ecommerce",
    title: "MERN + Redis E-Commerce",
    subtitle: "Scalable storefront with edge load balancing, Redis read-through cache, and async order queue.",
    badge: "Production Ready",
    nodes: [
      {
        id: "zone_vpc",
        type: "cloudZone",
        position: { x: 260, y: 40 },
        style: { width: 760, height: 420 },
        data: { label: "Cloud VPC — Private Tier", archType: NODE_TYPES.ZONE, tag: "VPC · US-EAST", notes: "" }
      },
      {
        id: "n_client",
        type: "archNode",
        position: { x: 30, y: 190 },
        data: { label: "React Storefront", archType: NODE_TYPES.CLIENT, tag: "VITE · HTTPS", notes: "Vercel Hobby SPA" }
      },
      {
        id: "n_lb",
        type: "archNode",
        position: { x: 40, y: 150 },
        parentId: "zone_vpc",
        extent: "parent",
        data: { label: "Edge Load Balancer", archType: NODE_TYPES.LOAD_BALANCER, tag: "TLS · L7", notes: "Routes traffic across API pods" }
      },
      {
        id: "n_api",
        type: "archNode",
        position: { x: 270, y: 150 },
        parentId: "zone_vpc",
        extent: "parent",
        data: { label: "Express API Cluster", archType: NODE_TYPES.SERVER, tag: "NODE · 3x", notes: "Stateless JWT REST API" }
      },
      {
        id: "n_redis",
        type: "archNode",
        position: { x: 520, y: 60 },
        parentId: "zone_vpc",
        extent: "parent",
        data: { label: "Redis Product Cache", archType: NODE_TYPES.CACHE, tag: "TTL · 300s", notes: "Caches hot catalog reads" }
      },
      {
        id: "n_mongo",
        type: "archNode",
        position: { x: 520, y: 185 },
        parentId: "zone_vpc",
        extent: "parent",
        data: { label: "MongoDB Atlas", archType: NODE_TYPES.DATABASE, tag: "PRIMARY · M0", notes: "Orders, users, products" }
      },
      {
        id: "n_queue",
        type: "archNode",
        position: { x: 520, y: 310 },
        parentId: "zone_vpc",
        extent: "parent",
        data: { label: "Order Event Queue", archType: NODE_TYPES.QUEUE, tag: "ASYNC · JOBS", notes: "Async invoices & emails" }
      }
    ],
    edges: [
      { id: "e_1", source: "n_client", target: "n_lb", type: "flowEdge", label: "HTTPS", animated: true },
      { id: "e_2", source: "n_lb", target: "n_api", type: "flowEdge", label: "Round Robin", animated: true },
      { id: "e_3", source: "n_api", target: "n_redis", type: "flowEdge", label: "Read-Through", animated: true },
      { id: "e_4", source: "n_api", target: "n_mongo", type: "flowEdge", label: "Mongoose", animated: true },
      { id: "e_5", source: "n_api", target: "n_queue", type: "flowEdge", label: "Publish Order", animated: true }
    ]
  },

  "rag-ai-pipeline": {
    id: "rag-ai-pipeline",
    title: "RAG AI Document Pipeline",
    subtitle: "Retrieval-Augmented Generation with document ingestion queue, vector DB, and Gemini synthesis.",
    badge: "Gen AI",
    nodes: [
      {
        id: "n_web",
        type: "archNode",
        position: { x: 40, y: 190 },
        data: { label: "Chat Workspace UI", archType: NODE_TYPES.CLIENT, tag: "SSE · STREAM", notes: "Streams grounded answers" }
      },
      {
        id: "n_gw",
        type: "archNode",
        position: { x: 280, y: 190 },
        data: { label: "API Gateway", archType: NODE_TYPES.API_GATEWAY, tag: "JWT · QUOTA", notes: "Per-user AI rate limiting" }
      },
      {
        id: "n_orch",
        type: "archNode",
        position: { x: 530, y: 190 },
        data: { label: "RAG Orchestrator", archType: NODE_TYPES.SERVER, tag: "NODE · PROMPT", notes: "Prompt guard + citation check" }
      },
      {
        id: "n_blob",
        type: "archNode",
        position: { x: 530, y: 360 },
        data: { label: "PDF Blob Storage", archType: NODE_TYPES.STORAGE, tag: "S3 · DOCS", notes: "Uploaded source PDFs" }
      },
      {
        id: "n_vec",
        type: "archNode",
        position: { x: 800, y: 80 },
        data: { label: "Vector Search DB", archType: NODE_TYPES.DATABASE, tag: "HNSW · TOP-K", notes: "Chunk embeddings + metadata" }
      },
      {
        id: "n_cache",
        type: "archNode",
        position: { x: 800, y: 205 },
        data: { label: "Semantic Query Cache", archType: NODE_TYPES.CACHE, tag: "SHA-256", notes: "Avoids duplicate LLM spend" }
      },
      {
        id: "n_llm",
        type: "archNode",
        position: { x: 800, y: 330 },
        data: { label: "Google Gemini 2.5", archType: NODE_TYPES.EXTERNAL_API, tag: "FREE · JSON", notes: "Grounded synthesis + fallback" }
      }
    ],
    edges: [
      { id: "e_r1", source: "n_web", target: "n_gw", type: "flowEdge", label: "HTTPS", animated: true },
      { id: "e_r2", source: "n_gw", target: "n_orch", type: "flowEdge", label: "Authorized", animated: true },
      { id: "e_r3", source: "n_orch", target: "n_vec", type: "flowEdge", label: "Hybrid Search", animated: true },
      { id: "e_r4", source: "n_orch", target: "n_cache", type: "flowEdge", label: "Cache Lookup", animated: true },
      { id: "e_r5", source: "n_orch", target: "n_llm", type: "flowEdge", label: "Grounded Prompt", animated: true },
      { id: "e_r6", source: "n_orch", target: "n_blob", type: "flowEdge", label: "Fetch PDF", animated: true }
    ]
  },

  "realtime-chat": {
    id: "realtime-chat",
    title: "Distributed Real-Time Chat",
    subtitle: "Horizontally scaled Socket.io fleet synchronized via Redis Pub/Sub and persisted via Kafka.",
    badge: "Real-Time",
    nodes: [
      {
        id: "n_mobile",
        type: "archNode",
        position: { x: 40, y: 190 },
        data: { label: "Web & Mobile Clients", archType: NODE_TYPES.CLIENT, tag: "WSS · JWT", notes: "Persistent WebSocket clients" }
      },
      {
        id: "n_lb",
        type: "archNode",
        position: { x: 280, y: 190 },
        data: { label: "Sticky Load Balancer", archType: NODE_TYPES.LOAD_BALANCER, tag: "WSS · STICKY", notes: "Maintains Socket.io affinity" }
      },
      {
        id: "n_ws1",
        type: "archNode",
        position: { x: 540, y: 100 },
        data: { label: "Socket Gateway Pod A", archType: NODE_TYPES.SERVER, tag: "WS · NODE", notes: "Handles active room sockets" }
      },
      {
        id: "n_ws2",
        type: "archNode",
        position: { x: 540, y: 270 },
        data: { label: "Socket Gateway Pod B", archType: NODE_TYPES.SERVER, tag: "WS · NODE", notes: "Handles active room sockets" }
      },
      {
        id: "n_pubsub",
        type: "archNode",
        position: { x: 820, y: 100 },
        data: { label: "Redis Pub/Sub Bus", archType: NODE_TYPES.CACHE, tag: "FAN-OUT", notes: "Cross-pod presence & broadcast" }
      },
      {
        id: "n_kafka",
        type: "archNode",
        position: { x: 820, y: 270 },
        data: { label: "Message Event Stream", archType: NODE_TYPES.QUEUE, tag: "KAFKA", notes: "Durable message ingestion" }
      },
      {
        id: "n_chatdb",
        type: "archNode",
        position: { x: 1080, y: 270 },
        data: { label: "Message History DB", archType: NODE_TYPES.DATABASE, tag: "SHARDED", notes: "Partitioned by roomId" }
      }
    ],
    edges: [
      { id: "e_c1", source: "n_mobile", target: "n_lb", type: "flowEdge", label: "WSS", animated: true },
      { id: "e_c2", source: "n_lb", target: "n_ws1", type: "flowEdge", label: "Route", animated: true },
      { id: "e_c3", source: "n_lb", target: "n_ws2", type: "flowEdge", label: "Route", animated: true },
      { id: "e_c4", source: "n_ws1", target: "n_pubsub", type: "flowEdge", label: "Pub/Sub", animated: true },
      { id: "e_c5", source: "n_ws2", target: "n_pubsub", type: "flowEdge", label: "Pub/Sub", animated: true },
      { id: "e_c6", source: "n_ws1", target: "n_kafka", type: "flowEdge", label: "Enqueue", animated: true },
      { id: "e_c7", source: "n_ws2", target: "n_kafka", type: "flowEdge", label: "Enqueue", animated: true },
      { id: "e_c8", source: "n_kafka", target: "n_chatdb", type: "flowEdge", label: "Batch Write", animated: true }
    ]
  },

  "flawed-monolith": {
    id: "flawed-monolith",
    title: "Fix Me! Anti-Pattern Monolith",
    subtitle: "Intentionally flawed architecture with direct Client-to-DB leak, SPOF server, and orphan node — try AI Review!",
    badge: "Demo Challenge",
    nodes: [
      {
        id: "n_browser",
        type: "archNode",
        position: { x: 60, y: 170 },
        data: { label: "Public Browser App", archType: NODE_TYPES.CLIENT, tag: "UNTRUSTED", notes: "Connects straight to DB & single server" }
      },
      {
        id: "n_mono",
        type: "archNode",
        position: { x: 390, y: 110 },
        data: { label: "Single Node Monolith", archType: NODE_TYPES.SERVER, tag: "1x · SPOF", notes: "No LB, handles auth + heavy jobs inline" }
      },
      {
        id: "n_db",
        type: "archNode",
        position: { x: 710, y: 180 },
        data: { label: "Production SQL DB", archType: NODE_TYPES.DATABASE, tag: "NO CACHE", notes: "Directly queried by browser + monolith" }
      },
      {
        id: "n_orphan",
        type: "archNode",
        position: { x: 390, y: 330 },
        data: { label: "Legacy Reporting Worker", archType: NODE_TYPES.SERVER, tag: "ORPHAN", notes: "Disconnected service left behind" }
      }
    ],
    edges: [
      { id: "e_f1", source: "n_browser", target: "n_mono", type: "flowEdge", label: "HTTP", animated: true },
      { id: "e_f2", source: "n_browser", target: "n_db", type: "flowEdge", label: "Direct SQL!", animated: true },
      { id: "e_f3", source: "n_mono", target: "n_db", type: "flowEdge", label: "Heavy Reads", animated: true }
    ]
  }
});

export const STARTER_TEMPLATE_LIST = Object.freeze(Object.values(STARTER_TEMPLATES));
