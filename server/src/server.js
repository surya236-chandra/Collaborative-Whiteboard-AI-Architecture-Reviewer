import http from "http";
import { getEnv } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { logger } from "./config/logger.js";
import { createApp } from "./app.js";
import { attachSockets } from "./sockets/boardSocket.js";
import { redisService } from "./services/redisService.js";
import { ensureAdminAccount } from "./services/adminSeedService.js";

async function start() {
  const env = getEnv();
  await connectDB(env.MONGO_URI);
  await redisService.connect();
  await ensureAdminAccount();

  // Express application (configured with Helmet, CORS, rate limiters & REST routes in ./app.js)
  const expressApp = createApp();

  // Wrap Express in an HTTP server and attach Socket.io on the same port
  const httpServer = http.createServer(expressApp);
  attachSockets(httpServer, expressApp);

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "ArchBoard AI Express + Socket.io server listening");
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, "Shutting down gracefully...");
    httpServer.close(async () => {
      await redisService.disconnect();
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
  logger.error({ err }, "Failed to start ArchBoard AI Express server");
  process.exit(1);
});
