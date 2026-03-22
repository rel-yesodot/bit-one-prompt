"use client";

import { useState, FormEvent } from "react";
import api from "@/lib/api";
import styles from "./RequestPopup.module.scss";

interface RequestPopupProps {
  isOpen: boolean;
  onClose: () => void;
  receiverId: string;
  receiverName: string;
}

export default function RequestPopup({
  isOpen,
  onClose,
  receiverId,
  receiverName,
}: RequestPopupProps) {
  // State persists even when hidden (Activity pattern)
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!receiverId || !amount) return;

    setLoading(true);
    setMessage(null);

    try {
      await api.post("/api/requests", {
        receiverId,
        amount: parseFloat(amount),
        note: note || undefined,
      });
      setMessage({ type: "success", text: "Transfer request created!" });
      setAmount("");
      setNote("");
    } catch (err: unknown) {
      const resp = (err as { response?: { data?: { error?: string } } }).response;
      setMessage({ type: "error", text: resp?.data?.error || "Failed to create request." });
    } finally {
      setLoading(false);
    }
  }

  // Always mounted; hidden via CSS when not open
  return (
    <div className={`${styles.overlay} ${!isOpen ? styles.hidden : ""}`}>
      <div className={`card ${styles.modal}`}>
        <div className={styles.header}>
          <h2>Send Money</h2>
          <button className={styles.closeBtn} onClick={onClose}>
            ×
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <p className={styles.receiver}>
            To: <strong>{receiverName}</strong>
          </p>

          {message && (
            <div
              className={`${styles.message} ${
                message.type === "success" ? styles.success : styles.error
              }`}
            >
              {message.text}
            </div>
          )}

          <div className="input-group">
            <label htmlFor="amount">Amount (₪)</label>
            <input
              id="amount"
              className="input"
              type="number"
              min="1"
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="input-group">
            <label htmlFor="note">Note (optional)</label>
            <input
              id="note"
              className="input"
              type="text"
              placeholder="What's this for?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ width: "100%" }}
          >
            {loading ? "Sending…" : "Send Request"}
          </button>
        </form>
      </div>
    </div>
  );
}
