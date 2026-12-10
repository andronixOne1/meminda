"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { applyActionCode, confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { CheckCircle2, AlertTriangle, Loader2, ArrowRight, Lock } from "lucide-react";

function AuthActionContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const mode = searchParams.get("mode");
  const oobCode = searchParams.get("oobCode");

  const [status, setStatus] = useState<"loading" | "success" | "resetForm" | "error">("loading");
  const [message, setMessage] = useState("მიმდინარეობს ბმულის შემოწმება...");
  const [newPassword, setNewPassword] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);

  useEffect(() => {
    if (!mode || !oobCode) {
      setStatus("error");
      setMessage("დამადასტურებელი ბმული არასწორია ან ვადაგასულია.");
      return;
    }

    const handleAction = async () => {
      try {
        if (mode === "verifyEmail") {
          await applyActionCode(auth, oobCode);
          setStatus("success");
          setMessage("თქვენი ელ-ფოსტა წარმატებით დადასტურდა! 🎉 ახლა შეგიძლიათ შეხვიდეთ Meminda.ge-ზე.");
        } else if (mode === "resetPassword") {
          const email = await verifyPasswordResetCode(auth, oobCode);
          setResetEmail(email);
          setStatus("resetForm");
        } else {
          setStatus("error");
          setMessage("უცნობი მოქმედება.");
        }
      } catch {
        setStatus("error");
        setMessage("ბმულს ვადა გაუვიდა ან უკვე გამოყენებულია. სცადეთ ხელახლა.");
      }
    };

    handleAction();
  }, [mode, oobCode]);

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oobCode || newPassword.length < 6) return;
    setIsSubmittingReset(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus("success");
      setMessage("პაროლი წარმატებით შეიცვალა! 🎉 ახლა შეგიძლიათ შეხვიდეთ ახალი პაროლით.");
    } catch {
      setStatus("error");
      setMessage("პაროლის შეცვლა ვერ მოხერხდა. მოითხოვეთ ახალი ბმული.");
    } finally {
      setIsSubmittingReset(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF9] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-orange-100 p-6 sm:p-8 text-center">
        <div className="flex justify-center mb-5">
          <img
            src="/MemindaGE.svg"
            alt="Meminda.ge"
            className="h-11 w-auto object-contain"
          />
        </div>

        {status === "loading" && (
          <div className="py-6 space-y-3">
            <Loader2 className="h-10 w-10 text-[#FF5A5F] animate-spin mx-auto" />
            <p className="text-sm font-bold text-slate-700">{message}</p>
          </div>
        )}

        {status === "success" && (
          <div className="py-4 space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <h1 className="text-lg font-extrabold text-slate-900">
              მზადაა!
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF5A5F] to-[#FF7A45] hover:from-[#FF4248] hover:to-[#FF662A] text-white py-3 px-5 text-sm font-extrabold shadow-md transition cursor-pointer"
            >
              <span>გადასვლა Meminda.ge-ზე</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {status === "resetForm" && (
          <form onSubmit={handleConfirmReset} className="space-y-4 text-left mt-2">
            <div className="text-center">
              <div className="h-12 w-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center mx-auto mb-3">
                <Lock className="h-6 w-6 text-[#FF5A5F]" />
              </div>
              <h1 className="text-lg font-extrabold text-slate-900">
                ახალი პაროლის დაყენება
              </h1>
              {resetEmail && (
                <p className="text-xs text-slate-500 mt-1">{resetEmail}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ახალი პაროლი (მინიმუმ 6 სიმბოლო)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmittingReset}
              className="w-full rounded-2xl bg-gradient-to-r from-[#FF5A5F] to-[#FF7A45] text-white py-3 text-sm font-extrabold shadow-md transition cursor-pointer disabled:opacity-60"
            >
              {isSubmittingReset ? "..." : "პაროლის შენახვა"}
            </button>
          </form>
        )}

        {status === "error" && (
          <div className="py-4 space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-8 w-8 text-[#FF5A5F]" />
            </div>
            <h1 className="text-lg font-extrabold text-slate-900">
              შეცდომა
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="w-full rounded-2xl bg-slate-900 hover:bg-slate-800 text-white py-3 px-5 text-sm font-bold transition cursor-pointer"
            >
              მთავარ გვერდზე დაბრუნება
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuthActionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFFDF9] flex items-center justify-center">
          <Loader2 className="h-8 w-8 text-[#FF5A5F] animate-spin" />
        </div>
      }
    >
      <AuthActionContent />
    </Suspense>
  );
}
