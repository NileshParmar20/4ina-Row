import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../services/api";
import Button from "../components/UI/Button";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function Leaderboard() {
  const navigate = useNavigate();
  const [data,    setData]    = useState([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  const LIMIT = 20;

  useEffect(() => {
    fetchPage(page);
  }, [page]);

  async function fetchPage(p) {
    setLoading(true);
    try {
      const { data: res } = await api.get("/leaderboard", {
        params: { limit: LIMIT, offset: (p - 1) * LIMIT },
      });
      setData(res.leaderboard);
      setTotal(res.total);
    } catch {
      setError("Failed to load leaderboard");
    } finally {
      setLoading(false);
    }
  }

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-brand-950 starfield p-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" onClick={() => navigate("/lobby")}>← Lobby</Button>
          <div>
            <h1 className="text-3xl font-display font-bold text-white">🏆 Leaderboard</h1>
            <p className="text-white/40 text-sm">{total} players ranked by wins</p>
          </div>
        </div>

        {/* Table */}
        <div className="glass overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-12 gap-2 px-4 py-3 border-b border-white/10">
            {["#", "Player", "Wins", "Losses", "Draws", "Win %"].map((h, i) => (
              <div
                key={h}
                className={`text-xs font-display font-semibold text-white/40 uppercase tracking-widest
                  ${i === 1 ? "col-span-5" : i === 0 ? "col-span-1" : "col-span-1 text-right"}`}
              >
                {h}
              </div>
            ))}
          </div>

          {/* Rows */}
          {loading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : error ? (
            <p className="text-center text-red-400 py-10">{error}</p>
          ) : (
            data.map((player, i) => (
              <motion.div
                key={player.id}
                className={`
                  grid grid-cols-12 gap-2 px-4 py-3 items-center
                  border-b border-white/5 hover:bg-white/5 transition
                  ${player.rank <= 3 ? "bg-white/[0.02]" : ""}
                `}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
              >
                {/* Rank */}
                <div className="col-span-1 text-sm font-mono font-bold">
                  {player.rank <= 3
                    ? MEDALS[player.rank - 1]
                    : <span className="text-white/30">{player.rank}</span>
                  }
                </div>

                {/* Username */}
                <div className="col-span-5">
                  <span className={`font-display font-semibold text-sm
                    ${player.rank === 1 ? "text-yellow-300 text-neon" : "text-white"}`}
                  >
                    {player.username}
                  </span>
                </div>

                {/* Stats */}
                <div className="col-span-1 text-right text-sm font-mono text-green-400 font-bold">
                  {player.wins}
                </div>
                <div className="col-span-1 text-right text-sm font-mono text-red-400">
                  {player.losses}
                </div>
                <div className="col-span-1 text-right text-sm font-mono text-white/40">
                  {player.draws}
                </div>
                <div className="col-span-1 text-right text-sm font-mono text-brand-300">
                  {player.winRate}%
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            <Button
              variant="secondary"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ← Prev
            </Button>
            <span className="flex items-center px-4 text-white/50 text-sm">
              {page} / {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next →
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
