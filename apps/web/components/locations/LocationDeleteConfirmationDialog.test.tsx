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
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";

import type { Location } from "@/types/location";

import LocationDeleteConfirmationDialog
    from "./LocationDeleteConfirmationDialog";

const location: Location = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
};

const onConfirm = vi.fn();
const onCancel = vi.fn();

type DialogProps = React.ComponentProps<
    typeof LocationDeleteConfirmationDialog
>;

function renderDialog(
    overrides: Partial<DialogProps> = {},
) {
    return render(
        <LocationDeleteConfirmationDialog
            location={location}
            isSubmitting={false}
            errorMessage={null}
            onConfirm={onConfirm}
            onCancel={onCancel}
            {...overrides}
        />,
    );
}

function getDialog(): HTMLDialogElement {
    return screen.getByRole<HTMLDialogElement>(
        "dialog",
        { name: "Lokasyonu sil" },
    );
}

function getCancelButton(): HTMLButtonElement {
    return screen.getByRole<HTMLButtonElement>(
        "button",
        { name: "Vazgeç" },
    );
}

function getConfirmButton(): HTMLButtonElement {
    return screen.getByRole<HTMLButtonElement>(
        "button",
        { name: "Lokasyonu sil" },
    );
}

const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
);

const originalClose = Object.getOwnPropertyDescriptor(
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
            value: vi.fn(function (
                this: HTMLDialogElement,
            ) {
                this.setAttribute("open", "");
            }),
        },
    );

    Object.defineProperty(
        HTMLDialogElement.prototype,
        "close",
        {
            configurable: true,
            writable: true,
            value: vi.fn(function (
                this: HTMLDialogElement,
            ) {
                this.removeAttribute("open");
            }),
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

    vi.restoreAllMocks();
});

describe("LocationDeleteConfirmationDialog display", () => {
    it("silme onay dialogunu açar", () => {
        renderDialog();

        expect(getDialog().open).toBe(true);

        expect(
            HTMLDialogElement.prototype.showModal,
        ).toHaveBeenCalledTimes(1);
    });

    it("silinmesi istenen lokasyonun adını gösterir", () => {
        renderDialog();

        expect(
            screen.getByText(location.name),
        ).toBeTruthy();
    });

    it("mevcut rezervasyon kayıtlarının korunacağını belirtir", () => {
        renderDialog();

        expect(
            screen.getByText(
                /Mevcut rezervasyon kayıtları korunur/,
            ),
        ).toBeTruthy();
    });

    it("işlemin geri alınamayacağını belirtir", () => {
        renderDialog();

        expect(
            screen.getByText(
                "Bu işlem geri alınamaz.",
            ),
        ).toBeTruthy();
    });

    it("dialog başlığını aria-labelledby ile bağlar", () => {
        renderDialog();

        const heading = screen.getByRole(
            "heading",
            { name: "Lokasyonu sil" },
        );

        expect(
            getDialog().getAttribute(
                "aria-labelledby",
            ),
        ).toBe(heading.id);
    });

    it("dialog açıklamasını aria-describedby ile bağlar", () => {
        renderDialog();

        const descriptionId =
            getDialog().getAttribute(
                "aria-describedby",
            );

        expect(descriptionId).toBeTruthy();

        const description =
            document.getElementById(
                descriptionId!,
            );

        expect(
            description?.textContent,
        ).toContain(location.name);
    });

    it("ilk açılışta güvenli seçenek olan Vazgeç butonuna odaklanır", () => {
        renderDialog();

        expect(document.activeElement)
            .toBe(getCancelButton());
    });

    it("açılışta herhangi bir işlem callback fonksiyonunu çağırmaz", () => {
        renderDialog();

        expect(onConfirm)
            .not.toHaveBeenCalled();

        expect(onCancel)
            .not.toHaveBeenCalled();
    });
});

describe("LocationDeleteConfirmationDialog actions", () => {
    it("Vazgeç butonuyla onCancel fonksiyonunu çağırır", () => {
        renderDialog();

        fireEvent.click(getCancelButton());

        expect(onCancel)
            .toHaveBeenCalledTimes(1);

        expect(onConfirm)
            .not.toHaveBeenCalled();
    });

    it("silme onayıyla onConfirm fonksiyonunu çağırır", () => {
        renderDialog();

        fireEvent.click(getConfirmButton());

        expect(onConfirm)
            .toHaveBeenCalledTimes(1);

        expect(onCancel)
            .not.toHaveBeenCalled();
    });

    it("cancel eventinde onCancel fonksiyonunu çağırır", () => {
        renderDialog();

        fireEvent(
            getDialog(),
            new Event("cancel", {
                bubbles: false,
                cancelable: true,
            }),
        );

        expect(onCancel)
            .toHaveBeenCalledTimes(1);
    });

    it("cancel eventinin varsayılan davranışını engeller", () => {
        renderDialog();

        const event = new Event(
            "cancel",
            {
                cancelable: true,
            },
        );

        fireEvent(getDialog(), event);

        expect(event.defaultPrevented)
            .toBe(true);
    });

    it("unmount sırasında dialogu kapatır", () => {
        const { unmount } = renderDialog();

        const dialog = getDialog();

        unmount();

        expect(dialog.open).toBe(false);

        expect(
            HTMLDialogElement.prototype.close,
        ).toHaveBeenCalledTimes(1);
    });

    it("unmount sırasında önceki odaklanılan elemana döner", () => {
        const trigger = document.createElement(
            "button",
        );

        trigger.textContent = "Sil";

        document.body.appendChild(trigger);

        try {
            trigger.focus();

            const { unmount } = renderDialog();

            expect(document.activeElement)
                .toBe(getCancelButton());

            unmount();

            expect(document.activeElement)
                .toBe(trigger);
        } finally {
            trigger.remove();
        }
    });
});

describe("LocationDeleteConfirmationDialog submitting state", () => {
    it("silme işlemi sırasında yüklenme mesajını gösterir", () => {
        renderDialog({
            isSubmitting: true,
        });

        expect(
            screen.getByRole("button", {
                name: "Siliniyor...",
            }),
        ).toBeTruthy();
    });

    it("silme işlemi sırasında onay butonunu kilitler", () => {
        renderDialog({
            isSubmitting: true,
        });

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Siliniyor..." },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onConfirm)
            .not.toHaveBeenCalled();
    });

    it("silme işlemi sırasında Vazgeç butonunu kilitler", () => {
        renderDialog({
            isSubmitting: true,
        });

        expect(getCancelButton().disabled)
            .toBe(true);

        fireEvent.click(getCancelButton());

        expect(onCancel)
            .not.toHaveBeenCalled();
    });

    it("silme işlemi sırasında cancel eventini engeller", () => {
        renderDialog({
            isSubmitting: true,
        });

        const event = new Event(
            "cancel",
            {
                cancelable: true,
            },
        );

        fireEvent(getDialog(), event);

        expect(event.defaultPrevented)
            .toBe(true);

        expect(onCancel)
            .not.toHaveBeenCalled();
    });

    it("silme işlemi sırasında aria-busy değerini true yapar", () => {
        renderDialog({
            isSubmitting: true,
        });

        expect(
            getDialog().getAttribute(
                "aria-busy",
            ),
        ).toBe("true");
    });

    it("normal durumda aria-busy değerini false yapar", () => {
        renderDialog();

        expect(
            getDialog().getAttribute(
                "aria-busy",
            ),
        ).toBe("false");
    });

    it("confirmDisabled durumunda onay butonunu kilitler", () => {
        renderDialog({
            confirmDisabled: true,
        });

        expect(getConfirmButton().disabled)
            .toBe(true);

        fireEvent.click(getConfirmButton());

        expect(onConfirm)
            .not.toHaveBeenCalled();
    });

    it("confirmDisabled durumunda Vazgeç butonunu açık bırakır", () => {
        renderDialog({
            confirmDisabled: true,
        });

        expect(getCancelButton().disabled)
            .toBe(false);

        fireEvent.click(getCancelButton());

        expect(onCancel)
            .toHaveBeenCalledTimes(1);
    });
});

describe("LocationDeleteConfirmationDialog errors", () => {
    it("silme hatasını alert olarak gösterir", () => {
        renderDialog({
            errorMessage:
                "Lokasyon mevcut kayıtlarla çakıştığı için silinemedi.",
        });

        expect(
            screen.getByRole("alert")
                .textContent,
        ).toBe(
            "Lokasyon mevcut kayıtlarla çakıştığı için silinemedi.",
        );
    });

    it("hata bulunmadığında alert göstermez", () => {
        renderDialog();

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });

    it("normal silme hatasından sonra yeniden onaya izin verir", () => {
        renderDialog({
            errorMessage: "Silme işlemi başarısız.",
        });

        expect(getConfirmButton().disabled)
            .toBe(false);

        fireEvent.click(getConfirmButton());

        expect(onConfirm)
            .toHaveBeenCalledTimes(1);
    });

    it("sonucu belirsiz silme hatasında tekrar onaylamayı engeller", () => {
        renderDialog({
            errorMessage:
                "Silme işleminin sonucu doğrulanamadı.",
            confirmDisabled: true,
        });

        expect(getConfirmButton().disabled)
            .toBe(true);

        expect(getCancelButton().disabled)
            .toBe(false);
    });

    it("parent hata mesajını temizlediğinde alert alanını kaldırır", () => {
        const { rerender } = renderDialog({
            errorMessage: "Silme işlemi başarısız.",
        });

        rerender(
            <LocationDeleteConfirmationDialog
                location={location}
                isSubmitting={false}
                errorMessage={null}
                onConfirm={onConfirm}
                onCancel={onCancel}
            />,
        );

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });
});