
//Resolver slug alanına göre arama yaapr ve bize PublicTenantContext nesnesini döndürür
export type PublicTenantContext = {
    tenantId:string,
    slug:string,
    name:string,
    timeZone:string,
}