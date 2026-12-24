import { LIMITS, analyzeGraph } from "@archboard/shared";
import { Board } from "../models/Board.js";
import { Review } from "../models/Review.js";
import { User } from "../models/User.js";
import { AppError } from "../middleware/errorHandler.js";
import { resolveBoardRole } from "../middleware/boardRbacMiddleware.js";
import { computeGraphHash } from "../services/graphHashService.js";
import { redisService } from "../services/redisService.js";
import { metricsService } from "../services/metricsService.js";
import {
  generateArchitectureFromPrompt,
  gradeMockInterviewAnswer,
  runArchitectureCopilot,
  runArchitectureReview,
  startMockInterview
} from "../services/geminiService.js";

const ONE_HOUR_SECONDS = 3600;

function formatReviewDoc(doc, cached = false) {
  return {
    id: doc._id.toString(),
    boardId: doc.boardId.toString(),
    focusMode: doc.focusMode,
    customPrompt: doc.customPrompt || "",
    provider: doc.provider,
    cached,
    score: doc.score,
    summary: doc.summary,
    strengths: doc.strengths || [],
    staticFindings: doc.staticFindings || [],
    issues: doc.issues || [],
    suggestedPatches: doc.suggestedPatches || [],
    boilerplateCode: doc.boilerplateCode || {
      language: "javascript",
      filename: "starter.js",
      code: ""
    },
    createdAt: doc.createdAt
  };
}

export function createAIController({ aiClientOverride = null } = {}) {
  async function reviewBoard(req, res, next) {
    try {
      const { boardId, nodes, edges, focusMode, customPrompt } = req.body;
      const board = await Board.findById(boardId);
      if (!board) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Architecture board not found"));
      }

      const role = resolveBoardRole(board, req.user.id);
      if (role !== "owner" && role !== "editor") {
        return next(
          new AppError(403, "FORBIDDEN", "Only board owners and editors can run AI reviews")
        );
      }

      const analysis = analyzeGraph(nodes, edges);
      if (analysis.metrics.nodeCount === 0) {
        return next(
          new AppError(
            400,
            "EMPTY_DIAGRAM",
            "Add at least one architecture component before running an AI review"
          )
        );
      }

      const graphHash = computeGraphHash({ nodes, edges, focusMode, customPrompt });
      const redisCacheKey = `cache:review:${board._id.toString()}:${graphHash}`;

      // 1. Short-lived Redis hot cache check (sub-ms, 0 AI quota burned)
      const hotCached = await redisService.getJSON(redisCacheKey);
      if (hotCached) {
        metricsService.recordAiCache(true);
        res.setHeader("X-Cache", "HIT");
        res.setHeader("X-Cache-Store", redisService.getStatus().mode);
        return res.status(200).json({
          review: { ...hotCached, cached: true },
          cached: true
        });
      }

      // 2. Persistent MongoDB SHA-256 cache check (backfills Redis)
      const cachedDoc = await Review.findOne({ boardId: board._id, graphHash })
        .sort({ createdAt: -1 })
        .lean();

      if (cachedDoc) {
        metricsService.recordAiCache(true);
        const formattedHit = formatReviewDoc(cachedDoc, true);
        await redisService.setJSON(redisCacheKey, formattedHit, ONE_HOUR_SECONDS);
        res.setHeader("X-Cache", "HIT");
        res.setHeader("X-Cache-Store", "mongodb");
        return res.status(200).json({
          review: formattedHit,
          cached: true
        });
      }

      metricsService.recordAiCache(false);

      // 3. Cache MISS -> Enforce per-user Redis hourly quota (configurable by Admin)
      const maxPerHour = req.user.quota?.maxAiReviewsPerHour ?? 10;
      const quotaKey = `quota:review:${req.user.id}`;
      const currentUsed = await redisService.getNumber(quotaKey);
      if (currentUsed >= maxPerHour) {
        const ttl = (await redisService.memory?.ttl?.(quotaKey)) || ONE_HOUR_SECONDS;
        res.setHeader("Retry-After", String(Math.max(1, ttl)));
        return next(
          new AppError(
            429,
            "TOO_MANY_REQUESTS",
            `Hourly AI review quota reached (${maxPerHour}/hour for your account). Cached diagrams remain free.`
          )
        );
      }
      await redisService.incrWithTTL(quotaKey, ONE_HOUR_SECONDS);

      const io = req.app.get("io");
      if (io) {
        io.to(board.roomId).emit("ai-review-started", {
          triggeredBy: { id: req.user.id, name: req.user.name },
          focusMode
        });
      }

      const { provider, review } = await runArchitectureReview({
        boardTitle: board.title,
        nodes,
        edges,
        focusMode,
        customPrompt,
        analysis,
        aiClientOverride
      });

      const saved = await Review.create({
        boardId: board._id,
        requestedBy: req.user.id,
        graphHash,
        focusMode,
        customPrompt,
        provider,
        score: review.score,
        summary: review.summary,
        strengths: review.strengths,
        staticFindings: analysis.findings.map((f) => ({
          ruleId: f.ruleId,
          severity: f.severity,
          title: f.title,
          affectedNodeIds: f.affectedNodeIds,
          affectedEdgeIds: f.affectedEdgeIds
        })),
        issues: review.issues,
        suggestedPatches: review.suggestedPatches,
        boilerplateCode: review.boilerplateCode
      });

      // Atlas M0 FIFO cap: retain newest 25 reviews per board
      const overflow = await Review.find({ boardId: board._id })
        .sort({ createdAt: -1 })
        .skip(LIMITS.MAX_REVIEWS_PER_BOARD)
        .select("_id")
        .lean();

      if (overflow.length > 0) {
        await Review.deleteMany({ _id: { $in: overflow.map((d) => d._id) } });
      }

      await Promise.all([
        Board.findByIdAndUpdate(board._id, { $set: { lastReviewScore: saved.score } }),
        User.findByIdAndUpdate(req.user.id, {
          $inc: { "usage.totalAiReviews": 1 },
          $set: { "usage.lastActiveAt": new Date() }
        })
      ]);

      const formatted = formatReviewDoc(saved.toObject(), false);
      await redisService.setJSON(redisCacheKey, formatted, ONE_HOUR_SECONDS);

      if (io) {
        io.to(board.roomId).emit("ai-review-completed", {
          review: formatted,
          cached: false
        });
      }

      res.setHeader("X-Cache", "MISS");
      return res.status(200).json({
        review: formatted,
        cached: false
      });
    } catch (err) {
      return next(err);
    }
  }

  async function listReviews(req, res, next) {
    try {
      const { boardId } = req.params;
      const board = await Board.findById(boardId).lean();
      if (!board) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Architecture board not found"));
      }

      const role = resolveBoardRole(board, req.user?.id || null);
      if (!role) {
        return next(
          new AppError(req.user ? 403 : 401, req.user ? "FORBIDDEN" : "UNAUTHORIZED", "Access denied")
        );
      }

      const docs = await Review.find({ boardId: board._id })
        .sort({ createdAt: -1 })
        .limit(LIMITS.MAX_REVIEWS_PER_BOARD)
        .lean();

      const reviews = docs.map((d) => formatReviewDoc(d, false));
      const scoreHistory = [...reviews]
        .reverse()
        .map((r) => ({ id: r.id, score: r.score, createdAt: r.createdAt, focusMode: r.focusMode }));

      return res.status(200).json({ reviews, scoreHistory });
    } catch (err) {
      return next(err);
    }
  }

  async function generateDiagram(req, res, next) {
    try {
      const { roomId, prompt } = req.body;
      const board = await Board.findOne({ roomId }).lean();
      if (!board) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Architecture board not found"));
      }

      const role = resolveBoardRole(board, req.user.id);
      if (role !== "owner" && role !== "editor") {
        return next(
          new AppError(403, "FORBIDDEN", "Only board owners and editors can generate diagrams")
        );
      }

      const maxGen = req.user.quota?.maxAiGeneratesPerHour ?? 5;
      const genKey = `quota:generate:${req.user.id}`;
      const usedGen = await redisService.getNumber(genKey);
      if (usedGen >= maxGen) {
        res.setHeader("Retry-After", String(ONE_HOUR_SECONDS));
        return next(
          new AppError(
            429,
            "TOO_MANY_REQUESTS",
            `Hourly AI diagram generation quota reached (${maxGen}/hour for your account).`
          )
        );
      }
      await redisService.incrWithTTL(genKey, ONE_HOUR_SECONDS);

      const generated = await generateArchitectureFromPrompt({
        prompt,
        aiClientOverride
      });

      await User.findByIdAndUpdate(req.user.id, {
        $inc: { "usage.totalAiGenerates": 1 },
        $set: { "usage.lastActiveAt": new Date() }
      });

      return res.status(200).json(generated);
    } catch (err) {
      return next(err);
    }
  }

  async function copilotAsk(req, res, next) {
    try {
      const { boardId, nodes, edges, question } = req.body;
      const board = await Board.findById(boardId).lean();
      if (!board) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Architecture board not found"));
      }
      const role = resolveBoardRole(board, req.user.id);
      if (!role) {
        return next(new AppError(403, "FORBIDDEN", "Access denied to this architecture board"));
      }

      const maxPerHour = Math.max(15, (req.user.quota?.maxAiReviewsPerHour ?? 10) * 2);
      const quotaKey = `quota:copilot:${req.user.id}`;
      const used = await redisService.getNumber(quotaKey);
      if (used >= maxPerHour) {
        res.setHeader("Retry-After", String(ONE_HOUR_SECONDS));
        return next(
          new AppError(
            429,
            "TOO_MANY_REQUESTS",
            `Hourly AI Co-Pilot quota reached (${maxPerHour}/hour).`
          )
        );
      }
      await redisService.incrWithTTL(quotaKey, ONE_HOUR_SECONDS);

      const analysis = analyzeGraph(nodes, edges);
      const result = await runArchitectureCopilot({
        boardTitle: board.title,
        nodes,
        edges,
        analysis,
        question,
        aiClientOverride
      });
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }

  async function interviewStart(req, res, next) {
    try {
      const { boardId, nodes, edges, level } = req.body;
      const board = await Board.findById(boardId).lean();
      if (!board) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Architecture board not found"));
      }
      const role = resolveBoardRole(board, req.user.id);
      if (!role) {
        return next(new AppError(403, "FORBIDDEN", "Access denied to this architecture board"));
      }

      const analysis = analyzeGraph(nodes, edges);
      if (analysis.metrics.nodeCount === 0) {
        return next(
          new AppError(
            400,
            "EMPTY_DIAGRAM",
            "Add at least one architecture component before starting a mock interview"
          )
        );
      }

      const result = await startMockInterview({
        boardTitle: board.title,
        nodes,
        edges,
        analysis,
        level,
        aiClientOverride
      });
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }

  async function interviewGrade(req, res, next) {
    try {
      const { boardId, nodes, edges, question, answer } = req.body;
      const board = await Board.findById(boardId).lean();
      if (!board) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Architecture board not found"));
      }
      const role = resolveBoardRole(board, req.user.id);
      if (!role) {
        return next(new AppError(403, "FORBIDDEN", "Access denied to this architecture board"));
      }

      const analysis = analyzeGraph(nodes, edges);
      const result = await gradeMockInterviewAnswer({
        boardTitle: board.title,
        nodes,
        edges,
        analysis,
        question,
        answer,
        aiClientOverride
      });
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }

  return {
    reviewBoard,
    listReviews,
    generateDiagram,
    copilotAsk,
    interviewStart,
    interviewGrade
  };
}
