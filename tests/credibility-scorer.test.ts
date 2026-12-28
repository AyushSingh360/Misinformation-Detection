import { describe, expect, it } from "vitest"
import { CredibilityScorer } from "@/components/credibility-scorer"

const RELIABLE_TEXT = "According to a 2024 CDC report, COVID-19 vaccines are safe and effective."
const FAKE_TEXT = "They dont want you to know the truth. Vaccines cause autism."

describe("CredibilityScorer.calculateCredibilityScore", () => {
  it("classifies a verified claim with a reliable source as Reliable", async () => {
    const score = await CredibilityScorer.calculateCredibilityScore(RELIABLE_TEXT, [
      "https://www.reuters.com/",
    ])

    expect(score.classification).toBe("Reliable")
    // 72 content (neutral tone, -8 for the all-caps word "COVID"), 100 claims, 98 source
    expect(score.overall_score).toBe(91)
    expect(score.breakdown.content_analysis_score).toBe(72)
    expect(score.breakdown.fact_verification_score).toBe(100)
    expect(score.breakdown.source_reliability_score).toBe(98)
    expect(score.risk_assessment.level).toBe("low")
    expect(score.confidence_level).toBeCloseTo(0.75)
    expect(score.detailed_analysis.fact_check_summary).toContain("1 verified")
  })

  it("classifies manipulative false content with a bad source as Fake and critical", async () => {
    const score = await CredibilityScorer.calculateCredibilityScore(FAKE_TEXT, [
      "https://www.infowars.com/",
    ])

    expect(score.classification).toBe("Fake")
    expect(score.overall_score).toBeLessThan(40)
    expect(score.risk_assessment.level).toBe("critical")
    expect(score.risk_assessment.factors).toEqual(
      expect.arrayContaining([
        "Extremely low credibility score",
        "1 false claim identified",
        "1 low-reliability source",
        "Manipulative or conspiratorial language detected",
      ]),
    )
    expect(score.risk_assessment.recommendations).toContain("Do not share or rely on this information")
    expect(score.detailed_analysis.warning_signs).toContain("1 false claim detected")
  })

  it("uses a neutral source score of 50 when no links are supplied", async () => {
    const score = await CredibilityScorer.calculateCredibilityScore(RELIABLE_TEXT)

    expect(score.breakdown.source_reliability_score).toBe(50)
    expect(score.detailed_analysis.source_assessment).toBe("No sources provided for analysis.")
  })

  it("respects custom weights", async () => {
    const score = await CredibilityScorer.calculateCredibilityScore(RELIABLE_TEXT, [], {
      content_analysis: 1,
      fact_verification: 0,
      source_reliability: 0,
    })

    expect(score.breakdown.weighted_scores).toEqual({
      content_weight: 1,
      fact_weight: 0,
      source_weight: 0,
    })
    expect(score.overall_score).toBe(score.breakdown.content_analysis_score)
  })

  it("applies the bias penalty when most sources are rated left or right", async () => {
    const score = await CredibilityScorer.calculateCredibilityScore(RELIABLE_TEXT, [
      "https://www.cnn.com/",
    ])

    // CNN is rated 83 with left bias, so a 10 point bias penalty applies.
    const weighted = Math.round(
      (score.breakdown.content_analysis_score * 0.3 +
        score.breakdown.fact_verification_score * 0.45 +
        score.breakdown.source_reliability_score * 0.25) /
        1,
    )
    expect(score.overall_score).toBe(weighted - 10)
  })

  it("treats an empty or missing fact set as a neutral fact score of 50", async () => {
    const score = await CredibilityScorer.calculateCredibilityScore(
      "The council met on Tuesday to review the local park plan.",
    )

    expect(score.breakdown.fact_verification_score).toBe(50)
    expect(score.overall_score).toBe(59)
    expect(score.classification).toBe("Suspicious")
    expect(score.risk_assessment.level).toBe("medium")
    expect(score.detailed_analysis.fact_check_summary).toContain("0 total claims")
  })
})

describe("CredibilityScorer helpers", () => {
  it("builds a readable explanation with score, label, and weights", async () => {
    const score = await CredibilityScorer.calculateCredibilityScore(RELIABLE_TEXT, [
      "https://www.reuters.com/",
    ])
    const explanation = CredibilityScorer.generateScoreExplanation(score)

    expect(explanation).toContain("91/100")
    expect(explanation).toContain('"Reliable"')
    expect(explanation).toContain("30% weight")
    expect(explanation).toContain("45% weight")
    expect(explanation).toContain("25% weight")
  })

  it("compares multiple scores", async () => {
    const reliable = await CredibilityScorer.calculateCredibilityScore(RELIABLE_TEXT, [
      "https://www.reuters.com/",
    ])
    const fake = await CredibilityScorer.calculateCredibilityScore(FAKE_TEXT, [
      "https://www.infowars.com/",
    ])
    const comparison = CredibilityScorer.compareCredibilityScores([fake, reliable])

    expect(comparison.most_reliable.overall_score).toBe(reliable.overall_score)
    expect(comparison.least_reliable.overall_score).toBe(fake.overall_score)
    expect(comparison.reliability_distribution).toEqual({ reliable: 1, suspicious: 0, fake: 1 })
    expect(comparison.average_score).toBe(Math.round((reliable.overall_score + fake.overall_score) / 2))
  })

  it("throws when comparing an empty list", () => {
    expect(() => CredibilityScorer.compareCredibilityScores([])).toThrow("No scores to compare")
  })
})
