"use client";

import { useEffect, useState, useCallback } from "react";
import { useAtomValue } from "jotai";
import api from "@/lib/api";
import { userState, activeSagaState } from "@/state/atoms";
import { useSocket } from "@/hooks/useSocket";
import Navbar from "@/components/Navbar/Navbar";
import SagaProgress from "@/components/SagaProgress/SagaProgress";
import styles from "./requests.module.scss";

interface TransferRequest {
  id: string;
  sender: { id: string; name: string };
  receiver: { id: string; name: string };
  amount: number;
  status: string;
  note?: string;
  createdAt: string;
}

function statusBadgeClass(status: string) {
  const s = status.toLowerCase();
  if (s === "pending") return "badge-pending";
  if (s === "processing") return "badge-processing";
  if (s === "completed") return "badge-completed";
  if (s === "failed") return "badge-failed";
  if (s === "compensating") return "badge-compensating";
  return "";
}

export default function RequestsPage() {
  const user = useAtomValue(userState);
  const saga = useAtomValue(activeSagaState);

  const [requests, setRequests] = useState<TransferRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  useSocket();

  const fetchRequests = useCallback(async () => {
    try {
      const { data } = await api.get("/api/requests");
      setRequests(data);
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // Refetch after saga completes
  useEffect(() => {
    if (saga?.status === "completed" || saga?.status === "failed") {
      fetchRequests();
    }
  }, [saga?.status, saga?.sagaId, fetchRequests]);

  async function handleApprove(requestId: string) {
    setApprovingId(requestId);
    try {
      await api.post(`/api/requests/${requestId}/approve`);
      await fetchRequests();
    } catch {
      // error toast could go here
    } finally {
      setApprovingId(null);
    }
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.loading}>Loading requests…</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <div className={styles.header}>
          <h1>Transfer Requests</h1>
        </div>

        <SagaProgress />

        {requests.length === 0 ? (
          <div className={styles.empty}>No transfer requests yet</div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: "auto" }}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const canApprove =
                    r.status === "PENDING" && r.receiver.id === user?.id;

                  return (
                    <tr key={r.id}>
                      <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td>{r.sender.name}</td>
                      <td>{r.receiver.name}</td>
                      <td className={styles.amount}>
                        ₪{r.amount.toLocaleString()}
                      </td>
                      <td>
                        <span className={`badge ${statusBadgeClass(r.status)}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className={styles.actions}>
                        {canApprove && (
                          <button
                            className={`btn btn-success ${styles.approveBtn}`}
                            disabled={approvingId === r.id}
                            onClick={() => handleApprove(r.id)}
                          >
                            {approvingId === r.id ? "Approving…" : "Approve"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
