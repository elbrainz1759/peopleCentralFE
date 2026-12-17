import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { addPdfLogo } from "@/utils/pdfLogo";

export interface LeavePdfRecord {
    leaveType: string;
    startDate: string;
    endDate: string;
    duration: string;
    reason: string;
    status: "Approved" | "Reviewed" | "Pending" | "Rejected" | string;
    appliedOn: string;
    handoverNotes?: string;
    durations?: any[];
    reviewedByName?: string;
    reviewedByDesignation?: string;
    dateReviewed?: string;
    approvedByName?: string;
    approvedByDesignation?: string;
    dateApproved?: string;
    rejectedByName?: string;
    dateRejected?: string;
}

// Shared by "My Leaves" (employeeName/department come from the viewer's own
// account) and "All Leaves" (they come from the record itself — the viewer
// is HR downloading someone else's form, not applying for their own leave).
export function downloadLeavePDF(record: LeavePdfRecord, employeeName: string, department: string) {
    const doc = new jsPDF();
    addPdfLogo(doc);

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("LEAVE APPROVAL NOTICE", 105, 20, { align: "center" });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Prosper Global — People Central", 105, 27, { align: "center" });
    doc.setDrawColor(200);
    doc.line(14, 31, 196, 31);

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Leave Details", 14, 42);
    autoTable(doc, {
        startY: 46,
        head: [["Field", "Details"]],
        body: [
            ["Employee Name", employeeName],
            ["Department", department],
            ["Reason", record.reason || "N/A"],
            ["Applied On", record.appliedOn],
            ["Status", record.status],
        ],
        theme: "grid",
        headStyles: { fillColor: [0, 166, 157], textColor: 255, fontStyle: "bold" },
        styles: { fontSize: 10 },
        columnStyles: { 0: { fontStyle: "bold", cellWidth: 55 } },
    });

    // One row per leave type with its own dates and hours; fall back to summary.
    const breakdownRows = (record.durations && record.durations.length > 0)
        ? record.durations.map((d: any) => [
            d.leave_type_name || d.leaveType?.name || record.leaveType || "—",
            d.start_date ? new Date(d.start_date).toLocaleDateString() : "—",
            d.end_date ? new Date(d.end_date).toLocaleDateString() : "—",
            d.hours != null ? `${d.hours} hrs` : "—",
        ])
        : [[record.leaveType, record.startDate, record.endDate, record.duration]];

    const yB = (doc as any).lastAutoTable?.finalY || 90;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Leave Breakdown", 14, yB + 12);
    autoTable(doc, {
        startY: yB + 16,
        head: [["Leave Type", "Start Date", "End Date", "Duration"]],
        body: breakdownRows,
        theme: "grid",
        headStyles: { fillColor: [0, 166, 157], textColor: 255, fontStyle: "bold" },
        styles: { fontSize: 10 },
    });

    const fmtDate = (d?: string) => d ? new Date(d).toLocaleString() : "—";

    const reviewerLabel = record.reviewedByName
        ? `${record.reviewedByName}${record.reviewedByDesignation ? ` (${record.reviewedByDesignation})` : ""}`
        : "—";
    const approverLabel = record.approvedByName
        ? `${record.approvedByName}${record.approvedByDesignation ? ` (${record.approvedByDesignation})` : ""}`
        : "—";
    const rejecterLabel = record.rejectedByName || "—";

    // A rejection can land at either stage: if the record was already
    // reviewed (reviewedByName set) it was HR who rejected it after
    // review; otherwise the line manager rejected it outright.
    const wasReviewedBeforeReject = record.status === "Rejected" && !!record.reviewedByName;

    let lineManagerRow: [string, string, string, string];
    let hrRow: [string, string, string, string];

    if (record.status === "Pending") {
        lineManagerRow = ["Line Manager Review", "—", "Pending", "—"];
        hrRow = ["HR Final Approval", "—", "Pending", "—"];
    } else if (record.status === "Rejected" && !wasReviewedBeforeReject) {
        lineManagerRow = ["Line Manager Review", rejecterLabel, "Rejected", fmtDate(record.dateRejected)];
        hrRow = ["HR Final Approval", "—", "Pending", "—"];
    } else if (record.status === "Rejected" && wasReviewedBeforeReject) {
        lineManagerRow = ["Line Manager Review", reviewerLabel, "Approved", fmtDate(record.dateReviewed)];
        hrRow = ["HR Final Approval", rejecterLabel, "Rejected", fmtDate(record.dateRejected)];
    } else if (record.status === "Reviewed") {
        lineManagerRow = ["Line Manager Review", reviewerLabel, "Approved", fmtDate(record.dateReviewed)];
        hrRow = ["HR Final Approval", "—", "Pending", "—"];
    } else {
        // Approved
        lineManagerRow = ["Line Manager Review", reviewerLabel, "Approved", fmtDate(record.dateReviewed)];
        hrRow = ["HR Final Approval", approverLabel, "Approved", fmtDate(record.dateApproved)];
    }

    const y1 = (doc as any).lastAutoTable?.finalY || 100;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Approval Trail", 14, y1 + 12);
    autoTable(doc, {
        startY: y1 + 16,
        head: [["Stage", "Approver", "Status", "Date & Time"]],
        body: [
            ["Employee Submission", employeeName, "Submitted", record.appliedOn],
            lineManagerRow,
            hrRow,
        ],
        theme: "grid",
        headStyles: { fillColor: [34, 197, 94], textColor: 255, fontStyle: "bold" },
        styles: { fontSize: 10 },
    });

    const y2 = (doc as any).lastAutoTable?.finalY || 160;
    if (record.handoverNotes) {
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("Handover Notes", 14, y2 + 12);
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(record.handoverNotes, 180);
        doc.text(lines, 14, y2 + 20);
    }

    const pageHeight = doc.internal.pageSize.height;
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Generated on ${new Date().toLocaleString()} — Prosper Global People Central`, 105, pageHeight - 10, { align: "center" });
    doc.setTextColor(0);

    doc.save(`Leave_Approval_${record.leaveType.replace(/\s+/g, '_')}_${record.startDate}.pdf`);
}
