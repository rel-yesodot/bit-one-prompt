"use client";

import { useAtomValue } from "jotai";
import { activeSagaState } from "@/state/atoms";
import styles from "./SagaProgress.module.scss";

const STEPS = [
  { key: "debit", label: "Debit" },
  { key: "credit", label: "Credit" },
  { key: "complete", label: "Complete" },
];

function stepClass(
  stepKey: string,
  currentStep: string,
  status: string
): string {
  const stepOrder = STEPS.map((s) => s.key);
  const currentIdx = stepOrder.indexOf(currentStep);
  const thisIdx = stepOrder.indexOf(stepKey);

  if (status === "failed" && thisIdx === currentIdx) return styles.stepFailed;
  if (thisIdx < currentIdx) return styles.stepDone;
  if (thisIdx === currentIdx) return styles.stepActive;
  return "";
}

export default function SagaProgress() {
  const saga = useAtomValue(activeSagaState);

  if (!saga) return null;

  const currentStep = saga.step?.toLowerCase() ?? "";
  const status = saga.status?.toLowerCase() ?? "";
  const isActive = status !== "completed" && status !== "failed";

  return (
    <div className={`${styles.container} ${!saga ? styles.hidden : ""}`}>
      <div className={`card ${styles.card}`}>
        <div className={styles.title}>Saga Progress</div>
        <div className={styles.steps}>
          {STEPS.map((step, i) => (
            <span key={step.key}>
              {i > 0 && <span className={styles.arrow}> → </span>}
              <span
                className={`${styles.step} ${stepClass(step.key, currentStep, status)}`}
              >
                {isActive &&
                  currentStep === step.key && (
                    <span className={styles.spinner} />
                  )}
                {step.label}
                {stepClass(step.key, currentStep, status) ===
                  styles.stepDone && " ✓"}
                {stepClass(step.key, currentStep, status) ===
                  styles.stepFailed && " ✗"}
              </span>
            </span>
          ))}
        </div>
        {saga.message && (
          <div className={styles.messageText}>{saga.message}</div>
        )}
      </div>
    </div>
  );
}
