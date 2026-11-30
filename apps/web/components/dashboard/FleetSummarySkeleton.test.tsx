// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";

import {
  cleanup,
  render,
  screen,
} from "@testing-library/react";

import "@testing-library/jest-dom/vitest";

import FleetSummarySkeleton from "./FleetSummarySkeleton";

afterEach(() => {
  cleanup();
});

describe("FleetSummarySkeleton", () => {
  it("Filo Özeti başlığını gösterir", () => {
    render(<FleetSummarySkeleton />);

    expect(
      screen.getByRole("heading", {
        name: "Filo Özeti",
      }),
    ).toBeInTheDocument();
  });

  it("yüklenme mesajını gösterir", () => {
    render(<FleetSummarySkeleton />);

    expect(
      screen.getByRole("status"),
    ).toHaveTextContent(
      "Filo bilgileri yükleniyor...",
    );
  });

  it("bölümün yüklenmekte olduğunu erişilebilir şekilde belirtir", () => {
    render(<FleetSummarySkeleton />);

    expect(
      screen.getByRole("region", {
        name: "Filo Özeti",
      }),
    ).toHaveAttribute("aria-busy", "true");
  });

  it("yüklenme sırasında yanıltıcı araç sayıları göstermez", () => {
    render(<FleetSummarySkeleton />);

    expect(
      screen.queryByText("0"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText("25"),
    ).not.toBeInTheDocument();
  });

  it("yüklenme sırasında hata mesajı göstermez", () => {
    render(<FleetSummarySkeleton />);

    expect(
      screen.queryByRole("alert"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", {
        name: "Tekrar Dene",
      }),
    ).not.toBeInTheDocument();
  });

  it("yüklenme sırasında boş filo mesajı göstermez", () => {
    render(<FleetSummarySkeleton />);

    expect(
      screen.queryByText("Henüz aracınız bulunmuyor"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("link", {
        name: "Araç Ekle",
      }),
    ).not.toBeInTheDocument();
  });
});