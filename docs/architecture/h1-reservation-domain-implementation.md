# H1 — Reservation Domain Implementation Notes

**Issue:** #89
**Branch:** `feature/h1-reservation-domain-models`
**Scope:** Prisma domain modelleri, PostgreSQL migration ve veritabanı bütünlüğü.

## 1. Kapsam

H1 kapsamında aşağıdaki beş model Prisma şemasına eklenmiştir:

- `Customer`
- `Location`
- `ExtraService`
- `Reservation`
- `ReservationExtra`

Mevcut `Tenant`, `Vehicle` ve `TenantAdmin` modelleri yeni ilişkileri desteklemek amacıyla genişletilmiştir.

H1, veritabanı temelini oluşturur. Public rezervasyon API'leri, yönetici rezervasyon işlemleri, müsaitlik kontrolü ve bildirim süreçleri bu aşamanın kapsamında değildir.

## 2. Tenant izolasyonu

Her domain kaydı bir `tenantId` ile ilişkilendirilir.

Rezervasyonun müşteri, araç, alış lokasyonu, iade lokasyonu ve ek hizmet ilişkileri tenant kapsamındaki composite foreign key kısıtlarıyla korunur.

Böylece Tenant A'ya ait bir rezervasyonun Tenant B'ye ait bir kayıtla ilişkilendirilmesi PostgreSQL seviyesinde engellenir.

Veritabanı kısıtları backend tarafındaki kimlik doğrulama ve yetkilendirme kontrollerinin yerini almaz.

## 3. Tarih ve saat dilimi

- `Tenant.timeZone` varsayılan değeri `Europe/Istanbul` olarak tanımlanmıştır.
- `Location.timeZone` isteğe bağlıdır.
- Rezervasyonun `pickupAt` ve `returnAt` alanları PostgreSQL `TIMESTAMPTZ(3)` kullanır.
- `returnAt`, `pickupAt` değerinden büyük olmalıdır.
- `rentalDays`, iki zaman arasındaki geçen sürenin 24 saatlik günlere yukarı yuvarlanmasıyla doğrulanır.

Yerel tarih/saat girdilerinin ilgili saat diliminden UTC zamanına dönüştürülmesi ilerideki API katmanının sorumluluğundadır.

## 4. Snapshot yaklaşımı

Rezervasyon oluşturulduğunda müşteri, araç, lokasyon ve fiyat bilgileri snapshot alanlarına kaydedilecek şekilde modellenmiştir.

`ReservationExtra`, seçilen hizmetin adını, fiyatlandırma türünü, birim fiyatını, para birimini, miktarını ve toplam fiyatını saklar.

Katalog bilgilerindeki değişiklikler mevcut snapshot alanlarını kendiliğinden güncellemez.

**Sınır:** H1'de snapshot alanlarının doğrudan güncellenmesini tümüyle yasaklayan bir veritabanı mekanizması bulunmaz. Snapshot değerlerinin hangi işlemlerde değiştirilebileceği ilerideki servis katmanında kontrol edilmelidir.

## 5. Silme ve geçmiş kayıtlar

`Location` ve `ExtraService` modellerinde `deletedAt` ile mantıksal silme desteklenir.

Rezervasyonla ilişkili kayıtların fiziksel olarak silinmesi, ilgili foreign key ilişkilerindeki `onDelete: Restrict` davranışına tabidir.

`ReservationExtra.extraServiceId` alanı isteğe bağlıdır. Ancak mevcut bağlı hizmetlerin fiziksel olarak silinmesine otomatik olarak izin verilmez.

Geçmiş rezervasyonların korunması, kişisel verilerin saklama ve silme yükümlülüklerini ortadan kaldırmaz.

## 6. Fiyat ve veri bütünlüğü

PostgreSQL CHECK kısıtlarıyla şu kurallar doğrulanır:

- Negatif fiyat ve tutarlar reddedilir.
- Ek hizmet miktarları pozitif olmalıdır.
- Kiralama gün sayısı pozitif ve tarih aralığıyla tutarlı olmalıdır.
- `Reservation.rentalTotal`, `vehicleTotal + extrasTotal` değerine eşit olmalıdır.
- Takip anahtarı versiyonu pozitif olmalıdır.

**Sınır:** H1, `vehicleTotal = rentalDays × dailyPriceSnapshot` veya her ek hizmet toplamının fiyatlandırma türüne göre hesaplanmasını tümüyle veritabanında doğrulamaz. Bu hesaplamalar ilerideki fiyatlandırma servisinde uygulanmalıdır.

## 7. Rezervasyon karar bilgileri

Rezervasyon durumları `PENDING`, `CONFIRMED`, `REJECTED` ve `CANCELLED` olarak modellenmiştir.

`decidedByTenantAdminId`, rezervasyonla ilişkili karar veren yönetici bilgisini tutmak için kullanılır.

Bu alan tam bir karar geçmişi veya audit log değildir. Birden fazla durum geçişinin geçmişini saklamak gerekiyorsa ayrı bir olay/audit modeli tasarlanmalıdır.

## 8. Migration ve doğrulama

**Migration:** `20261202091235_h1_reservation_domain_models`

Migration hem yerel test veritabanına (`rentacar_test`) hem de geliştirme veritabanına (`rentacar`) başarıyla uygulanmıştır.

Doğrulama sonuçları:

| Kontrol | Sonuç |
|---|---|
| H1 PostgreSQL entegrasyon testleri | 12/12 başarılı |
| Tüm PostgreSQL testleri | 22/22 başarılı |
| Backend testleri | 206/206 başarılı |
| TypeScript kontrolü | Başarılı |
| Lint | 0 uyarı, 0 hata |
| Backend build | Başarılı |
| Migration durumu | Güncel |
| Migration sonrası geliştirme veritabanı | 11 tenant, 6 araç |

Bu kontroller yerel geliştirme ortamında gerçekleştirilmiştir.

## 9. Sonraki aşamalara bırakılan konular

- Customer ve Location yönetim işlemleri
- ExtraService katalog yönetimi
- Public rezervasyon oluşturma ve takip API'leri
- Rezervasyon onay, ret ve iptal servisleri
- Müsaitlik ve çakışan rezervasyon kontrolleri
- Güvenli takip kodu üretimi ve doğrulaması
- Bildirim ve outbox işlemleri
- Snapshot güncelleme yetkilerinin kontrolü
- Tam karar geçmişi ve audit gereksinimleri

## 10. İlgili belgeler

- `docs/architecture/customer-reservation-domain.md`
- `docs/architecture/reservation-lifecycle-and-api.md`git status --short
git diff --check
git diff --no-index --check /dev/null ../../docs/architecture/h1-reservation-domain-implementation.md