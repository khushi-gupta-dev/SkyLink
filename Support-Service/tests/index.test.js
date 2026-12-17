const support = require("../src/index");

describe("Support service pure logic", () => {
  test("conversationHistory filters roles and limits history", () => {
    const history = [
      { role: "user", text: "hello" },
      { role: "system", text: "ignored" },
      { role: "assistant", text: "hi" },
    ];
    expect(support.conversationHistory(history)).toEqual([
      { role: "user", parts: [{ text: "hello" }] },
      { role: "model", parts: [{ text: "hi" }] },
    ]);
  });

  test("parseJsonResponse parses fenced JSON", () => {
    const data = { candidates: [{ content: { parts: [{ text: "```json\n{\"type\":\"collect_details\"}\n```" }] } }] };
    expect(support.parseJsonResponse(data)).toEqual({ type: "collect_details" });
  });

  test("parseJsonResponse rejects empty provider output", () => {
    expect(() => support.parseJsonResponse({ candidates: [] })).toThrow("empty response");
  });

  test("validateSearch accepts codes and traveller limits", () => {
    expect(support.validateSearch({
      origin: "DEL", destination: "BOM", date: "2026-12-20", travellers: 2,
      minPrice: 100, maxPrice: 10000,
    }, [{ code: "DEL" }, { code: "BOM" }])).toBeNull();
  });

  test("validateSearch rejects identical airports", () => {
    expect(support.validateSearch({
      origin: "DEL", destination: "DEL", date: "2026-12-20", travellers: 2,
    }, [{ code: "DEL" }])).toContain("different airports");
  });

  test("fallbackSearch extracts a route, date and travellers", () => {
    const catalogue = [
      { code: "DEL", name: "Indira Gandhi", city: "Delhi" },
      { code: "BOM", name: "Chhatrapati Shivaji", city: "Mumbai" },
    ];
    const search = support.fallbackSearch("from Delhi to Mumbai for two travellers tomorrow", catalogue, "2026-12-16");
    expect(search.origin).toBe("DEL");
    expect(search.destination).toBe("BOM");
    expect(search.travellers).toBe(2);
    expect(search.date).toBe("2026-12-17");
  });

  test("local help covers cancellation policy", () => {
    const result = support.localHelpAnswer("How can I cancel a booking?");
    expect(result.answer).toContain("85%");
  });

  test("isClosingMessage detects done messages", () => {
    expect(support.isClosingMessage("I'm done")).toBe(true);
  });
});
