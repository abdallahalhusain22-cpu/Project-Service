"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getStoredUser, logout, onAuthChange, type User } from "@/lib/auth";

// Top bar: "Login" when logged out, "<name> · Logout" when logged in.
export function AuthStatus() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const update = () => setUser(getStoredUser());
    update();
    return onAuthChange(update);
  }, []);

  if (!user) return <Link href="/login" className="auth-link">Login</Link>;
  return (
    <span className="auth-user">
      {user.name}{user.role === "admin" ? " (admin)" : ""}
      <button
        className="link-btn"
        onClick={() => {
          logout();
          router.push("/login");
          router.refresh();
        }}
      >
        Logout
      </button>
    </span>
  );
}
