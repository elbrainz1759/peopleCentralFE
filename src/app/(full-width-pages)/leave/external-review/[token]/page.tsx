"use client";
import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { leaveServiceInstance } from "@/services/leave.service";
import { toast } from "react-hot-toast";

type ReviewState = "loading" | "pending" | "used" | "expired" | "invalid" | "submitted";

export default function ExternalLeaveReviewPage() {
    const params = useParams();
    const token = Array.isArray(params?.token) ? params.token[0] : (params?.token as string);

    const [state, setState] = useState<ReviewState>("loading");
    const [summary, setSummary] = useState<any>(null);
    const [comments, setComments] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submittedAction, setSubmittedAction] = useState<"approve" | "reject" | null>(null);

    useEffect(() => {
        if (!token) return;
        (async () => {
            try {
                const res = await leaveServiceInstance.getExternalReview(token);
                const data = res?.data ?? res;
                if (data?.state === "used") {
                    setSummary(data);
                    setState("used");
                } else if (data?.state === "expired") {
                    setState("expired");
                } else {
                    setSummary(data);
                    setState("pending");
                }
            } catch {
                setState("invalid");
            }
        })();
    }, [token]);

    const handleAction = async (action: "approve" | "reject") => {
        setIsSubmitting(true);
        try {
            await leaveServiceInstance.submitExternalReview(token, action, comments || undefined);
            setSubmittedAction(action);
            setState("submitted");
            toast.success(action === "approve" ? "Leave request approved." : "Leave request rejected.");
        } catch (error: any) {
            const message = error?.response?.data?.message || error?.message || "Something went wrong. Please try again.";
            toast.error(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#f5f3f0] dark:bg-[#161413] flex items-center justify-center px-5 py-10">
            <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#211e1c] p-8 shadow-xl">
                <div className="mb-6 flex justify-center">
                    <Image
                        width={150}
                        height={31}
                        src="/images/logo/prosper-global-logo.svg"
                        alt="Prosper Global"
                        className="h-10 w-auto"
                        unoptimized
                    />
                </div>

                {state === "loading" && (
                    <p className="text-center text-sm text-gray-500 dark:text-gray-400">Loading request details...</p>
                )}

                {state === "invalid" && (
                    <div className="text-center">
                        <h1 className="text-lg font-semibold text-gray-800 dark:text-white">Link not found</h1>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            This approval link isn&apos;t valid. If you still need to review this request, please contact HR.
                        </p>
                    </div>
                )}

                {state === "expired" && (
                    <div className="text-center">
                        <h1 className="text-lg font-semibold text-gray-800 dark:text-white">Link expired</h1>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            This approval link has expired. Please contact HR to action this request another way.
                        </p>
                    </div>
                )}

                {state === "used" && (
                    <div className="text-center">
                        <h1 className="text-lg font-semibold text-gray-800 dark:text-white">Already actioned</h1>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            This request has already been {summary?.action === "reject" ? "rejected" : "approved"}.
                            {summary?.comments ? ` Comment: "${summary.comments}"` : ""}
                        </p>
                    </div>
                )}

                {state === "submitted" && (
                    <div className="text-center">
                        <h1 className="text-lg font-semibold text-gray-800 dark:text-white">
                            {submittedAction === "approve" ? "Request approved" : "Request rejected"}
                        </h1>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            Thank you — this has been recorded. No further action is needed.
                        </p>
                    </div>
                )}

                {state === "pending" && summary && (
                    <>
                        <h1 className="text-lg font-semibold text-gray-800 dark:text-white text-center">
                            Leave Request Awaiting Your Review
                        </h1>
                        <div className="mt-5 space-y-2 rounded-xl bg-gray-50 dark:bg-white/5 p-4 text-sm">
                            <div className="flex justify-between gap-4">
                                <span className="text-gray-500 dark:text-gray-400">Employee</span>
                                <span className="font-medium text-gray-800 dark:text-white text-right">{summary.staffName}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                                <span className="text-gray-500 dark:text-gray-400">Duration</span>
                                <span className="font-medium text-gray-800 dark:text-white text-right">{summary.startDate} → {summary.endDate}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                                <span className="text-gray-500 dark:text-gray-400">Total hours</span>
                                <span className="font-medium text-gray-800 dark:text-white text-right">{summary.totalHours} hrs</span>
                            </div>
                            <div className="flex justify-between gap-4">
                                <span className="text-gray-500 dark:text-gray-400 shrink-0">Leave types</span>
                                <span className="font-medium text-gray-800 dark:text-white text-right whitespace-pre-line">{summary.leaveTypes}</span>
                            </div>
                            {summary.reason && (
                                <div className="flex justify-between gap-4">
                                    <span className="text-gray-500 dark:text-gray-400 shrink-0">Reason</span>
                                    <span className="font-medium text-gray-800 dark:text-white text-right">{summary.reason}</span>
                                </div>
                            )}
                        </div>

                        <div className="mt-4">
                            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                                Comments (optional)
                            </label>
                            <textarea
                                value={comments}
                                onChange={(e) => setComments(e.target.value)}
                                rows={3}
                                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                                placeholder="Add a note for HR or the employee (optional)"
                            />
                        </div>

                        <div className="mt-5 flex gap-3">
                            <button
                                disabled={isSubmitting}
                                onClick={() => handleAction("reject")}
                                className="flex-1 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-900/10"
                            >
                                Reject
                            </button>
                            <button
                                disabled={isSubmitting}
                                onClick={() => handleAction("approve")}
                                className="flex-1 rounded-lg bg-[#00A69D] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                            >
                                {isSubmitting ? "Submitting..." : "Approve"}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
