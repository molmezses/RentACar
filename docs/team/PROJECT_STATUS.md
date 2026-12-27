# RentACar — Project Status

**Durum tarihi:** 1 Aralık 2026 · **Aktif seriler:** G · **Planlanan seriler:** H / I
Bu dosya günlük ekip takibi içindir. Ürün ve teknoloji bilgileri [README](../../README.md), ayrıntılı görevler [ISSUE_HISTORY](ISSUE_HISTORY.md) dosyasındadır. Güncel `main`, GitHub Projects ve PR kayıtları doğrulama kaynağıdır.

## 1. Zorunlu ekip kuralları

- Her görev ayrı branch üzerinde geliştirilir; test ve kabul kriterleri doğrulanır. Her görev PR'ında bu dosyanın ilgili issue satırı ve ekip tablosu güncellenir. Yalnız kendi satırlarını değiştir; güncel `main` ile birleştirirken ekip arkadaşının kayıtlarını koru.
- PR açılmadan önce durumu `In Review` olarak yaz. PR numarası biliniyorsa kaydet. `Done` yalnız merge doğrulandıktan sonra geçerlidir; merge sonrasında GitHub Projects ve bu dosyayı küçük bir takip dokümantasyon değişikliğiyle eşitle. Bu yalnız durum eşitleyen değişiklikler tekrar bir takip PR'ı gerektirmez. PR açılmış olması merge edilmiş olduğu anlamına gelmez.
- Her yeni PR incelemesinden önce geliştirme sohbetine güncel `main` üzerindeki PROJECT_STATUS dosyasını, ilgili PR/issue bilgilerini ve gerekli kodu ver; ekip arkadaşının aktif görevini ve yeni merge'leri kontrol et. Aktif branch varsa değişiklikleri kaybetmeden `git fetch origin` ve `git show origin/main:docs/team/PROJECT_STATUS.md` ile güncel dosyayı okuyabilirsin. ChatGPT proje yüklemeleri otomatik eşitlenmez.
- PR açıklamasında test sonuçları, migration, dependency, env değişiklikleri ve diğer geliştiricinin yapacağı yerel işlemler belirtilir; gerekmiyorsa açıkça yazılır. Gizli değerler paylaşılmaz. E2E yalnız izole test veritabanında çalıştırılır.
- Yeni geliştirme sohbeti önce mevcut kodu inceler; küçük adımlarla ilerler, her kod satırını ve teknik kararın nedenini açıklar, geliştiricinin uygulamasına fırsat verir. Çalışan altyapıyı yeniden yazmaz.
- F/G serileri main'e merge edilip regresyonlar doğrulanınca H/I başlar; Mustafa 7 backend + 3 frontend, Eda 3 backend + 7 frontend. Görevler bağımlılık sırasına göre açılır; H1/H2/H4/H5 migration değişiklikleri seri merge edilir. Yeni görevlerin tam metinleri yalnız yeni görev grubu oluşturulduğunda ISSUE_HISTORY arşivine eklenir; her PR'da arşivi değiştirmek gerekmez. Yeni issue özetleri bu dosyaya da eklenir.

## 2. Kararlar ve takip notları

| Konu               | Not                                                                                | Durum |
| ------------------ | ---------------------------------------------------------------------------------- | ----- |
| Auth dokümanı      | Refresh token/session bilgilerini mevcut kodla uyumlu hale getir.                  | Açık  |
| Vehicle sözleşmesi | F6 sonrası gerçek DTO ve endpoint davranışlarıyla karşılaştır.                     | Açık  |
| VIN / internalCode | D1 önerisindeki unique kısıtları güncel şemada yok; karar doğrulanmalı.            | Açık  |
| F7 / G5            | Detay rotası hazır olmadan kullanıcıyı olmayan sayfaya yönlendirme.                | Açık  |
| Canlıya hazırlık   | CI/CD, rate limiting, CSRF, loglama, backup ve dependency audit değerlendirilecek. | Açık  |
| Public tenant context | I3 kapsamında slug tabanlı resolver ve tenant izolasyonlu public katalog API'leri geliştirildi. | In Review |
| Public API güvenliği | IP ve tenant rate limit, request body limit, güvenli hata formatı ve Retry-After desteği geliştirildi. | In Review |
| Production rate limiting | Ortak storage, trusted proxy, ingress sınırları ve gerçek trafik kapasitesi değerlendirilecek. | Açık |
| API dependency audit | Critical: 0, High: 5, Moderate: 4, Low: 4. Production kapsamında 3 high bulgu devam ediyor. | Açık |

| Hesapsız rezervasyon | Customer hesap değildir; her rezervasyonda bağımsız kayıt, e-posta ve doğum tarihi zorunlu, takip kodu ile sınırlı erişim; F8/F9 nihai mimari esas. | Kararlaştırıldı |
| H/I başlangıç | G6–G9 tamamlanıp main'e merge ve regresyon doğrulanmadan yeni görev uygulamasına başlanmaz. | Bekliyor |
| Müşteri/araç veri yaşam döngüsü | Ayrı Customer yönetimi ve Vehicle fiziksel silme/kişisel veri anonimleştirme sonraki seriye; canlı satış öncesi saklama, mevzuat ve güvenlik kapıları değerlendirilecek. | Açık |
| Tenant oturum senkronizasyonu | G9 (#71) manuel QA sırasında aynı tarayıcının farklı sekmelerinde hesap değiştirildiğinde önceki şirkete ait UI bilgilerinin ekranda kaldığı gözlemlendi. Cookie paylaşımı beklenen davranıştır ancak eski UI state'i temizlenmeli ve sekmeler arasında oturum değişiklikleri senkronize edilmelidir. BroadcastChannel ve alternatif yöntemler değerlendirilecek. Ayrı issue açılacak. | Açık |
| Public availability fiyatı | dailyPrice iki ondalık basamaklı Decimal string, currency VehicleCurrency enum olarak döndürülür. Nihai fiyatlandırma I9 kapsamında H3 quote API üzerinden yapılır. | Kararlaştırıldı |
| Public rezervasyon timezone | @js-temporal/polyfill kullanılır. Lokasyon timezone bilgisi önceliklidir; DST gap ve fold değerleri reddedilir. Backend ISO 8601 offset sözleşmesi korunur. | Kararlaştırıldı |
| Reservation idempotency | Tenant scoped UUID v4, HMAC request fingerprint, AES-256-GCM response şifreleme ve 30 dakikalık replay. Süresi dolan anahtar yeni rezervasyon oluşturamaz. | Kararlaştırıldı |
| Reservation tracking code | 128 bit CSPRNG, HMAC-SHA256, anahtar sürümleme ve maksimum 3 çakışma denemesi. | Kararlaştırıldı |
| Reservation concurrency | Atomik transaction, advisory lock, katalog row lock ve transaction-aware availability/pricing doğrulaması. | Kararlaştırıldı |
| Reservation abuse protection | Tenant başına 60 istek/dakika, tenant ve email başına 5 istek/10 dakika. | Kararlaştırıldı |

### 6–7 Aralık 2026 — White-label domain/slug kararı ve sonraki seri planlama notu

- **Kararlaştırıldı:** Tenant slug ve müşterinin domain'i bağımsızdır. Örnek: `kirsehirkirala.com` → `eda-elif-rent-a-car`; hostname parçalayarak slug üretme zorunluluğu yoktur.
- **I3 sınırı:** Mevcut slug resolver ve PublicTenantContext korunur; TenantDomain modeli/migration ve gerçek domain altyapısı I3 veya mevcut H/I kapsamına eklenmez. H2/H3/H5/H6 ortak context'i kullanır; H4 güvenilir yapılandırılmış origin, I6 değiştirilebilir site-context adaptörü kullanır.
- **Açık / sonraki seri / ticari yayın öncesi:** TenantDomain benzeri model ve lifecycle, domain sahipliği doğrulaması, DNS/TLS, trusted ingress, domain resolver, BFF/branding entegrasyonu, cache izolasyonu ve iki domain güvenlik/E2E testleri. Ayrıntılı görev üretim listesi ve kabul koşulları [white-label tenancy §6](../architecture/white-label-tenancy.md#6-decision-record--domain-and-slug-separation-67-december-2026) içinde. Yeni görevleri oluşturacak sohbet bu bölümü ve [AGENTS](../../AGENTS.md) planlama rehberini okumalı; yeni issue numarası/sorumlu henüz atanmadı.
- **H/I çapraz inceleme:** 6 Aralık'ta #92–#98, #101 ve #108 canlı issue açıklamalarına ek teknik koşullar işlendi. ISSUE_HISTORY tarihsel arşivdir; güncel metni GitHub issue'dan oku. I3 hata sözleşmesi/limit/proxy, H2/H5/H7 ortak lock sırası ve H3/H5/I9/I10 quote/idempotency uyumu açık geliştirme kontrolleridir.
- Bu dokümantasyon notu mevcut görev durumlarını değiştirmez veya özelliklerin uygulandığını göstermez. Yeni görev planlamasında güncel main ve PR/Projects durumu ayrıca doğrulanır.

### G9 — Açık teknik bulgu: Tenant Cross-Tab Session Synchronization

- Tespit tarihi: 2026-12-01
- Kaynak: G9 (#71) manuel regresyon testleri.
- Durum: Açık — ayrı issue oluşturulacak.

**Mevcut davranış:**
- Aynı tarayıcı profilindeki sekmeler oturum cookie'lerini paylaşır.
- Farklı bir Tenant hesabına giriş yapıldığında diğer sekmelerde
  eski şirkete ait UI bilgileri kalabilir.
- Sayfa yenilendiğinde son giriş yapılan şirketin bilgileri yüklenir.
- Ayrı tarayıcı ortamlarında hesaplar birbirine karışmamaktadır.
- Tenant araç listeleme, detay ve düzenleme izolasyonu manuel
  testlerde başarılıdır.

**Beklenen davranış:**
- Hesap değişikliği ve logout işlemleri diğer sekmelere bildirilmelidir.
- Önceki oturuma ait UI state ve cache temizlenmelidir.
- Eski oturuma ait ekranlardan yanlış şirket adına işlem yapılması
  önlenmelidir.

**Önerilen teknik değerlendirme:**
- BroadcastChannel API
- Cross-tab session invalidation
- Router cache ve React state temizliği
- Devam eden API isteklerinin iptal edilmesi
- Login/logout ve hesap değişikliği regresyon testleri

**Karar:**
Bu bulgu G9 kapsamında kayıt altına alınmıştır.
Çözüm ayrı bir issue kapsamında değerlendirilecektir.


## 3. Issue geçmişi

GitHub issue numarası sırasıyla; numara boşlukları PR veya aktarılmamış kayıtlardan kaynaklanabilir. `Done*` dolaylı olarak desteklenen ancak ayrı kartı doğrulanmamış durumdur. Eski 10 kartın birebir durumu kontrol edilmelidir. Arşivde 64 gönderilmiş issue vardır. H/I görevleri oluşturuldu ancak G9 tamamlanana kadar Backlog.

| Issue                                                  | Seri | Tek cümlelik amaç                                                      | Durum        |
| ------------------------------------------------------ | ---- | ---------------------------------------------------------------------- | ------------ |
| [#4](https://github.com/molmezses/RentACar/issues/4)   | A    | Bağımlılık güvenlik denetimi                                           | Doğrulanacak |
| [#5](https://github.com/molmezses/RentACar/issues/5)   | A    | Ekip katkı ve kurulum rehberi                                          | Doğrulanacak |
| [#6](https://github.com/molmezses/RentACar/issues/6)   | A    | OpenAPI sözleşmelerini doğrulama                                       | Doğrulanacak |
| [#9](https://github.com/molmezses/RentACar/issues/9)   | A    | Kalan geliştirme bağımlılığı riskleri                                  | Doğrulanacak |
| [#10](https://github.com/molmezses/RentACar/issues/10) | B    | Platform Admin dashboard layout                                        | Doğrulanacak |
| [#12](https://github.com/molmezses/RentACar/issues/12) | B    | Başvuru listeleme                                                      | Doğrulanacak |
| [#13](https://github.com/molmezses/RentACar/issues/13) | B    | Başvuru detay ekranı                                                   | Doğrulanacak |
| [#14](https://github.com/molmezses/RentACar/issues/14) | B    | Onay/red arayüzü                                                       | Doğrulanacak |
| [#15](https://github.com/molmezses/RentACar/issues/15) | B    | Oturum ve hata güvenliği                                               | Doğrulanacak |
| [#16](https://github.com/molmezses/RentACar/issues/16) | B    | Başvuru akışı testleri                                                 | Doğrulanacak |
| [#17](https://github.com/molmezses/RentACar/issues/17) | C1   | Tenant auth mimarisi                                                   | Done         |
| [#18](https://github.com/molmezses/RentACar/issues/18) | C2   | Tenant auth veri modeli ve outbox (issue başlığı mimari olarak kalmış) | Done         |
| [#22](https://github.com/molmezses/RentACar/issues/22) | C3   | Güvenli davet yaşam döngüsü                                            | Done         |
| [#23](https://github.com/molmezses/RentACar/issues/23) | C4   | E-posta gönderimi ve retry                                             | Done         |
| [#24](https://github.com/molmezses/RentACar/issues/24) | C5   | Hesap aktivasyonu                                                      | Done         |
| [#25](https://github.com/molmezses/RentACar/issues/25) | C6   | Tenant login ve session                                                | Done         |
| [#26](https://github.com/molmezses/RentACar/issues/26) | C7   | Tenant izolasyonu                                                      | Done         |
| [#27](https://github.com/molmezses/RentACar/issues/27) | C8   | Aktivasyon ve login UI                                                 | Done         |
| [#28](https://github.com/molmezses/RentACar/issues/28) | C9   | Korumalı dashboard                                                     | Done         |
| [#29](https://github.com/molmezses/RentACar/issues/29) | C10  | Onboarding ve izolasyon testleri                                       | Done         |
| [#35](https://github.com/molmezses/RentACar/issues/35) | D1   | Araç yönetimi araştırması ve mimari                                    | Done\*       |
| [#36](https://github.com/molmezses/RentACar/issues/36) | D4   | Araç tipleri, validasyon ve ortak UI                                   | Done\*       |
| [#37](https://github.com/molmezses/RentACar/issues/37) | D2   | Mock araç listeleme                                                    | Done\*       |
| [#38](https://github.com/molmezses/RentACar/issues/38) | D3   | Mock create/edit formu                                                 | Done\*       |
| [#46](https://github.com/molmezses/RentACar/issues/46) | E1   | Güvenli başvuru silme                                                  | Done\*       |
| [#53](https://github.com/molmezses/RentACar/issues/53) | Sync | C serisi ekip entegrasyonu                                             | Done         |
| [#54](https://github.com/molmezses/RentACar/issues/54) | F1   | Proje hafızası ve Vehicle API sözleşmesi                               | Done\*       |
| [#55](https://github.com/molmezses/RentACar/issues/55) | F2   | Vehicle Prisma modeli                                                  | Done         |
| [#56](https://github.com/molmezses/RentACar/issues/56) | F3   | Araç listeleme ve detay API                                            | Done         |
| [#57](https://github.com/molmezses/RentACar/issues/57) | F4   | Araç oluşturma API                                                     | Done         |
| [#58](https://github.com/molmezses/RentACar/issues/58) | F5   | Araç güncelleme API                                                    | Done         |
| [#59](https://github.com/molmezses/RentACar/issues/59) | F6   | Vehicle CRUD izolasyonu ve E2E                                         | Done         |
| [#60](https://github.com/molmezses/RentACar/issues/60) | F7   | Araç detay sayfası                                                     | Done         |
| [#61](https://github.com/molmezses/RentACar/issues/61) | F8   | Hesapsız müşteri ve rezervasyon domain tasarımı                        | Done |
| [#62](https://github.com/molmezses/RentACar/issues/62) | F9   | Rezervasyon yaşam döngüsü, güvenli takip ve API sözleşmeleri           | Done |
| [#63](https://github.com/molmezses/RentACar/issues/63) | G1   | Araç sayfalarını Tenant paneline taşıma                                | Done         |
| [#64](https://github.com/molmezses/RentACar/issues/64) | G2   | Create/edit form UX                                                    | Done         |
| [#65](https://github.com/molmezses/RentACar/issues/65) | G3   | Gerçek listeleme API entegrasyonu                                      | Done         |
| [#66](https://github.com/molmezses/RentACar/issues/66) | G4   | Aktif/pasif API                                                        | Done         |
| [#67](https://github.com/molmezses/RentACar/issues/67) | G5   | Gerçek create/edit entegrasyonu                                        | Done |
| [#68](https://github.com/molmezses/RentACar/issues/68) | G6   | Aktif/pasif UI                                                         | Done         |
| [#69](https://github.com/molmezses/RentACar/issues/69) | G7   | Filo özeti API                                                         | Done         |
| [#70](https://github.com/molmezses/RentACar/issues/70) | G8 | Dashboard filo özeti | Done |
| [#71](https://github.com/molmezses/RentACar/issues/71) | G9 | UI ve entegrasyon regresyon testleri | Done |

| [#89](https://github.com/molmezses/RentACar/issues/89) | H1 | Rezervasyon domain modelleri ve tenant bütünlüğü | Done |
| [#90](https://github.com/molmezses/RentACar/issues/90) | I1 | Tenant Location CRUD ve güvenli silme | Done |
| [#91](https://github.com/molmezses/RentACar/issues/91) | I2 | Tenant ExtraService CRUD ve güvenli katalog yaşam döngüsü | Done |
| [#92](https://github.com/molmezses/RentACar/issues/92) | I3 | Public tenant context ve katalog sözleşmeleri | Done |
| [#93](https://github.com/molmezses/RentACar/issues/93) | H2 | Availability ve PostgreSQL concurrency koruması | Done |
| [#94](https://github.com/molmezses/RentACar/issues/94) | H3 | Decimal fiyatlandırma ve public quote API | Done |
| [#95](https://github.com/molmezses/RentACar/issues/95) | H4 | Reservation outbox ve güvenilir e-posta worker | Done |
| [#96](https://github.com/molmezses/RentACar/issues/96) | H5 | Hesapsız rezervasyon oluşturma, HMAC ve idempotency | Done |
| [#97](https://github.com/molmezses/RentACar/issues/97) | H6 | Güvenli takip kodu sorgulama API'si | Backlog |
| [#98](https://github.com/molmezses/RentACar/issues/98) | H7 | Tenant rezervasyon liste/detay ve güvenli durum geçişleri | Backlog |
| [#99](https://github.com/molmezses/RentACar/issues/99) | I4 | Tenant lokasyon yönetimi ekranları | Done |
| [#100](https://github.com/molmezses/RentACar/issues/100) | I5 | Tenant ek hizmet yönetimi ekranları | Done |
| [#101](https://github.com/molmezses/RentACar/issues/101) | I6 | Tenant bazlı public rezervasyon sitesi altyapısı | Done |
| [#102](https://github.com/molmezses/RentACar/issues/102) | I7 | Tenant rezervasyon listeleme ve filtreleme | In Progress |
| [#103](https://github.com/molmezses/RentACar/issues/103) | H8 | Tenant rezervasyon detay ekranı | Backlog |
| [#104](https://github.com/molmezses/RentACar/issues/104) | H9 | Tenant rezervasyon onay, ret ve iptal akışları | Backlog |
| [#105](https://github.com/molmezses/RentACar/issues/105) | H10 | Hesapsız rezervasyon takip ekranı | Backlog |
| [#106](https://github.com/molmezses/RentACar/issues/106) | I8 | Lokasyon, tarih ve müsait araç seçimi | Done |
| [#107](https://github.com/molmezses/RentACar/issues/107) | I9 | Ek hizmetler, müşteri formu ve fiyat teklifi | Backlog |
| [#108](https://github.com/molmezses/RentACar/issues/108) | I10 | Hesapsız rezervasyon gönderimi, başarı ve uçtan uca regresyon | Backlog |

## 4. Güncel ekip durumu

| Geliştirici | Aktif issue | Durum |
| ----------- | ----------- | ----- |
| Mustafa | H6 — Güvenli takip kodu sorgulama API'si | In Progress |
| Eda | H5 — Hesapsız rezervasyon oluşturma, HMAC ve idempotency | Done |
