//Müşterinin rezervasyon sırasında gireceği bilgilerin veri yapısı

//Rezervasyon oluşturulurken backende göndereceğimiz müşteri nesnesi bilgileri
export type PublicReservationCustomer = {
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    dateOfBirth: string;
};

//Arayüzde doldurulacak form alanları
export type CustomerDetailsFormValues =
    PublicReservationCustomer & {
        emailConfirmation: string;
        flightNumber: string;
    };

//Formda meydana gelen doğrulama hatalarını tutuyoruz
export type CustomerDetailsFormErrors = Partial<
    Record<keyof CustomerDetailsFormValues, string>
>;