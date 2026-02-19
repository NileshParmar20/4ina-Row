import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import useAuthStore from "../stores/authStore";
import Button from "../components/UI/Button";

export default function Login() {
  const navigate  = useNavigate();
  const { login, register } = useAuthStore();

  const [mode,     setMode]     = useState("login"); // 'login' | 'register'
  const [username, setUsername] = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(username, email, password);
      }
      navigate("/lobby");
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen starfield bg-brand-950 flex items-center justify-center p-4">
      {/* Ambient glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-brand-700/20 blur-3xl" />
      </div>

      <motion.div
        className="w-full max-w-md"
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-1.5 mb-3">
            {["🔴","🟡","🔴","🟡"].map((d, i) => (
              <motion.span
                key={i}
                className="text-3xl"
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.08 }}
              >
                {d}
              </motion.span>
            ))}
          </div>
          <h1 className="text-4xl font-display font-bold text-white tracking-tight">
            4 In A Row
          </h1>
          <p className="text-white/40 mt-1 text-sm">Real-time multiplayer · AI opponent</p>
        </div>

        <div className="glass p-8">
          {/* Tab switcher */}
          <div className="flex bg-white/5 rounded-xl p-1 mb-6">
            {["login", "register"].map((m) => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(""); }}
                className={`
                  flex-1 py-2 rounded-lg text-sm font-display font-semibold transition-all
                  ${mode === m
                    ? "bg-brand-600 text-white shadow"
                    : "text-white/50 hover:text-white"
                  }
                `}
              >
                {m === "login" ? "Sign In" : "Register"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <Field
                label="Username" type="text" value={username}
                onChange={setUsername} placeholder="YourName" required
              />
            )}
            <Field
              label="Email" type="email" value={email}
              onChange={setEmail} placeholder="you@example.com" required
            />
            <Field
              label="Password" type="password" value={password}
              onChange={setPassword} placeholder="••••••••" required
            />

            {error && (
              <p className="text-red-400 text-sm text-center animate-shake">{error}</p>
            )}

            <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
              {mode === "login" ? "Sign In →" : "Create Account →"}
            </Button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

function Field({ label, onChange, ...props }) {
  return (
    <div>
      <label className="block text-xs font-display font-semibold text-white/50 uppercase tracking-widest mb-1.5">
        {label}
      </label>
      <input
        {...props}
        onChange={(e) => onChange(e.target.value)}
        className="
          w-full bg-white/5 border border-white/10 rounded-xl
          px-4 py-3 text-white placeholder-white/20
          focus:outline-none focus:border-brand-500 focus:bg-white/8
          transition text-sm
        "
      />
    </div>
  );
}
