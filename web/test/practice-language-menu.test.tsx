import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { stubApi } from "./support/render";
import { PracticeLanguageMenu, PRACTICE_LANGUAGE_EVENT } from "@/platform/PracticeLanguageMenu";

describe("rehearsal language menu", () => {
  it("shows the saved language, and saves and announces a new one", async () => {
    stubApi({ "/api/preferences": { preferences: { practiceLanguage: "fr" } } });
    const heard = vi.fn();
    window.addEventListener(PRACTICE_LANGUAGE_EVENT, (event) => heard((event as CustomEvent<string>).detail));
    render(<PracticeLanguageMenu />);
    const trigger = await screen.findByRole("button", { name: /Français/ });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("button", { name: "日本語" }));
    expect(heard).toHaveBeenCalledWith("ja");
    expect(screen.getByRole("button", { name: /日本語/ })).toHaveTextContent("ja");
    const put = vi.mocked(fetch).mock.calls.findLast(([, init]) => (init as RequestInit | undefined)?.method === "PUT");
    expect(JSON.parse(String((put?.[1] as RequestInit).body))).toEqual({ practiceLanguage: "ja" });
  });
});
