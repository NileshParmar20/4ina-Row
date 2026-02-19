import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import useAuthStore from "./stores/authStore";
import { useSocket } from "./hooks/useSocket";
import ToastContainer from "./components/UI/Toast";

import Login       from "./pages/Login";
import Lobby       from "./pages/Lobby";
import GameRoom    from "./pages/GameRoom";
import Leaderboard from "./pages/Leaderboard";

function SocketInit() {
  useSocket();
  return null;
}

function RequireAuth({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}

function RedirectIfAuthed({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
  if (isAuthenticated) return <Navigate to="/lobby" replace />;
  return children;
}

export default function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());

  return (
    <BrowserRouter>
      {isAuthenticated && <SocketInit />}
      {/* Global toast overlay — renders on top of everything */}
      <ToastContainer />
      <Routes>
        <Route path="/login" element={
          <RedirectIfAuthed><Login /></RedirectIfAuthed>
        } />
        <Route path="/lobby" element={
          <RequireAuth><Lobby /></RequireAuth>
        } />
        <Route path="/game" element={
          <RequireAuth><GameRoom /></RequireAuth>
        } />
        <Route path="/leaderboard" element={
          <RequireAuth><Leaderboard /></RequireAuth>
        } />
        <Route path="*" element={<Navigate to="/lobby" replace />} />
      </Routes>
    </BrowserRouter>
  );
}