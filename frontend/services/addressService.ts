import { api } from "@/lib/api";
import type { Address, AddressPayload } from "@/types/address";

export const addressService = {
  list: () => api.get<Address[]>("/account/addresses"),
  create: (payload: AddressPayload) => api.post<Address>("/account/addresses", payload),
  update: (id: string, payload: AddressPayload) => api.patch<Address>(`/account/addresses/${id}`, payload),
  remove: (id: string) => api.delete<void>(`/account/addresses/${id}`),
};
