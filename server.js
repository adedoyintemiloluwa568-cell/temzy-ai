// =====================================
// TEMZY AI - PROFESSIONAL BACKEND
// =====================================

require("dotenv").config();

const express = require("express");
const OpenAI = require("openai");
const path = require("path");
const helmet = require("helmet");
const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const rateLimit = require("express-rate-limit");

const pool = require("./database/connection");
const authRoutes = require("./routes/auth");
const conversationRoutes = require("./routes/conversations");
const { requireAuth } = require("./middleware/auth");

const app = express();

const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === "production";

// Security configuration
if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET is missing from .env");
}

if (process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
}

if (isProduction) {
    app.set("trust proxy", 1);
}

app.use(helmet());

app.use(express.json({
    limit: "20kb"
}));

// =====================================
// RATE LIMITING
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many attempts. Please try again later."
    }
});

const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 15,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// =====================================
// SESSION MANAGEMENT
// =====================================

app.use(session({
    name: "temzy.sid",

    secret: process.env.SESSION_SECRET,

    store: new pgSession({
        pool: pool,
        tableName: "user_sessions",
        createTableIfMissing: true
    }),

    resave: false,
    saveUninitialized: false,

    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000,
        path: "/"
    }
}));

// =====================================
// AUTHENTICATION ROUTES
// =====================================

app.use(
    "/api/auth",
    authLimiter,
    authRoutes
);
app.use("/api/conversations", conversationRoutes);
// =====================================
// WEBSITE FILES
// =====================================

app.use(express.static(
    path.join(__dirname, "public")
));

app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "public", "index.html")
    );
});

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", (req, res) => {
    res.json({
        name: "TEMZY AI",
        status: "online"
    });
});

// =====================================
// CURRENT USER
// =====================================

app.get("/api/auth/me", (req, res) => {
    res.json({
        authenticated: Boolean(
            req.session && req.session.user
        ),
        user: req.session?.user || null
    });
});

// =====================================
// AI CHAT
// =====================================


app.post("/api/chat", chatLimiter, requireAuth, async (req, res) => {
    try {
        const { message, conversationId } = req.body || {};

        const cleanMessage =
            typeof message === "string" ? message.trim() : "";

        if (!cleanMessage) {
            return res.status(400).json({
                success: false,
                error: "Please enter a valid message."
            });
        }

        if (cleanMessage.length > 4000) {
            return res.status(400).json({
                success: false,
                error: "Message is too long."
            });
        }

        if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) {
            return res.status(503).json({
                success: false,
                error: "AI service is not configured."
            });
        }

        const userId = req.session.user.id;
        let activeConversationId = conversationId;

        // CREATE OR VERIFY CONVERSATION
        if (!activeConversationId) {
            const created = await pool.query(
                `INSERT INTO conversations (user_id, title)
                 VALUES ($1, $2)
                 RETURNING id`,
                [userId, "New Conversation"]
            );

            activeConversationId = created.rows[0].id;

        } else {
            if (!/^\d+$/.test(String(activeConversationId))) {
                return res.status(400).json({
                    success: false,
                    error: "Invalid conversation ID."
                });
            }

            const check = await pool.query(
                `SELECT id FROM conversations
                 WHERE id = $1 AND user_id = $2`,
                [activeConversationId, userId]
            );

            if (check.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: "Conversation not found."
                });
            }
        }

        // LOAD PREVIOUS MESSAGES
        const previous = await pool.query(
            `SELECT role, content
             FROM messages
             WHERE conversation_id = $1
             ORDER BY created_at DESC
             LIMIT 12`,
            [activeConversationId]
        );

        const history = previous.rows.reverse();

        // SAVE USER MESSAGE
        await pool.query(
            `INSERT INTO messages
             (conversation_id, role, content)
             VALUES ($1, $2, $3)`,
            [activeConversationId, "user", cleanMessage]
        );

        // UPDATE CONVERSATION TITLE
        await pool.query(
            `UPDATE conversations
             SET title = $1
             WHERE id = $2
             AND title = 'New Conversation'`,
            [cleanMessage.slice(0, 150), activeConversationId]
        );

        // CONNECT TO AI
        const client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });

        const response = await client.responses.create({
            model: process.env.OPENAI_MODEL,

            instructions:
                "You are TEMZY AI, a helpful, friendly and intelligent AI assistant. Give clear and useful answers.",

            input: [
                ...history.map(item => ({
                    role: item.role,
                    content: item.content
                })),
                {
                    role: "user",
                    content: cleanMessage
                }
            ]
        });

        const reply = response.output_text;

        if (!reply) {
            throw new Error("The AI returned an empty response.");
        }

        // SAVE AI RESPONSE
        await pool.query(
            `INSERT INTO messages
             (conversation_id, role, content)
             VALUES ($1, $2, $3)`,
            [activeConversationId, "assistant", reply]
        );

        res.json({
            success: true,
            reply: reply,
            conversationId: activeConversationId
        });
    } catch (error) {
        console.error("========== TEMZY AI CHAT ERROR ==========");
        console.error("Message:", error.message);
        console.error("Status:", error.status);
        console.error("Code:", error.code);
        console.error("Type:", error.type);
        console.error("Request ID:", error.request_id);
        console.error("=========================================");

        const status = Number.isInteger(error.status)
            && error.status >= 400
            && error.status < 600
            ? error.status
            : 500;

        res.status(status).json({
            success: false,
            error: status === 401
                ? "AI authentication failed. Check the API configuration."
                : status === 429
                ? "AI service rate limit or quota reached."
                : status === 500
                ? "TEMZY AI encountered a server error."
                : error.message || "TEMZY AI could not process your message."
        });
    }
    });

// =====================================
// START SERVER
// =====================================
app.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("       TEMZY AI SERVER");
    console.log("--------------------------------");
    console.log(`Server running on port ${PORT}`);
    console.log("--------------------------------");
});// =====================================
