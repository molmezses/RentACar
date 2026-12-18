// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import type {
    ComponentProps,
} from "react";

import {
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import type {
    ExtraService,
} from "@/types/extra-service";

import ExtraServiceDeleteConfirmationDialog
    from "./ExtraServiceDeleteConfirmationDialog";

type DialogProps = ComponentProps<
    typeof ExtraServiceDeleteConfirmationDialog
>;

const EXTRA_SERVICE: ExtraService = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "GPS Navigasyon",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
};

const showModalMock = vi.fn(
    function (this: HTMLDialogElement) {
        this.setAttribute("open", "");
    },
);

const closeMock = vi.fn(
    function (this: HTMLDialogElement) {
        this.removeAttribute("open");
    },
);

const originalShowModal =
    Object.getOwnPropertyDescriptor(
        HTMLDialogElement.prototype,
        "showModal",
    );

const originalClose =
    Object.getOwnPropertyDescriptor(
        HTMLDialogElement.prototype,
        "close",
    );

beforeEach(() => {
    vi.clearAllMocks();

    Object.defineProperty(
        HTMLDialogElement.prototype,
        "showModal",
        {
            configurable: true,
            writable: true,
            value: showModalMock,
        },
    );

    Object.defineProperty(
        HTMLDialogElement.prototype,
        "close",
        {
            configurable: true,
            writable: true,
            value: closeMock,
        },
    );
});

afterEach(() => {
    cleanup();

    if (originalShowModal) {
        Object.defineProperty(
            HTMLDialogElement.prototype,
            "showModal",
            originalShowModal,
        );
    } else {
        Reflect.deleteProperty(
            HTMLDialogElement.prototype,
            "showModal",
        );
    }

    if (originalClose) {
        Object.defineProperty(
            HTMLDialogElement.prototype,
            "close",
            originalClose,
        );
    } else {
        Reflect.deleteProperty(
            HTMLDialogElement.prototype,
            "close",
        );
    }
});

function renderDialog(
    overrides: Partial<DialogProps> = {},
) {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const props: DialogProps = {
        extraService: EXTRA_SERVICE,
        onConfirm,
        onCancel,
        isDeleting: false,
        confirmDisabled: false,
        errorMessage: null,
        ...overrides,
    };

    const result = render(
        <ExtraServiceDeleteConfirmationDialog
            {...props}
        />,
    );

    return {
        ...result,
        props,
        onConfirm,
        onCancel,
    };
}

describe(
    "ExtraServiceDeleteConfirmationDialog display",
    () => {
        it("silme onay dialogunu açar", () => {
            renderDialog();

            expect(
                screen.getByRole("dialog"),
            ).toHaveAttribute("open");

            expect(
                showModalMock,
            ).toHaveBeenCalledTimes(1);
        });

        it("silinmek istenen ek hizmetin adını gösterir", () => {
            renderDialog();

            expect(
                screen.getByRole("dialog"),
            ).toHaveTextContent("GPS Navigasyon");
        });

        it("mevcut rezervasyon kayıtlarının korunacağını belirtir", () => {
            renderDialog();

            expect(
                screen.getByRole("dialog"),
            ).toHaveTextContent(
                /mevcut rezervasyon kayıtları korunur/i,
            );
        });

        it("işlemin geri alınamayacağını belirtir", () => {
            renderDialog();

            expect(
                screen.getByRole("dialog"),
            ).toHaveTextContent(
                /geri alınamaz/i,
            );
        });

        it("dialog başlığını aria-labelledby ile bağlar", () => {
            renderDialog();

            const dialog =
                screen.getByRole("dialog");

            const labelledBy =
                dialog.getAttribute(
                    "aria-labelledby",
                );

            expect(labelledBy).toBeTruthy();

            expect(
                document.getElementById(
                    labelledBy!,
                ),
            ).toHaveTextContent(
                /ek hizmeti sil/i,
            );
        });

        it("dialog açıklamasını aria-describedby ile bağlar", () => {
            renderDialog();

            const dialog =
                screen.getByRole("dialog");

            const describedBy =
                dialog.getAttribute(
                    "aria-describedby",
                );

            expect(describedBy).toBeTruthy();

            expect(
                document.getElementById(
                    describedBy!,
                ),
            ).toBeInTheDocument();
        });

        it("ilk açılışta Vazgeç butonuna odaklanır", () => {
            renderDialog();

            expect(
                screen.getByRole("button", {
                    name: /vazgeç/i,
                }),
            ).toHaveFocus();
        });

        it("açılışta işlem callback'lerini çağırmaz", () => {
            const {
                onConfirm,
                onCancel,
            } = renderDialog();

            expect(
                onConfirm,
            ).not.toHaveBeenCalled();

            expect(
                onCancel,
            ).not.toHaveBeenCalled();
        });
    },
);

describe(
    "ExtraServiceDeleteConfirmationDialog actions",
    () => {
        it("Vazgeç butonuyla onCancel çağırır", () => {
            const {
                onCancel,
                onConfirm,
            } = renderDialog();

            fireEvent.click(
                screen.getByRole("button", {
                    name: /vazgeç/i,
                }),
            );

            expect(
                onCancel,
            ).toHaveBeenCalledTimes(1);

            expect(
                onConfirm,
            ).not.toHaveBeenCalled();
        });

        it("silme onayıyla onConfirm çağırır", () => {
            const {
                onConfirm,
                onCancel,
            } = renderDialog();

            fireEvent.click(
                screen.getByRole("button", {
                    name: /ek hizmeti sil/i,
                }),
            );

            expect(
                onConfirm,
            ).toHaveBeenCalledTimes(1);

            expect(
                onCancel,
            ).not.toHaveBeenCalled();
        });

        it("cancel eventinde onCancel çağırır", () => {
            const { onCancel } = renderDialog();

            fireEvent(
                screen.getByRole("dialog"),
                new Event("cancel", {
                    cancelable: true,
                }),
            );

            expect(
                onCancel,
            ).toHaveBeenCalledTimes(1);
        });

        it("cancel eventinin varsayılan davranışını engeller", () => {
            renderDialog();

            const event = new Event("cancel", {
                cancelable: true,
            });

            fireEvent(
                screen.getByRole("dialog"),
                event,
            );

            expect(
                event.defaultPrevented,
            ).toBe(true);
        });

        it("unmount sırasında dialogu kapatır", () => {
            const { unmount } = renderDialog();

            unmount();

            expect(
                closeMock,
            ).toHaveBeenCalledTimes(1);
        });

        it("unmount sırasında önceki elemana odaklanır", () => {
            const previousButton =
                document.createElement("button");

            previousButton.textContent =
                "Silme dialogunu aç";

            document.body.appendChild(
                previousButton,
            );

            try {
                previousButton.focus();

                const { unmount } = renderDialog();

                expect(
                    screen.getByRole("button", {
                        name: /vazgeç/i,
                    }),
                ).toHaveFocus();

                unmount();

                expect(
                    previousButton,
                ).toHaveFocus();
            } finally {
                previousButton.remove();
            }
        });
    },
);

describe(
    "ExtraServiceDeleteConfirmationDialog submitting state",
    () => {
        it("silme sırasında yüklenme mesajını gösterir", () => {
            renderDialog({
                isDeleting: true,
            });

            expect(
                screen.getByRole("button", {
                    name: /siliniyor/i,
                }),
            ).toBeInTheDocument();
        });

        it("silme sırasında onay butonunu kilitler", () => {
            renderDialog({
                isDeleting: true,
            });

            expect(
                screen.getByRole("button", {
                    name: /siliniyor/i,
                }),
            ).toBeDisabled();
        });

        it("silme sırasında Vazgeç butonunu kilitler", () => {
            renderDialog({
                isDeleting: true,
            });

            expect(
                screen.getByRole("button", {
                    name: /vazgeç/i,
                }),
            ).toBeDisabled();
        });

        it("silme sırasında cancel eventini engeller", () => {
            const { onCancel } = renderDialog({
                isDeleting: true,
            });

            const event = new Event("cancel", {
                cancelable: true,
            });

            fireEvent(
                screen.getByRole("dialog"),
                event,
            );

            expect(
                event.defaultPrevented,
            ).toBe(true);

            expect(
                onCancel,
            ).not.toHaveBeenCalled();
        });

        it("silme sırasında aria-busy değerini true yapar", () => {
            renderDialog({
                isDeleting: true,
            });

            expect(
                screen.getByRole("dialog"),
            ).toHaveAttribute(
                "aria-busy",
                "true",
            );
        });

        it("normal durumda aria-busy değerini false yapar", () => {
            renderDialog();

            expect(
                screen.getByRole("dialog"),
            ).toHaveAttribute(
                "aria-busy",
                "false",
            );
        });

        it("confirmDisabled durumunda onay butonunu kilitler", () => {
            renderDialog({
                confirmDisabled: true,
            });

            expect(
                screen.getByRole("button", {
                    name: /ek hizmeti sil/i,
                }),
            ).toBeDisabled();
        });

        it("confirmDisabled durumunda Vazgeç butonunu açık bırakır", () => {
            renderDialog({
                confirmDisabled: true,
            });

            expect(
                screen.getByRole("button", {
                    name: /vazgeç/i,
                }),
            ).toBeEnabled();
        });
    },
);

describe(
    "ExtraServiceDeleteConfirmationDialog errors",
    () => {
        it("silme hatasını alert olarak gösterir", () => {
            renderDialog({
                errorMessage:
                    "Ek hizmet silinemedi.",
            });

            expect(
                screen.getByRole("alert"),
            ).toHaveTextContent(
                "Ek hizmet silinemedi.",
            );
        });

        it("hata bulunmadığında alert göstermez", () => {
            renderDialog();

            expect(
                screen.queryByRole("alert"),
            ).not.toBeInTheDocument();
        });

        it("normal silme hatasından sonra tekrar onaya izin verir", () => {
            const { onConfirm } = renderDialog({
                errorMessage:
                    "Ek hizmet silinemedi.",
            });

            const button =
                screen.getByRole("button", {
                    name: /ek hizmeti sil/i,
                });

            expect(button).toBeEnabled();

            fireEvent.click(button);

            expect(
                onConfirm,
            ).toHaveBeenCalledTimes(1);
        });

        it("sonucu belirsiz işlemde tekrar silmeyi engeller", () => {
            const { onConfirm } = renderDialog({
                confirmDisabled: true,
                errorMessage:
                    "Silme işleminin sonucu doğrulanamadı.",
            });

            const button =
                screen.getByRole("button", {
                    name: /ek hizmeti sil/i,
                });

            expect(button).toBeDisabled();

            fireEvent.click(button);

            expect(
                onConfirm,
            ).not.toHaveBeenCalled();
        });

        it("parent hata mesajını temizlediğinde alert kaldırılır", () => {
            const {
                rerender,
                props,
            } = renderDialog({
                errorMessage:
                    "Ek hizmet silinemedi.",
            });

            expect(
                screen.getByRole("alert"),
            ).toBeInTheDocument();

            rerender(
                <ExtraServiceDeleteConfirmationDialog
                    {...props}
                    errorMessage={null}
                />,
            );

            expect(
                screen.queryByRole("alert"),
            ).not.toBeInTheDocument();
        });
    },
);