"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Link from "next/link";
import AppLogo from "@/components/ui/AppLogo";

function VerifyAppointmentContent() {
  const searchParams = useSearchParams();
  const verification = searchParams.get("verification");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  async function confirmAppointment() {
    setLoading(true);
    setError("");

    try {
      const url = new URL(verification ?? "", window.location.origin);
      if (url.origin !== window.location.origin || !url.pathname.match(/^\/api\/v1\/appointments\/\d+\/verify-email$/)) {
        throw new Error("This appointment link is invalid.");
      }

      const response = await fetch(url.toString(), {
        method: "POST",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message ?? "We could not verify this appointment. Please request a new link.");
      }
      const body = await response.json();
      setSuccess(`Appointment ${body.appointment_number} is confirmed. We have sent you a confirmation email.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not verify this appointment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f1f5f8] px-4 py-12 text-[#1a2d43] sm:py-20">
      <div className="mx-auto max-w-lg rounded-[1.5rem] border border-[#dfe8ef] bg-white p-8 shadow-xl shadow-[#19324f]/10 sm:p-10">
        <div className="mb-8"><AppLogo /></div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-[#53738f]">Appointment verification</p>
        <h1 className="text-3xl font-semibold tracking-tight">Confirm your appointment</h1>
        <p className="mt-4 text-sm leading-6 text-[#66798b]">Verify your email address to confirm the appointment you requested. You will receive a confirmation email with the visit details.</p>
        {success ? (
          <div role="status" className="mt-8 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">{success}</div>
        ) : (
          <>
            {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
            <button type="button" onClick={confirmAppointment} disabled={!verification || loading} className="mt-8 w-full rounded-xl bg-[#19324f] px-5 py-3.5 font-semibold text-white hover:bg-[#294b6e] disabled:cursor-not-allowed disabled:opacity-50">
              {loading ? "Confirming..." : "Verify email & confirm appointment"}
            </button>
            {!verification && <p className="mt-3 text-sm text-[#66798b]">This link is incomplete. Please open the button in your appointment email.</p>}
          </>
        )}
        <p className="mt-8 text-sm text-[#66798b]">Didn’t request this appointment? You can close this page.</p>
        <Link href="/" className="mt-5 inline-block text-sm font-semibold text-[#19324f] underline underline-offset-4">Return to home</Link>
      </div>
    </main>
  );
}

export default function VerifyAppointmentPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#f1f5f8]" />}><VerifyAppointmentContent /></Suspense>;
}
