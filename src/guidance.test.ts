import { test, expect } from "vitest";
import { answer } from "./RushBot";
import { templates } from "./model";
const sale = templates["Flash sale"];
test("a named component can be examined and resized in a follow-up", () => {
  const check = answer("Why is my database red?", sale);
  expect(check.focus).toBe("d");
  expect(check.text).toContain("1,650");
  const trial = answer(
    "What if I increase it to 1,200?",
    sale,
    sale.nodes.find((n) => n.id === check.focus),
  );
  expect(trial.text).toContain("1,650 → 0");
  expect(trial.next!.nodes.at(-1)?.capacity).toBe(1200);
  expect(sale.nodes.at(-1)?.capacity).toBe(800);
});
test("trials validate the requested rate and explain graph problems", () => {
  expect(answer("What if traffic doubles?", sale).next?.rate).toBe(4800);
  expect(answer("What if traffic is 8,000 rps?", sale).next).toBeUndefined();
  expect(answer("What if cache hit rate is 90%?", sale).next?.hit).toBe(90);
  expect(answer("Why can't I run?", templates["Blank canvas"]).text).toContain(
    "Add users",
  );
  expect(answer("Where should I connect a queue?", sale).text).toContain(
    "Worker",
  );
});
test("help is specific to the current page or action", () => {
  expect(
    answer("What should I do next?", sale, undefined, "Costs").text,
  ).toContain("hourly");
  expect(answer("How do I import a JSON?", sale).action).toBe("Projects");
  expect(answer("Can I compare runs?", sale).action).toBe("History");
  expect(answer("How can I log out?", sale).action).toBe("Profiles");
  expect(answer("How do I add a Redis cache?", sale).text).toContain("Search");
  expect(answer("why do cats purr?", sale).text).toContain("don’t recognize");
});

test("RushBot distinguishes user counts and outage timing from component rates", () => {
  expect(answer("Can I handle 3,000 users?", sale).action).toBe("Planner");
  expect(
    answer("What if my database goes down for 8 seconds?", sale).next,
  ).toBeUndefined();
  expect(
    answer("What if I double API server 2?", sale).next?.nodes.find(
      (x) => x.id === "b",
    )?.capacity,
  ).toBe(2900);
});
