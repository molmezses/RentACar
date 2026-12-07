//PublicErroCode ve PublicErrorDefinitionu biraraya getirerek  excepiton oluşturur
//Hata nasıl fırlatılacak?
import { HttpException } from '@nestjs/common';
import { PublicErrorCode } from './public-error-code.js';
import { PUBLIC_ERROR_DEFINITIONS } from './public-error-definitions.js';

export class PublicApiException extends HttpException {

    constructor(
        public readonly code: PublicErrorCode,
        public readonly retryAfter?: number,
    ) {

        //nesnenin belirtilen anahtaar doğrudan sahip olup olmadığını kontrol eder
        if (!Object.hasOwn(PUBLIC_ERROR_DEFINITIONS, code)) {
            throw new Error('Invalid public error code.');
        }

        const definition = PUBLIC_ERROR_DEFINITIONS[code]; //hata kodunun karşılığını merkezi tanımlardan alıyoruz

        super(definition.message, definition.status); //mirasaldığımız üst sınıfın constructorunu çağırır
    }
}