"use client";

import { useEffect, useState, useCallback } from "react";
import { useAtom, useAtomValue } from "jotai";
import api from "@/lib/api";
import { userState, accountState, activeSagaState } from "@/state/atoms";
import { useSocket } from "@/hooks/useSocket";
import Navbar from "@/components/Navbar/Navbar";
import SagaProgress from "@/components/SagaProgress/SagaProgress";
import styles from "./account.module.scss";

interface Request {
  id: string;
  sender: { name: string };
  receiver: { name: string };
  amount: number;
  status: string;
  createdAt: string;
}

export default function AccountPage() {
  const [user, setUser] = useAtom(userState);
  const [account, setAccount] = useAtom(accountState);
  const saga = useAtomValue(activeSagaState);

  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);

  useSocket();

  const fetchData = useCallback(async () => {
    try {
      const [meRes, reqRes] = await Promise.all([
        api.get("/api/auth/me"),
        api.get("/api/requests"),
      ]);
      setUser(meRes.data.user);
      setAccount(meRes.data.account);
      setRequests(reqRes.data.slice(0, 5));
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  }, [setUser, setAccount]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Refetch after saga completes
  useEffect(() => {
    if (saga?.status === "completed" || saga?.status === "failed") {
      fetchData();
    }
  }, [saga?.status, saga?.sagaId, fetchData]);

  if (loading) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.loading}>Loading account…</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <div className={`card ${styles.balanceCard}`}>
          <div className={styles.balanceLabel}>Available Balance</div>
          <div className={styles.balanceAmount}>
            ₪{account?.balance?.toLocaleString("en-US", { minimumFractionDigits: 2 }) ?? "0.00"}
          </div>
          <div className={styles.details}>
            <div className={styles.detailItem}>
              <div className={styles.label}>Account</div>
              <div className={styles.value}>{account?.accountNumber ?? "—"}</div>
            </div>
            <div className={styles.detailItem}>
              <div className={styles.label}>Type</div>
              <div className={styles.value}>{account?.type ?? "—"}</div>
            </div>
          </div>
        </div>

        <SagaProgress />

        <div className={styles.section}>
          <h2>Recent Activity</h2>
          <div className="card">
            {requests.length === 0 ? (
              <p style={{ color: "var(--text-light)", fontSize: "0.9rem" }}>
                No recent activity
              </p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className={styles.requestRow}>
                  <div className={styles.requestInfo}>
                    <span className={styles.names}>
                      {r.sender.name} → {r.receiver.name}
                    </span>
                    <span className={styles.date}>
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span
                      className={`badge badge-${r.status.toLowerCase()}`}
                    >
                      {r.status}
                    </span>
                    <span className={styles.requestAmount}>
                      ₪{r.amount.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
