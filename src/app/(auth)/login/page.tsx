"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, ArrowRight, ChevronLeft, Building2 } from "lucide-react";

const AVATARS = ["#4B006A", "#5e1080", "#7a1aa0", "#57FA5A"];

function SSOSection() {
  const [orgSlug, setOrgSlug] = useState("");
  const [showSlug, setShowSlug] = useState(false);

  if (!showSlug) {
    return (
      <button
        type="button"
        onClick={() => setShowSlug(true)}
        className="mt-3 flex w-full items-center justify-center gap-2 h-10 rounded-xl border text-sm font-medium transition-colors hover:bg-[#F3EDF6]"
        style={{ borderColor: "#E8E4EE", color: "#4A4458" }}
      >
        <Building2 className="h-4 w-4" style={{ color: "#4B006A" }} />
        Sign in with SSO
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <input
        type="text"
        placeholder="Your organization slug e.g. acme"
        value={orgSlug}
        onChange={(e) => setOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
        className="w-full h-10 rounded-xl border px-3 text-sm outline-none transition-colors"
        style={{ borderColor: "#E8E4EE", color: "#1A1523", background: "#FAFAFA" }}
        onFocus={(e) => (e.currentTarget.style.borderColor = "#4B006A")}
        onBlur={(e) => (e.currentTarget.style.borderColor = "#E8E4EE")}
        autoFocus
      />
      <div className="grid grid-cols-2 gap-2">
        <a
          href={orgSlug ? `/api/auth/sso/google?org=${orgSlug}` : "#"}
          aria-disabled={!orgSlug}
          onClick={(e) => { if (!orgSlug) e.preventDefault(); }}
          className="flex items-center justify-center gap-1.5 h-10 rounded-xl border text-sm font-medium transition-colors hover:bg-[#F3EDF6]"
          style={{ borderColor: "#E8E4EE", color: !orgSlug ? "#B0A8BB" : "#4A4458", pointerEvents: orgSlug ? "auto" : "none" }}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Google
        </a>
        <a
          href={orgSlug ? `/api/auth/sso/microsoft?org=${orgSlug}` : "#"}
          aria-disabled={!orgSlug}
          onClick={(e) => { if (!orgSlug) e.preventDefault(); }}
          className="flex items-center justify-center gap-1.5 h-10 rounded-xl border text-sm font-medium transition-colors hover:bg-[#F3EDF6]"
          style={{ borderColor: "#E8E4EE", color: !orgSlug ? "#B0A8BB" : "#4A4458", pointerEvents: orgSlug ? "auto" : "none" }}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#F25022" d="M1 1h10v10H1z"/>
            <path fill="#7FBA00" d="M13 1h10v10H13z"/>
            <path fill="#00A4EF" d="M1 13h10v10H1z"/>
            <path fill="#FFB900" d="M13 13h10v10H13z"/>
          </svg>
          Microsoft
        </a>
      </div>
      <p className="text-center text-xs" style={{ color: "#B0A8BB" }}>SSO must be configured by your admin</p>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const from = searchParams.get("from") ?? "/dashboard";

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to send code");
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function doVerify() {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token: otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Invalid code");
      router.push(from);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    if (otp.length === 6) doVerify();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp]);

  return (
    <div
      className="flex min-h-screen items-center justify-center p-4 sm:p-6 lg:p-10"
      style={{ background: "#F4F3F5" }}
    >
      <div className="flex w-full flex-col lg:flex-row gap-4" style={{ maxWidth: 1180 }}>

        {/* ── Left: gradient hero panel — hidden on mobile, shown md+ ── */}
        <div
          className="hidden md:flex flex-col justify-between relative overflow-hidden"
          style={{
            flex: "0 0 420px",
            minHeight: 600,
            borderRadius: 20,
            padding: "clamp(32px, 5vw, 48px)",
            background: "linear-gradient(150deg, #1A0025 0%, #2D0040 25%, #4B006A 60%, #3a0054 100%)",
            boxShadow: "0 24px 80px rgba(75,0,106,0.35)",
          }}
        >
          {/* Grain */}
          <div
            className="absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
              backgroundSize: "128px 128px",
            }}
          />

          {/* Blobs */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute rounded-full" style={{ width: 360, height: 360, top: -80, right: -80, background: "rgba(75,0,106,0.8)", filter: "blur(90px)" }} />
            <div className="absolute rounded-full" style={{ width: 220, height: 220, top: 160, left: -60, background: "rgba(87,250,90,0.15)", filter: "blur(70px)" }} />
            <div className="absolute rounded-full" style={{ width: 280, height: 280, bottom: 20, right: -40, background: "rgba(87,250,90,0.1)", filter: "blur(80px)" }} />
          </div>

          {/* Logo */}
          <div className="relative z-10 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "#57FA5A" }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: "#1A0025", lineHeight: 1 }}>*</span>
            </div>
            <span className="text-sm font-semibold tracking-wide" style={{ color: "rgba(255,255,255,0.6)" }}>AOWP</span>
          </div>

          {/* Centre: orb + heading */}
          <div className="relative z-10 flex flex-col items-start">
            <div
              className="mb-5"
              style={{
                width: 100,
                height: 100,
                borderRadius: "50%",
                background: "radial-gradient(circle at 35% 35%, rgba(255,255,255,0.95) 0%, rgba(87,250,90,0.7) 35%, rgba(75,0,106,0.4) 75%)",
                boxShadow: "0 8px 48px rgba(87,250,90,0.35), inset 0 2px 8px rgba(255,255,255,0.7)",
              }}
            />
            <h2 className="text-white font-black leading-none mb-1" style={{ fontSize: "clamp(36px,4vw,52px)", letterSpacing: "-0.03em" }}>
              ADAPTIVE
            </h2>
            <h2 className="font-black leading-none mb-5" style={{ fontSize: "clamp(36px,4vw,52px)", letterSpacing: "-0.03em", color: "transparent", WebkitTextStroke: "2px #57FA5A" }}>
              WORKFLOW
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.5)", maxWidth: 280 }}>
              Projects, people, proposals, and processes — unified in one intelligent platform.
            </p>
          </div>

          {/* Footer */}
          <p className="relative z-10 text-[11px] font-medium tracking-widest uppercase" style={{ color: "#57FA5A", opacity: 0.5 }}>
            Adaptive Org Workflow Platform
          </p>
        </div>

        {/* ── Right: form panel ── */}
        <div
          className="flex flex-1 flex-col justify-between"
          style={{
            background: "#FFFFFF",
            borderRadius: 20,
            minHeight: "min(600px, 90vh)",
            padding: "clamp(24px, 5vw, 56px)",
            boxShadow: "0 24px 80px rgba(75,0,106,0.10)",
          }}
        >
          {/* Top bar */}
          <div className="flex items-center justify-between">
            {/* Mobile-only logo */}
            <div className="flex items-center gap-2 md:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "#4B006A" }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: "#57FA5A", lineHeight: 1 }}>*</span>
              </div>
              <span className="text-sm font-semibold" style={{ color: "#1A1523" }}>AOWP</span>
            </div>
            {/* Desktop logo chip — right aligned */}
            <div className="hidden md:flex ml-auto h-9 w-9 items-center justify-center rounded-xl" style={{ background: "#F3EDF6" }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: "#4B006A", lineHeight: 1 }}>*</span>
            </div>
          </div>

          {/* Form — vertically centred */}
          <div className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto py-8">
            {step === "email" ? (
              <>
                <h1 className="font-bold leading-tight mb-1" style={{ fontSize: "clamp(22px,3vw,28px)", color: "#1A1523" }}>
                  Welcome Back
                </h1>
                <p className="text-sm mb-7" style={{ color: "#7B6F8A" }}>
                  Sign in to access your workspace
                </p>

                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label htmlFor="email" className="block text-xs font-medium mb-1.5" style={{ color: "#4A4458" }}>
                      Email
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "#B0A8BB" }}>✉</span>
                      <input
                        id="email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoFocus
                        autoComplete="email"
                        className="w-full h-11 rounded-xl border pl-9 pr-4 text-sm outline-none transition-colors"
                        style={{ borderColor: "#E8E4EE", color: "#1A1523", background: "#FAFAFA" }}
                        onFocus={(e) => (e.currentTarget.style.borderColor = "#4B006A")}
                        onBlur={(e) => (e.currentTarget.style.borderColor = "#E8E4EE")}
                      />
                    </div>
                  </div>

                  {error && <p className="text-xs" style={{ color: "#dc2626" }}>{error}</p>}

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 h-11 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-70"
                    style={{ background: "#4B006A", color: "#fff" }}
                  >
                    {loading
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <><span>Continue</span><ArrowRight className="h-4 w-4" /></>
                    }
                  </button>
                </form>

                <p className="mt-5 text-center text-xs" style={{ color: "#B0A8BB" }}>
                  No password needed — we&apos;ll email you a code.
                </p>

                {/* SSO divider */}
                <div className="mt-6 flex items-center gap-3">
                  <div className="flex-1 h-px" style={{ background: "#E8E4EE" }} />
                  <span className="text-xs font-medium" style={{ color: "#B0A8BB" }}>or sign in with SSO</span>
                  <div className="flex-1 h-px" style={{ background: "#E8E4EE" }} />
                </div>

                <SSOSection />
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => { setStep("email"); setOtp(""); setError(""); }}
                  className="flex items-center gap-1 text-xs mb-6 transition-opacity hover:opacity-70"
                  style={{ color: "#7B6F8A" }}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Back
                </button>

                <h1 className="font-bold leading-tight mb-1" style={{ fontSize: "clamp(22px,3vw,28px)", color: "#1A1523" }}>
                  Check your inbox
                </h1>
                <p className="text-sm mb-7" style={{ color: "#7B6F8A" }}>
                  We sent a code to{" "}
                  <span className="font-medium" style={{ color: "#4A4458" }}>{email}</span>
                </p>

                <form onSubmit={(e) => { e.preventDefault(); doVerify(); }} className="space-y-4">
                  <div>
                    <label htmlFor="otp" className="block text-xs font-medium mb-1.5" style={{ color: "#4A4458" }}>
                      6-digit code
                    </label>
                    <input
                      id="otp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="000000"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      required
                      autoFocus
                      autoComplete="one-time-code"
                      className="w-full h-14 rounded-xl border text-center text-2xl font-bold tracking-[0.4em] outline-none transition-colors"
                      style={{ borderColor: "#E8E4EE", color: "#1A1523", background: "#FAFAFA" }}
                      onFocus={(e) => (e.currentTarget.style.borderColor = "#4B006A")}
                      onBlur={(e) => (e.currentTarget.style.borderColor = "#E8E4EE")}
                    />
                  </div>

                  {error && <p className="text-xs" style={{ color: "#dc2626" }}>{error}</p>}

                  <button
                    type="submit"
                    disabled={loading || otp.length < 6}
                    className="flex w-full items-center justify-center gap-2 h-11 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-50"
                    style={{ background: "#4B006A", color: "#fff" }}
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
                  </button>
                </form>
              </>
            )}
          </div>

          {/* Social proof */}
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {AVATARS.map((bg, i) => (
                <div
                  key={i}
                  className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ring-2 ring-white"
                  style={{ background: bg, color: bg === "#57FA5A" ? "#1A0025" : "#fff", zIndex: AVATARS.length - i }}
                >
                  {String.fromCharCode(65 + i)}
                </div>
              ))}
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: "#1A1523" }}>500+ Teams</p>
              <p className="text-xs" style={{ color: "#7B6F8A" }}>already on board</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
