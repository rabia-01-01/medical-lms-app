import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BillingCycle,
  DiscountPreviewDto,
  PaymentMethod,
  PlanAudience,
  PlanTrackScope,
  SubscriptionPlanDto,
} from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import {
  CreditCard,
  Building2,
  CheckCircle2,
  ShieldCheck,
  PlusCircle,
  AlertCircle,
  Receipt,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

export const GrowthHubPage: React.FC = () => {
  const { userRole, isAdmin } = useAuth();
  const isPlatformAdmin = userRole === "PLATFORM_ADMIN";
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState<PlanAudience | "INSTITUTES">("STUDENT");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("ANNUAL");
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlanDto | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [couponCode, setCouponCode] = useState("");
  const [referralSource, setReferralSource] = useState(() =>
    (searchParams.get("ref") || "").trim().toUpperCase(),
  );
  const [discountPreview, setDiscountPreview] = useState<DiscountPreviewDto | null>(null);
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [isValidatingDiscount, setIsValidatingDiscount] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Additional Institute Onboarding state (PLATFORM_ADMIN only)
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [instName, setInstName] = useState("");
  const [instCode, setInstCode] = useState("");
  const [instCity, setInstCity] = useState("");
  const [instCountry, setInstCountry] = useState("India");
  const [instAdminEmail, setInstAdminEmail] = useState("");
  const [instTracks, setInstTracks] = useState<PlanTrackScope>("BOTH");
  const [instSeats, setInstSeats] = useState(250);
  const [isOnboarding, setIsOnboarding] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: plans = [], isLoading: loadingPlans } = useQuery({
    queryKey: ["growth-plans"],
    queryFn: () => apiClient.listPlans(),
  });

  const { data: mySubscription } = useQuery({
    queryKey: ["growth-my-subscription"],
    queryFn: () => apiClient.getMySubscription(),
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["growth-my-payments"],
    queryFn: () => apiClient.listMyPayments(),
  });

  const { data: institutes = [], isLoading: loadingInstitutes } = useQuery({
    queryKey: ["growth-institutes"],
    queryFn: () => apiClient.listInstitutes(),
  });

  const { data: allCoupons = [] } = useQuery({
    queryKey: ["growth-coupons"],
    queryFn: () => apiClient.listCoupons(),
  });

  const activeCoupons = allCoupons.filter(
    (c) => c.isActive && (c.maxUses == null || c.usedCount < c.maxUses),
  );

  const eligibleCheckoutCoupons = checkoutPlan
    ? activeCoupons.filter(
        (c) =>
          (c.applicableAudience === "ALL" || c.applicableAudience === checkoutPlan.audience) &&
          (!c.applicablePlanCode || c.applicablePlanCode.toUpperCase() === checkoutPlan.code),
      )
    : [];

  const displayedPlans = plans.filter((p) =>
    tab === "INSTITUTE" ? p.audience === "INSTITUTE" : p.audience === "STUDENT",
  );

  useEffect(() => {
    const refFromUrl = (searchParams.get("ref") || "").trim().toUpperCase();
    if (refFromUrl) setReferralSource(refFromUrl);
  }, [searchParams]);

  const applyDiscountPreview = async (
    targetPlan: SubscriptionPlanDto,
    codeOverride?: string,
    refOverride?: string,
  ) => {
    setDiscountError(null);
    setIsValidatingDiscount(true);
    try {
      const preview = await apiClient.validateDiscount({
        planCode: targetPlan.code,
        billingCycle,
        couponCode: (codeOverride ?? couponCode).trim() || undefined,
        referralSource: (refOverride ?? referralSource).trim() || undefined,
      });
      setDiscountPreview(preview);
    } catch (err: unknown) {
      setDiscountPreview(null);
      setDiscountError(err instanceof Error ? err.message : "Invalid coupon or referral code.");
    } finally {
      setIsValidatingDiscount(false);
    }
  };

  useEffect(() => {
    if (!checkoutPlan) {
      setDiscountPreview(null);
      setDiscountError(null);
      return;
    }
    if (referralSource || couponCode) {
      applyDiscountPreview(checkoutPlan);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutPlan]);

  const handleConfirmCheckout = async () => {
    if (!checkoutPlan) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsCheckingOut(true);
    try {
      const res = await apiClient.checkoutPlan({
        planCode: checkoutPlan.code,
        billingCycle,
        paymentMethod,
        couponCode: couponCode.trim() || undefined,
        referralSource: referralSource.trim() || undefined,
      });
      setCheckoutPlan(null);
      setCouponCode("");
      setDiscountPreview(null);
      setSuccessMsg(
        `Activated "${res.subscription.planName}" (${res.subscription.billingCycle}) — Paid INR ${res.subscription.amountPaidInr.toLocaleString("en-IN")} — Reference: ${res.payment.referenceCode}.`,
      );
      queryClient.invalidateQueries({ queryKey: ["growth-my-subscription"] });
      queryClient.invalidateQueries({ queryKey: ["growth-my-payments"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Payment activation failed.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsOnboarding(true);
    try {
      const created = await apiClient.onboardInstitute({
        name: instName.trim(),
        code: instCode.trim(),
        city: instCity.trim(),
        country: instCountry.trim() || "India",
        adminEmail: instAdminEmail.trim(),
        supportedTracks: instTracks,
        seatLimit: instSeats,
      });
      setShowOnboardModal(false);
      setInstName("");
      setInstCode("");
      setInstCity("");
      setInstAdminEmail("");
      setSuccessMsg(`Onboarded coaching institute "${created.name}" (${created.code}).`);
      queryClient.invalidateQueries({ queryKey: ["growth-institutes"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Institute onboarding failed.");
    } finally {
      setIsOnboarding(false);
    }
  };

  const handleToggleInstituteStatus = async (id: string, current: "ACTIVE" | "SUSPENDED") => {
    setErrorMsg(null);
    try {
      await apiClient.updateInstituteStatus(id, current === "ACTIVE" ? "SUSPENDED" : "ACTIVE");
      queryClient.invalidateQueries({ queryKey: ["growth-institutes"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update institute status.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 mb-2">
            <Sparkles className="h-4 w-4" />
            Phase 5 Growth &amp; Institutional Expansion
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            Plans, Checkout &amp; Institute Onboarding
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Subscribe to NEET-UG, IMAT, or Dual-Track aspirant plans, license coaching institutes,
            and manage onboarded academy tenants.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setTab("STUDENT")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              tab === "STUDENT" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Student Plans
          </button>
          <button
            type="button"
            onClick={() => setTab("INSTITUTE")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              tab === "INSTITUTE"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Institute Plans
          </button>
          <button
            type="button"
            onClick={() => setTab("INSTITUTES")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              tab === "INSTITUTES"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Onboarded Institutes ({institutes.length})
          </button>
        </div>
      </div>

      {/* Active Subscription Banner */}
      {mySubscription && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-800">
              <ShieldCheck className="h-4 w-4" /> Active Subscription ({mySubscription.billingCycle}
              )
            </div>
            <div className="text-base font-black text-slate-900">{mySubscription.planName}</div>
            <div className="text-xs text-slate-700">
              Track Scope: <strong>{mySubscription.trackScope}</strong> &bull; Ref:{" "}
              <span className="font-mono">{mySubscription.transactionRef}</span> &bull; Valid until{" "}
              {new Date(mySubscription.expiresAt).toLocaleDateString()}
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-black">
            ACTIVE
          </span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* Active Promo & Referral Coupons Visible to Students */}
      {tab !== "INSTITUTES" && activeCoupons.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-amber-900">
            <Tag className="h-4 w-4 text-amber-700" />
            Available Coupon &amp; Referral Offers (Apply During Checkout)
          </div>
          <div className="flex flex-wrap gap-2">
            {activeCoupons.map((c) => (
              <div
                key={c.id}
                className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs flex items-center gap-2 shadow-2xs"
              >
                <span className="font-mono font-black text-slate-900">{c.code}</span>
                <span className="text-emerald-700 font-bold">
                  {c.discountType === "PERCENTAGE"
                    ? `${c.discountValue}% OFF`
                    : `INR ${c.discountValue} OFF`}
                </span>
                <span className="text-[11px] text-slate-500">
                  {c.applicablePlanCode ? `(${c.applicablePlanCode})` : `(${c.applicableAudience})`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Plans View */}
      {tab !== "INSTITUTES" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
              {(["MONTHLY", "ANNUAL"] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                    billingCycle === cycle
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {cycle === "ANNUAL" ? "Annual Billing (Save ~30%)" : "Monthly Billing"}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              Server-authoritative pricing &bull; Test / Sandbox checkout enabled
            </span>
          </div>

          {loadingPlans ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-64 bg-white rounded-2xl border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedPlans.map((plan) => {
                const price =
                  billingCycle === "ANNUAL" ? plan.annualPriceInr : plan.monthlyPriceInr;
                const isCurrent = mySubscription?.planCode === plan.code;
                const isBlockedInstitutePlan = plan.audience === "INSTITUTE" && !isAdmin;

                return (
                  <div
                    key={plan.id}
                    className={`bg-white rounded-2xl border p-6 shadow-xs flex flex-col justify-between space-y-5 ${
                      plan.isRecommended
                        ? "border-emerald-400 ring-1 ring-emerald-200"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black bg-slate-100 text-slate-800">
                          {plan.trackScope}
                        </span>
                        {plan.isRecommended && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                            RECOMMENDED
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-black text-slate-900">{plan.name}</h2>
                      <div className="text-2xl font-black text-slate-900">
                        {price === 0 ? (
                          "Free"
                        ) : (
                          <>
                            INR {price.toLocaleString("en-IN")}
                            <span className="text-xs font-semibold text-slate-500">
                              /{billingCycle === "ANNUAL" ? "yr" : "mo"}
                            </span>
                          </>
                        )}
                      </div>

                      <ul className="space-y-2 pt-2 border-t border-slate-100">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={isCurrent || isBlockedInstitutePlan}
                      onClick={() => {
                        setErrorMsg(null);
                        setCheckoutPlan(plan);
                      }}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                        isCurrent
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default"
                          : isBlockedInstitutePlan
                            ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                            : "bg-slate-900 hover:bg-slate-800 text-white"
                      }`}
                    >
                      <CreditCard className="h-4 w-4" />
                      {isCurrent
                        ? "Current Active Plan"
                        : isBlockedInstitutePlan
                          ? "Admin Role Required"
                          : price === 0
                            ? "Activate Free Plan"
                            : "Proceed to Checkout"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Payment History */}
          {payments.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-emerald-600" /> Payment &amp; Activation History
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-bold">Reference</th>
                      <th className="py-2 pr-4 font-bold">Plan Code</th>
                      <th className="py-2 pr-4 font-bold">Method</th>
                      <th className="py-2 pr-4 font-bold">Amount</th>
                      <th className="py-2 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((tx) => (
                      <tr key={tx.id} className="border-b border-slate-100">
                        <td className="py-2 pr-4 font-mono text-slate-800">{tx.referenceCode}</td>
                        <td className="py-2 pr-4 font-bold">{tx.planCode}</td>
                        <td className="py-2 pr-4">{tx.paymentMethod}</td>
                        <td className="py-2 pr-4 font-bold">
                          INR {tx.amountInr.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold text-[10px]">
                            {tx.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Institute Onboarding Directory */}
      {tab === "INSTITUTES" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200">
            <div>
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-purple-700" />
                Coaching Institute Tenants ({institutes.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Multi-tenant coaching academies supporting NEET-UG, IMAT, or segregated Dual-Track
                cohorts.
              </p>
            </div>

            {isPlatformAdmin && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setShowOnboardModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800"
              >
                <PlusCircle className="h-4 w-4 text-emerald-400" /> Onboard New Institute
              </button>
            )}
          </div>

          {loadingInstitutes ? (
            <div className="h-36 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {institutes.map((inst) => (
                <div
                  key={inst.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono font-bold text-slate-500">
                        {inst.code}
                      </span>
                      <h3 className="text-base font-black text-slate-900">{inst.name}</h3>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        inst.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-red-50 text-red-700 border-red-200"
                      }`}
                    >
                      {inst.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      Location: <strong>{inst.city}</strong>, {inst.country}
                    </div>
                    <div>
                      Admin: <span className="font-mono">{inst.adminEmail}</span>
                    </div>
                    <div>
                      Tracks: <strong>{inst.supportedTracks}</strong> &bull; Seats:{" "}
                      <strong>
                        {inst.enrolledStudents} / {inst.seatLimit}
                      </strong>
                    </div>
                  </div>

                  {isPlatformAdmin && (
                    <div className="pt-2 border-t border-slate-100 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleToggleInstituteStatus(inst.id, inst.status)}
                        className="px-3 py-1 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800"
                      >
                        {inst.status === "ACTIVE" ? "Suspend Institute" : "Activate Institute"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutPlan && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-base font-black">Confirm Subscription Checkout</h2>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="p-1 rounded-lg text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-black text-slate-900 text-sm">{checkoutPlan.name}</div>
                <div>
                  Billing Cycle: <strong>{billingCycle}</strong> &bull; Scope:{" "}
                  <strong>{checkoutPlan.trackScope}</strong>
                </div>
                {discountPreview && discountPreview.discountAppliedInr > 0 ? (
                  <div className="pt-1 space-y-0.5">
                    <div className="text-slate-500 line-through">
                      Original: INR {discountPreview.originalAmountInr.toLocaleString("en-IN")}
                    </div>
                    <div className="text-emerald-700 font-bold">{discountPreview.message}</div>
                    <div className="text-base font-black text-emerald-700">
                      Net Payable: INR {discountPreview.finalAmountInr.toLocaleString("en-IN")}
                    </div>
                  </div>
                ) : (
                  <div className="text-base font-black text-emerald-700 pt-1">
                    Total: INR{" "}
                    {(billingCycle === "ANNUAL"
                      ? checkoutPlan.annualPriceInr
                      : checkoutPlan.monthlyPriceInr
                    ).toLocaleString("en-IN")}
                  </div>
                )}
              </div>

              {eligibleCheckoutCoupons.length > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                  <div className="text-[11px] font-black text-emerald-900 flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-emerald-700" />
                    Available Coupons &amp; Referral Offers (Click to Apply):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {eligibleCheckoutCoupons.map((c) => {
                      const isSelected =
                        discountPreview?.appliedCouponCode === c.code || couponCode === c.code;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            const nextCode =
                              c.discountCategory === "REFERRAL_DISCOUNT" ? "" : c.code;
                            const nextRef =
                              c.discountCategory === "REFERRAL_DISCOUNT"
                                ? c.referralSource || c.code
                                : referralSource;
                            setCouponCode(nextCode || c.code);
                            if (c.discountCategory === "REFERRAL_DISCOUNT") {
                              setReferralSource(nextRef);
                            }
                            applyDiscountPreview(checkoutPlan, c.code, nextRef);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all text-left ${
                            isSelected
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                              : "bg-white text-slate-800 border-emerald-200 hover:border-emerald-400"
                          }`}
                        >
                          <span className="font-mono font-black">{c.code}</span> &bull;{" "}
                          {c.discountType === "PERCENTAGE"
                            ? `${c.discountValue}% Off`
                            : `INR ${c.discountValue} Off`}
                          {c.referralSource ? ` (Ref: ${c.referralSource})` : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Coupon Code</label>
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="e.g., MEDPREP20"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Referral Reference
                  </label>
                  <input
                    type="text"
                    value={referralSource}
                    onChange={(e) => setReferralSource(e.target.value.toUpperCase())}
                    placeholder="e.g., APEX2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isValidatingDiscount}
                  onClick={() => applyDiscountPreview(checkoutPlan)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800"
                >
                  {isValidatingDiscount ? "Checking..." : "Apply Coupon / Referral"}
                </button>
                {discountError && (
                  <span className="text-[11px] font-semibold text-red-600">{discountError}</span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="UPI">UPI</option>
                  <option value="CARD">Credit / Debit Card</option>
                  <option value="INVOICE">Institute Invoice</option>
                  <option value="SANDBOX_TEST">Sandbox Verification</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutPlan(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isCheckingOut}
                  onClick={handleConfirmCheckout}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isCheckingOut ? "Processing..." : "Complete & Activate"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Onboard New Institute Modal */}
      {isPlatformAdmin && showOnboardModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-base font-black">Onboard Additional Coaching Institute</h2>
              <button
                type="button"
                onClick={() => setShowOnboardModal(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleOnboardSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Institute Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={instName}
                    onChange={(e) => setInstName(e.target.value)}
                    placeholder="e.g., Milano Med Prep Academy"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Institute Code *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={instCode}
                    onChange={(e) => setInstCode(e.target.value)}
                    placeholder="e.g., MILANO_MED"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={instCity}
                    onChange={(e) => setInstCity(e.target.value)}
                    placeholder="e.g., Milan / Bengaluru"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Country</label>
                  <input
                    type="text"
                    required
                    value={instCountry}
                    onChange={(e) => setInstCountry(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Administrator Email *
                </label>
                <input
                  type="email"
                  required
                  value={instAdminEmail}
                  onChange={(e) => setInstAdminEmail(e.target.value)}
                  placeholder="director@institute.edu"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Supported Tracks
                  </label>
                  <select
                    value={instTracks}
                    onChange={(e) => setInstTracks(e.target.value as PlanTrackScope)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="BOTH">NEET-UG &amp; IMAT (Segregated)</option>
                    <option value="NEET_UG">NEET-UG Only</option>
                    <option value="IMAT">IMAT Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Seat Limit</label>
                  <input
                    type="number"
                    min={10}
                    max={10000}
                    value={instSeats}
                    onChange={(e) => setInstSeats(Math.max(10, Number(e.target.value) || 100))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOnboardModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isOnboarding}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isOnboarding ? "Onboarding..." : "Onboard Institute"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
