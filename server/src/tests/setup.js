import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { resetEnvCacheForTest } from "../config/env.js";
import { redisService } from "../services/redisService.js";

let mongoServer;

export async function setupTestDB() {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  process.env.NODE_ENV = "test";
  process.env.MONGO_URI = uri;
  process.env.REDIS_URL = "";
  process.env.GEMINI_API_KEY = "";
  process.env.SMTP_HOST = "";
  process.env.SMTP_USER = "";
  process.env.SMTP_PASS = "";
  process.env.EMAIL_RELAY_URL = "";
  process.env.EMAIL_RELAY_SECRET = "";
  process.env.JWT_ACCESS_SECRET = "test_access_secret_key_with_more_than_32_characters_12345";
  process.env.JWT_REFRESH_SECRET = "test_refresh_secret_key_with_more_than_32_characters_67890";
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.COOKIE_SECURE = "false";
  resetEnvCacheForTest();

  await mongoose.connect(uri);
}

export async function clearTestDB() {
  await redisService.clearTestStore();
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function teardownTestDB() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}
