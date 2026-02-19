import React, { useState, useRef, useEffect } from "react";
import Message from "./Message";

export default function ChatWindow({ messages = [], onSend, disabled = false }) {
  const [input,  setInput]  = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleSend(e) {
    e.preventDefault();
    const msg = input.trim();
    if (!msg || disabled) return;
    onSend(msg);
    setInput("");
  }

  return (
    <div className="glass flex flex-col h-64 md:h-80">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-white/10 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
        <span className="text-xs font-display font-semibold text-white/60 uppercase tracking-widest">
          Match Chat
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {messages.length === 0 && (
          <p className="text-center text-white/30 text-xs mt-6">
            Say something friendly!
          </p>
        )}
        {messages.map((msg, i) => (
          <Message key={i} {...msg} />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="p-3 border-t border-white/10 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={disabled}
          maxLength={256}
          placeholder={disabled ? "Game over" : "Type a message…"}
          className="
            flex-1 bg-white/5 border border-white/10 rounded-xl
            px-3 py-2 text-sm text-white placeholder-white/30
            focus:outline-none focus:border-brand-500
            disabled:opacity-40 transition
          "
        />
        <button
          type="submit"
          disabled={!input.trim() || disabled}
          className="
            px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500
            text-white text-sm font-semibold
            disabled:opacity-40 transition
          "
        >
          →
        </button>
      </form>
    </div>
  );
}
