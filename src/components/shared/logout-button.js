"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);

    try {
      const response = await fetch("/api/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Chiqishda xatolik yuz berdi.");
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setLoading(false);
      alert("Chiqishda xatolik yuz berdi. Qayta urinib ko'ring.");
    }
  }

  return (
    <button
      type="button"
      className="dashboard-logout-button"
      onClick={handleLogout}
      disabled={loading}
    >
      {loading ? "Chiqilmoqda..." : "↪ Hisobdan chiqish"}
    </button>
  );
}