import type { Location } from "../../generated/prisma/browser.js";
import type { PublicLocationResponseDto } from "./dto/public-location-response.dto.js";

//Pick mevcut typescript tipinin içinden sadece istediğimiz alanları seçerek yeni bir tip oluşturmamızı sağlar
type PublicLocationSource = Pick<
    Location,
    | 'id'
    | 'name'
    | 'type'
    | 'address'
    | 'allowsPickup'
    | 'allowsReturn'
    | 'timeZone'
>;

export function toPublicLocationResponse(
    location: PublicLocationSource
): PublicLocationResponseDto {
    return {
        id: location.id,
        name: location.name,
        type: location.type,
        address: location.address,
        allowsPickup: location.allowsPickup,
        allowsReturn: location.allowsReturn,
        timeZone: location.timeZone,
    }
}