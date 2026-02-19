const express  = require("express");
const { Op }   = require("sequelize");
const User     = require("../models/User");
const router   = express.Router();

// GET /api/leaderboard?limit=20&offset=0
router.get("/", async (req, res) => {
  try {
    const limit  = Math.min(Number(req.query.limit)  || 20, 100);
    const offset = Number(req.query.offset) || 0;

    const { rows: users, count } = await User.findAndCountAll({
      attributes: ["id", "username", "winCount", "lossCount", "drawCount", "createdAt"],
      order: [
        ["winCount",  "DESC"],
        ["lossCount", "ASC"],
        ["username",  "ASC"],
      ],
      limit,
      offset,
    });

    const ranked = users.map((u, i) => ({
      rank:      offset + i + 1,
      id:        u.id,
      username:  u.username,
      wins:      u.winCount,
      losses:    u.lossCount,
      draws:     u.drawCount,
      winRate:   u.winCount + u.lossCount > 0
                   ? ((u.winCount / (u.winCount + u.lossCount)) * 100).toFixed(1)
                   : "0.0",
    }));

    res.json({ total: count, limit, offset, leaderboard: ranked });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch leaderboard" });
  }
});

module.exports = router;
