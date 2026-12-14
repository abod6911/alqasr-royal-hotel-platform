export interface PublicHotelSettings {
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  cityAr: string;
  cityEn: string;
  countryAr: string;
  countryEn: string;
  addressAr: string;
  addressEn: string;
  currency: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string | null;
  checkInTime: string;
  checkOutTime: string;
  updatedAt?: string;
}

export const DEFAULT_PUBLIC_HOTEL: PublicHotelSettings = {
  nameAr: "فندق القصر الملكي",
  nameEn: "Al-Qasr Royal Hotel",
  taglineAr: "ضيافة سعودية فاخرة وتجربة إقامة ذكية",
  taglineEn: "Luxury Saudi Hospitality & Smart Stay Experience",
  cityAr: "الرياض",
  cityEn: "Riyadh",
  countryAr: "المملكة العربية السعودية",
  countryEn: "Saudi Arabia",
  addressAr: "طريق الملك فهد، حي العليا، الرياض 12214",
  addressEn: "King Fahd Road, Al Olaya, Riyadh 12214",
  currency: "SAR",
  logoUrl: null,
  primaryColor: "#121212",
  accentColor: "#C5A059",
  contactPhone: "+966115550100",
  contactEmail: "concierge@alqasr-hotel.sa",
  whatsappNumber: "+966505550100",
  checkInTime: "15:00",
  checkOutTime: "12:00",
};

export interface PublicRoomTypeItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  basePrice: number;
  maxAdults: number;
  maxChildren: number;
  sizeSqm: number;
  bedType: string;
  viewType: string;
  amenities: string[];
  images: string[];
  panoramaUrl: string;
  cancellationPolicyAr: string;
  cancellationPolicyEn: string;
  totalBookableRooms: number;
  remainingRooms: number | null;
  available: boolean;
  fitsOccupancy: boolean;
}
