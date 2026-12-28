export interface SourceReliability {
  domain: string
  reliability_score: number
  bias_rating: "left" | "center" | "right" | "unknown"
  factual_reporting: "very-high" | "high" | "mixed" | "low" | "very-low" | "not-applicable"
  notes: string[]
  metadata: {
    domain_age: number
    domain_age_known?: boolean
    ssl_certificate: boolean
    social_media_presence: boolean
    editorial_transparency: boolean
    correction_policy: boolean
    funding_transparency: boolean
  }
  risk_factors: string[]
  trust_indicators: string[]
}

interface ReliableDomainInfo {
  score: number
  bias: "left" | "center" | "right"
  factual: SourceReliability["factual_reporting"]
  tier: number
  satire?: boolean
}

interface SuspiciousDomainInfo {
  score: number
  bias: "left" | "center" | "right" | "unknown"
  factual: SourceReliability["factual_reporting"]
  reason: string
}

export class SourceChecker {
  private static reliableDomains = new Map<string, ReliableDomainInfo>([
    // Tier 1: Highest reliability
    ["reuters.com", { score: 98, bias: "center", factual: "very-high", tier: 1 }],
    ["apnews.com", { score: 97, bias: "center", factual: "very-high", tier: 1 }],
    ["bbc.com", { score: 94, bias: "center", factual: "very-high", tier: 1 }],
    ["npr.org", { score: 92, bias: "center", factual: "very-high", tier: 1 }],
    ["pbs.org", { score: 91, bias: "center", factual: "very-high", tier: 1 }],

    // Tier 2: High reliability
    ["wsj.com", { score: 87, bias: "center", factual: "high", tier: 2 }],
    ["nytimes.com", { score: 85, bias: "left", factual: "high", tier: 2 }],
    ["washingtonpost.com", { score: 84, bias: "left", factual: "high", tier: 2 }],
    ["cnn.com", { score: 83, bias: "left", factual: "high", tier: 2 }],

    // Tier 3: Moderate reliability
    ["usatoday.com", { score: 78, bias: "center", factual: "high", tier: 3 }],
    ["cbsnews.com", { score: 76, bias: "center", factual: "high", tier: 3 }],
    ["abcnews.go.com", { score: 75, bias: "center", factual: "high", tier: 3 }],
    ["foxnews.com", { score: 65, bias: "right", factual: "mixed", tier: 3 }],

    // Scientific and academic
    ["nature.com", { score: 99, bias: "center", factual: "very-high", tier: 1 }],
    ["science.org", { score: 98, bias: "center", factual: "very-high", tier: 1 }],
    ["nejm.org", { score: 97, bias: "center", factual: "very-high", tier: 1 }],

    // Government and health
    ["cdc.gov", { score: 96, bias: "center", factual: "very-high", tier: 1 }],
    ["who.int", { score: 95, bias: "center", factual: "very-high", tier: 1 }],
    ["nasa.gov", { score: 97, bias: "center", factual: "very-high", tier: 1 }],

    // Labeled satire
    ["theonion.com", { score: 100, bias: "center", factual: "not-applicable", tier: 1, satire: true }],
    ["clickhole.com", { score: 100, bias: "center", factual: "not-applicable", tier: 1, satire: true }],
  ])

  private static suspiciousDomains = new Map<string, SuspiciousDomainInfo>([
    ["naturalnews.com", { score: 15, bias: "unknown", factual: "very-low", reason: "Promotes pseudoscience and conspiracy theories" }],
    ["infowars.com", { score: 10, bias: "right", factual: "very-low", reason: "Known for spreading conspiracy theories and misinformation" }],
    ["breitbart.com", { score: 35, bias: "right", factual: "mixed", reason: "Mixed factual reporting with strong bias" }],
    ["beforeitsnews.com", { score: 20, bias: "unknown", factual: "very-low", reason: "User-generated content with no editorial oversight" }],
    ["worldnewsdailyreport.com", { score: 5, bias: "unknown", factual: "very-low", reason: "Satirical fake news site" }],
    ["dailymail.co.uk", { score: 45, bias: "right", factual: "mixed", reason: "Sensationalized reporting, mixed factual accuracy" }],
    ["rt.com", { score: 30, bias: "right", factual: "low", reason: "State-controlled media with propaganda concerns" }],
    ["sputniknews.com", { score: 25, bias: "right", factual: "low", reason: "State-controlled media with bias issues" }],
  ])

  private static blacklistedDomains = new Set([
    "fake-news-generator.com",
    "totally-real-news.net",
    "conspiracy-central.org",
    "miracle-cures-daily.com",
    "political-rage-bait.info",
  ])

  private static domainAges = new Map<string, number>([
    ["reuters.com", 25],
    ["bbc.com", 28],
    ["cnn.com", 26],
    ["nytimes.com", 27],
    ["apnews.com", 20],
    ["npr.org", 30],
    ["washingtonpost.com", 28],
    ["usatoday.com", 25],
    ["wsj.com", 30],
    ["nature.com", 27],
    ["science.org", 30],
    ["cdc.gov", 30],
    ["who.int", 28],
    ["nasa.gov", 30],
  ])

  static normalizeUrl(input: string): string | null {
    const value = input.trim()
    if (!value) return null

    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`

    try {
      const parsed = new URL(withScheme)
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null
      if (!parsed.hostname || !parsed.hostname.includes(".")) return null
      return parsed.toString()
    } catch {
      return null
    }
  }

  static extractUrls(text: string): string[] {
    const matches = text.match(/https?:\/\/[^\s<>"']+/gi) || []
    return matches
      .map((url) => url.replace(/[.,;:!?)\]}]+$/, ""))
      .map((url) => this.normalizeUrl(url))
      .filter((url): url is string => Boolean(url))
  }

  static async checkSourceReliability(url: string): Promise<SourceReliability> {
    const normalized = this.normalizeUrl(url)
    if (!normalized) return this.createInvalidUrlResult()

    const parsed = new URL(normalized)
    const hostname = parsed.hostname.replace(/^www\./i, "").toLowerCase()

    const reliable = this.findKnownDomain(hostname, this.reliableDomains)
    if (reliable) return this.createReliableSourceResult(reliable.domain, reliable.info)

    const suspicious = this.findKnownDomain(hostname, this.suspiciousDomains)
    if (suspicious) return this.createSuspiciousSourceResult(suspicious.domain, suspicious.info)

    const blacklisted = [...this.blacklistedDomains].find(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
    )
    if (blacklisted) return this.createBlacklistedResult(hostname)

    return this.analyzeUnknownDomain(hostname, normalized)
  }

  private static findKnownDomain<T>(hostname: string, map: Map<string, T>): { domain: string; info: T } | null {
    for (const [domain, info] of map) {
      if (hostname === domain || hostname.endsWith(`.${domain}`)) {
        return { domain, info }
      }
    }
    return null
  }

  private static createReliableSourceResult(domain: string, info: ReliableDomainInfo): SourceReliability {
    const trustIndicators: string[] = []
    const riskFactors: string[] = []

    if (info.satire) {
      trustIndicators.push("Clearly labeled satire publication")
      riskFactors.push("Satirical articles are not news reports")
    } else if (info.tier === 1) {
      trustIndicators.push("Top-tier journalism", "Strong editorial standards", "Fact-checking protocols")
    } else if (info.tier === 2) {
      trustIndicators.push("Established newsroom", "Professional journalism", "Editorial oversight")
    } else {
      trustIndicators.push("Established newsroom")
    }

    if (info.bias !== "center") {
      riskFactors.push(`${info.bias.charAt(0).toUpperCase() + info.bias.slice(1)} political bias`)
    }

    const domainAge = this.domainAges.get(domain) ?? null

    return {
      domain,
      reliability_score: info.score,
      bias_rating: info.bias,
      factual_reporting: info.factual,
      notes: this.generateNotes(info),
      metadata: {
        domain_age: domainAge ?? 0,
        domain_age_known: domainAge !== null,
        ssl_certificate: true,
        social_media_presence: true,
        editorial_transparency: !info.satire && info.tier <= 2,
        correction_policy: !info.satire && info.tier <= 2,
        funding_transparency: !info.satire && info.tier <= 2,
      },
      risk_factors: riskFactors,
      trust_indicators: trustIndicators,
    }
  }

  private static createSuspiciousSourceResult(domain: string, info: SuspiciousDomainInfo): SourceReliability {
    const riskFactors = [info.reason, "Questionable editorial standards"]
    if (info.bias !== "unknown") riskFactors.push(`${info.bias} political bias`)

    return {
      domain,
      reliability_score: info.score,
      bias_rating: info.bias,
      factual_reporting: info.factual,
      notes: [info.reason, "Verify claims independently", "Consider alternative sources"],
      metadata: {
        domain_age: 0,
        domain_age_known: false,
        ssl_certificate: false,
        social_media_presence: false,
        editorial_transparency: false,
        correction_policy: false,
        funding_transparency: false,
      },
      risk_factors: riskFactors,
      trust_indicators: info.score > 40 ? ["Some legitimate content"] : [],
    }
  }

  private static createBlacklistedResult(domain: string): SourceReliability {
    return {
      domain,
      reliability_score: 0,
      bias_rating: "unknown",
      factual_reporting: "very-low",
      notes: ["Domain is on the local misinformation blocklist", "Avoid this source"],
      metadata: {
        domain_age: 0,
        domain_age_known: false,
        ssl_certificate: false,
        social_media_presence: false,
        editorial_transparency: false,
        correction_policy: false,
        funding_transparency: false,
      },
      risk_factors: ["Blocklisted domain", "Known misinformation source", "No editorial standards"],
      trust_indicators: [],
    }
  }

  private static analyzeUnknownDomain(domain: string, url: string): SourceReliability {
    const isHttps = url.toLowerCase().startsWith("https://")
    const isInstitutional = /\.(gov|edu|mil)(\.[a-z]{2})?$/i.test(domain) || /\.(gov|edu)\.[a-z]{2}$/i.test(domain)
    const hasRiskyTld = /\.(xyz|top|click|buzz|loan|work|gq|tk|ml|cf|zip|mov)$/i.test(domain)
    const hyphenCount = (domain.match(/-/g) || []).length
    const isIpAddress = /^\d{1,3}(\.\d{1,3}){3}$/.test(domain)

    let score = 45
    score += isHttps ? 8 : -8
    if (isInstitutional) score += 18
    if (hasRiskyTld) score -= 15
    if (hyphenCount >= 3) score -= 8
    if (domain.length > 40) score -= 4
    if (isIpAddress) score -= 5

    const riskFactors = ["Publisher is not in the local source list"]
    const trustIndicators: string[] = []

    if (!isHttps) riskFactors.push("No HTTPS in the supplied URL")
    if (hasRiskyTld) riskFactors.push("Domain uses a TLD often linked to low-quality sites")
    if (hyphenCount >= 3) riskFactors.push("Unusually high number of hyphens in the domain")
    if (isIpAddress) riskFactors.push("Domain is a raw IP address")

    if (isInstitutional) trustIndicators.push("Government or academic domain")
    if (isHttps) trustIndicators.push("Uses HTTPS")

    const clamped = Math.max(5, Math.min(75, Math.round(score)))

    return {
      domain,
      reliability_score: clamped,
      bias_rating: "unknown",
      factual_reporting: clamped >= 65 ? "mixed" : clamped >= 40 ? "low" : "very-low",
      notes: [
        "Unknown source: ownership and editorial standards were not checked",
        "The score uses URL signals only, not a live site inspection",
        "Verify the claim through independent sources",
      ],
      metadata: {
        domain_age: 0,
        domain_age_known: false,
        ssl_certificate: isHttps,
        social_media_presence: false,
        editorial_transparency: false,
        correction_policy: false,
        funding_transparency: false,
      },
      risk_factors: riskFactors,
      trust_indicators: trustIndicators,
    }
  }

  private static createInvalidUrlResult(): SourceReliability {
    return {
      domain: "Invalid URL",
      reliability_score: 0,
      bias_rating: "unknown",
      factual_reporting: "very-low",
      notes: ["Invalid or malformed URL", "Cannot assess reliability"],
      metadata: {
        domain_age: 0,
        domain_age_known: false,
        ssl_certificate: false,
        social_media_presence: false,
        editorial_transparency: false,
        correction_policy: false,
        funding_transparency: false,
      },
      risk_factors: ["Invalid URL format"],
      trust_indicators: [],
    }
  }

  private static generateNotes(info: ReliableDomainInfo): string[] {
    if (info.satire) {
      return [
        "Satire publication with clearly labeled fictional stories",
        "Do not treat its articles as factual news",
      ]
    }

    const notes: string[] = []

    if (info.tier === 1) {
      notes.push("Tier 1: Highest reliability and editorial standards")
      notes.push("Minimal bias, strong fact-checking protocols")
    } else if (info.tier === 2) {
      notes.push("Tier 2: High reliability with professional journalism")
      notes.push("Generally trustworthy, with some possible bias")
    } else {
      notes.push("Tier 3: Moderate reliability")
      notes.push("Cross-reference important claims")
    }

    if (info.score >= 90) notes.push("Strong source for factual information")
    else if (info.score >= 70) notes.push("Generally reliable source")
    else notes.push("Mixed reliability: verify key claims")

    return notes
  }

  static async performBulkSourceCheck(urls: string[]): Promise<SourceReliability[]> {
    return Promise.all(urls.map((url) => this.checkSourceReliability(url)))
  }

  static calculateOverallSourceCredibility(sources: SourceReliability[]): {
    average_score: number
    high_reliability_count: number
    medium_reliability_count: number
    low_reliability_count: number
    risk_assessment: "low" | "medium" | "high"
  } {
    if (sources.length === 0) {
      return {
        average_score: 0,
        high_reliability_count: 0,
        medium_reliability_count: 0,
        low_reliability_count: 0,
        risk_assessment: "high",
      }
    }

    const averageScore = sources.reduce((sum, source) => sum + source.reliability_score, 0) / sources.length
    const highReliability = sources.filter((s) => s.reliability_score >= 80).length
    const mediumReliability = sources.filter((s) => s.reliability_score >= 50 && s.reliability_score < 80).length
    const lowReliability = sources.filter((s) => s.reliability_score < 50).length

    let riskAssessment: "low" | "medium" | "high" = "medium"
    if (averageScore >= 80 && lowReliability === 0) riskAssessment = "low"
    else if (averageScore < 50 || lowReliability > sources.length / 2) riskAssessment = "high"

    return {
      average_score: Math.round(averageScore),
      high_reliability_count: highReliability,
      medium_reliability_count: mediumReliability,
      low_reliability_count: lowReliability,
      risk_assessment: riskAssessment,
    }
  }
}
