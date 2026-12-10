// @vitest-environment jsdom

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";

import type { Location } from "@/types/location";

import {
    fetchLocationById,
    updateLocation,
} from "@/lib/locations/api";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "@/lib/locations/error-utils";

import TenantLocationEditClient
    from "./location-edit-client";
import { Activity } from "react";

const { replace, push } = vi.hoisted(() => ({
    replace: vi.fn(),
    push: vi.fn(),
}));

vi.mock("next/navigation", () => {
    const router = {
        replace,
        push,
    };

    return {
        useRouter: () => router,
    };
});

vi.mock("@/lib/locations/api", () => ({
    fetchLocationById: vi.fn(),
    updateLocation: vi.fn(),
}));

const fetchLocationMock =
    vi.mocked(fetchLocationById);

const updateLocationMock =
    vi.mocked(updateLocation);

const location: Location = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: false,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
};

const updatedLocation: Location = {
    ...location,
    name: "Ankara Ofis",
};

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;

    const promise = new Promise<T>(
        (resolvePromise, rejectPromise) => {
            resolve = resolvePromise;
            reject = rejectPromise;
        },
    );

    return {
        promise,
        resolve,
        reject,
    };
}

function getNameInput() {
    return screen.getByRole<HTMLInputElement>(
        "textbox",
        { name: /Lokasyon adı/ },
    );
}

function getTypeInput() {
    return screen.getByRole<HTMLSelectElement>(
        "combobox",
        { name: /Lokasyon türü/ },
    );
}

function getAddressInput() {
    return screen.getByRole<HTMLTextAreaElement>(
        "textbox",
        { name: /Adres/ },
    );
}

function getSubmitButton() {
    return screen.getByRole<HTMLButtonElement>(
        "button",
        { name: "Değişiklikleri kaydet" },
    );
}

async function renderLoadedEdit() {
    const result = render(
        <TenantLocationEditClient
            id={location.id}
        />,
    );

    await screen.findByRole("textbox", {
        name: /Lokasyon adı/,
    });

    return result;
}

function changeLocationName() {
    fireEvent.change(getNameInput(), {
        target: {
            value: "Ankara Ofis",
        },
    });
}

function submitChangedForm() {
    changeLocationName();

    fireEvent.click(getSubmitButton());
}

beforeEach(() => {
    vi.resetAllMocks();

    fetchLocationMock.mockResolvedValue(location);

    updateLocationMock.mockResolvedValue(
        updatedLocation,
    );
});

afterEach(() => {
    cleanup();
});

describe("TenantLocationEditClient initial load", () => {
    it("düzenleme ekranının başlığını gösterir", () => {
        fetchLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        render(
            <TenantLocationEditClient
                id={location.id}
            />,
        );

        expect(
            screen.getByRole("heading", {
                name: "Lokasyonu düzenle",
            }),
        ).toBeTruthy();
    });

    it("doğru lokasyon kimliğiyle GET isteği gönderir", async () => {
        await renderLoadedEdit();

        expect(fetchLocationMock)
            .toHaveBeenCalledExactlyOnceWith(
                location.id,
                expect.any(AbortSignal),
            );
    });

    it("GET isteği devam ederken loading state gösterir", () => {
        fetchLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        render(
            <TenantLocationEditClient
                id={location.id}
            />,
        );

        expect(
            screen.getByRole("status", {
                name: "Lokasyon bilgileri yükleniyor",
            }),
        ).toBeTruthy();

        expect(
            screen.queryByRole("textbox", {
                name: /Lokasyon adı/,
            }),
        ).toBeNull();
    });

    it("mevcut lokasyon adı, türü ve adresini forma aktarır", async () => {
        await renderLoadedEdit();

        expect(getNameInput().value)
            .toBe(location.name);

        expect(getTypeInput().value)
            .toBe(location.type);

        expect(getAddressInput().value)
            .toBe(location.address);
    });

    it("boolean değerlerini forma doğru aktarır", async () => {
        await renderLoadedEdit();

        expect(
            screen.getByRole<HTMLInputElement>(
                "switch",
                { name: /Aktif lokasyon/ },
            ).checked,
        ).toBe(true);

        expect(
            screen.getByRole<HTMLInputElement>(
                "switch",
                { name: /Araç teslim alma/ },
            ).checked,
        ).toBe(true);

        expect(
            screen.getByRole<HTMLInputElement>(
                "switch",
                { name: /Araç iade etme/ },
            ).checked,
        ).toBe(false);
    });

    it("null adresi boş form alanı olarak gösterir", async () => {
        fetchLocationMock.mockResolvedValueOnce({
            ...location,
            address: null,
        });

        await renderLoadedEdit();

        expect(getAddressInput().value)
            .toBe("");
    });

    it("pasif lokasyonu kapalı switch olarak gösterir", async () => {
        fetchLocationMock.mockResolvedValueOnce({
            ...location,
            isActive: false,
        });

        await renderLoadedEdit();

        expect(
            screen.getByRole<HTMLInputElement>(
                "switch",
                { name: /Aktif lokasyon/ },
            ).checked,
        ).toBe(false);
    });

    it("ilk açılışta PATCH isteği göndermez", async () => {
        await renderLoadedEdit();

        expect(updateLocationMock)
            .not.toHaveBeenCalled();
    });

    it("Vazgeç butonuyla lokasyon listesine döner", async () => {
        await renderLoadedEdit();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(push)
            .toHaveBeenCalledExactlyOnceWith(
                "/tenant/locations",
            );

        expect(updateLocationMock)
            .not.toHaveBeenCalled();
    });
});

describe("TenantLocationEditClient GET errors", () => {
    it("401 hatasında session sayfasına yönlendirir", async () => {
        fetchLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(401),
                401,
            ),
        );

        render(
            <TenantLocationEditClient
                id={location.id}
            />,
        );

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/session",
                );
        });
    });

    it.each([400, 403, 404, 502, 0])(
        "%i hatasında güvenli hata mesajını gösterir",
        async (status) => {
            const message =
                getLocationErrorMessage(status);

            fetchLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    message,
                    status,
                ),
            );

            render(
                <TenantLocationEditClient
                    id={location.id}
                />,
            );

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(message);

            expect(
                screen.queryByRole("textbox", {
                    name: /Lokasyon adı/,
                }),
            ).toBeNull();

            expect(replace)
                .not.toHaveBeenCalled();
        },
    );

    it("beklenmeyen GET hatasını güvenli mesajla gösterir", async () => {
        fetchLocationMock.mockRejectedValueOnce(
            new Error("Internal database error"),
        );

        render(
            <TenantLocationEditClient
                id={location.id}
            />,
        );

        const alert =
            await screen.findByRole("alert");

        expect(alert.textContent)
            .toContain(
                getLocationErrorMessage(502),
            );

        expect(alert.textContent)
            .not.toContain(
                "Internal database error",
            );
    });

    it("Tekrar dene butonuyla bilgileri yeniden yükler", async () => {
        fetchLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(502),
                502,
            ),
        );

        render(
            <TenantLocationEditClient
                id={location.id}
            />,
        );

        await screen.findByRole("alert");

        fireEvent.click(
            screen.getByRole("button", {
                name: "Tekrar dene",
            }),
        );

        await screen.findByRole("textbox", {
            name: /Lokasyon adı/,
        });

        expect(fetchLocationMock)
            .toHaveBeenCalledTimes(2);

        expect(getNameInput().value)
            .toBe(location.name);
    });
});

describe("TenantLocationEditClient validation", () => {
    it("boş lokasyon adıyla PATCH isteği göndermez", async () => {
        await renderLoadedEdit();

        fireEvent.change(getNameInput(), {
            target: { value: "" },
        });

        fireEvent.click(getSubmitButton());

        expect(
            screen.getByText(
                "Lokasyon adı zorunludur.",
            ),
        ).toBeTruthy();

        expect(updateLocationMock)
            .not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan adı reddeder", async () => {
        await renderLoadedEdit();

        fireEvent.change(getNameInput(), {
            target: {
                value: "a".repeat(121),
            },
        });

        fireEvent.click(getSubmitButton());

        expect(updateLocationMock)
            .not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan adresi reddeder", async () => {
        await renderLoadedEdit();

        fireEvent.change(getAddressInput(), {
            target: {
                value: "a".repeat(501),
            },
        });

        fireEvent.click(getSubmitButton());

        expect(updateLocationMock)
            .not.toHaveBeenCalled();
    });

    it("değişiklik yoksa PATCH isteği göndermez", async () => {
        await renderLoadedEdit();

        fireEvent.click(getSubmitButton());

        expect(
            screen.getByRole("alert").textContent,
        ).toContain(
            "Kaydedilecek herhangi bir değişiklik bulunmuyor.",
        );

        expect(updateLocationMock)
            .not.toHaveBeenCalled();

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("yalnızca başa ve sona boşluk eklenmesini değişiklik kabul etmez", async () => {
        await renderLoadedEdit();

        fireEvent.change(getNameInput(), {
            target: {
                value: `  ${location.name}  `,
            },
        });

        fireEvent.click(getSubmitButton());

        expect(updateLocationMock)
            .not.toHaveBeenCalled();

        expect(
            screen.getByRole("alert").textContent,
        ).toContain(
            "Kaydedilecek herhangi bir değişiklik bulunmuyor.",
        );
    });
});

describe("TenantLocationEditClient PATCH submission", () => {
    it("yalnızca değiştirilen lokasyon adını gönderir", async () => {
        await renderLoadedEdit();

        submitChangedForm();

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledExactlyOnceWith(
                    location.id,
                    {
                        name: "Ankara Ofis",
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("değiştirilen adı trim ederek gönderir", async () => {
        await renderLoadedEdit();

        fireEvent.change(getNameInput(), {
            target: {
                value: "  Ankara Ofis  ",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledWith(
                    location.id,
                    {
                        name: "Ankara Ofis",
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("yalnızca değiştirilen türü gönderir", async () => {
        await renderLoadedEdit();

        fireEvent.change(getTypeInput(), {
            target: {
                value: "AIRPORT",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledWith(
                    location.id,
                    {
                        type: "AIRPORT",
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("yalnızca değiştirilen adresi gönderir", async () => {
        await renderLoadedEdit();

        fireEvent.change(getAddressInput(), {
            target: {
                value: "Ankara, Türkiye",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledWith(
                    location.id,
                    {
                        address: "Ankara, Türkiye",
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it.each(["", "   "])(
        "adres temizlendiğinde null gönderir: %j",
        async (address) => {
            await renderLoadedEdit();

            fireEvent.change(getAddressInput(), {
                target: { value: address },
            });

            fireEvent.click(getSubmitButton());

            await waitFor(() => {
                expect(updateLocationMock)
                    .toHaveBeenCalledWith(
                        location.id,
                        {
                            address: null,
                        },
                        expect.any(AbortSignal),
                    );
            });
        },
    );

    it("aktiflik değişikliğini false olarak gönderir", async () => {
        await renderLoadedEdit();

        fireEvent.click(
            screen.getByRole("switch", {
                name: /Aktif lokasyon/,
            }),
        );

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledWith(
                    location.id,
                    {
                        isActive: false,
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("teslim alma izni değişikliğini gönderir", async () => {
        await renderLoadedEdit();

        fireEvent.click(
            screen.getByRole("switch", {
                name: /Araç teslim alma/,
            }),
        );

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledWith(
                    location.id,
                    {
                        allowsPickup: false,
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("iade izni değişikliğini gönderir", async () => {
        await renderLoadedEdit();

        fireEvent.click(
            screen.getByRole("switch", {
                name: /Araç iade etme/,
            }),
        );

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledWith(
                    location.id,
                    {
                        allowsReturn: true,
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("birden fazla değiştirilen alanı birlikte gönderir", async () => {
        await renderLoadedEdit();

        changeLocationName();

        fireEvent.change(getTypeInput(), {
            target: {
                value: "HOTEL",
            },
        });

        fireEvent.click(
            screen.getByRole("switch", {
                name: /Aktif lokasyon/,
            }),
        );

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledWith(
                    location.id,
                    {
                        name: "Ankara Ofis",
                        type: "HOTEL",
                        isActive: false,
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("başarılı güncelleme sonrasında listeye yönlendirir", async () => {
        await renderLoadedEdit();

        submitChangedForm();

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledExactlyOnceWith(
                    "/tenant/locations",
                );
        });
    });

    it("PATCH tamamlanmadan başarı yönlendirmesi yapmaz", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        await renderLoadedEdit();

        submitChangedForm();

        expect(replace)
            .not.toHaveBeenCalled();

        await act(async () => {
            request.resolve(updatedLocation);
        });

        expect(replace)
            .toHaveBeenCalledWith(
                "/tenant/locations",
            );
    });

    it("PATCH isteği devam ederken formu kilitler", async () => {
        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        await renderLoadedEdit();

        submitChangedForm();

        expect(getNameInput().disabled)
            .toBe(true);

        expect(getTypeInput().disabled)
            .toBe(true);

        expect(getAddressInput().disabled)
            .toBe(true);

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Kaydediliyor..." },
            ).disabled,
        ).toBe(true);
    });

    it("PATCH isteği devam ederken tekrar gönderimi engeller", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { container } =
            await renderLoadedEdit();

        changeLocationName();

        const form =
            container.querySelector("form")!;

        act(() => {
            fireEvent.submit(form);
            fireEvent.submit(form);
            fireEvent.submit(form);
        });

        expect(updateLocationMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            request.resolve(updatedLocation);
        });
    });

    it("PATCH sırasında Vazgeç butonunu kilitler", async () => {
        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        await renderLoadedEdit();

        submitChangedForm();

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Vazgeç" },
            );

        expect(button.disabled)
            .toBe(true);

        fireEvent.click(button);

        expect(push)
            .not.toHaveBeenCalled();
    });
});

describe("TenantLocationEditClient PATCH errors", () => {
    it("401 hatasında session sayfasına yönlendirir", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(401),
                401,
            ),
        );

        await renderLoadedEdit();

        submitChangedForm();

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/session",
                );
        });
    });

    it.each([400, 403, 409, 413, 415])(
        "%i hatasında mesajı gösterir ve form değerlerini korur",
        async (status) => {
            const message =
                getLocationErrorMessage(status);

            updateLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    message,
                    status,
                ),
            );

            await renderLoadedEdit();

            submitChangedForm();

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(message);

            expect(getNameInput().value)
                .toBe("Ankara Ofis");

            expect(getSubmitButton().disabled)
                .toBe(false);

            expect(replace)
                .not.toHaveBeenCalled();
        },
    );

    it("404 hatasında artık mevcut olmayan lokasyon formunu kaldırır", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(404),
                404,
            ),
        );

        await renderLoadedEdit();

        submitChangedForm();

        expect(
            (await screen.findByRole("alert"))
                .textContent,
        ).toContain(
            getLocationErrorMessage(404),
        );

        expect(
            screen.queryByRole("textbox", {
                name: /Lokasyon adı/,
            }),
        ).toBeNull();
    });

    it("normal API hatasından sonra yeniden kaydetmeye izin verir", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(409),
                409,
            ),
        );

        await renderLoadedEdit();

        submitChangedForm();

        await screen.findByRole("alert");

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/locations",
                );
        });

        expect(updateLocationMock)
            .toHaveBeenCalledTimes(2);
    });

    it.each([0, 500, 502, 503])(
        "%i hatasında yeniden kaydetmeden önce bilgilerin yenilenmesini ister",
        async (status) => {
            updateLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    getLocationErrorMessage(status),
                    status,
                ),
            );

            const { container } =
                await renderLoadedEdit();

            submitChangedForm();

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(
                "Güncelleme işleminin sonucu doğrulanamadı.",
            );

            expect(getSubmitButton().disabled)
                .toBe(true);

            expect(
                screen.getByRole("button", {
                    name: "Lokasyon bilgilerini yenile",
                }),
            ).toBeTruthy();

            fireEvent.submit(
                container.querySelector("form")!,
            );

            expect(updateLocationMock)
                .toHaveBeenCalledTimes(1);
        },
    );

    it("beklenmeyen PATCH hatasının içeriğini kullanıcıya göstermez", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new Error("Sensitive internal error"),
        );

        await renderLoadedEdit();

        submitChangedForm();

        const alert =
            await screen.findByRole("alert");

        expect(alert.textContent)
            .not.toContain(
                "Sensitive internal error",
            );

        expect(alert.textContent)
            .toContain(
                "Güncelleme işleminin sonucu doğrulanamadı.",
            );

        expect(getSubmitButton().disabled)
            .toBe(true);
    });

    it("bilgiler yenilendiğinde güncel backend değerlerini forma aktarır", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(502),
                502,
            ),
        );

        await renderLoadedEdit();

        submitChangedForm();

        await screen.findByRole("alert");

        fetchLocationMock.mockResolvedValueOnce({
            ...location,
            name: "Backend Güncel Ofis",
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Lokasyon bilgilerini yenile",
            }),
        );

        await waitFor(() => {
            expect(getNameInput().value)
                .toBe("Backend Güncel Ofis");
        });

        expect(fetchLocationMock)
            .toHaveBeenCalledTimes(2);

        expect(getSubmitButton().disabled)
            .toBe(false);

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });

    it("bilgileri yeniledikten sonra yeni değişikliklerin kaydedilmesine izin verir", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(502),
                502,
            ),
        );

        await renderLoadedEdit();

        submitChangedForm();

        await screen.findByRole("alert");

        fetchLocationMock.mockResolvedValueOnce({
            ...location,
            name: "Ankara Ofis",
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Lokasyon bilgilerini yenile",
            }),
        );

        await waitFor(() => {
            expect(getNameInput().value)
                .toBe("Ankara Ofis");
        });

        fireEvent.change(getNameInput(), {
            target: {
                value: "İstanbul Ofis",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenLastCalledWith(
                    location.id,
                    {
                        name: "İstanbul Ofis",
                    },
                    expect.any(AbortSignal),
                );
        });

        expect(updateLocationMock)
            .toHaveBeenCalledTimes(2);
    });
});

describe("TenantLocationEditClient lifecycle", () => {
    it("sayfadan ayrılırken devam eden GET isteğini iptal eder", () => {
        fetchLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        const { unmount } = render(
            <TenantLocationEditClient
                id={location.id}
            />,
        );

        const signal =
            fetchLocationMock.mock.calls[0][1];

        expect(signal?.aborted)
            .toBe(false);

        unmount();

        expect(signal?.aborted)
            .toBe(true);
    });

    it("iptal edilmiş GET isteğinin 401 yanıtıyla yönlendirme yapmaz", async () => {
        const request = deferred<Location>();

        fetchLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } = render(
            <TenantLocationEditClient
                id={location.id}
            />,
        );

        unmount();

        await act(async () => {
            request.reject(
                new LocationApiError(
                    getLocationErrorMessage(401),
                    401,
                ),
            );
        });

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("sayfadan ayrılırken devam eden PATCH isteğini iptal eder", async () => {
        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        const { unmount } =
            await renderLoadedEdit();

        submitChangedForm();

        const signal =
            updateLocationMock.mock.calls[0][2];

        expect(signal?.aborted)
            .toBe(false);

        unmount();

        expect(signal?.aborted)
            .toBe(true);
    });

    it("iptal edilmiş PATCH isteğinin başarı yanıtıyla yönlendirme yapmaz", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } =
            await renderLoadedEdit();

        submitChangedForm();

        unmount();

        await act(async () => {
            request.resolve(updatedLocation);
        });

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("iptal edilmiş PATCH isteğinin 401 yanıtıyla yönlendirme yapmaz", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } =
            await renderLoadedEdit();

        submitChangedForm();

        unmount();

        await act(async () => {
            request.reject(
                new LocationApiError(
                    getLocationErrorMessage(401),
                    401,
                ),
            );
        });

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("eski lokasyon yanıtının yeni lokasyonun formunu ezmesini engeller", async () => {
        const oldRequest = deferred<Location>();

        const secondLocation: Location = {
            ...location,
            id: "location-2",
            name: "İstanbul Ofis",
        };

        fetchLocationMock
            .mockReturnValueOnce(
                oldRequest.promise,
            )
            .mockResolvedValueOnce(
                secondLocation,
            );

        const { rerender } = render(
            <TenantLocationEditClient
                key="location-1"
                id="location-1"
            />,
        );

        const oldSignal =
            fetchLocationMock.mock.calls[0][1];

        rerender(
            <TenantLocationEditClient
                key="location-2"
                id="location-2"
            />,
        );

        await screen.findByRole("textbox", {
            name: /Lokasyon adı/,
        });

        expect(getNameInput().value)
            .toBe("İstanbul Ofis");

        expect(oldSignal?.aborted)
            .toBe(true);

        await act(async () => {
            oldRequest.resolve(location);
        });

        expect(getNameInput().value)
            .toBe("İstanbul Ofis");
    });
});

describe("TenantLocationEditClient Activity lifecycle", () => {
    it("gizlenen ekranın PATCH isteğini iptal eder ve tekrar açıldığında sonucu belirsiz kabul eder", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { rerender } = render(
            <Activity mode="visible">
                <TenantLocationEditClient
                    id={location.id}
                />
            </Activity>,
        );

        await screen.findByRole("textbox", {
            name: /Lokasyon adı/,
        });

        submitChangedForm();

        const signal =
            updateLocationMock.mock.calls[0][2];

        rerender(
            <Activity mode="hidden">
                <TenantLocationEditClient
                    id={location.id}
                />
            </Activity>,
        );

        expect(signal?.aborted).toBe(true);

        rerender(
            <Activity mode="visible">
                <TenantLocationEditClient
                    id={location.id}
                />
            </Activity>,
        );

        expect(
            (await screen.findByRole("alert"))
                .textContent,
        ).toContain(
            "Önceki güncelleme işleminin sonucu doğrulanamadı.",
        );

        expect(getSubmitButton().disabled)
            .toBe(true);

        await act(async () => {
            request.resolve(updatedLocation);
        });

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("tekrar görünür olduğunda güncel backend bilgilerini yükler", async () => {
        const { rerender } = render(
            <Activity mode="visible">
                <TenantLocationEditClient
                    id={location.id}
                />
            </Activity>,
        );

        await screen.findByRole("textbox", {
            name: /Lokasyon adı/,
        });

        expect(getNameInput().value)
            .toBe(location.name);

        rerender(
            <Activity mode="hidden">
                <TenantLocationEditClient
                    id={location.id}
                />
            </Activity>,
        );

        fetchLocationMock.mockResolvedValue({
            ...location,
            name: "Güncel Lokasyon",
        });

        rerender(
            <Activity mode="visible">
                <TenantLocationEditClient
                    id={location.id}
                />
            </Activity>,
        );

        await waitFor(() => {
            expect(getNameInput().value)
                .toBe("Güncel Lokasyon");
        });

        expect(getSubmitButton().disabled)
            .toBe(false);
    });
});