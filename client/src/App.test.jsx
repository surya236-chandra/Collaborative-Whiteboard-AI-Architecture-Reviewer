import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { LandingPage } from "./pages/LandingPage.jsx";

describe("@archboard/client Abyssal Atlas UI smoke", () => {
  it("renders editorial serif hero headline and Begin Blueprint CTA", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Simple Diagrams/i)).toBeTruthy();
    expect(screen.getByText(/BEGIN BLUEPRINT/i)).toBeTruthy();
  });
});
