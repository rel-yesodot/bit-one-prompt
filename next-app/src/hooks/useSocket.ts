"use client";

import { useEffect } from "react";
import { useSetAtom } from "jotai";
import { activeSagaState, SagaProgress } from "@/state/atoms";
import { getSocket } from "@/lib/socket";

export function useSocket() {
  const setActiveSaga = useSetAtom(activeSagaState);

  useEffect(() => {
    const socket = getSocket();
    socket.connect();

    socket.on("saga:progress", (data: SagaProgress) => {
      setActiveSaga(data);
    });

    return () => {
      socket.off("saga:progress");
      socket.disconnect();
    };
  }, [setActiveSaga]);
}
