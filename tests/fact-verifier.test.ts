import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { FactVerifier } from "@/components/fact-verifier"

const UNRESOLVED_CLAIM = "A new study says chocolate cures headaches."

function mockGoogleFactCheck(payload: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  )
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

describe("FactVerifier", () => {
  beforeEach(() => {
    delete process.env.GOOGLE_FACT_CHECK_API_KEY
    delete process.env.GOOGLE_FACT_CHECK_LANGUAGE
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.GOOGLE_FACT_CHECK_API_KEY
    delete process.env.GOOGLE_FACT_CHECK_LANGUAGE
  })

  it("verifies a claim that matches the local reference set", async () => {
    const results = await FactVerifier.verifyClaims(
      "According to a 2024 CDC report, COVID-19 vaccines are safe and effective.",
    )

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("verified")
    expect(results[0].sources).toContain("cdc.gov")
    expect(results[0].evidence[0]).toMatch(/local reference set/i)
  })

  it("marks a known false claim as false", async () => {
    const results = await FactVerifier.verifyClaims("Vaccines cause autism.")

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("false")
    expect(results[0].contradictions[0]).toMatch(/no link/i)
  })

  it("does not treat a negated claim as misinformation", async () => {
    const results = await FactVerifier.verifyClaims("5G networks do not cause cancer.")

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("unverified")
  })

  it("accepts correctly negated vaccine and autism claims as verified", async () => {
    const results = await FactVerifier.verifyClaims("Vaccines do not cause autism.")

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("verified")
  })

  it("marks a debated COVID-19 origin claim as disputed", async () => {
    const results = await FactVerifier.verifyClaims(
      "The COVID-19 pandemic started from a lab leak in Wuhan.",
    )

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("disputed")
    expect(results[0].evidence[0]).toMatch(/origin of COVID-19 is still debated/i)
    expect(results[0].sources).toEqual(expect.arrayContaining(["who.int", "nature.com"]))
  })

  it("marks a vaccine myocarditis claim as disputed, not verified", async () => {
    const results = await FactVerifier.verifyClaims("mRNA vaccines cause myocarditis in young men.")

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("disputed")
    expect(results[0].evidence[0]).toMatch(/myocarditis/i)
  })

  it("marks a mask transmission claim as disputed", async () => {
    const results = await FactVerifier.verifyClaims("Masks reduce COVID transmission in crowded rooms.")

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("disputed")
  })

  it("marks claims outside the local set as unverified", async () => {
    const results = await FactVerifier.verifyClaims(UNRESOLVED_CLAIM)

    expect(results).toHaveLength(1)
    expect(results[0].status).toBe("unverified")
    expect(results[0].confidence).toBe(0.2)
  })

  it("counts statuses and computes overall credibility", async () => {
    const data = await FactVerifier.performRealTimeFactCheck(
      "According to a 2024 CDC report, COVID-19 vaccines are safe and effective. Vaccines cause autism. A new study says chocolate cures headaches.",
    )

    expect(data.verified_claims).toBe(1)
    expect(data.false_claims).toBe(1)
    expect(data.unverified_claims).toBe(1)
    expect(data.disputed_claims).toBe(0)
    expect(data.detailed_results).toHaveLength(3)
    expect(data.overall_credibility).toBe(40)
  })

  it("reports disputed claim counts", async () => {
    const data = await FactVerifier.performRealTimeFactCheck(
      "The COVID-19 pandemic started from a lab leak in Wuhan.",
    )

    expect(data.disputed_claims).toBe(1)
    expect(data.overall_credibility).toBe(50)
  })

  it("extracts at most 8 claims", async () => {
    const text = Array.from(
      { length: 10 },
      (_, index) => `Study number ${index + 1} reports that ${(index + 1) * 10}% of people agree on point ${index + 1}.`,
    ).join(" ")

    const data = await FactVerifier.performRealTimeFactCheck(text)
    expect(data.detailed_results).toHaveLength(8)
  })

  describe("optional Google Fact Check Tools lookup", () => {
    it("does not call the network when no API key is set", async () => {
      const fetchMock = vi.fn()
      vi.stubGlobal("fetch", fetchMock)

      const results = await FactVerifier.verifyClaims(UNRESOLVED_CLAIM)

      expect(fetchMock).not.toHaveBeenCalled()
      expect(results[0].status).toBe("unverified")
    })

    it("uses a live review for an unresolved claim", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      const fetchMock = mockGoogleFactCheck({
        claims: [
          {
            claimReview: [
              {
                publisher: { name: "Test Checker", site: "testchecker.org" },
                url: "https://testchecker.org/review/1",
                title: "Chocolate claim check",
                textualRating: "False",
              },
            ],
          },
        ],
      })

      const results = await FactVerifier.verifyClaims(UNRESOLVED_CLAIM)

      expect(fetchMock).toHaveBeenCalledTimes(1)
      const calledUrl = new URL(String(fetchMock.mock.calls[0][0]))
      expect(calledUrl.hostname).toBe("factchecktools.googleapis.com")
      expect(calledUrl.searchParams.get("key")).toBe("test-key")
      expect(calledUrl.searchParams.get("languageCode")).toBe("en")

      expect(results[0].status).toBe("false")
      expect(results[0].review_url).toBe("https://testchecker.org/review/1")
      expect(results[0].review_publisher).toBe("Test Checker")
      expect(results[0].sources).toContain("testchecker.org")
      expect(results[0].evidence[0]).toContain('"False" by Test Checker')
      expect(results[0].contradictions[0]).toBe("Chocolate claim check")
    })

    it("maps mixed or partly false ratings to disputed", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      mockGoogleFactCheck({
        claims: [
          {
            claimReview: [
              {
                publisher: { name: "Example Checker" },
                url: "https://checker.example/review",
                textualRating: "Partly false",
              },
            ],
          },
        ],
      })

      const results = await FactVerifier.verifyClaims(UNRESOLVED_CLAIM)
      expect(results[0].status).toBe("disputed")
      expect(results[0].confidence).toBe(0.6)
    })

    it("ignores unsafe review URLs and unsupported ratings safely", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      mockGoogleFactCheck({
        claims: [
          {
            claimReview: [
              {
                publisher: { name: "Example Checker" },
                url: "javascript:alert(1)",
                textualRating: "Unclear rating",
              },
            ],
          },
        ],
      })

      const results = await FactVerifier.verifyClaims(UNRESOLVED_CLAIM)
      expect(results[0].status).toBe("disputed")
      expect(results[0].review_url).toBeUndefined()
    })

    it("falls back to unverified when the live request fails", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")))

      const results = await FactVerifier.verifyClaims(UNRESOLVED_CLAIM)
      expect(results[0].status).toBe("unverified")
    })

    it("falls back to unverified on a non-OK response", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      mockGoogleFactCheck({ error: { message: "bad key" } }, 403)

      const results = await FactVerifier.verifyClaims(UNRESOLVED_CLAIM)
      expect(results[0].status).toBe("unverified")
    })

    it("does not override claims already resolved by local rules", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      const fetchMock = vi.fn()
      vi.stubGlobal("fetch", fetchMock)

      const results = await FactVerifier.verifyClaims("Vaccines cause autism.")

      expect(fetchMock).not.toHaveBeenCalled()
      expect(results[0].status).toBe("false")
    })

    it("caps live lookups at 5 claims per text", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      const fetchMock = mockGoogleFactCheck({ claims: [] })
      const text = Array.from(
        { length: 8 },
        (_, index) => `Study number ${index + 1} reports that ${(index + 1) * 10}% of people prefer tea number ${index + 1}.`,
      ).join(" ")

      const results = await FactVerifier.verifyClaims(text)

      expect(results).toHaveLength(8)
      expect(fetchMock).toHaveBeenCalledTimes(5)
      expect(results.every((result) => result.status === "unverified")).toBe(true)
    })
  })
})
