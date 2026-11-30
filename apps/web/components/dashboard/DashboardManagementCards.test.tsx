// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";

import {
  cleanup,
  render,
  screen,
} from "@testing-library/react";

import "@testing-library/jest-dom/vitest";

import DashboardManagementCards from "./DashboardManagementCards";

afterEach(() => {
  cleanup();
});

describe("DashboardManagementCards", () => {
  it("Araç Yönetimi kartını gösterir", () => {
    render(<DashboardManagementCards />);

    expect(
      screen.getByRole("heading", {
        name: "Araç Yönetimi",
      }),
    ).toBeInTheDocument();
  });

  it("araç listeleme bağlantısının adresi doğrudur", () => {
    render(<DashboardManagementCards />);

    expect(
      screen.getByRole("link", {
        name: "Araçlar",
      }),
    ).toHaveAttribute("href", "/tenant/vehicles");
  });

  it("araç ekleme bağlantısının adresi doğrudur", () => {
    render(<DashboardManagementCards />);

    expect(
      screen.getByRole("link", {
        name: "Araç Ekle",
      }),
    ).toHaveAttribute("href", "/tenant/vehicles/new");
  });

  it("Rezervasyonlar kartını korur", () => {
    render(<DashboardManagementCards />);

    expect(
      screen.getByRole("heading", {
        name: "Rezervasyonlar",
      }),
    ).toBeInTheDocument();
  });

  it("Müşteriler kartını korur", () => {
    render(<DashboardManagementCards />);

    expect(
      screen.getByRole("heading", {
        name: "Müşteriler",
      }),
    ).toBeInTheDocument();
  });

  it("henüz geliştirilmemiş iki modülde Yakında gösterir", () => {
    render(<DashboardManagementCards />);

    expect(
      screen.getAllByText("Yakında"),
    ).toHaveLength(2);
  });

  it("henüz geliştirilmemiş modüllere bağlantı oluşturmaz", () => {
    render(<DashboardManagementCards />);

    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
});