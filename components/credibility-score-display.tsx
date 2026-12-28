"use client"

import type { CredibilityScore } from "@/components/credibility-scorer"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Shield,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react"

interface CredibilityScoreDisplayProps {
  score: CredibilityScore
  explanation?: string
}

function barClass(value: number) {
  if (value >= 70) return "bg-success"
  if (value >= 40) return "bg-warning"
  return "bg-destructive"
}

function riskText(level: CredibilityScore["risk_assessment"]["level"]) {
  if (level === "low") return "Low risk"
  if (level === "medium") return "Medium risk"
  if (level === "high") return "High risk"
  return "Critical risk"
}

function riskChipClass(level: CredibilityScore["risk_assessment"]["level"]) {
  if (level === "low") return "border-success/30 bg-success/10 text-success"
  if (level === "medium") return "border-warning/30 bg-warning/10 text-warning"
  return "border-destructive/30 bg-destructive/10 text-destructive"
}

function RiskIcon({ level }: { level: CredibilityScore["risk_assessment"]["level"] }) {
  if (level === "low") return <CheckCircle2 className="h-4 w-4 text-success" />
  if (level === "medium") return <Info className="h-4 w-4 text-warning" />
  if (level === "high") return <AlertTriangle className="h-4 w-4 text-destructive" />
  return <AlertCircle className="h-4 w-4 text-destructive" />
}

export function CredibilityScoreDisplay({ score, explanation }: CredibilityScoreDisplayProps) {
  const breakdown = [
    {
      label: "Content analysis",
      detail: "Tone, clickbait and suspicious patterns",
      value: score.breakdown.content_analysis_score,
      weight: score.breakdown.weighted_scores.content_weight,
    },
    {
      label: "Fact verification",
      detail: "Matches against the local reference set",
      value: score.breakdown.fact_verification_score,
      weight: score.breakdown.weighted_scores.fact_weight,
    },
    {
      label: "Source reliability",
      detail: "Domain reputation and URL signals",
      value: score.breakdown.source_reliability_score,
      weight: score.breakdown.weighted_scores.source_weight,
    },
  ]

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-lg">Score breakdown</CardTitle>
            <CardDescription>Each part is scored 0–100, then combined with its weight.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {breakdown.map((item) => (
              <div key={item.label}>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">
                      {item.label}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {Math.round(item.weight * 100)}% weight
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
                  </div>
                  <span className="text-lg font-semibold tabular-nums">{item.value}/100</span>
                </div>
                <Progress
                  value={item.value}
                  className="mt-3 h-2 bg-foreground/10"
                  indicatorClassName={barClass(item.value)}
                  aria-label={`${item.label} score`}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <RiskIcon level={score.risk_assessment.level} />
                Risk and next steps
              </CardTitle>
              <Badge
                variant="outline"
                className={`rounded-full px-2.5 py-1 font-medium ${riskChipClass(score.risk_assessment.level)}`}
              >
                {riskText(score.risk_assessment.level)}
              </Badge>
            </div>
            <CardDescription>What raised concern and what to do about it.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <h4 className="text-sm font-semibold">Risk factors</h4>
              {score.risk_assessment.factors.length > 0 ? (
                <ul className="mt-2.5 space-y-2">
                  {score.risk_assessment.factors.map((factor, index) => (
                    <li key={index} className="flex items-start gap-2.5 text-sm leading-6">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <span>{factor}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2.5 flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  No extra risk factors found.
                </p>
              )}
            </div>

            <div className="border-t border-border pt-4">
              <h4 className="text-sm font-semibold">Recommended next steps</h4>
              <ul className="mt-2.5 space-y-2">
                {score.risk_assessment.recommendations.map((recommendation, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-sm leading-6">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>{recommendation}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {(score.detailed_analysis.credibility_indicators.length > 0 ||
        score.detailed_analysis.warning_signs.length > 0) && (
        <div className="grid gap-5 md:grid-cols-2">
          {score.detailed_analysis.credibility_indicators.length > 0 && (
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-success">
                  <TrendingUp className="h-4 w-4" />
                  Credibility signals
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2.5">
                  {score.detailed_analysis.credibility_indicators.map((indicator, index) => (
                    <li key={index} className="flex items-start gap-2.5 text-sm leading-6">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span>{indicator}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {score.detailed_analysis.warning_signs.length > 0 && (
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-destructive">
                  <TrendingDown className="h-4 w-4" />
                  Warning signs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2.5">
                  {score.detailed_analysis.warning_signs.map((warning, index) => (
                    <li key={index} className="flex items-start gap-2.5 text-sm leading-6">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      <span>{warning}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield className="h-4 w-4 text-muted-foreground" />
            How this score was built
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <h4 className="text-sm font-semibold">Claim checks</h4>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                {score.detailed_analysis.fact_check_summary}
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Sources</h4>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                {score.detailed_analysis.source_assessment}
              </p>
            </div>
          </div>

          {score.detailed_analysis.content_flags.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold">Content flags</h4>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {score.detailed_analysis.content_flags.map((flag, index) => (
                  <Badge key={index} variant="outline" className="rounded-lg px-2.5 py-1 font-normal">
                    {flag}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {explanation && (
            <p className="border-t border-border pt-4 text-sm leading-6 text-muted-foreground">{explanation}</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
