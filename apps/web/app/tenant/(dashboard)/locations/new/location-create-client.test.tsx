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

import { createLocation } from "@/lib/locations/api";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "@/lib/locations/error-utils";

import TenantLocationCreateClient
    from "./location-create-client";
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
    createLocation: vi.fn(),
}));

const createLocationMock =
    vi.mocked(createLocation);

const location: Location = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: null,
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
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
        { name: "Lokasyon oluştur" },
    );
}

function fillValidForm() {
    fireEvent.change(getNameInput(), {
        target: {
            value: "Merkez Ofis",
        },
    });
}

function submitValidForm() {
    fillValidForm();

    fireEvent.click(getSubmitButton());
}

beforeEach(() => {
    vi.resetAllMocks();

    createLocationMock.mockResolvedValue(location);
});

afterEach(() => {
    cleanup();
});

describe("TenantLocationCreateClient initial state", () => {
    it("oluşturma ekranının başlığını gösterir", () => {
        render(<TenantLocationCreateClient />);

        expect(
            screen.getByRole("heading", {
                name: "Yeni lokasyon",
            }),
        ).toBeTruthy();
    });

    it("boş lokasyon formunu gösterir", () => {
        render(<TenantLocationCreateClient />);

        expect(getNameInput().value).toBe("");
        expect(getAddressInput().value).toBe("");
        expect(getTypeInput().value).toBe("BRANCH");
    });

    it("boolean alanları varsayılan olarak açık gösterir", () => {
        render(<TenantLocationCreateClient />);

        const switches =
            screen.getAllByRole<HTMLInputElement>(
                "switch",
            );

        expect(switches).toHaveLength(3);

        expect(
            switches.every(
                (item) => item.checked,
            ),
        ).toBe(true);
    });

    it("ilk açılışta oluşturma isteği göndermez", () => {
        render(<TenantLocationCreateClient />);

        expect(createLocationMock)
            .not.toHaveBeenCalled();
    });

    it("lokasyon listesine dönüş bağlantısını gösterir", () => {
        render(<TenantLocationCreateClient />);

        expect(
            screen.getByRole("link", {
                name: "Lokasyonlara dön",
            }).getAttribute("href"),
        ).toBe("/tenant/locations");
    });

    it("Vazgeç butonuyla listeye yönlendirir", () => {
        render(<TenantLocationCreateClient />);

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(push)
            .toHaveBeenCalledExactlyOnceWith(
                "/tenant/locations",
            );

        expect(createLocationMock)
            .not.toHaveBeenCalled();
    });
});

describe("TenantLocationCreateClient validation", () => {
    it("boş lokasyon adıyla API isteği göndermez", () => {
        render(<TenantLocationCreateClient />);

        fireEvent.click(getSubmitButton());

        expect(
            screen.getByText(
                "Lokasyon adı zorunludur.",
            ),
        ).toBeTruthy();

        expect(createLocationMock)
            .not.toHaveBeenCalled();
    });

    it("yalnızca boşluktan oluşan adı reddeder", () => {
        render(<TenantLocationCreateClient />);

        fireEvent.change(getNameInput(), {
            target: { value: "   " },
        });

        fireEvent.click(getSubmitButton());

        expect(createLocationMock)
            .not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan adı reddeder", () => {
        render(<TenantLocationCreateClient />);

        fireEvent.change(getNameInput(), {
            target: {
                value: "a".repeat(121),
            },
        });

        fireEvent.click(getSubmitButton());

        expect(createLocationMock)
            .not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan adresi reddeder", () => {
        render(<TenantLocationCreateClient />);

        fillValidForm();

        fireEvent.change(getAddressInput(), {
            target: {
                value: "a".repeat(501),
            },
        });

        fireEvent.click(getSubmitButton());

        expect(createLocationMock)
            .not.toHaveBeenCalled();
    });
});

describe("TenantLocationCreateClient submission", () => {
    it("geçerli form değerlerini API'ye gönderir", async () => {
        render(<TenantLocationCreateClient />);

        submitValidForm();

        await waitFor(() => {
            expect(createLocationMock)
                .toHaveBeenCalledExactlyOnceWith(
                    {
                        name: "Merkez Ofis",
                        type: "BRANCH",
                        address: null,
                        isActive: true,
                        allowsPickup: true,
                        allowsReturn: true,
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("lokasyon adı ve adresi trim ederek gönderir", async () => {
        render(<TenantLocationCreateClient />);

        fireEvent.change(getNameInput(), {
            target: {
                value: "  Merkez Ofis  ",
            },
        });

        fireEvent.change(getAddressInput(), {
            target: {
                value: "  Ankara  ",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(createLocationMock)
                .toHaveBeenCalledWith(
                    expect.objectContaining({
                        name: "Merkez Ofis",
                        address: "Ankara",
                    }),
                    expect.any(AbortSignal),
                );
        });
    });

    it("boşluktan oluşan adresi null olarak gönderir", async () => {
        render(<TenantLocationCreateClient />);

        fillValidForm();

        fireEvent.change(getAddressInput(), {
            target: {
                value: "   ",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(createLocationMock)
                .toHaveBeenCalledWith(
                    expect.objectContaining({
                        address: null,
                    }),
                    expect.any(AbortSignal),
                );
        });
    });

    it.each([
        "BRANCH",
        "AIRPORT",
        "HOTEL",
        "OTHER",
    ])(
        "%s türünü API'ye gönderir",
        async (type) => {
            render(<TenantLocationCreateClient />);

            fillValidForm();

            fireEvent.change(getTypeInput(), {
                target: { value: type },
            });

            fireEvent.click(getSubmitButton());

            await waitFor(() => {
                expect(createLocationMock)
                    .toHaveBeenCalledWith(
                        expect.objectContaining({
                            type,
                        }),
                        expect.any(AbortSignal),
                    );
            });
        },
    );

    it("false boolean değerlerini korur", async () => {
        render(<TenantLocationCreateClient />);

        fillValidForm();

        screen.getAllByRole("switch")
            .forEach((item) => {
                fireEvent.click(item);
            });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(createLocationMock)
                .toHaveBeenCalledWith(
                    expect.objectContaining({
                        isActive: false,
                        allowsPickup: false,
                        allowsReturn: false,
                    }),
                    expect.any(AbortSignal),
                );
        });
    });

    it("başarılı oluşturma sonrasında listeye yönlendirir", async () => {
        render(<TenantLocationCreateClient />);

        submitValidForm();

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledExactlyOnceWith(
                    "/tenant/locations",
                );
        });
    });

    it("API sonucu gelmeden başarı yönlendirmesi yapmaz", async () => {
        const request = deferred<Location>();

        createLocationMock.mockReturnValueOnce(
            request.promise,
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        expect(replace)
            .not.toHaveBeenCalled();

        await act(async () => {
            request.resolve(location);
        });

        expect(replace)
            .toHaveBeenCalledWith(
                "/tenant/locations",
            );
    });

    it("istek devam ederken form alanlarını kilitler", () => {
        const request = deferred<Location>();

        createLocationMock.mockReturnValueOnce(
            request.promise,
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        expect(getNameInput().disabled)
            .toBe(true);

        expect(getAddressInput().disabled)
            .toBe(true);

        expect(getTypeInput().disabled)
            .toBe(true);

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                {
                    name: "Lokasyon oluşturuluyor...",
                },
            ).disabled,
        ).toBe(true);
    });

    it("devam eden istekte tekrar submit yapılmasını engeller", async () => {
        const request = deferred<Location>();

        createLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { container } = render(
            <TenantLocationCreateClient />,
        );

        fillValidForm();

        const form =
            container.querySelector("form")!;

        act(() => {
            fireEvent.submit(form);
            fireEvent.submit(form);
            fireEvent.submit(form);
        });

        expect(createLocationMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            request.resolve(location);
        });
    });

    it("istek sırasında Vazgeç butonunu kilitler", () => {
        createLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        const cancelButton =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Vazgeç" },
            );

        expect(cancelButton.disabled)
            .toBe(true);

        fireEvent.click(cancelButton);

        expect(push)
            .not.toHaveBeenCalled();
    });

    it("istek sırasında geri dönüş bağlantısını devre dışı bırakır", () => {
        createLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        const link = screen.getByRole(
            "link",
            { name: "Lokasyonlara dön" },
        );

        expect(
            link.getAttribute("aria-disabled"),
        ).toBe("true");

        expect(
            link.getAttribute("tabindex"),
        ).toBe("-1");

        expect(fireEvent.click(link))
            .toBe(false);
    });
});

describe("TenantLocationCreateClient error handling", () => {
    it("401 hatasında session sayfasına yönlendirir", async () => {
        createLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(401),
                401,
            ),
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledExactlyOnceWith(
                    "/tenant/session",
                );
        });
    });

    it.each([400, 403, 404, 409, 413, 415])(
        "%i hatasında güvenli mesajı gösterir ve formu korur",
        async (status) => {
            const message =
                getLocationErrorMessage(status);

            createLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    message,
                    status,
                ),
            );

            render(<TenantLocationCreateClient />);

            submitValidForm();

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(message);

            expect(getNameInput().value)
                .toBe("Merkez Ofis");

            expect(getSubmitButton().disabled)
                .toBe(false);

            expect(replace)
                .not.toHaveBeenCalled();
        },
    );

    it("normal API hatasından sonra yeniden gönderime izin verir", async () => {
        createLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(400),
                400,
            ),
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        await screen.findByRole("alert");

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/locations",
                );
        });

        expect(createLocationMock)
            .toHaveBeenCalledTimes(2);
    });

    it.each([0, 500, 502, 503])(
        "%i hatasında sonucu belirsiz kabul eder ve tekrar gönderimi engeller",
        async (status) => {
            createLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    getLocationErrorMessage(status),
                    status,
                ),
            );

            const { container } = render(
                <TenantLocationCreateClient />,
            );

            submitValidForm();

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(
                "Lokasyon oluşturma işleminin sonucu doğrulanamadı.",
            );

            expect(getSubmitButton().disabled)
                .toBe(true);

            fireEvent.submit(
                container.querySelector("form")!,
            );

            expect(createLocationMock)
                .toHaveBeenCalledTimes(1);

            expect(replace)
                .not.toHaveBeenCalled();
        },
    );

    it("beklenmeyen hatanın içeriğini kullanıcıya göstermez", async () => {
        createLocationMock.mockRejectedValueOnce(
            new Error(
                "Sensitive database connection details",
            ),
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        const alert =
            await screen.findByRole("alert");

        expect(alert.textContent)
            .not.toContain(
                "Sensitive database connection details",
            );

        expect(alert.textContent)
            .toContain(
                "Lokasyon oluşturma işleminin sonucu doğrulanamadı.",
            );

        expect(getSubmitButton().disabled)
            .toBe(true);
    });

    it("sonucu belirsiz işlemde listeye dönmeye izin verir", async () => {
        createLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(502),
                502,
            ),
        );

        render(<TenantLocationCreateClient />);

        submitValidForm();

        await screen.findByRole("alert");

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(push)
            .toHaveBeenCalledWith(
                "/tenant/locations",
            );
    });
});

describe("TenantLocationCreateClient lifecycle", () => {
    it("sayfadan ayrılırken POST isteğini iptal eder", () => {
        createLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        const { unmount } = render(
            <TenantLocationCreateClient />,
        );

        submitValidForm();

        const signal =
            createLocationMock.mock.calls[0][1];

        expect(signal?.aborted)
            .toBe(false);

        unmount();

        expect(signal?.aborted)
            .toBe(true);
    });

    it("sayfadan ayrıldıktan sonra eski başarı yanıtıyla yönlendirme yapmaz", async () => {
        const request = deferred<Location>();

        createLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } = render(
            <TenantLocationCreateClient />,
        );

        submitValidForm();

        unmount();

        await act(async () => {
            request.resolve(location);
        });

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("iptal edilmiş eski isteğin 401 yanıtıyla yönlendirme yapmaz", async () => {
        const request = deferred<Location>();

        createLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } = render(
            <TenantLocationCreateClient />,
        );

        submitValidForm();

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
});

describe("TenantLocationCreateClient Activity lifecycle", () => {
    it("gizlenen ekranın devam eden POST isteğini iptal eder ve tekrar açıldığında yeni gönderimi engeller", async () => {
        const request = deferred<Location>();

        createLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { rerender } = render(
            <Activity mode="visible">
                <TenantLocationCreateClient />
            </Activity>,
        );

        submitValidForm();

        const signal =
            createLocationMock.mock.calls[0][1];

        rerender(
            <Activity mode="hidden">
                <TenantLocationCreateClient />
            </Activity>,
        );

        expect(signal?.aborted).toBe(true);

        rerender(
            <Activity mode="visible">
                <TenantLocationCreateClient />
            </Activity>,
        );

        expect(
            (await screen.findByRole("alert"))
                .textContent,
        ).toContain(
            "Önceki oluşturma işleminin sonucu doğrulanamadı.",
        );

        expect(getSubmitButton().disabled)
            .toBe(true);

        expect(getNameInput().disabled)
            .toBe(false);

        await act(async () => {
            request.resolve(location);
        });

        expect(replace)
            .not.toHaveBeenCalled();

        expect(createLocationMock)
            .toHaveBeenCalledTimes(1);
    });

    it("başarılı oluşturma sonrasında ekran tekrar görünür olduğunda boş ve kullanılabilir form gösterir", async () => {
        const { rerender } = render(
            <Activity mode="visible">
                <TenantLocationCreateClient />
            </Activity>,
        );

        submitValidForm();

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/locations",
                );
        });

        rerender(
            <Activity mode="hidden">
                <TenantLocationCreateClient />
            </Activity>,
        );

        rerender(
            <Activity mode="visible">
                <TenantLocationCreateClient />
            </Activity>,
        );

        expect(getNameInput().value)
            .toBe("");

        expect(getSubmitButton().disabled)
            .toBe(false);

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();

        expect(createLocationMock)
            .toHaveBeenCalledTimes(1);

        submitValidForm();

        await waitFor(() => {
            expect(createLocationMock)
                .toHaveBeenCalledTimes(2);
        });
    });
});