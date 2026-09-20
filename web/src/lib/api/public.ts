import { api } from "./client";

/** Public Data ≠ Admin Data: name + status only, never session_id / admin_id. */
export interface PublicDeviceCard {
  name: string;
  status: string;
  title: string | null;
}

export const publicApi = {
  devices: () => api<{ devices: PublicDeviceCard[] }>("/api/public/devices"),
};
