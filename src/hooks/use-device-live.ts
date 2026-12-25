"use client";

import { useState } from "react";
import { useRealtime } from "@/hooks/use-realtime";
import { camelize } from "@/lib/case";
import type { DeviceDTO, DeviceLiveState } from "@/lib/types";

type Initial = Pick<
  DeviceDTO,
  "id" | "sessionId" | "status" | "qr" | "pairingCode" | "phoneNumber" | "pushName" | "lastSeen"
>;

function toLive(device: Initial): DeviceLiveState {
  return {
    sessionId: device.sessionId,
    deviceId: device.id,
    status: device.status,
    qr: device.qr ?? null,
    pairingCode: device.pairingCode ?? null,
    phoneNumber: device.phoneNumber,
    pushName: device.pushName,
    lastSeen: device.lastSeen,
  };
}

/** Subscribes to real-time status, QR, and pairing code updates for a device via Supabase Realtime. */
export function useDeviceLive(device: Initial): DeviceLiveState {
  const [state, setState] = useState<DeviceLiveState>(() => toLive(device));

  useRealtime([{ table: "wa_devices", event: "UPDATE", filter: `id=eq.${device.id}` }], (change) => {
    if (change.eventType !== "UPDATE") return;
    setState(toLive(camelize<DeviceDTO>(change.new)));
  });

  return state;
}
