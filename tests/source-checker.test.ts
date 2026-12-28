import { describe, expect, it } from "vitest"
import { SourceChecker } from "@/components/source-checker"

describe("SourceChecker", () => {
  describe("normalizeUrl", () => {
    it("adds https when the scheme is missing", () => {
      expect(SourceChecker.normalizeUrl("example.com")).toBe("https://example.com/")
      expect(SourceChecker.normalizeUrl("www.bbc.com/news")).toBe("https://www.bbc.com/news")
    })

    it("keeps valid http and https links", () => {
      expect(SourceChecker.normalizeUrl("http://example.org/page")).toBe("http://example.org/page")
      expect(SourceChecker.normalizeUrl("https://www.reuters.com/world/")).toBe(
        "https://www.reuters.com/world/",
      )
    })

    it("rejects empty, non-web, and malformed values", () => {
      expect(SourceChecker.normalizeUrl("")).toBeNull()
      expect(SourceChecker.normalizeUrl("   ")).toBeNull()
      expect(SourceChecker.normalizeUrl("ftp://example.com/file")).toBeNull()
      expect(SourceChecker.normalizeUrl("just some words")).toBeNull()
      expect(SourceChecker.normalizeUrl("nodot")).toBeNull()
    })
  })

  describe("extractUrls", () => {
    it("finds links in text and strips trailing punctuation", () => {
      const urls = SourceChecker.extractUrls(
        "See https://www.reuters.com/world/ and http://example.org/page. Also https://nodot",
      )

      expect(urls).toEqual(["https://www.reuters.com/world/", "http://example.org/page"])
    })
  })

  describe("checkSourceReliability", () => {
    it("recognises reliable domains and their subdomains", async () => {
      const result = await SourceChecker.checkSourceReliability("https://www.reuters.com/world/")

      expect(result.domain).toBe("reuters.com")
      expect(result.reliability_score).toBe(98)
      expect(result.bias_rating).toBe("center")
      expect(result.factual_reporting).toBe("very-high")
      expect(result.metadata.domain_age).toBe(25)
      expect(result.risk_factors).toEqual([])
    })

    it("recognises suspicious domains", async () => {
      const result = await SourceChecker.checkSourceReliability("https://naturalnews.com/article")

      expect(result.domain).toBe("naturalnews.com")
      expect(result.reliability_score).toBe(15)
      expect(result.factual_reporting).toBe("very-low")
      expect(result.risk_factors.length).toBeGreaterThan(0)
    })

    it("scores blocklisted domains at 0", async () => {
      const result = await SourceChecker.checkSourceReliability("https://fake-news-generator.com/story")

      expect(result.reliability_score).toBe(0)
      expect(result.notes[0]).toMatch(/blocklist/i)
      expect(result.risk_factors).toContain("Blocklisted domain")
    })

    it("scores an unknown institutional HTTPS domain with URL signals", async () => {
      const result = await SourceChecker.checkSourceReliability("https://data.someagency.gov/")

      // 45 base + 8 for HTTPS + 18 for .gov
      expect(result.reliability_score).toBe(71)
      expect(result.bias_rating).toBe("unknown")
      expect(result.factual_reporting).toBe("mixed")
      expect(result.trust_indicators).toContain("Government or academic domain")
      expect(result.risk_factors).toContain("Publisher is not in the local source list")
    })

    it("penalises an unknown domain with a risky TLD and no HTTPS", async () => {
      const result = await SourceChecker.checkSourceReliability("http://cheap-pills.xyz/")

      // 45 base - 8 for no HTTPS - 15 for .xyz
      expect(result.reliability_score).toBe(22)
      expect(result.metadata.ssl_certificate).toBe(false)
      expect(result.risk_factors).toContain("No HTTPS in the supplied URL")
      expect(result.risk_factors).toContain("Domain uses a TLD often linked to low-quality sites")
    })

    it("returns an invalid result for a malformed URL", async () => {
      const result = await SourceChecker.checkSourceReliability("not a url")

      expect(result.domain).toBe("Invalid URL")
      expect(result.reliability_score).toBe(0)
      expect(result.risk_factors).toContain("Invalid URL format")
    })
  })

  describe("calculateOverallSourceCredibility", () => {
    it("treats an empty source list as high risk with score 0", () => {
      const assessment = SourceChecker.calculateOverallSourceCredibility([])

      expect(assessment.average_score).toBe(0)
      expect(assessment.risk_assessment).toBe("high")
    })

    it("rates reliable sources as low risk", async () => {
      const sources = await SourceChecker.performBulkSourceCheck([
        "https://www.reuters.com/",
        "https://apnews.com/",
      ])
      const assessment = SourceChecker.calculateOverallSourceCredibility(sources)

      expect(assessment.average_score).toBe(98)
      expect(assessment.high_reliability_count).toBe(2)
      expect(assessment.low_reliability_count).toBe(0)
      expect(assessment.risk_assessment).toBe("low")
    })

    it("rates a mixed list as medium risk", async () => {
      const sources = await SourceChecker.performBulkSourceCheck([
        "https://www.reuters.com/",
        "https://naturalnews.com/",
      ])
      const assessment = SourceChecker.calculateOverallSourceCredibility(sources)

      expect(assessment.average_score).toBe(57)
      expect(assessment.high_reliability_count).toBe(1)
      expect(assessment.low_reliability_count).toBe(1)
      expect(assessment.risk_assessment).toBe("medium")
    })

    it("rates mostly low-reliability sources as high risk", async () => {
      const sources = await SourceChecker.performBulkSourceCheck([
        "https://naturalnews.com/",
        "https://infowars.com/",
      ])
      const assessment = SourceChecker.calculateOverallSourceCredibility(sources)

      expect(assessment.average_score).toBe(13)
      expect(assessment.risk_assessment).toBe("high")
    })
  })
})
