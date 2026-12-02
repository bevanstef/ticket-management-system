// src/pages/login.tsx
import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import styles from "../styles/Login.module.css";

export default function LoginPage() {
  const router = useRouter();
  const { login, loading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useCustomLogo, setUseCustomLogo] = useState(true);

  // Forgot Password Modal State
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetStep, setResetStep] = useState<2 | 3>(2);
  const [maskedEmail, setMaskedEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const getApiUrl = () => {
    if (process.env.NEXT_PUBLIC_API_URL) {
      return process.env.NEXT_PUBLIC_API_URL;
    }
    if (typeof window !== "undefined") {
      return `http://${window.location.hostname}:8000`;
    }
    return "http://localhost:8000";
  };

  const handleForgotClick = async () => {
    const identifier = username.trim();
    if (!identifier) {
      setError("Please enter your username or email first, then click Forgot password?");
      return;
    }

    setError(null);
    setResetError(null);
    setResendMessage(null);
    setResetCode("");
    setNewPassword("");
    setConfirmNewPassword("");
    setResetLoading(true);

    try {
      const res = await axios.post(`${getApiUrl()}/auth/forgot-password`, {
        identifier,
      });
      setMaskedEmail(res.data?.masked_email || "your registered email");
      setResetStep(2);
      setResendCooldown(15);
      setShowForgotModal(true);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to send verification code.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || resetLoading) return;
    setResetError(null);
    setResendMessage(null);
    setResetLoading(true);
    try {
      await axios.post(`${getApiUrl()}/auth/forgot-password`, {
        identifier: username.trim(),
      });
      setResendCooldown(15);
      setResendMessage("A new 6-digit code has been sent to your registered email.");
    } catch (err: any) {
      setResetError(err.response?.data?.detail || "Failed to resend verification code.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);

    if (newPassword.length < 6) {
      setResetError("Password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetLoading(true);
    try {
      await axios.post(`${getApiUrl()}/auth/reset-password`, {
        identifier: username.trim(),
        code: resetCode.trim(),
        new_password: newPassword,
      });
      setResetStep(3);
    } catch (err: any) {
      setResetError(err.response?.data?.detail || "Invalid or expired verification code.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(username, password);
      router.replace("/");
    } catch (err: any) {
      setError(err.message ?? "Invalid username or password");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <p style={{ color: "#38bdf8", fontWeight: 500 }}>Initializing application...</p>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Login | Ticket Management System</title>
        <meta name="description" content="Sign in to your ticket management account" />
      </Head>

      <div className={styles.container}>
        {/* Ambient atmospheric glows */}
        <div className={styles.ambientGlowTop} />
        <div className={styles.ambientGlowBottom} />

        <div className={styles.card}>
          <div className={styles.header}>
            <div className={styles.logoWrapper}>
              {useCustomLogo ? (
                /* Attempts to load /logo.png from public/. If missing, falls back to the modern vector ticket */
                <img
                  src="/logo5.png"
                  alt="Ticket System Logo"
                  className={styles.customLogo}
                  onError={() => setUseCustomLogo(false)}
                />
              ) : (
                /* Modern Ticket Vector Logo */
                <div className={styles.svgFallbackWrapper}>
                  <svg
                    width="36"
                    height="36"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                    <path d="M13 5v2" />
                    <path d="M13 17v2" />
                    <path d="M13 11v2" />
                  </svg>
                </div>
              )} 
            </div>

            <h1 className={styles.title}>Welcome Back</h1>
            <p className={styles.subtitle}>Sign in to your Ticket Management portal</p>
          </div>

          {error && (
            <div className={styles.errorBox}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className={styles.formGroup}>
              <label htmlFor="username" className={styles.label}>
                Username or Email
              </label>
              <div className={styles.inputWrapper}>
                <span className={styles.inputIcon}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <input
                  id="username"
                  type="text"
                  placeholder="Enter your username or email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className={styles.input}
                  autoComplete="username"
                />
              </div>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="password" className={styles.label}>
                Password
              </label>
              <div className={styles.inputWrapper}>
                <span className={styles.inputIcon}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={styles.input}
                  autoComplete="current-password"
                />
              </div>
              <div style={{ textAlign: "right", marginTop: "0.45rem" }}>
                <button
                  type="button"
                  onClick={handleForgotClick}
                  disabled={resetLoading}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#38bdf8",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    cursor: resetLoading ? "wait" : "pointer",
                    padding: 0,
                  }}
                >
                  {resetLoading ? "Sending code..." : "Forgot password?"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={styles.submitBtn}
            >
              {isSubmitting ? (
                <>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: "spin 1s linear infinite" }}>
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          <p className={styles.switchAuthText}>
            Don&apos;t have an account?{" "}
            <Link href="/register" className={styles.switchAuthLink}>
              Create an Account
            </Link>
          </p>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div
          onClick={() => setShowForgotModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "1rem",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={styles.card}
            style={{ maxWidth: 420, width: "100%", position: "relative" }}
          >
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              style={{
                position: "absolute",
                top: "1rem",
                right: "1rem",
                background: "rgba(255, 255, 255, 0.08)",
                border: "none",
                color: "#94a3b8",
                width: 30,
                height: 30,
                borderRadius: "50%",
                cursor: "pointer",
                fontSize: "0.9rem",
              }}
            >
              ✕
            </button>

            <h2 className={styles.title} style={{ fontSize: "1.35rem", marginBottom: "0.35rem" }}>
              Reset Password
            </h2>

            {resetError && (
              <div className={styles.errorBox} style={{ marginTop: "0.75rem" }}>
                <span>{resetError}</span>
              </div>
            )}

            {resetStep === 2 && (
              <form onSubmit={handleResetPassword} style={{ marginTop: "1rem" }}>
                <p style={{ color: "#94a3b8", fontSize: "0.88rem", marginBottom: "1rem" }}>
                  Enter the 6-digit code sent to email ending with{" "}
                  <strong style={{ color: "#fff" }}>{maskedEmail}</strong> and choose a new password.
                </p>
                <div className={styles.formGroup}>
                  <label htmlFor="reset-code" className={styles.label}>
                    6-Digit Verification Code
                  </label>
                  <input
                    id="reset-code"
                    type="text"
                    placeholder="123456"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    required
                    maxLength={6}
                    className={styles.input}
                    style={{ paddingLeft: "1rem", letterSpacing: "0.25em", fontWeight: 700 }}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.45rem" }}>
                    <span style={{ fontSize: "0.78rem", color: "#4ade80" }}>
                      {resendMessage || ""}
                    </span>
                    <button
                      type="button"
                      onClick={handleResendCode}
                      disabled={resendCooldown > 0 || resetLoading}
                      style={{
                        background: "none",
                        border: "none",
                        color: resendCooldown > 0 ? "#64748b" : "#38bdf8",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: resendCooldown > 0 ? "not-allowed" : "pointer",
                        padding: 0,
                      }}
                    >
                      {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                    </button>
                  </div>
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="new-password" className={styles.label}>
                    New Password
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    placeholder="Min 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    className={styles.input}
                    style={{ paddingLeft: "1rem" }}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="confirm-new-password" className={styles.label}>
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-new-password"
                    type="password"
                    placeholder="Re-enter new password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    required
                    minLength={6}
                    className={styles.input}
                    style={{ paddingLeft: "1rem" }}
                  />
                </div>
                <button type="submit" disabled={resetLoading} className={styles.submitBtn}>
                  {resetLoading ? "Updating password..." : "Reset Password"}
                </button>
              </form>
            )}

            {resetStep === 3 && (
              <div style={{ textAlign: "center", padding: "1.25rem 0" }}>
                <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>✅</div>
                <p style={{ color: "#4ade80", fontWeight: 600, marginBottom: "1.25rem" }}>
                  Password updated successfully! You can now sign in with your new password.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className={styles.submitBtn}
                >
                  Back to Sign In
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
