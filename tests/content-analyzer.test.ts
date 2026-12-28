import { describe, expect, it } from "vitest"
import { ContentAnalyzer } from "@/components/content-analyzer"

describe("ContentAnalyzer.analyzeText", () => {
  it("marks plain text as neutral with no patterns", () => {
    const result = ContentAnalyzer.analyzeText("The city council met on Tuesday to discuss the budget.")

    expect(result.tone).toBe("neutral")
    expect(result.clickbait_score).toBe(0)
    expect(result.suspicious_patterns).toEqual([])
  })

  it("marks text with three or more sensational words as sensational", () => {
    const result = ContentAnalyzer.analyzeText(
      "Shocking and urgent news! This exclusive report is unbelievable.",
    )

    expect(result.tone).toBe("sensational")
    expect(result.suspicious_patterns).toContain("High use of sensational language")
  })

  it("matches clickbait phrases with and without apostrophes", () => {
    expect(ContentAnalyzer.analyzeText("You won't believe this story.").clickbait_score).toBe(25)
    expect(ContentAnalyzer.analyzeText("You wont believe this story.").clickbait_score).toBe(25)
    expect(ContentAnalyzer.analyzeText("You will not believe this story.").clickbait_score).toBe(25)
    expect(ContentAnalyzer.analyzeText("You need to see this story.").clickbait_score).toBe(25)
  })

  it("awards 25 points per clickbait pattern and caps at 100", () => {
    const twoPatterns = ContentAnalyzer.analyzeText("Doctors hate this one weird trick.")
    expect(twoPatterns.clickbait_score).toBe(50)

    const manyPatterns = ContentAnalyzer.analyzeText(
      "You won't believe what happened next. You need to see this. Doctors hate this one weird trick. Number 7 will shock you. Share this before it is deleted.",
    )
    expect(manyPatterns.clickbait_score).toBe(100)
  })

  it("marks manipulative phrases as manipulative even without apostrophes", () => {
    const result = ContentAnalyzer.analyzeText(
      "They dont want you to know the hidden truth. Do your own research and share this before it gets deleted.",
    )

    expect(result.tone).toBe("manipulative")
    expect(result.suspicious_patterns).toContain("Manipulative or conspiratorial phrasing detected")
  })

  it("flags excessive punctuation and all-caps words", () => {
    const result = ContentAnalyzer.analyzeText("SHOCKING REPORT!!!! This changes everything.")

    expect(result.suspicious_patterns).toContain("Excessive punctuation")
    expect(result.suspicious_patterns).toContain("All-caps words used for emphasis")
  })

  it("extracts dates, organizations, and money amounts", () => {
    const result = ContentAnalyzer.analyzeText("In 2024, NASA spent $5 million on the mission with the CDC.")

    expect(result.entities).toEqual(
      expect.arrayContaining([
        { text: "2024", type: "DATE", confidence: 0.9 },
        { text: "NASA", type: "ORG", confidence: 0.95 },
        { text: "CDC", type: "ORG", confidence: 0.95 },
        { text: "$5 million", type: "MONEY", confidence: 0.85 },
      ]),
    )
  })
})
