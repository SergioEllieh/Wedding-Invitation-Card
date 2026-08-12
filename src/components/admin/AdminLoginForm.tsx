"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (signInError) {
      setError("Your email or password is incorrect. Please try again.");
      return;
    }

    router.push("/admin");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f0e8] px-4 py-10 text-ink-900 sm:px-6">
      <div className="w-full max-w-md rounded-[28px] border border-[#d9c9a7] bg-[#fffdf9]/90 p-6 shadow-[0_20px_50px_rgba(79,62,35,0.12)] backdrop-blur-sm sm:p-8">
        <div className="mb-8 text-center">
          <h1 className="font-display text-3xl text-[#3d342d] sm:text-4xl">Wedding Administration</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#574e46]">Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              className="w-full rounded-xl border border-[#d7c39f] bg-[#fffefb] px-3 py-3 text-base text-[#2f2a27] placeholder:text-[#857b6f] outline-none transition focus:border-brass focus:ring-2 focus:ring-brass/20"
              placeholder="admin@example.com"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#574e46]">Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              className="w-full rounded-xl border border-[#d7c39f] bg-[#fffefb] px-3 py-3 text-base text-[#2f2a27] placeholder:text-[#857b6f] outline-none transition focus:border-brass focus:ring-2 focus:ring-brass/20"
              placeholder="••••••••"
            />
          </label>

          {error ? (
            <div className="rounded-xl border border-[#b86a55]/40 bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center rounded-xl bg-[#d4af37] px-4 py-3.5 font-semibold text-[#2e261f] transition hover:bg-[#c69f2e] disabled:cursor-not-allowed disabled:bg-[#e1c879]"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </main>
  );
}
