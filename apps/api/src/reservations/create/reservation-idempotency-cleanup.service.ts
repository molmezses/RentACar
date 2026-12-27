//Süre dolduğunda şifrelenmiş response alanını temizleme
import {
    Injectable,
    Logger,
} from '@nestjs/common';

import type {
    OnModuleInit,
    OnModuleDestroy,
} from '@nestjs/common';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

export const IDEMPOTENCY_CLEANUP_INTERVAL_MS =
    60 * 1000;

@Injectable()
export class ReservationIdempotencyCleanupService
    //Lifecycle hooks metotları - Modül başlatılırken ve kapatılırken işlem yapar
    implements OnModuleInit, OnModuleDestroy {

    //Hata hangi serviste oluyor
    private readonly logger = new Logger(
        ReservationIdempotencyCleanupService.name,
    );

    private timer: NodeJS.Timeout | null = null;

    //Temizleme işleminin o anda çalışıp çalışmadığını tutar
    private processing = false;

    constructor(
        private readonly prisma: PrismaService,
    ) { }

    //Uygulama başlatıldığında periyodik temizleme işlemini başlatma
    onModuleInit(): void {

        //daha önce timer oluşturulduysa yeni timer oluşmasın
        if (this.timer !== null) {
            return;
        }

        //belirtilen fonksiyonu belirli aralıklarla çalıştırır
        this.timer = setInterval(() => {
            void this.runCleanup();
        }, IDEMPOTENCY_CLEANUP_INTERVAL_MS);

        this.timer.unref();
    }

    //Uygulama kapatılırken timerı durdur
    onModuleDestroy(): void {

        if (this.timer !== null) {
            //daha önce oluşturulan periyodik zamanlayıcıyı durdurur
            clearInterval(this.timer);

            this.timer = null;
        }
    }

    //Geçerlilik süresi dolan responseları temizle ve kaç kayıt güncellenecek döndür
    async purgeExpiredResponses(
        now = new Date(),  //karşılaştırma yapılacak tarih
    ): Promise<number> {

        const result =
            await this.prisma.reservationIdempotency.updateMany({
                where: {
                    responseExpiresAt: {
                        lte: now,  //Response'un geçerlilik tarihi şu anki zamandan küçük veya eşit olmalı
                    },
                    encryptedResponse: {
                        not: null,  //Response daha önce temizlenmiş olmamalı
                    },
                },
                data: {  //Koşulları sağlayan kayıtların sadece encryptedResponse şifrelenmiş responsunu null yaparız
                    encryptedResponse: null,
                },
            });
        //Güncellenen kayıt sayısını döndürür
        return result.count;
    }

    //Temizleme işlemini kontrollü ve güvenli şekilde çalıştır
    private async runCleanup(): Promise<void> {

        //önceki temizleme işlemi hala devam ediyorsa yeni işlem başlamaz
        if (this.processing) {
            return;
        }

        this.processing = true;

        try {

            await this.purgeExpiredResponses();

        } catch {

            this.logger.error(
                'Reservation idempotency cleanup failed.',
            );

        } finally {

            this.processing = false;
        }
    }
}