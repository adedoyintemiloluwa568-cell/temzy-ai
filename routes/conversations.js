const express = require("express");
const pool = require("../database/connection");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);

// CREATE NEW CONVERSATION
router.post("/", async (req, res) => {
    try {
        const result = await pool.query(
            `INSERT INTO conversations (user_id, title)
             VALUES ($1, $2)
             RETURNING id, title, created_at`,
            [req.session.user.id, "New Conversation"]
        );

        res.status(201).json({
            success: true,
            conversation: result.rows[0]
        });

    } catch (error) {
        console.error("CREATE CHAT ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Could not create conversation."
        });
    }
});

// GET CHAT HISTORY
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, title, created_at
             FROM conversations
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [req.session.user.id]
        );

        res.json({
            success: true,
            conversations: result.rows
        });

    } catch (error) {
        console.error("CHAT HISTORY ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Could not load chat history."
        });
    }
});

// GET MESSAGES FROM ONE CONVERSATION
router.get("/:id/messages", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const conversation = await pool.query(
            `SELECT id
             FROM conversations
             WHERE id = $1 AND user_id = $2`,
            [id, req.session.user.id]
        );

        if (conversation.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const result = await pool.query(
            `SELECT id, role, content, created_at
             FROM messages
             WHERE conversation_id = $1
             ORDER BY created_at ASC`,
            [id]
        );

        res.json({
            success: true,
            messages: result.rows
        });

    } catch (error) {
        console.error("LOAD MESSAGES ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Could not load messages."
        });
    }
});

// DELETE CONVERSATION
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const result = await pool.query(
            `DELETE FROM conversations
             WHERE id = $1 AND user_id = $2
             RETURNING id`,
            [id, req.session.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        res.json({
            success: true,
            message: "Conversation deleted."
        });

    } catch (error) {
        console.error("DELETE CHAT ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Could not delete conversation."
        });
    }
});

module.exports = router;
