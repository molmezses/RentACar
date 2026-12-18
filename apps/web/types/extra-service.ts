//Bir extra servicin hangi özelliklere sahip olduğunu typescripte tanıtıyoruz
import type {
    VehicleCurrency,
    DecimalString,
} from "@/types/vehicle";

//Ücretlendirme tipi sadece PER_DAY veya FIXED olabilir. Union type
export type ExtraServicePricingType =
    | "PER_DAY"
    | "FIXED";

//Backendden gelen bir extra service nesnesinin veri yapısı
export type ExtraService = {
    id: string;
    name: string;
    description: string | null;
    pricingType: ExtraServicePricingType;
    price: DecimalString;
    currency: VehicleCurrency;
    maxQuantity: number;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
};

//Yeni ek hizmet oluşturmak için backende göndereceğimiz alanalr
export type CreateExtraServiceInput = {
    name: string;
    description?: string | null;
    pricingType: ExtraServicePricingType;
    price: DecimalString;
    currency: VehicleCurrency;
    maxQuantity?: number;
    isActive?: boolean;
};

//Ek hizmeti güncellemek için göndermek istediğimiz alanlar.
//Partial sayesinde tüm alanlar opsiyonel hale gelir
export type UpdateExtraServiceInput =
    Partial<CreateExtraServiceInput>;

//Kullanıcının formda girdiği verilerin yapısını tanımlar
export type ExtraServiceFormValues = {
    name: string;
    description: string;
    pricingType: ExtraServicePricingType;
    price: string;
    currency: VehicleCurrency;
    maxQuantity: string;
    isActive: boolean;
};

//Listeleme, filtreleme, arama, sıralama ve sayfalama için backend'e gönderilecek parametreleri tanımlar.
export type ExtraServiceListQuery = {
    page?: number;
    limit?: number;
    search?: string;
    pricingType?: ExtraServicePricingType;
    currency?: VehicleCurrency;
    isActive?: boolean;
    sortBy?: "name" | "price" | "createdAt";
    sortOrder?: "asc" | "desc";
};

//Backendden gelen sayfalama bilgilerinin yapısını tanımlar
export type ExtraServicePagination = {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
};

//Backend'den dönen ek hizmet listesinin ve sayfalama bilgilerinin tamamını tanımlar.
export type ExtraServiceListResponse = {
    items: ExtraService[];
    pagination: ExtraServicePagination;
};