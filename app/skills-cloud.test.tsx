import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { skills } from "./profile-data";
import { SkillsCloud } from "./skills-cloud";

const button = (name: string) => screen.getByRole("button", { name });

describe(SkillsCloud, () => {
  afterEach(cleanup);

  it("switches the pinned category from either a skill or a filter and clears on repeat", () => {
    render(<SkillsCloud groups={skills} />);
    fireEvent.click(button("Go, backend"));
    expect(button("backend").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("frontend"));
    expect(button("Go, backend").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button("React, frontend"));
    expect(button("all").getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(button("backend"));
    fireEvent.click(button("all"));
    expect(button("backend").getAttribute("aria-pressed")).toBe("false");
  });
});
