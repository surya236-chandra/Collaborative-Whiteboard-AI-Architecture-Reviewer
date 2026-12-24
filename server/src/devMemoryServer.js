import http from "http";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB, disconnectDB } from "./config/db.js";
import { getEnv, resetEnvCacheForTest } from "./config/env.js";
import { logger } from "./config/logger.js";
import { createApp } from "./app.js";
import { attachSockets } from "./sockets/boardSocket.js";
import { redisService } from "./services/redisService.js";
import { ensureAdminAccount } from "./services/adminSeedService.js";

async function startLocalMemoryDev() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  process.env.NODE_ENV = "development";
  process.env.PORT = process.env.PORT || "5000";
  process.env.MONGO_URI = uri;
  process.env.JWT_ACCESS_SECRET =
    process.env.JWT_ACCESS_SECRET || "local_dev_access_secret_key_change_in_production_123456";
  process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET || "local_dev_refresh_secret_key_change_in_production_678901";
  process.env.CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
  process.env.COOKIE_SECURE = "false";
  resetEnvCacheForTest();

  const env = getEnv();
  await connectDB(env.MONGO_URI);
  await redisService.connect();
  await ensureAdminAccount();

  const expressApp = createApp();
  const httpServer = http.createServer(expressApp);
  attachSockets(httpServer, expressApp);

  httpServer.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, mode: "local-memory-mongodb" },
      "ArchBoard AI Express + Socket.io dev server listening at http://localhost:5000"
    );
  });

  const shutdown = async () => {
    httpServer.close(async () => {
      await disconnectDB();
      await mongod.stop();
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

startLocalMemoryDev().catch((err) => {
  logger.error({ err }, "Failed to start local memory dev server");
  process.exit(1);
});
