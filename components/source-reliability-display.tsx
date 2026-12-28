"use client"

import type { SourceReliability } from "@/components/source-checker"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Lock,
  Shield,
  Users,
} from "lucide-react"

interface SourceReliabilityDisplayProps {
  sources: SourceReliability[]
  overallAssessment: {
    average_score: number
    high_reliability_count: number
    medium_reliability_count: number
    low_reliability_count: number
    risk_assessment: "low" | "medium" | "high"
  }
}

function scoreBarClass(score: number) {
  if (score >= 80) return "bg-success"
  if (score >= 60) return "bg-warning"
  if (score >= 40) return "bg-warning"
  return "bg-destructive"
}

function reliabilityChip(score: number) {
  if (score >= 80) return "border-success/30 bg-success/10 text-success"
  if (score >= 60) return "border-warning/30 bg-warning/10 text-warning"
  if (score >= 40) return "border-warning/30 bg-warning/10 text-warning"
  return "border-destructive/30 bg-destructive/10 text-destructive"
}

function riskText(risk: string) {
  if (risk === "low") return "Low risk"
  if (risk === "medium") return "Medium risk"
  return "High risk"
}

function biasDotClass(bias: SourceReliability["bias_rating"]) {
  if (bias === "left") return "bg-chart-4"
  if (bias === "right") return "bg-destructive"
  if (bias === "center") return "bg-success"
  return "bg-muted-foreground"
}

export function SourceReliabilityDisplay({ sources, overallAssessment }: SourceReliabilityDisplayProps) {
  const trustCounts = [
    { label: "High reliability", value: overallAssessment.high_reliability_count, className: "text-success" },
    { label: "Medium reliability", value: overallAssessment.medium_reliability_count, className: "text-warning" },
    { label: "Low reliability", value: overallAssessment.low_reliability_count, className: "text-destructive" },
  ]

  return (
    <div className="grid gap-5">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield className="h-4 w-4 text-muted-foreground" />
            Source reliability
          </CardTitle>
          <CardDescription>
            {sources.length} source{sources.length === 1 ? "" : "s"} reviewed from the links you supplied.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Average source reliability</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Scores combine known-domain ratings with simple URL signals.
                </p>
              </div>
              <span className="text-3xl font-semibold tabular-nums">{overallAssessment.average_score}%</span>
            </div>
            <Progress
              value={overallAssessment.average_score}
              className="mt-3 h-2"
              indicatorClassName={scoreBarClass(overallAssessment.average_score)}
              aria-label="Average source reliability"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {trustCounts.map((item) => (
              <div key={item.label} className="rounded-xl border border-border bg-muted/30 p-4">
                <div className={`text-2xl font-semibold tabular-nums ${item.className}`}>{item.value}</div>
                <div className="mt-1 text-xs font-medium text-muted-foreground">{item.label}</div>
              </div>
            ))}
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="text-base font-semibold">{riskText(overallAssessment.risk_assessment)}</div>
              <div className="mt-1 text-xs font-medium text-muted-foreground">Source risk</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5">
        {sources.map((source, index) => {
          const isInvalid = source.domain === "Invalid URL"
          const domainAge = source.metadata.domain_age_known
            ? `${source.metadata.domain_age} years`
            : "Not checked"

          return (
            <Card key={`${source.domain}-${index}`} className="border-border bg-card">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                      <Globe className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{source.domain}</CardTitle>
                      <CardDescription className="mt-1 capitalize">
                        {source.bias_rating === "unknown" ? "Bias not rated" : `${source.bias_rating} bias`}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={`rounded-full px-2.5 py-1 font-medium ${reliabilityChip(source.reliability_score)}`}
                  >
                    {source.reliability_score}/100 reliable
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                <div>
                  <Progress
                    value={source.reliability_score}
                    className="h-2"
                    indicatorClassName={scoreBarClass(source.reliability_score)}
                    aria-label={`Reliability score for ${source.domain}`}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-muted/25 p-4">
                    <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <span className={`h-2 w-2 rounded-full ${biasDotClass(source.bias_rating)}`} />
                      Political bias
                    </p>
                    <p className="mt-1.5 text-sm font-medium capitalize">{source.bias_rating}</p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/25 p-4">
                    <p className="text-xs font-medium text-muted-foreground">Factual reporting</p>
                    <p className="mt-1.5 text-sm font-medium capitalize">
                      {source.factual_reporting.replaceAll("-", " ")}
                    </p>
                  </div>
                </div>

                {source.trust_indicators.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold">Trust indicators</h4>
                    <ul className="mt-2.5 space-y-2">
                      {source.trust_indicators.map((indicator, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm leading-6">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                          <span>{indicator}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {source.risk_factors.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold">Risk factors</h4>
                    <ul className="mt-2.5 space-y-2">
                      {source.risk_factors.map((risk, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm leading-6">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                          <span>{risk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-semibold">Site signals</h4>
                  <div className="mt-3 grid gap-3 rounded-xl border border-border bg-muted/25 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <div className="flex items-center gap-2">
                      <Lock className={`h-4 w-4 ${source.metadata.ssl_certificate ? "text-success" : "text-destructive"}`} />
                      <span>HTTPS: {source.metadata.ssl_certificate ? "Used" : "Not used"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span>Social presence: {source.metadata.social_media_presence ? "Present" : "Not checked"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Shield
                        className={`h-4 w-4 ${
                          source.metadata.editorial_transparency ? "text-success" : "text-muted-foreground"
                        }`}
                      />
                      <span>
                        Editorial standards: {source.metadata.editorial_transparency ? "Transparent" : "Not established"}
                      </span>
                    </div>
                    <div className="text-muted-foreground">Domain age: {domainAge}</div>
                    <div className="text-muted-foreground">
                      Corrections: {source.metadata.correction_policy ? "Yes" : "Not stated"}
                    </div>
                    <div className="text-muted-foreground">
                      Funding: {source.metadata.funding_transparency ? "Transparent" : "Not stated"}
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Site signals use the URL and local domain data. This build does not fetch live pages or WHOIS
                    records.
                  </p>
                </div>

                <div>
                  <h4 className="text-sm font-semibold">Assessment notes</h4>
                  <ul className="mt-2.5 space-y-2">
                    {source.notes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm leading-6 text-muted-foreground">
                        <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {!isInvalid && (
                  <div className="border-t border-border pt-4">
                    <a
                      href={`https://${source.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                    >
                      Visit {source.domain}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
