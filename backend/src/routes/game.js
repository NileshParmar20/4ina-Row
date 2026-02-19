const express  = require("express");
const { Op }   = require("sequelize");
const auth     = require("../middleware/auth");
const GameLog  = require("../models/GameLog");
const router   = express.Router();

// GET /api/game/history?limit=10&page=1
router.get("/history", auth, async (req, res) => {
  try {
    const limit  = Math.min(Number(req.query.limit) || 10, 50);
    const page   = Math.max(Number(req.query.page)  || 1, 1);
    const offset = (page - 1) * limit;

    // JSONB @> operator: find rows where players array contains object with this userID
    const { count, rows: games } = await GameLog.findAndCountAll({
      where: {
        players: {
          [Op.contains]: [{ userID: req.user.id }],
        },
      },
      // Exclude heavy JSONB columns from list view
      attributes: { exclude: ["moveHistory", "finalBoard"] },
      order:  [["startedAt", "DESC"]],
      limit,
      offset,
    });

    res.json({ total: count, page, limit, games });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

// GET /api/game/:gameID — full detail including moveHistory and finalBoard
router.get("/:gameID", auth, async (req, res) => {
  try {
    const game = await GameLog.findOne({ where: { gameID: req.params.gameID } });
    if (!game) return res.status(404).json({ error: "Game not found" });
    res.json(game);
  } catch {
    res.status(500).json({ error: "Failed to fetch game" });
  }
});

module.exports = router;