// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import "@testing-library/jest-dom/vitest";

import FleetSummaryRetry from "./FleetSummaryRetry";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("FleetSummaryRetry", () => {
  it("Tekrar Dene butonunu gösterir", () => {
    render(<FleetSummaryRetry />);

    expect(
      screen.getByRole("button", {
        name: "Tekrar Dene",
      }),
    ).toBeInTheDocument();
  });

  it("başlangıçta buton kullanılabilir durumdadır", () => {
    render(<FleetSummaryRetry />);

    const button = screen.getByRole("button", {
      name: "Tekrar Dene",
    });

    expect(button).toBeEnabled();
    expect(button).toHaveAttribute("aria-busy", "false");
  });

  it("tıklandığında mevcut sayfanın sunucu verilerini yeniler", () => {
    render(<FleetSummaryRetry />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Tekrar Dene",
      }),
    );

    expect(refreshMock).toHaveBeenCalledOnce();
  });

  it("kullanıcı tıklamadan yenileme işlemi başlatmaz", () => {
    render(<FleetSummaryRetry />);

    expect(refreshMock).not.toHaveBeenCalled();
  });
});