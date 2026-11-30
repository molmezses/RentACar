// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  render,
  screen,
  within,
} from "@testing-library/react";

import "@testing-library/jest-dom/vitest";

import FleetSummary from "./FleetSummary";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
});

describe("FleetSummary", () => {
  const summary = {
    totalVehicles: 25,
    activeVehicles: 21,
    inactiveVehicles: 4,
  };

  it("Filo Özeti başlığını gösterir", () => {
    render(<FleetSummary summary={summary} />);

    expect(
      screen.getByRole("heading", {
        name: "Filo Özeti",
      }),
    ).toBeInTheDocument();
  });

  it("toplam, aktif ve pasif araç sayılarını doğru gösterir", () => {
    render(<FleetSummary summary={summary} />);

    const section = screen.getByRole("region", {
      name: "Filo Özeti",
    });

    expect(
      within(section).getByText("Toplam Araç"),
    ).toBeInTheDocument();

    expect(
      within(section).getByText("25"),
    ).toBeInTheDocument();

    expect(
      within(section).getByText("Aktif Araç"),
    ).toBeInTheDocument();

    expect(
      within(section).getByText("21"),
    ).toBeInTheDocument();

    expect(
      within(section).getByText("Pasif Araç"),
    ).toBeInTheDocument();

    expect(
      within(section).getByText("4"),
    ).toBeInTheDocument();
  });

  it("filo durumu ile kiralama müsaitliği arasındaki farkı belirtir", () => {
    render(<FleetSummary summary={summary} />);

    expect(
      screen.getByText(
        "Filo durumu, araçların kiralamaya müsait olduğunu göstermez.",
      ),
    ).toBeInTheDocument();
  });

  it("boş filoda üç araç sayısını da sıfır gösterir", () => {
    render(
      <FleetSummary
        summary={{
          totalVehicles: 0,
          activeVehicles: 0,
          inactiveVehicles: 0,
        }}
      />,
    );

    expect(screen.getAllByText("0")).toHaveLength(3);
  });

  it("boş filoda kullanıcıya bilgilendirme mesajı gösterir", () => {
    render(
      <FleetSummary
        summary={{
          totalVehicles: 0,
          activeVehicles: 0,
          inactiveVehicles: 0,
        }}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Henüz aracınız bulunmuyor",
      }),
    ).toBeInTheDocument();
  });

  it("boş filoda araç ekleme sayfasına yönlendirir", () => {
    render(
      <FleetSummary
        summary={{
          totalVehicles: 0,
          activeVehicles: 0,
          inactiveVehicles: 0,
        }}
      />,
    );

    expect(
      screen.getByRole("link", {
        name: "Araç Ekle",
      }),
    ).toHaveAttribute(
      "href",
      "/tenant/vehicles/new",
    );
  });

  it("araç bulunan filoda boş filo mesajını göstermez", () => {
    render(<FleetSummary summary={summary} />);

    expect(
      screen.queryByText("Henüz aracınız bulunmuyor"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("link", {
        name: "Araç Ekle",
      }),
    ).not.toBeInTheDocument();
  });

  it("bütün araçlar pasif olsa bile filoyu boş kabul etmez", () => {
    render(
      <FleetSummary
        summary={{
          totalVehicles: 5,
          activeVehicles: 0,
          inactiveVehicles: 5,
        }}
      />,
    );

    expect(
      screen.queryByText("Henüz aracınız bulunmuyor"),
    ).not.toBeInTheDocument();
  });

  it("API hatasında güvenli hata mesajını gösterir", () => {
    render(<FleetSummary summary={null} />);

    expect(
      screen.getByRole("alert"),
    ).toHaveTextContent("Filo bilgileri alınamadı.");
  });

  it("API hatasında tekrar deneme butonunu gösterir", () => {
    render(<FleetSummary summary={null} />);

    expect(
      screen.getByRole("button", {
        name: "Tekrar Dene",
      }),
    ).toBeEnabled();
  });

  it("API hatasında yanıltıcı sıfır değerleri göstermez", () => {
    render(<FleetSummary summary={null} />);

    expect(
      screen.queryByText("0"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText("Toplam Araç"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText("Aktif Araç"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText("Pasif Araç"),
    ).not.toBeInTheDocument();
  });

  it("API hatasını boş filo olarak değerlendirmez", () => {
    render(<FleetSummary summary={null} />);

    expect(
      screen.queryByText("Henüz aracınız bulunmuyor"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("link", {
        name: "Araç Ekle",
      }),
    ).not.toBeInTheDocument();
  });

  it("yeni filo verileri geldiğinde gösterilen sayıları günceller", () => {
    const { rerender } = render(
      <FleetSummary summary={summary} />,
    );

    rerender(
      <FleetSummary
        summary={{
          totalVehicles: 25,
          activeVehicles: 20,
          inactiveVehicles: 5,
        }}
      />,
    );

    expect(screen.getByText("25")).toBeInTheDocument();
    expect(screen.getByText("20")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();

    expect(screen.queryByText("21")).not.toBeInTheDocument();
    expect(screen.queryByText("4")).not.toBeInTheDocument();
  });
});