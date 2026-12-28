export interface ContentAnalysisResult {
  tone: "neutral" | "sensational" | "manipulative"
  clickbait_score: number
  entities: Array<{
    text: string
    type: "PERSON" | "ORG" | "GPE" | "DATE" | "MONEY"
    confidence: number
  }>
  suspicious_patterns: string[]
}

export class ContentAnalyzer {
  static analyzeText(text: string): ContentAnalysisResult {
    const words = text.toLowerCase().match(/[a-z']+/g) || []

    const sensationalWords = [
      "shocking",
      "unbelievable",
      "breaking",
      "exclusive",
      "urgent",
      "bombshell",
      "outrage",
      "explosive",
    ]
    const sensationalCount = words.filter((word) => sensationalWords.includes(word)).length

    const clickbaitPatterns = [
      /you\s*(?:won'?t|wont|will\s+not)\s+believe/i,
      /doctors?\s+hate/i,
      /this\s+one\s+(?:weird\s+)?trick/i,
      /number\s*\d+\s+will\s+shock\s+you/i,
      /what\s+happened\s+next/i,
      /you\s+need\s+to\s+see\s+this/i,
      /(?:share|forward)\s+(?:this\s+)?before\s+(?:it|this)\s+(?:is|gets)\s+(?:deleted|removed)/i,
    ]
    const clickbaitScore = clickbaitPatterns.reduce((score, pattern) => {
      return score + (pattern.test(text) ? 25 : 0)
    }, 0)

    const manipulativePatterns = [
      /they\s+don'?t\s+want\s+you\s+to\s+know/i,
      /mainstream\s+media\s+(?:won'?t|wont|will\s+not|doesn'?t|does\s+not)\s+(?:tell|report|show)/i,
      /wake\s+up,?\s+sheeple/i,
      /do\s+your\s+own\s+research/i,
      /miracle\s+cure/i,
      /hidden\s+truth/i,
      /(?:share|forward)\s+(?:this\s+)?before\s+(?:it|this)\s+(?:is|gets)\s+(?:deleted|removed)/i,
    ]
    const manipulativeCount = manipulativePatterns.filter((pattern) => pattern.test(text)).length

    const entities = this.extractEntities(text)
    const suspiciousPatterns: string[] = []

    if (sensationalCount >= 3) suspiciousPatterns.push("High use of sensational language")
    if (clickbaitScore > 0) suspiciousPatterns.push("Clickbait phrasing detected")
    if (manipulativeCount > 0) suspiciousPatterns.push("Manipulative or conspiratorial phrasing detected")
    if (/!{3,}/.test(text)) suspiciousPatterns.push("Excessive punctuation")
    if (/\b[A-Z]{5,}\b/.test(text)) suspiciousPatterns.push("All-caps words used for emphasis")

    const tone: ContentAnalysisResult["tone"] =
      manipulativeCount > 0 ? "manipulative" : sensationalCount >= 3 || clickbaitScore >= 50 ? "sensational" : "neutral"

    return {
      tone,
      clickbait_score: Math.min(clickbaitScore, 100),
      entities,
      suspicious_patterns: suspiciousPatterns,
    }
  }

  private static extractEntities(text: string): ContentAnalysisResult["entities"] {
    const entities: ContentAnalysisResult["entities"] = []

    const yearMatches = [...new Set(text.match(/\b(19|20)\d{2}\b/g) || [])]
    yearMatches.forEach((year) => {
      entities.push({
        text: year,
        type: "DATE",
        confidence: 0.9,
      })
    })

    const orgPatterns = ["NASA", "WHO", "CDC", "FBI", "CIA", "UN", "EU", "Reuters", "BBC"]
    orgPatterns.forEach((org) => {
      if (new RegExp(`\\b${org}\\b`).test(text)) {
        entities.push({
          text: org,
          type: "ORG",
          confidence: 0.95,
        })
      }
    })

    const moneyMatches = [...new Set(text.match(/\$\d[\d,.]*(?:\s?(?:million|billion|trillion))?/gi) || [])]
    moneyMatches.forEach((amount) => {
      entities.push({
        text: amount,
        type: "MONEY",
        confidence: 0.85,
      })
    })

    return entities.slice(0, 12)
  }
}
