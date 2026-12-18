//Backend'den gelen verileri formun kullanabileceği yapıya, formdan gelen verileri ise backend'in beklediği yapıya dönüştürücez
import type {
    ExtraService,
    ExtraServiceFormValues,
    CreateExtraServiceInput,
    UpdateExtraServiceInput,
} from "@/types/extra-service";

//Default form değerleri
export const DEFAULT_EXTRA_SERVICE_FORM_VALUES:
    Readonly<ExtraServiceFormValues> = {
    name: "",
    description: "",
    pricingType: "PER_DAY",
    price: "",
    currency: "TRY",
    maxQuantity: "1",
    isActive: true,
};

// Backend verisini form verilerine dönüştürme
export function extraServiceToFormValues(
    extraService: ExtraService,
): ExtraServiceFormValues {
    return {
        name: extraService.name,
        description: extraService.description ?? "",
        pricingType: extraService.pricingType,
        price: extraService.price,
        currency: extraService.currency,
        maxQuantity: String(extraService.maxQuantity),
        isActive: extraService.isActive,
    };
}

// Fiyatı hassasiyet kaybı olmadan normalize etme
function normalizePrice(price: string): string {
    //Array destructuring: Destructuring kullanarak dizinin elemanlarını ayrı değişkenlere alırız
    const [whole, fraction = ""] = price.trim().split(".");
    //padEnd():Bir string'in uzunluğu belirtilen değerden küçükse sonuna istediğimiz karakteri ekler.
    return `${whole}.${fraction.padEnd(2, "0")}`;
}

// Doğrulanmış form değerlerini create input'a dönüştürme
export function formValuesToCreateInput(
    values: ExtraServiceFormValues,
): CreateExtraServiceInput {
    return {
        name: values.name.trim(),
        description: values.description.trim() || null,
        pricingType: values.pricingType,
        price: normalizePrice(values.price),
        currency: values.currency,
        maxQuantity: Number(values.maxQuantity.trim()),
        isActive: values.isActive,
    };
}

// Sadece değiştirilen alanları belirleme
export function getExtraServiceUpdateInput(
    original: ExtraService,
    values: ExtraServiceFormValues,
): UpdateExtraServiceInput {
    //form verilerini backendin beklediği alanlara dönüştürüyoruz
    const current = formValuesToCreateInput(values);
    //boş bi update nesnesi oluşturuyoruz
    const update: UpdateExtraServiceInput = {};

    if (current.name !== original.name) {
        update.name = current.name;
    }

    if (current.description !== original.description) {
        update.description = current.description;
    }

    if (current.pricingType !== original.pricingType) {
        update.pricingType = current.pricingType;
    }

    if (current.price !== original.price) {
        update.price = current.price;
    }

    if (current.currency !== original.currency) {
        update.currency = current.currency;
    }

    if (current.maxQuantity !== original.maxQuantity) {
        update.maxQuantity = current.maxQuantity;
    }

    if (current.isActive !== original.isActive) {
        update.isActive = current.isActive;
    }

    return update;
}