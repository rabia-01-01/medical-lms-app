import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { DiscountCategory, DiscountType } from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import {
  TicketPercent,
  Plus,
  Trash2,
  Power,
  Share2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Tag,
} from "lucide-react";

export const CouponsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountCategory, setDiscountCategory] = useState<DiscountCategory>("COUPON_CODE");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("20");
  const [referralSource, setReferralSource] = useState("");
  const [applicableAudience, setApplicableAudience] = useState<"ALL" | "STUDENT" | "INSTITUTE">(
    "ALL",
  );
  const [applicablePlanCode, setApplicablePlanCode] = useState("");
  const [maxUses, setMaxUses] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: coupons = [], isLoading } = useQuery({
    queryKey: ["growth-coupons"],
    queryFn: () => apiClient.listCoupons(),
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["growth-plans"],
    queryFn: () => apiClient.listPlans(),
  });

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setIsSaving(true);
    try {
      await apiClient.createCoupon({
        code: code.trim().toUpperCase(),
        title: title.trim(),
        discountCategory,
        discountType,
        discountValue: Number(discountValue) || 10,
        referralSource:
          discountCategory === "REFERRAL_DISCOUNT" && referralSource.trim()
            ? referralSource.trim().toUpperCase()
            : null,
        applicableAudience,
        applicablePlanCode: applicablePlanCode || null,
        maxUses: maxUses ? Number(maxUses) : null,
      });
      setCode("");
      setTitle("");
      setReferralSource("");
      setMaxUses("");
      setStatusMessage({
        type: "success",
        text: "Discount campaign created and immediately ready for student/institute checkout.",
      });
      queryClient.invalidateQueries({ queryKey: ["growth-coupons"] });
    } catch (err: unknown) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create discount campaign.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = async (id: string, currentActive: boolean) => {
    setStatusMessage(null);
    try {
      await apiClient.toggleCouponStatus(id, !currentActive);
      queryClient.invalidateQueries({ queryKey: ["growth-coupons"] });
    } catch (err: unknown) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not toggle coupon status.",
      });
    }
  };

  const handleDelete = async (id: string) => {
    setStatusMessage(null);
    try {
      await apiClient.deleteCoupon(id);
      setStatusMessage({ type: "success", text: "Discount / coupon code deleted." });
      queryClient.invalidateQueries({ queryKey: ["growth-coupons"] });
    } catch (err: unknown) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not delete coupon.",
      });
    }
  };

  const copyReferralLink = (refCode: string, couponId: string) => {
    const url = `${window.location.origin}/growth?ref=${encodeURIComponent(refCode)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(couponId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 mb-2">
            <TicketPercent className="h-4 w-4" />
            Administrator Promotions & Referral Engine
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            Coupons, Direct Discounts & Referral Codes
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Create promo coupon codes, instant direct discounts, and partner referral discounts
            automatically applied when aspirants arrive from referral links (<code>?ref=CODE</code>
            ).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
            Active Campaigns: {coupons.filter((c) => c.isActive).length}
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold">
            Total Codes: {coupons.length}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center gap-2 ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          {statusMessage.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateCoupon}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-emerald-700" />
            Create Coupon / Direct / Referral Discount
          </h2>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Discount Category *
            </label>
            <select
              value={discountCategory}
              onChange={(e) => setDiscountCategory(e.target.value as DiscountCategory)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              <option value="COUPON_CODE">Coupon Code (Promo Entered at Checkout)</option>
              <option value="DIRECT_DISCOUNT">
                Direct Discount (Instant Bursary / Scholarship)
              </option>
              <option value="REFERRAL_DISCOUNT">
                Referral Discount (Partner / Reference Link ?ref=...)
              </option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Code *</label>
              <input
                type="text"
                required
                minLength={3}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g., NEET500 / REF20"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Discount Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="PERCENTAGE">Percentage (% Off)</option>
                <option value="FIXED_INR">Flat Fixed Amount (INR)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Discount Value ({discountType === "PERCENTAGE" ? "%" : "INR"}) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={discountType === "PERCENTAGE" ? 100 : 100000}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Audience</label>
              <select
                value={applicableAudience}
                onChange={(e) =>
                  setApplicableAudience(e.target.value as "ALL" | "STUDENT" | "INSTITUTE")
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="ALL">All Plans (Student & Institute)</option>
                <option value="STUDENT">Student Plans Only</option>
                <option value="INSTITUTE">Institute Licenses Only</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Campaign Title *</label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Summer Merit Scholarship 20% Off"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          {discountCategory === "REFERRAL_DISCOUNT" && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Referral Partner / Reference Tag *
              </label>
              <input
                type="text"
                required
                value={referralSource}
                onChange={(e) => setReferralSource(e.target.value.toUpperCase())}
                placeholder="e.g., DR_SHARMA or PARTNER2026"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase font-mono"
              />
              <p className="text-[10px] text-slate-500 mt-1">
                Students visiting <code>/growth?ref=TAG</code> automatically receive this discount.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Restrict to Plan (Optional)
              </label>
              <select
                value={applicablePlanCode}
                onChange={(e) => setApplicablePlanCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="">Any Plan</option>
                {plans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Max Redemptions (Optional)
              </label>
              <input
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="Unlimited"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {isSaving ? "Creating Discount..." : "Publish Discount / Coupon"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Tag className="h-4 w-4 text-slate-700" />
            Configured Coupons, Direct Offers & Referrals ({coupons.length})
          </h2>

          {isLoading ? (
            <div className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ) : coupons.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              No discount codes configured yet. Use the form on the left to add coupons or
              referrals.
            </div>
          ) : (
            <div className="space-y-3">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-xs font-mono font-black">
                          {c.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                            c.discountCategory === "REFERRAL_DISCOUNT"
                              ? "bg-purple-50 text-purple-800 border-purple-200"
                              : c.discountCategory === "DIRECT_DISCOUNT"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-blue-50 text-blue-800 border-blue-200"
                          }`}
                        >
                          {c.discountCategory.replace("_", " ")}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            c.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {c.isActive ? "ACTIVE" : "PAUSED"}
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900">{c.title}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-emerald-700">
                        {c.discountType === "PERCENTAGE"
                          ? `${c.discountValue}% OFF`
                          : `INR ${c.discountValue} OFF`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggle(c.id, c.isActive)}
                        title={c.isActive ? "Pause Coupon" : "Activate Coupon"}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        title="Delete Coupon"
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>Audience: {c.applicableAudience}</span>
                      <span>Plan: {c.applicablePlanCode || "All"}</span>
                      <span>
                        Uses: {c.usedCount}
                        {c.maxUses ? ` / ${c.maxUses}` : ""}
                      </span>
                      {c.referralSource && (
                        <span className="font-mono text-purple-700 font-bold">
                          Ref Tag: {c.referralSource}
                        </span>
                      )}
                    </div>

                    {c.discountCategory === "REFERRAL_DISCOUNT" && (
                      <button
                        type="button"
                        onClick={() => copyReferralLink(c.referralSource || c.code, c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-bold hover:bg-purple-100"
                      >
                        {copiedId === c.id ? (
                          <>
                            <Copy className="h-3 w-3" /> Link Copied!
                          </>
                        ) : (
                          <>
                            <Share2 className="h-3 w-3" /> Copy Referral URL
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
