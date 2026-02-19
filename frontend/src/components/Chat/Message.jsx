import React from "react";
import useAuthStore from "../../stores/authStore";

export default function Message({ from, message, timestamp }) {
  const user   = useAuthStore((s) => s.user);
  const isMe   = from === user?.username;
  const time   = new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className={`flex flex-col ${isMe ? "items-end" : "items-start"} mb-2 animate-fade-in`}>
      <span className="text-xs text-white/40 mb-0.5 px-1">{from} · {time}</span>
      <div
        className={`
          max-w-[85%] px-3 py-2 rounded-2xl text-sm font-body leading-snug
          ${isMe
            ? "bg-brand-600 text-white rounded-br-sm"
            : "bg-white/10 text-white/90 rounded-bl-sm"
          }
        `}
      >
        {message}
      </div>
    </div>
  );
}
