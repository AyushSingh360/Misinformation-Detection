"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Link2,
  Loader2,
  RotateCcw,
  Search,
  Shield,
} from "lucide-react"

import type { CredibilityScore } from "@/components/credibility-scorer"
import type { ContentAnalysisResult } from "@/components/content-analyzer"
import type { FactCheckResult } from "@/components/fact-verifier"
import type { SourceReliability } from "@/components/source-checker"
import { SourceChecker } from "@/components/source-checker"
import { CredibilityScoreDisplay } from "@/components/credibility-score-display"
import { FactCheckDisplay } from "@/components/fact-check-display"
import { SourceReliabilityDisplay } from "@/components/source-reliability-display"
import { ThemeToggle } from "@/components/theme-toggle"

interface FactCheckSummary {
  overall_credibility: number
  verified_claims: number
  disputed_claims: number
  unverified_claims: number
  false_claims: number
  detailed_results: FactCheckResult[]
}

interface SourceAssessment {
  average_score: number
  high_reliability_count: number
  medium_reliability_count: number
  low_reliability_count: number
  risk_assessment: "low" | "medium" | "high"
}

interface AnalysisResults {
  credibilityScore: CredibilityScore & { explanation: string }
  factCheckResults: FactCheckSummary
  sourceReliabilities: SourceReliability[]
  sourceAssessment: SourceAssessment
  contentAnalysis: ContentAnalysisResult
  urls: string[]
}

const MAX_CHARS = 50000

const SAMPLE_TEXT =
  "According to a 2024 CDC report, COVID-19 vaccines are safe and effective. A viral post claims that 5G networks cause cancer, but health agencies say there is no evidence for this. The post ends with a link to naturalnews.com and asks readers to share it before it is deleted."

const SAMPLE_URLS = "https://www.reuters.com/\nhttps://naturalnews.com/"

function scoreTextClass(score: number) {
  if (score >= 70) return "text-success"
  if (score >= 40) return "text-warning"
  return "text-destructive"
}

function scoreBarClass(score: number) {
  if (score >= 70) return "bg-success"
  if (score >= 40) return "bg-warning"
  return "bg-destructive"
}

function classificationChip(classification: CredibilityScore["classification"]) {
  if (classification === "Reliable") return "border-success/30 bg-success/10 text-success"
  if (classification === "Suspicious") return "border-warning/30 bg-warning/10 text-warning"
  return "border-destructive/30 bg-destructive/10 text-destructive"
}

function riskChip(level: CredibilityScore["risk_assessment"]["level"]) {
  if (level === "low") return "border-success/30 bg-success/10 text-success"
  if (level === "medium") return "border-warning/30 bg-warning/10 text-warning"
  return "border-destructive/30 bg-destructive/10 text-destructive"
}

function riskText(level: string) {
  if (level === "low") return "Low risk"
  if (level === "medium") return "Medium risk"
  if (level === "high") return "High risk"
  return "Critical risk"
}

export default function FakeNewsDetector() {
  const [inputText, setInputText] = useState("")
  const [inputUrls, setInputUrls] = useState("")
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [results, setResults] = useState<AnalysisResults | null>(null)
  const [activeTab, setActiveTab] = useState("overview")
  const [error, setError] = useState<string | null>(null)
  const resultsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!results) return
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    resultsRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    })
  }, [results])

  const performComprehensiveAnalysis = async () => {
    const text = inputText.trim()
    if (!text) {
      setError("Paste a story, post or claim before you run the check.")
      return
    }

    if (text.length > MAX_CHARS) {
      setError(`Shorten the text to ${MAX_CHARS.toLocaleString()} characters or fewer.`)
      return
    }

    const urlLines = inputUrls
      .split(/\r?\n/)
      .map((url) => url.trim())
      .filter(Boolean)

    const invalidLines = urlLines.filter((url) => !SourceChecker.normalizeUrl(url))
    if (invalidLines.length > 0) {
      setError("Some source links are not valid. Use a full web address, such as https://example.com/article.")
      return
    }

    const manualUrls = urlLines
      .map((url) => SourceChecker.normalizeUrl(url))
      .filter((url): url is string => Boolean(url))

    setIsAnalyzing(true)
    setError(null)
    setResults(null)

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, urls: manualUrls }),
      })

      const data = await response.json().catch(() => null)

      if (!response.ok || !data?.success) {
        throw new Error(data?.message || data?.error || "The analysis request failed. Try again.")
      }

      const analysis = data.analysis
      const sourceAnalysis = data.source_analysis

      setResults({
        credibilityScore: {
          overall_score: analysis.credibility_score,
          classification: analysis.classification,
          confidence_level: analysis.confidence_level / 100,
          breakdown: analysis.breakdown,
          risk_assessment: analysis.risk_assessment,
          detailed_analysis: analysis.detailed_analysis,
          explanation: analysis.explanation,
        },
        factCheckResults: data.fact_check,
        sourceReliabilities: sourceAnalysis.detailed_sources,
        sourceAssessment: sourceAnalysis.overall_assessment,
        contentAnalysis: data.content_analysis,
        urls: sourceAnalysis.urls,
      })

      setActiveTab("overview")
    } catch (caughtError) {
      console.error("Analysis failed:", caughtError)
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "The analysis failed. Check your connection and try again.",
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  const loadSample = () => {
    setInputText(SAMPLE_TEXT)
    setInputUrls(SAMPLE_URLS)
    setError(null)
  }

  const resetForm = () => {
    setInputText("")
    setInputUrls("")
    setResults(null)
    setError(null)
    setActiveTab("overview")
  }

  const scrollToChecker = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    document.getElementById("check")?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    })
  }

  const totalClaims = results?.factCheckResults.detailed_results.length ?? 0

  return (
    <div className="page-ground min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="#top" className="flex items-center gap-3" aria-label="TruthGuard home">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Shield className="h-[18px] w-[18px]" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-[17px] font-semibold tracking-tight">TruthGuard</span>
              <span className="mt-1 hidden text-xs font-medium text-muted-foreground sm:block">
                Verification desk
              </span>
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-sm md:flex" aria-label="Primary">
            <a href="#check" className="text-muted-foreground transition-colors hover:text-foreground">
              Check a story
            </a>
            <a href="#method" className="text-muted-foreground transition-colors hover:text-foreground">
              How it works
            </a>
            <a
              href="/api/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              API
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </nav>

          <ThemeToggle />
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-5 sm:px-8">
        <section className="grid gap-8 pb-6 pt-7 lg:grid-cols-[1.12fr_0.88fr] lg:items-end lg:pt-9">
          <div>
            <h1 className="max-w-2xl text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.04em] sm:text-5xl">
              Check a story
              <span className="block text-muted-foreground">before you share it.</span>
            </h1>
            <p className="mt-4 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-[17px]">
              Paste an article, a social post or a single claim. TruthGuard reviews the language, matches
              checkable claims against a local reference set, and looks at any links you include.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                No sign-up
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Text is not saved
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                API access included
              </span>
            </div>
          </div>

          <div id="method" className="scroll-mt-24 rounded-2xl border border-border bg-card/75 p-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold tracking-tight">Three checks, one score</h2>
              <Badge variant="outline" className="rounded-full font-medium">
                0–100
              </Badge>
            </div>
            <dl className="mt-4 space-y-3">
              <div className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-sm font-medium">Language and tone</dt>
                    <span className="text-xs text-muted-foreground">30%</span>
                  </div>
                  <dd className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    Clickbait, tone and pressure tactics.
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                  <Search className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-sm font-medium">Claim checks</dt>
                    <span className="text-xs text-muted-foreground">45%</span>
                  </div>
                  <dd className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    Checkable claims matched to a local set.
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                  <Globe className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-sm font-medium">Source signals</dt>
                    <span className="text-xs text-muted-foreground">25%</span>
                  </div>
                  <dd className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    Known domains and URL signals.
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </section>

        <section id="check" className="scroll-mt-24" aria-labelledby="checker-title">
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-[0_1px_0_0_rgba(20,25,40,0.03),0_28px_70px_-45px_rgba(20,25,40,0.35)]">
            <div className="grid lg:grid-cols-[1fr_19rem]">
              <form
                className="p-6 sm:p-7"
                onSubmit={(event) => {
                  event.preventDefault()
                  void performComprehensiveAnalysis()
                }}
              >
                <div>
                  <h2 id="checker-title" className="text-xl font-semibold tracking-tight sm:text-2xl">
                    What do you want to check?
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Add the full post or article when you can. More context gives the claim checks more to work
                    with.
                  </p>
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between gap-4">
                    <label htmlFor="content" className="text-sm font-medium">
                      Story, post or claim
                    </label>
                    <span
                      className={`text-xs tabular-nums ${
                        inputText.length > MAX_CHARS ? "text-destructive" : "text-muted-foreground"
                      }`}
                    >
                      {inputText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                    </span>
                  </div>
                  <Textarea
                    id="content"
                    placeholder="Paste the news article, social post or claim you want to check..."
                    value={inputText}
                    onChange={(event) => setInputText(event.target.value)}
                    maxLength={MAX_CHARS}
                    aria-invalid={Boolean(error && !inputText.trim())}
                    aria-describedby="content-help"
                    className="min-h-[148px] resize-y rounded-xl bg-background/70 p-4 text-[15px] leading-6 shadow-none [field-sizing:fixed] dark:bg-background/40 md:text-[15px]"
                  />
                  <p id="content-help" className="mt-2 text-xs leading-5 text-muted-foreground">
                    Include the whole passage if possible. Short social posts work too.
                  </p>
                </div>

                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between gap-4">
                    <label htmlFor="source-urls" className="flex items-center gap-2 text-sm font-medium">
                      Source links
                      <span className="font-normal text-muted-foreground">(optional)</span>
                    </label>
                    <Link2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <Textarea
                    id="source-urls"
                    rows={2}
                    placeholder={"https://example.com/article\nhttps://another-source.org/report"}
                    value={inputUrls}
                    onChange={(event) => setInputUrls(event.target.value)}
                    aria-describedby="urls-help"
                    className="min-h-[60px] resize-y rounded-xl bg-background/70 p-3 font-mono text-sm leading-6 shadow-none [field-sizing:fixed] dark:bg-background/40"
                  />
                  <p id="urls-help" className="mt-2 text-xs leading-5 text-muted-foreground">
                    One link per line. Links in the main text are found automatically.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-5 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm leading-6 text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{error}</p>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button
                    id="check-button"
                    type="submit"
                    size="lg"
                    disabled={!inputText.trim() || isAnalyzing}
                    className="h-12 rounded-xl px-6 text-[15px] font-semibold"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Checking the content...
                      </>
                    ) : (
                      <>
                        Check credibility
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                  <Button
                    id="load-sample"
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={loadSample}
                    disabled={isAnalyzing}
                    className="h-12 rounded-xl px-5"
                  >
                    Load sample
                  </Button>
                  {(inputText || inputUrls) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="lg"
                      onClick={resetForm}
                      disabled={isAnalyzing}
                      className="h-12 rounded-xl px-4 text-muted-foreground"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Clear
                    </Button>
                  )}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Up to {MAX_CHARS.toLocaleString()} characters. Analysis runs for this request only.
                </p>
              </form>

              <aside className="border-t border-border bg-muted/35 p-6 sm:p-7 lg:border-l lg:border-t-0">
                <h3 className="text-sm font-semibold">What you get</h3>
                <ul className="mt-4 space-y-4">
                  <li className="flex gap-3">
                    <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm leading-6 text-muted-foreground">
                      A credibility score from 0 to 100 with a plain label
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <Search className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm leading-6 text-muted-foreground">
                      Claim-by-claim results and linked reference sources
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm leading-6 text-muted-foreground">
                      Reliability signals for links in the text or list
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm leading-6 text-muted-foreground">
                      Practical next steps based on the result
                    </span>
                  </li>
                </ul>

                <div className="mt-6 rounded-xl border border-border bg-card/75 p-4">
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="text-xs leading-5 text-muted-foreground">
                      Claim checks use a small local reference set. Claims it does not cover are marked
                      unverified, not guessed.
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {isAnalyzing && (
          <div className="mt-6 flex items-center justify-center gap-3 rounded-2xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Reading the content, checking claims and reviewing sources...
          </div>
        )}

        {results && (
          <div ref={resultsRef} id="report" className="scroll-mt-16 pt-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Analysis report</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Here is what we found</h2>
              </div>
              <Button variant="outline" onClick={scrollToChecker} className="rounded-xl">
                Edit text
              </Button>
            </div>

            <Card className="gap-0 overflow-hidden border-border bg-card py-0 shadow-[0_24px_60px_-45px_rgba(20,25,40,0.4)]">
              <div className="grid md:grid-cols-[15.5rem_1fr]">
                <div className="flex flex-col justify-between border-b border-border bg-muted/35 p-6 md:border-b-0 md:border-r sm:p-7">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Credibility score</p>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span
                        className={`text-6xl font-semibold leading-none tracking-[-0.05em] ${scoreTextClass(
                          results.credibilityScore.overall_score,
                        )}`}
                      >
                        {results.credibilityScore.overall_score}
                      </span>
                      <span className="text-lg font-medium text-muted-foreground">/100</span>
                    </div>
                  </div>
                  <div className="mt-7">
                    <Progress
                      value={results.credibilityScore.overall_score}
                      className="h-2.5 bg-foreground/10"
                      indicatorClassName={scoreBarClass(results.credibilityScore.overall_score)}
                      aria-label="Credibility score out of 100"
                    />
                    <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                      <span>Fake</span>
                      <span>Suspicious</span>
                      <span>Reliable</span>
                    </div>
                  </div>
                </div>

                <div className="p-6 sm:p-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium ${classificationChip(
                        results.credibilityScore.classification,
                      )}`}
                    >
                      {results.credibilityScore.classification === "Reliable" ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <AlertCircle className="h-4 w-4" />
                      )}
                      {results.credibilityScore.classification}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${riskChip(
                        results.credibilityScore.risk_assessment.level,
                      )}`}
                    >
                      {riskText(results.credibilityScore.risk_assessment.level)}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-3 py-1 text-sm font-medium text-muted-foreground">
                      {Math.round(results.credibilityScore.confidence_level * 100)}% confidence
                    </span>
                  </div>

                  <p className="mt-4 max-w-3xl text-[15px] leading-7 text-muted-foreground">
                    {results.credibilityScore.explanation}
                  </p>

                  <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-border pt-5">
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground sm:text-sm">Claims checked</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums">{totalClaims}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground sm:text-sm">Verified claims</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums text-success">
                        {results.factCheckResults.verified_claims}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground sm:text-sm">Sources analyzed</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums">
                        {results.sourceReliabilities.length}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </Card>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6 gap-4">
              <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-border bg-muted/55 p-1 sm:grid-cols-4">
                <TabsTrigger value="overview" className="h-10 rounded-lg px-3">
                  Overview
                </TabsTrigger>
                <TabsTrigger value="facts" className="h-10 rounded-lg px-3">
                  Claims
                  <span className="rounded-full bg-foreground/8 px-1.5 text-xs tabular-nums">{totalClaims}</span>
                </TabsTrigger>
                <TabsTrigger value="sources" className="h-10 rounded-lg px-3">
                  Sources
                  <span className="rounded-full bg-foreground/8 px-1.5 text-xs tabular-nums">
                    {results.sourceReliabilities.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="details" className="h-10 rounded-lg px-3">
                  Details
                </TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <CredibilityScoreDisplay score={results.credibilityScore} />
              </TabsContent>

              <TabsContent value="facts">
                <FactCheckDisplay
                  results={results.factCheckResults.detailed_results}
                  overallCredibility={results.factCheckResults.overall_credibility}
                />
              </TabsContent>

              <TabsContent value="sources">
                {results.sourceReliabilities.length > 0 ? (
                  <SourceReliabilityDisplay
                    sources={results.sourceReliabilities}
                    overallAssessment={results.sourceAssessment}
                  />
                ) : (
                  <Card className="border-border bg-card">
                    <CardContent className="flex flex-col items-center px-6 py-12 text-center">
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-muted text-muted-foreground">
                        <Globe className="h-5 w-5" />
                      </span>
                      <h3 className="mt-4 text-lg font-semibold">No source links found</h3>
                      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                        Add one or more links to the source field, or include them in the text, to see domain
                        reliability notes.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="details">
                <div className="grid gap-5">
                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        Content analysis
                      </CardTitle>
                      <CardDescription>Language signals found in the submitted text.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="rounded-xl border border-border bg-muted/30 p-4">
                          <p className="text-xs font-medium text-muted-foreground">Tone</p>
                          <p className="mt-1.5 text-base font-semibold capitalize">
                            {results.contentAnalysis.tone}
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-muted/30 p-4">
                          <p className="text-xs font-medium text-muted-foreground">Clickbait score</p>
                          <p className="mt-1.5 text-base font-semibold tabular-nums">
                            {results.contentAnalysis.clickbait_score}%
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-muted/30 p-4">
                          <p className="text-xs font-medium text-muted-foreground">Entities found</p>
                          <p className="mt-1.5 text-base font-semibold tabular-nums">
                            {results.contentAnalysis.entities.length}
                          </p>
                        </div>
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold">Suspicious patterns</h4>
                        {results.contentAnalysis.suspicious_patterns.length > 0 ? (
                          <ul className="mt-3 space-y-2">
                            {results.contentAnalysis.suspicious_patterns.map((pattern, index) => (
                              <li key={index} className="flex items-start gap-2.5 text-sm leading-6">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                                <span>{pattern}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                            <CheckCircle2 className="h-4 w-4 text-success" />
                            None detected in the submitted text.
                          </p>
                        )}
                      </div>

                      {results.contentAnalysis.entities.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold">Key entities</h4>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {results.contentAnalysis.entities.map((entity, index) => (
                              <Badge key={index} variant="outline" className="rounded-lg px-2.5 py-1 font-normal">
                                {entity.text}
                                <span className="text-muted-foreground"> · {entity.type}</span>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {results.urls.length > 0 && (
                    <Card className="border-border bg-card">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <Link2 className="h-4 w-4 text-muted-foreground" />
                          Links analyzed
                        </CardTitle>
                        <CardDescription>
                          {results.urls.length} link{results.urls.length === 1 ? "" : "s"} found in the text or
                          source list.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {results.urls.map((url, index) => (
                            <div
                              key={`${url}-${index}`}
                              className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/25 px-3 py-2.5 text-sm"
                            >
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate text-primary hover:underline"
                              >
                                {url}
                              </a>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>

      <footer className="mt-16 border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="max-w-2xl leading-6">
            TruthGuard gives a first-pass signal. It does not replace primary sources or professional
            fact-checkers.
          </p>
          <a
            href="/api/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground hover:text-primary"
          >
            Read the API docs
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </footer>
    </div>
  )
}
