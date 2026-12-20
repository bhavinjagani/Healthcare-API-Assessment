import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchAllData } from "../src/client";

// Small delays so retry tests run fast
const config = { maxRetries: 3, baseDelay: 1, maxDelay: 5, maxTimeOut: 1000, limit: 5, maxPages: 10 };
const URL_ = "https://api.test/patients";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const patients = (page: number, n = 5) =>
  Array.from({ length: n }, (_, i) => ({ patient_id: `P${page}-${i}` }));

// The two response shapes the real API sends
const dataShape = (page: number, hasNext: boolean, n = 5) =>
  json(200, { data: patients(page, n), pagination: { page, limit: 5, hasNext } });
const patientsShape = (page: number, total: number, n = 5) =>
  json(200, { patients: patients(page, n), count: n, total_records: total, current_page: page, per_page: 5 });

/** Mock fetch with a queue of responses; records which page each call asked for. */
function mockFetch(responses: (Response | Error)[]) {
  const pages: string[] = [];
  const fetchMock = vi.fn(async (url: string) => {
    pages.push(new URL(url).searchParams.get("page")!);
    const next = responses.shift();
    if (!next) throw new Error("mock fetch: no more responses");
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, pages };
}

afterEach(() => vi.unstubAllGlobals());

describe("pagination", () => {
  it("follows pages until hasNext is false", async () => {
    const { pages } = mockFetch([dataShape(1, true), dataShape(2, true), dataShape(3, false, 2)]);
    const all = await fetchAllData(URL_, {}, config);
    expect(all).toHaveLength(12);
    expect(pages).toEqual(["1", "2", "3"]);
  });

  it("sends limit and page as query parameters", async () => {
    const { fetchMock } = mockFetch([dataShape(1, false)]);
    await fetchAllData(URL_, {}, config);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("page")).toBe("1");
  });

  it("reads the alternate { patients, total_records } shape, mixed with the normal one", async () => {
    const { pages } = mockFetch([dataShape(1, true), patientsShape(2, 12), dataShape(3, false, 2)]);
    const all = await fetchAllData(URL_, {}, config);
    expect(all.map((p) => p.patient_id)).toContain("P2-0");
    expect(all).toHaveLength(12);
    expect(pages).toEqual(["1", "2", "3"]);
  });

  it("stops after an alternate-shape last page", async () => {
    const { pages } = mockFetch([dataShape(1, true), patientsShape(2, 7, 2)]);
    expect(await fetchAllData(URL_, {}, config)).toHaveLength(7);
    expect(pages).toEqual(["1", "2"]);
  });

  it("re-fetches a page whose 200 body has no patient array", async () => {
    const { pages } = mockFetch([json(200, { unexpected: true }), dataShape(1, false)]);
    expect(await fetchAllData(URL_, {}, config)).toHaveLength(5);
    expect(pages).toEqual(["1", "1"]);
  });

  it("gives up on a page that never has a patient array", async () => {
    mockFetch(Array.from({ length: 4 }, () => json(200, { unexpected: true })));
    await expect(fetchAllData(URL_, {}, config)).rejects.toThrow(/Page 1: no patient array/);
  });

  it("refuses to loop forever when hasNext never turns false", async () => {
    mockFetch(Array.from({ length: 3 }, (_, i) => dataShape(i + 1, true)));
    await expect(fetchAllData(URL_, {}, { ...config, maxPages: 3 })).rejects.toThrow(/Stopped after 3 pages/);
  });
});

describe("retries", () => {
  it("retries 500 and 503 server errors", async () => {
    const { pages } = mockFetch([
      json(500, { error: "Internal server error" }),
      json(503, { error: "Service temporarily unavailable" }),
      dataShape(1, false),
    ]);
    expect(await fetchAllData(URL_, {}, config)).toHaveLength(5);
    expect(pages).toEqual(["1", "1", "1"]);
  });

  it("retries a 429 after the retry_after seconds given in the body", async () => {
    mockFetch([json(429, { error: "Rate limit exceeded", retry_after: 0.2 }), dataShape(1, false)]);
    const start = Date.now();
    expect(await fetchAllData(URL_, {}, config)).toHaveLength(5);
    expect(Date.now() - start).toBeGreaterThanOrEqual(190);
  });

  it("prefers a Retry-After header when there is one", async () => {
    const limited = new Response("{}", { status: 429, headers: { "Retry-After": "0.2" } });
    mockFetch([limited, dataShape(1, false)]);
    const start = Date.now();
    await fetchAllData(URL_, {}, config);
    expect(Date.now() - start).toBeGreaterThanOrEqual(190);
  });

  it("throws a real error naming the status once retries run out", async () => {
    mockFetch(Array.from({ length: 4 }, () => json(503, {})));
    await expect(fetchAllData(URL_, {}, config)).rejects.toThrow(/HTTP 503 after 4 tries/);
  });

  it("does not retry other client errors such as 401", async () => {
    const { pages } = mockFetch([json(401, { error: "Invalid API key" })]);
    await expect(fetchAllData(URL_, {}, config)).rejects.toThrow(/HTTP 401 after 1 tries/);
    expect(pages).toEqual(["1"]);
  });
});
