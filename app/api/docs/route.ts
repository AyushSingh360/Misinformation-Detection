import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const baseUrl = new URL("/api", request.nextUrl.origin).toString().replace(/\/$/, "")

  const documentation = {
    title: "TruthGuard AI - Fake News Detection API",
    version: "1.0.0",
    description: "Comprehensive API for detecting fake news, misinformation, and assessing content credibility",
    base_url: baseUrl,
    endpoints: {
      "/analyze": {
        method: "POST",
        description: "Comprehensive content analysis combining all detection methods",
        parameters: {
          text: {
            type: "string",
            required: true,
            description: "Content to analyze (max 50,000 characters)",
          },
          urls: {
            type: "array",
            required: false,
            description: "Additional URLs for source verification",
          },
          options: {
            type: "object",
            required: false,
            description: "Analysis options including custom weights",
            properties: {
              weights: {
                type: "object",
                description: "Custom scoring weights",
                properties: {
                  content_analysis: { type: "number", default: 0.3 },
                  fact_verification: { type: "number", default: 0.45 },
                  source_reliability: { type: "number", default: 0.25 },
                },
              },
            },
          },
        },
        response: {
          credibility_score: "number (0-100)",
          classification: "string (Reliable|Suspicious|Fake)",
          confidence_level: "number (0-100)",
          explanation: "string",
          detailed_analysis: "object",
        },
      },
      "/content-analysis": {
        method: "POST",
        description: "Content pattern analysis only",
        parameters: {
          text: { type: "string", required: true },
        },
        response: {
          tone: "string",
          clickbait_score: "number",
          entities: "array",
          suspicious_patterns: "array",
        },
      },
      "/fact-check": {
        method: "POST",
        description: "Fact verification against the local reference set, with optional live lookup via the Google Fact Check Tools API when configured",
        parameters: {
          text: { type: "string", required: true },
        },
        response: {
          overall_credibility: "number",
          verified_claims: "number",
          disputed_claims: "number",
          unverified_claims: "number",
          false_claims: "number",
          detailed_results: "array",
        },
      },
      "/source-check": {
        method: "POST",
        description: "Source reliability analysis",
        parameters: {
          urls: { type: "array", required: false },
          text: { type: "string", required: false, description: "Extract URLs from text" },
        },
        response: {
          average_reliability: "number",
          risk_assessment: "string",
          detailed_sources: "array",
        },
      },
      "/batch": {
        method: "POST",
        description: "Batch analysis of multiple texts (max 10)",
        parameters: {
          texts: { type: "array", required: true, max_items: 10 },
          options: { type: "object", required: false },
        },
        response: {
          batch_summary: "object",
          detailed_results: "array",
        },
      },
    },
    notes: [
      "Fact checks use a small local reference set first. Claims outside it are marked unverified.",
      "Optional: set GOOGLE_FACT_CHECK_API_KEY to look up unresolved claims with the Google Fact Check Tools API. Without a key, no network call is made.",
      "Source checks use local domain data and URL signals. No live page fetch or WHOIS lookup is made.",
      "Rate limits are not enforced in this build.",
    ],
    examples: {
      analyze_request: {
        text: "According to a 2024 CDC report, COVID-19 vaccines are safe and effective.",
        urls: ["https://www.reuters.com/"],
        options: {
          weights: {
            fact_verification: 0.5,
            content_analysis: 0.3,
            source_reliability: 0.2,
          },
        },
      },
      analyze_response: {
        success: true,
        analysis: {
          credibility_score: 75,
          classification: "Reliable",
          confidence_level: 70,
          explanation: "Example response shape only. Actual values depend on the submitted content.",
        },
      },
    },
    error_codes: {
      400: "Bad Request - Invalid input parameters",
      500: "Internal Server Error - Analysis failed",
    },
  }

  return NextResponse.json(documentation, {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  })
}
