"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, type AuthState } from "@/lib/actions/auth";

const input =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600";

function Alert({ state }: { state: AuthState | null }) {
  if (!state?.message) return null;
  return <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.message}</p>;
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState | null, FormData>(loginAction, null);
  const registerHref = next
    ? `/register?next=${encodeURIComponent(next)}${next === "/vendor/onboarding" ? "&role=VENDOR" : ""}`
    : "/register";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="block">
        <span className={label}>Email</span>
        <input name="email" type="email" required className={input} placeholder="you@example.com" />
      </label>
      <label className="block">
        <span className={label}>Password</span>
        <input name="password" type="password" required className={input} placeholder="••••••••" />
      </label>
      <Alert state={state} />
      <button disabled={pending} className="w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-xs text-slate-500">
        New here?{" "}
        <Link href={registerHref} className="font-semibold text-teal-700 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ role, next }: { role?: string; next?: string }) {
  const [state, action, pending] = useActionState<AuthState | null, FormData>(registerAction, null);
  const isVendor = role === "VENDOR";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="role" value={isVendor ? "COTTAGE_VENDOR" : "CUSTOMER"} />
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={label}>Full name</span>
          <input name="name" required className={input} />
        </label>
        <label className="block">
          <span className={label}>Mobile</span>
          <input name="phone" className={input} placeholder="+91" />
        </label>
      </div>
      <label className="block">
        <span className={label}>Email</span>
        <input name="email" type="email" required className={input} />
      </label>
      <label className="block">
        <span className={label}>Password</span>
        <input name="password" type="password" required minLength={6} className={input} />
      </label>
      {isVendor ? (
        <div className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Vendor registration</p>
          <p className="text-xs text-teal-900">
            We&apos;ll create your vendor account, then take you through the full 6-step onboarding where you pick your
            service category, upload documents and choose ₹49/booking or ₹99/month Premium.
          </p>
        </div>
      ) : null}
      <Alert state={state} />
      <button disabled={pending} className="w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-900 hover:bg-amber-400 disabled:opacity-60">
        {pending ? "Creating account…" : isVendor ? "Register & submit for approval" : "Create customer account"}
      </button>
      <p className="text-center text-xs text-slate-500">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-teal-700 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
