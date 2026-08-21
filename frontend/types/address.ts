export interface Address {
  id: string;
  label: string;
  fullName: string;
  lineOne: string;
  lineTwo: string | null;
  city: string;
  region: string;
  postalCode: string;
  countryCode: string;
  phone: string;
  defaultAddress: boolean;
}

export type AddressPayload = Omit<Address, "id">;
