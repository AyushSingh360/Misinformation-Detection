"use client"

import type { FactCheckResult } from "@/components/fact-verifier"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Info,
  XCircle,
} from "lucide-react"

interface FactCheckDisplayProps {
  results: FactCheckResult[]
  overallCredibility: number
}

function statusMeta(status: FactCheckResult["status"]) {
  switch (status) {
    case "verified":
      return {
        label: "Verified",
        chip: "border-success/30 bg-success/10 text-success",
        bar: "bg-success",
        icon: <CheckCircle2 className="h-4 w-4 text-success" />,
      }
    case "disputed":
      return {
        label: "Disputed",
        chip: "border-warning/30 bg-warning/10 text-warning",
        bar: "bg-warning",
        icon: <AlertTriangle className="h-4 w-4 text-warning" />,
      }
    case "false":
      return {
        label: "False",
        chip: "border-destructive/30 bg-destructive/10 text-destructive",
        bar: "bg-destructive",
        icon: <XCircle className="h-4 w-4 text-destructive" />,
      }
    default:
      return {
        label: "Unverified",
        chip: "border-border bg-muted/60 text-muted-foreground",
        bar: "bg-muted-foreground",
        icon: <HelpCircle className="h-4 w-4 text-muted-foreground" />,
      }
  }
}

export function FactCheckDisplay({ results, overallCredibility }: FactCheckDisplayProps) {
  if (results.length === 0) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="flex flex-col items-center px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-muted text-muted-foreground">
            <BookOpen className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-lg font-semibold">No checkable claims found</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            This text did not contain a specific claim that the checker could isolate. Try adding the full
            paragraph or a sentence with a clear factual statement.
          </p>
        </CardContent>
      </Card>
    )
  }

  const verified = results.filter((result) => result.status === "verified").length
  const disputed = results.filter((result) => result.status === "disputed").length
  const unverified = results.filter((result) => result.status === "unverified").length
  const falseClaims = results.filter((result) => result.status === "false").length

  const summaryItems = [
    { label: "Verified", value: verified, className: "text-success" },
    { label: "Disputed", value: disputed, className: "text-warning" },
    { label: "Unverified", value: unverified, className: "text-muted-foreground" },
    { label: "False", value: falseClaims, className: "text-destructive" },
  ]

  return (
    <div className="grid gap-5">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-lg">Claim check summary</CardTitle>
          <CardDescription>
            {results.length} specific claim{results.length === 1 ? "" : "s"} checked against the local reference
            set.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Claim credibility</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Verified claims count most; false claims count zero.
                </p>
              </div>
              <span className="text-3xl font-semibold tabular-nums">{overallCredibility}%</span>
            </div>
            <Progress
              value={overallCredibility}
              className="mt-3 h-2"
              indicatorClassName={
                overallCredibility >= 70 ? "bg-success" : overallCredibility >= 40 ? "bg-warning" : "bg-destructive"
              }
              aria-label="Overall claim credibility"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summaryItems.map((item) => (
              <div key={item.label} className="rounded-xl border border-border bg-muted/30 p-4">
                <div className={`text-2xl font-semibold tabular-nums ${item.className}`}>{item.value}</div>
                <div className="mt-1 text-xs font-medium text-muted-foreground">{item.label}</div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs leading-5 text-muted-foreground">
              Checks use a small local reference set. “Unverified” means the set does not cover the claim, not that
              the claim is false.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5">
        {results.map((result, index) => {
          const meta = statusMeta(result.status)

          return (
            <Card key={index} className="border-border bg-card">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-muted">{meta.icon}</span>
                    <div>
                      <CardTitle className="text-base">Claim {index + 1}</CardTitle>
                      <CardDescription className="mt-1">
                        Confidence {Math.round(result.confidence * 100)}%
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className={`rounded-full px-2.5 py-1 font-medium ${meta.chip}`}>
                    {meta.label}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <blockquote className="rounded-xl border-l-2 border-primary/60 bg-muted/35 px-4 py-3 text-[15px] leading-7">
                  “{result.claim}”
                </blockquote>

                <Progress
                  value={Math.round(result.confidence * 100)}
                  className="h-1.5"
                  indicatorClassName={meta.bar}
                  aria-label={`Confidence for claim ${index + 1}`}
                />

                {result.evidence.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold">Why this matched</h4>
                    <ul className="mt-2.5 space-y-2">
                      {result.evidence.map((evidence, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm leading-6">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                          <span>{evidence}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.contradictions.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold">What contradicts this claim</h4>
                    <ul className="mt-2.5 space-y-2">
                      {result.contradictions.map((contradiction, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm leading-6">
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                          <span>{contradiction}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.status === "unverified" && (
                  <p className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3.5 text-sm leading-6 text-muted-foreground">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    The local reference set does not cover this claim. Check a primary source or a live
                    fact-checking site before you rely on it.
                  </p>
                )}

                {result.review_url && (
                  <div>
                    <h4 className="text-sm font-semibold">Published fact check</h4>
                    <a
                      href={result.review_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                    >
                      Read the review{result.review_publisher ? ` from ${result.review_publisher}` : ""}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}

                {result.sources.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold">Reference sources</h4>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {result.sources.map((source, idx) => (
                        <a
                          key={idx}
                          href={`https://${source}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          {source}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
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
