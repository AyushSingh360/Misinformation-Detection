import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { POST as analyzePOST } from "@/app/api/analyze/route"
import { POST as batchPOST } from "@/app/api/batch/route"
import { POST as contentAnalysisPOST } from "@/app/api/content-analysis/route"
import { POST as factCheckPOST } from "@/app/api/fact-check/route"
import { POST as sourceCheckPOST } from "@/app/api/source-check/route"
import { GET as healthGET } from "@/app/api/health/route"
import { GET as docsGET } from "@/app/api/docs/route"

function postJson(path: string, body: unknown) {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("API routes", () => {
  beforeEach(() => {
    delete process.env.GOOGLE_FACT_CHECK_API_KEY
    delete process.env.GOOGLE_FACT_CHECK_LANGUAGE
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.GOOGLE_FACT_CHECK_API_KEY
  })

  describe("POST /api/analyze", () => {
    it("returns a full analysis for valid text and links", async () => {
      const response = await analyzePOST(
        postJson("/api/analyze", {
          text: "According to a 2024 CDC report, COVID-19 vaccines are safe and effective. Vaccines cause autism. See https://www.reuters.com/",
          urls: ["https://naturalnews.com/"],
        }),
      )
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.analysis.credibility_score).toBeGreaterThanOrEqual(0)
      expect(data.analysis.credibility_score).toBeLessThanOrEqual(100)
      expect(["Reliable", "Suspicious", "Fake"]).toContain(data.analysis.classification)
      expect(data.analysis.explanation).toContain("credibility score")
      expect(data.analysis.breakdown.weighted_scores).toEqual({
        content_weight: 0.3,
        fact_weight: 0.45,
        source_weight: 0.25,
      })
      expect(data.fact_check.verified_claims).toBe(1)
      expect(data.fact_check.false_claims).toBe(1)
      expect(data.content_analysis).toHaveProperty("tone")
      expect(data.source_analysis.urls_analyzed).toBe(2)
      expect(data.source_analysis.detailed_sources).toHaveLength(2)
      expect(data.source_analysis.urls).toEqual(
        expect.arrayContaining(["https://www.reuters.com/", "https://naturalnews.com/"]),
      )
      expect(data.metadata.urls_found).toBe(1)
      expect(data.metadata.urls_provided).toBe(1)
      expect(data.metadata.text_length).toBeGreaterThan(0)
    })

    it("returns 400 when text is missing or blank", async () => {
      const response = await analyzePOST(postJson("/api/analyze", { text: "   " }))
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe("Invalid input")
    })

    it("returns 400 when text is longer than 50,000 characters", async () => {
      const response = await analyzePOST(postJson("/api/analyze", { text: "a".repeat(50001) }))

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.error).toBe("Content too long")
    })

    it("returns 400 when urls is not an array of strings", async () => {
      const response = await analyzePOST(
        postJson("/api/analyze", { text: "Some valid text.", urls: "https://example.com" }),
      )

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.message).toMatch(/urls must be an array/i)
    })
  })

  describe("POST /api/content-analysis", () => {
    it("returns content signals for valid text", async () => {
      const response = await contentAnalysisPOST(
        postJson("/api/content-analysis", { text: "SHOCKING! You wont believe this miracle cure!" }),
      )
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.content_analysis.tone).toBe("manipulative")
      expect(data.content_analysis.clickbait_score).toBeGreaterThanOrEqual(25)
      expect(data.content_analysis.word_count).toBeGreaterThan(0)
      expect(Array.isArray(data.content_analysis.suspicious_patterns)).toBe(true)
    })

    it("returns 400 for empty text", async () => {
      const response = await contentAnalysisPOST(postJson("/api/content-analysis", { text: "" }))
      expect(response.status).toBe(400)
    })
  })

  describe("POST /api/fact-check", () => {
    it("returns claim results for valid text", async () => {
      const response = await factCheckPOST(
        postJson("/api/fact-check", { text: "Vaccines cause autism." }),
      )
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.fact_check.false_claims).toBe(1)
      expect(data.fact_check.total_claims).toBe(1)
      expect(data.fact_check.detailed_results[0].status).toBe("false")
    })

    it("returns 400 for missing text", async () => {
      const response = await factCheckPOST(postJson("/api/fact-check", {}))
      expect(response.status).toBe(400)
    })

    it("returns 400 for too long text", async () => {
      const response = await factCheckPOST(postJson("/api/fact-check", { text: "a".repeat(50001) }))
      expect(response.status).toBe(400)
    })
  })

  describe("POST /api/source-check", () => {
    it("returns reliability results for supplied urls", async () => {
      const response = await sourceCheckPOST(
        postJson("/api/source-check", {
          urls: ["https://www.reuters.com/", "https://naturalnews.com/"],
        }),
      )
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.source_analysis.urls_analyzed).toBe(2)
      expect(data.source_analysis.high_reliability_count).toBe(1)
      expect(data.source_analysis.low_reliability_count).toBe(1)
      expect(data.source_analysis.detailed_sources).toHaveLength(2)
      expect(data.source_analysis.risk_assessment).toBe("medium")
    })

    it("extracts urls from text when urls is omitted", async () => {
      const response = await sourceCheckPOST(
        postJson("/api/source-check", { text: "Source: https://www.bbc.com/news" }),
      )
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.source_analysis.urls_analyzed).toBe(1)
      expect(data.source_analysis.detailed_sources[0].domain).toBe("bbc.com")
    })

    it("returns 400 when no valid urls are given", async () => {
      const response = await sourceCheckPOST(postJson("/api/source-check", { urls: [] }))
      expect(response.status).toBe(400)
    })

    it("returns 400 for more than 20 urls", async () => {
      const urls = Array.from({ length: 21 }, (_, index) => `https://example${index}.org/`)
      const response = await sourceCheckPOST(postJson("/api/source-check", { urls }))
      expect(response.status).toBe(400)
    })
  })

  describe("POST /api/batch", () => {
    it("analyses an array of plain strings in texts", async () => {
      const response = await batchPOST(
        postJson("/api/batch", {
          texts: [
            "The Earth is flat.",
            "According to NASA, the Earth is approximately 4.5 billion years old.",
          ],
        }),
      )
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.batch_summary.total_texts).toBe(2)
      expect(data.batch_summary.successful_analyses).toBe(2)
      expect(data.detailed_results).toHaveLength(2)
      expect(data.detailed_results[0].classification).toBe("Fake")
      expect(data.detailed_results[1].classification).toBe("Reliable")
    })

    it("returns 400 for the old items payload", async () => {
      const response = await batchPOST(
        postJson("/api/batch", { items: [{ text: "The Earth is flat." }] }),
      )
      expect(response.status).toBe(400)
    })

    it("returns 400 for more than 10 texts", async () => {
      const texts = Array.from({ length: 11 }, (_, index) => `Text number ${index} to check.`)
      const response = await batchPOST(postJson("/api/batch", { texts }))
      expect(response.status).toBe(400)
    })

    it("returns 400 when an item is empty", async () => {
      const response = await batchPOST(postJson("/api/batch", { texts: ["Valid text.", "  "] }))
      expect(response.status).toBe(400)
    })
  })

  describe("GET /api/health", () => {
    it("reports all services as operational", async () => {
      const response = await healthGET()
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.status).toBe("healthy")
      expect(data.services).toEqual({
        content_analyzer: "operational",
        fact_verifier: "operational",
        source_checker: "operational",
        credibility_scorer: "operational",
      })
      expect(data.external_fact_check).toBe("disabled")
    })

    it("reports external fact check as configured when an API key is set", async () => {
      process.env.GOOGLE_FACT_CHECK_API_KEY = "test-key"
      const response = await healthGET()
      const data = await response.json()

      expect(data.external_fact_check).toBe("configured")
    })
  })

  describe("GET /api/docs", () => {
    it("returns API documentation with the corrected batch field", async () => {
      const response = await docsGET(new NextRequest("http://localhost:3000/api/docs"))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.base_url).toBe("http://localhost:3000/api")
      expect(data.endpoints["/batch"].parameters).toHaveProperty("texts")
      expect(data.endpoints["/batch"].parameters).not.toHaveProperty("items")
      expect(data.notes.join(" ")).toContain("GOOGLE_FACT_CHECK_API_KEY")
    })
  })
})
