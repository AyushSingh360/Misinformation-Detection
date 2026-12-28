export interface FactCheckResult {
  claim: string
  status: "verified" | "disputed" | "unverified" | "false"
  sources: string[]
  confidence: number
  evidence: string[]
  contradictions: string[]
  review_url?: string
  review_publisher?: string
}

interface KnowledgeBaseEntry {
  fact: string
  sources: string[]
  last_updated: string
  confidence: number
  mustMatch: RegExp[]
  exclude?: RegExp
}

interface MisinformationPattern {
  pattern: RegExp
  contradiction: string
  sources: string[]
}

interface DisputedPattern {
  pattern: RegExp
  explanation: string
  sources: string[]
}

interface ExternalFactCheckMatch {
  status: "verified" | "disputed" | "false"
  rating: string
  publisher: string
  review_url?: string
  title?: string
}

/**
 * Deterministic claim checks against a small, local reference set.
 * Claims that are not covered are marked unverified. No live fact-check
 * service is called, so coverage is intentionally limited.
 *
 * If the GOOGLE_FACT_CHECK_API_KEY environment variable is set, claims that
 * the local rules do not resolve are also sent to the Google Fact Check Tools
 * API. Network errors and invalid responses fall back to "unverified".
 */
export class FactVerifier {
  private static knowledgeBase: KnowledgeBaseEntry[] = [
    {
      fact: "COVID-19 vaccines are safe and effective",
      sources: ["cdc.gov", "who.int", "nature.com"],
      last_updated: "2024-01-15",
      confidence: 0.98,
      mustMatch: [/\b(covid|coronavirus|vaccines?|vaccination)\b/i, /\b(safe|effective|efficacy|protects?|works?)\b/i],
      exclude:
        /\b(autism|dangerous|harmful|poison|deadly|microchip|magnet|myocarditis|heart inflammation)\b/i,
    },
    {
      fact: "Vaccines do not cause autism",
      sources: ["cdc.gov", "who.int", "nature.com"],
      last_updated: "2024-01-15",
      confidence: 0.97,
      mustMatch: [
        /\b(autism|autistic)\b/i,
        /\b(no link|not linked|do not cause|does not cause|don't cause|doesn't cause|not cause)\b/i,
      ],
      exclude: /\b(vaccines? (cause|causes|lead to|leads to))\b/i,
    },
    {
      fact: "Climate change is caused by human activities",
      sources: ["nasa.gov", "nature.com", "science.org"],
      last_updated: "2024-01-10",
      confidence: 0.97,
      mustMatch: [
        /\b(climate change|global warming)\b/i,
        /\b(human|humanity|people|emissions|fossil fuels?|greenhouse gases?)\b/i,
      ],
      exclude: /\b(hoax|fake|scam|not real|natural cycle|sun only)\b/i,
    },
    {
      fact: "The Earth is approximately 4.5 billion years old",
      sources: ["nasa.gov", "science.org"],
      last_updated: "2023-12-01",
      confidence: 0.99,
      mustMatch: [/\bearth\b/i, /\b(4\.5|4\.54|4\.6)\s?billion\b|\bage of the earth\b/i],
      exclude: /\b(flat|hollow|6,?000|young earth)\b/i,
    },
    {
      fact: "5G networks do not cause health problems",
      sources: ["who.int", "cdc.gov"],
      last_updated: "2024-01-05",
      confidence: 0.95,
      mustMatch: [
        /\b5g\b/i,
        /\b(no evidence|do not|does not|don't|doesn't|not linked|no link|safe)\b/i,
      ],
      exclude: /\b(cancer|tumou?r|harm|illness|disease|dangerous)\b/i,
    },
  ]

  private static misinformationPatterns: MisinformationPattern[] = [
    {
      pattern: /\b5g\b[\s\S]{0,80}\b(causes?|causing|leads? to|linked to|spreads?)\b[\s\S]{0,50}\b(cancer|health problems?|harm|illness|disease|virus|dangerous)\b/i,
      contradiction: "No scientific evidence supports a link between 5G networks and health problems.",
      sources: ["who.int", "cdc.gov"],
    },
    {
      pattern: /\bvaccines?\b[\s\S]{0,40}\b(causes?|causing|leads? to)\b[\s\S]{0,30}\bautism\b/i,
      contradiction: "Multiple large studies have found no link between vaccines and autism.",
      sources: ["cdc.gov", "who.int", "nature.com"],
    },
    {
      pattern: /\bclimate change\b[\s\S]{0,40}\b(is a )?(hoax|fake|scam|fabricated)\b/i,
      contradiction: "Scientific consensus, supported by NASA and major science bodies, confirms human-caused climate change.",
      sources: ["nasa.gov", "science.org"],
    },
    {
      pattern: /\b(earth is flat|flat earth|flat-earth)\b/i,
      contradiction: "Direct measurements and space imagery confirm that the Earth is an oblate spheroid.",
      sources: ["nasa.gov", "science.org"],
    },
    {
      pattern: /\bmoon landings?\b[\s\S]{0,40}\b(fake|hoax|staged|filmed on a set)\b/i,
      contradiction: "Independent tracking, samples and missions confirm the crewed Moon landings.",
      sources: ["nasa.gov", "nature.com"],
    },
  ]

  private static disputedPatterns: DisputedPattern[] = [
    {
      pattern:
        /\b(covid|covid-19|coronavirus|sars-cov-2)\b[\s\S]{0,60}\b(lab|laboratory|wuhan)\b[\s\S]{0,40}\b(leak|leaked|leaks|escape|escaped|made|created|engineered|origin)\b/i,
      explanation:
        "The origin of COVID-19 is still debated. Health agencies have not reached a final conclusion.",
      sources: ["who.int", "nature.com"],
    },
    {
      pattern:
        /\b(face )?masks?\b[\s\S]{0,40}\b(prevent|prevents|stop|stops|reduce|reduces|block|blocks|protect|protects)\b[\s\S]{0,30}\b(covid|coronavirus|infection|transmission|virus)\b/i,
      explanation:
        "Studies show masks can reduce transmission, but the size of the effect and the role of mandates are still debated.",
      sources: ["cdc.gov", "nature.com"],
    },
    {
      pattern:
        /\b(covid|coronavirus|mrna)\b[\s\S]{0,30}\bvaccines?\b[\s\S]{0,40}\b(myocarditis|heart inflammation|pericarditis)\b/i,
      explanation:
        "Health agencies report a rare risk of myocarditis after mRNA vaccination, mainly in young men. The benefit still outweighs the risk.",
      sources: ["cdc.gov", "who.int"],
    },
  ]

  private static readonly EXTERNAL_LOOKUP_LIMIT = 5

  static async verifyClaims(text: string): Promise<FactCheckResult[]> {
    const claims = this.extractClaims(text)
    let externalLookups = 0

    return Promise.all(
      claims.map(async (claim) => {
        const local = this.verifyIndividualClaim(claim)
        if (local.status !== "unverified" || !this.isExternalFactCheckEnabled()) return local
        if (externalLookups >= this.EXTERNAL_LOOKUP_LIMIT) return local
        externalLookups += 1

        const external = await this.queryExternalFactCheck(claim)
        return external ?? local
      }),
    )
  }

  private static verifyIndividualClaim(claim: string): FactCheckResult {
    const myth = this.findMisinformation(claim)
    if (myth) {
      return {
        claim,
        status: "false",
        sources: myth.sources,
        confidence: 0.95,
        evidence: [],
        contradictions: [myth.contradiction],
      }
    }

    const knowledgeMatch = this.checkAgainstKnowledgeBase(claim)
    if (knowledgeMatch) {
      return {
        claim,
        status: "verified",
        sources: knowledgeMatch.sources,
        confidence: knowledgeMatch.confidence,
        evidence: [
          "Matches an entry in the local reference set",
          `Supported by ${knowledgeMatch.sources.length} authoritative sources`,
          `Reference last updated: ${knowledgeMatch.last_updated}`,
        ],
        contradictions: [],
      }
    }

    const disputed = this.findDisputedClaim(claim)
    if (disputed) {
      return {
        claim,
        status: "disputed",
        sources: disputed.sources,
        confidence: 0.75,
        evidence: [disputed.explanation],
        contradictions: [],
      }
    }

    return {
      claim,
      status: "unverified",
      sources: [],
      confidence: 0.2,
      evidence: [],
      contradictions: [],
    }
  }

  private static findMisinformation(claim: string): MisinformationPattern | null {
    for (const clause of this.splitClauses(claim)) {
      if (this.isNegatedClause(clause)) continue
      const myth = this.misinformationPatterns.find((entry) => entry.pattern.test(clause))
      if (myth) return myth
    }

    return null
  }

  private static findDisputedClaim(claim: string): DisputedPattern | null {
    for (const clause of this.splitClauses(claim)) {
      if (this.isNegatedClause(clause)) continue
      const disputed = this.disputedPatterns.find((entry) => entry.pattern.test(clause))
      if (disputed) return disputed
    }

    return null
  }

  private static splitClauses(claim: string): string[] {
    return claim
      .split(/,\s*(?:but|however|although|though|while|yet)\b/i)
      .map((clause) => clause.trim())
      .filter(Boolean)
  }

  private static isNegatedClause(clause: string): boolean {
    return /\b(do not|does not|don't|doesn't|did not|not|no|never|without)\b/i.test(clause)
  }

  private static isExternalFactCheckEnabled(): boolean {
    return Boolean(process.env.GOOGLE_FACT_CHECK_API_KEY?.trim())
  }

  private static async queryExternalFactCheck(claim: string): Promise<FactCheckResult | null> {
    const apiKey = process.env.GOOGLE_FACT_CHECK_API_KEY?.trim()
    if (!apiKey) return null

    const language = process.env.GOOGLE_FACT_CHECK_LANGUAGE?.trim() || "en"
    const url = new URL("https://factchecktools.googleapis.com/v1alpha1/claims:search")
    url.searchParams.set("query", claim.slice(0, 300))
    url.searchParams.set("languageCode", language)
    url.searchParams.set("pageSize", "3")
    url.searchParams.set("key", apiKey)

    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
      if (!response.ok) return null

      const data = (await response.json()) as {
        claims?: Array<{
          claimReview?: Array<{
            publisher?: { name?: string; site?: string }
            url?: string
            title?: string
            textualRating?: string
          }>
        }>
      }

      const review = data.claims
        ?.flatMap((entry) => entry.claimReview ?? [])
        .find((entry) => entry.textualRating || entry.title)
      if (!review) return null

      const rating = (review.textualRating || "Unrated").trim()
      const publisher = review.publisher?.name?.trim() || review.publisher?.site?.trim() || "Fact-check publisher"
      const status = this.mapExternalRating(rating)
      const reviewUrl = this.safeExternalUrl(review.url)

      const evidence = [`Published fact check: "${rating}" by ${publisher}`]
      if (review.title) evidence.push(`Review title: ${review.title}`)
      const contradictions =
        status === "false"
          ? [review.title || `Fact check by ${publisher} rated this claim "${rating}"`]
          : []

      const sources = new Set<string>()
      if (review.publisher?.site) {
        sources.add(review.publisher.site.replace(/^https?:\/\//i, "").replace(/\/.*$/, ""))
      }
      if (reviewUrl) {
        try {
          sources.add(new URL(reviewUrl).hostname.replace(/^www\./i, ""))
        } catch {
          // Ignore malformed review URLs; the review link is optional.
        }
      }

      return {
        claim,
        status,
        sources: [...sources],
        confidence: status === "disputed" ? 0.6 : 0.8,
        evidence,
        contradictions,
        review_url: reviewUrl,
        review_publisher: publisher,
      }
    } catch {
      // A network failure or timeout must not fail the whole analysis.
      return null
    }
  }

  private static mapExternalRating(rawRating: string): ExternalFactCheckMatch["status"] {
    const rating = rawRating.toLowerCase()

    if (
      /\b(partly|half|mostly true|mixed|mixture|misleading|disputed|questionable|unproven|needs context|inconclusive|unclear|out of context)\b/.test(
        rating,
      )
    ) {
      return "disputed"
    }
    if (/\b(false|fake|fabricated|hoax|incorrect|untrue|wrong|pants on fire|baseless|mistaken)\b/.test(rating)) {
      return "false"
    }
    if (/\b(true|correct|accurate|verified|supported|mostly accurate)\b/.test(rating)) {
      return "verified"
    }
    return "disputed"
  }

  private static safeExternalUrl(value?: string): string | undefined {
    if (!value) return undefined
    try {
      const parsed = new URL(value)
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined
      return parsed.toString()
    } catch {
      return undefined
    }
  }

  private static extractClaims(text: string): string[] {
    const sentences = text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 15)

    return sentences
      .filter((sentence) => {
        const hasNumbers = /\d+/.test(sentence)
        const hasFactualWords =
          /\b(study|research|report|according|data|statistics|scientists|experts|proven|evidence|shows|indicates|confirms|reveals|found)\b/i.test(
            sentence,
          )
        const hasActionClaim =
          /\b(causes?|caused|prevents?|increases?|decreases?|leads? to|linked to|cures?|treats?|reduces?|reduces|blocks?)\b/i.test(
            sentence,
          )
        const hasDefinitiveStatement =
          /\b(is|are|was|were)\s+(approximately\s+)?(flat|round|fake|real|safe|effective|dangerous|harmful|caused by|curable|linked to|a hoax|a scam|a myth)\b/i.test(
            sentence,
          ) || /\b(do not|does not|don't|doesn't)\s+(cause|work|prevent)\b/i.test(sentence)
        const hasPercentages = /%|\bpercent\b/i.test(sentence)

        return hasNumbers || hasFactualWords || hasActionClaim || hasDefinitiveStatement || hasPercentages
      })
      .slice(0, 8)
  }

  private static checkAgainstKnowledgeBase(claim: string): KnowledgeBaseEntry | null {
    return (
      this.knowledgeBase.find((entry) => {
        if (entry.exclude?.test(claim)) return false
        return entry.mustMatch.every((pattern) => pattern.test(claim))
      }) || null
    )
  }

  static async performRealTimeFactCheck(text: string): Promise<{
    overall_credibility: number
    verified_claims: number
    disputed_claims: number
    unverified_claims: number
    false_claims: number
    detailed_results: FactCheckResult[]
  }> {
    const results = await this.verifyClaims(text)

    const verified = results.filter((r) => r.status === "verified").length
    const disputed = results.filter((r) => r.status === "disputed").length
    const unverified = results.filter((r) => r.status === "unverified").length
    const falseClaims = results.filter((r) => r.status === "false").length

    const totalClaims = results.length
    const credibilityScore =
      totalClaims > 0 ? (verified * 100 + disputed * 50 + unverified * 20 + falseClaims * 0) / totalClaims : 50

    return {
      overall_credibility: Math.round(credibilityScore),
      verified_claims: verified,
      disputed_claims: disputed,
      unverified_claims: unverified,
      false_claims: falseClaims,
      detailed_results: results,
    }
  }
}
