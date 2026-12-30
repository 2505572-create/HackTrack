import { extractText } from "unpdf";
import { createWorker } from "tesseract.js";

export interface ExtractedBrochureData {
  title: string;
  organiserName: string;
  themes: string;
  description: string;
  proposalDeadline: string;
  registrationDeadline: string;
  startDate: string;
  endDate: string;
  eventTiming: string;
  mode: "ONLINE" | "OFFLINE" | "HYBRID";
  city: string;
  state: string;
  prizePoolText: string;
  registrationUrl: string;
  isCollegeEvent: boolean;
}

function emptyExtracted(filename: string): ExtractedBrochureData {
  const baseName = filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b(brochure|poster|flyer|hackathon|final|v\d+)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const isKiit = /\bkiit\b/i.test(filename);
  return {
    title: baseName.length >= 3 ? baseName : "",
    organiserName: isKiit ? "KIIT Deemed to be University" : "",
    themes: "",
    description: "",
    proposalDeadline: "",
    registrationDeadline: "",
    startDate: "",
    endDate: "",
    eventTiming: "",
    mode: "OFFLINE",
    city: isKiit ? "Bhubaneswar" : "",
    state: isKiit ? "Odisha" : "",
    prizePoolText: "",
    registrationUrl: "",
    isCollegeEvent: true,
  };
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0, thaanuary: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11, ber: 11,
};

function parseSingleDateFromLine(line: string): string | null {
  // 1. Exact DD Month YYYY or Month DD, YYYY
  const fullMatch = line.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*,?\s*(202\d)\b/i
  );
  if (fullMatch) {
    const day = Number(fullMatch[1]);
    const monthIdx = MONTH_MAP[fullMatch[2].toLowerCase()];
    const year = Number(fullMatch[3]);
    if (monthIdx !== undefined && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, monthIdx, day));
      return d.toISOString().slice(0, 10);
    }
  }

  // 2. Numeric YYYY-MM-DD or DD/MM/YYYY
  const isoMatch = line.match(/\b(202\d)-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }
  const slashMatch = line.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](202\d)\b/);
  if (slashMatch) {
    return `${slashMatch[3]}-${slashMatch[2].padStart(2, "0")}-${slashMatch[1].padStart(2, "0")}`;
  }

  // 3. Fallback: Month + Year (e.g. "December 2026" or OCR "ber 2026" / "Thaanuary 2027")
  const monthYearMatch = line.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Thaanuary|ber)\s*,?\s*(202\d)\b/i
  );
  if (monthYearMatch) {
    const monthIdx = MONTH_MAP[monthYearMatch[1].toLowerCase()];
    const year = Number(monthYearMatch[2]);
    if (monthIdx !== undefined) {
      const d = new Date(Date.UTC(year, monthIdx, 15));
      return d.toISOString().slice(0, 10);
    }
  }

  return null;
}

function parseDateCandidates(text: string): string[] {
  const lines = text.split(/\r?\n/);
  const found: string[] = [];
  for (const l of lines) {
    const d = parseSingleDateFromLine(l);
    if (d) found.push(d);
  }
  return Array.from(new Set(found));
}

function parseTextHeuristics(text: string, filename: string): ExtractedBrochureData {
  const base = emptyExtracted(filename);
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  // Title detection: look for explicit "HACKATHON" heading line
  const hackLineIdx = lines.findIndex((l) => /\bhackathon\b/i.test(l) && l.length < 70);
  if (hackLineIdx !== -1) {
    const mainTitle = lines[hackLineIdx].replace(/^[^a-zA-Z0-9]+/, "").trim();
    const nextLine = lines[hackLineIdx + 1]?.replace(/[^a-zA-Z0-9\s,&:-]/g, "").trim();
    base.title =
      nextLine && nextLine.length > 4 && nextLine.length < 55 && !/conjunction|about|track/i.test(nextLine)
        ? `${mainTitle} — ${nextLine}`
        : mainTitle;
  } else if (!base.title && lines.length > 0) {
    base.title = lines[0].slice(0, 120);
  }

  // Organiser detection (handles OCR "KIIT" / "KIT Deemed to be University")
  if (/\b(kiit|kit deemed to be university|kalinga institute|kiit\.ac\.in)\b/i.test(text)) {
    base.organiserName = "KIIT Deemed to be University";
    base.city = base.city || "Bhubaneswar";
    base.state = base.state || "Odisha";
    base.isCollegeEvent = true;
  } else {
    const orgMatch = text.match(/(?:organis(?:ed|ed)\s+by|hosted\s+by|presented\s+by)[:\s-]+([^\n,]{3,70})/i);
    if (orgMatch) {
      base.organiserName = orgMatch[1].trim();
    }
  }

  // URL extraction (fixes OCR-clipped "tps://forms.gle/..." or "forms.gle/...")
  const urlMatch = text.match(/(?:https?:\/\/|tps:\/\/|forms\.gle\/)[^\s)>"']+/i);
  if (urlMatch) {
    let rawUrl = urlMatch[0].replace(/[.,;]+$/, "");
    if (rawUrl.startsWith("tps://")) rawUrl = `ht${rawUrl}`;
    else if (rawUrl.startsWith("forms.gle/")) rawUrl = `https://${rawUrl}`;
    base.registrationUrl = rawUrl;
  }

  // Prize pool extraction (handles ₹, Rs., %, OCR-misread ₹ as %)
  const prizeMatches = text.match(/(?:₹|Rs\.?|INR|\$|%)\s?[\d,]+(?:\/-)?/g);
  if (prizeMatches && prizeMatches.length > 0) {
    const cleanedPrizes = prizeMatches.map((p) => p.replace(/^%/, "₹").trim());
    base.prizePoolText = cleanedPrizes.slice(0, 3).join(" / ");
  }

  // Mode detection
  if (/\bhybrid\b/i.test(text)) base.mode = "HYBRID";
  else if (/\bonline\b|\bvirtual\b/i.test(text)) base.mode = "ONLINE";
  else base.mode = "OFFLINE";

  // Timing detection
  const timeMatch = text.match(/\b\d{1,2}(?::\d{2})?\s?(?:AM|PM)\s?(?:-|–|to)\s?\d{1,2}(?::\d{2})?\s?(?:AM|PM)\b/i);
  if (timeMatch) base.eventTiming = timeMatch[0];

  // Label-aware date matching across lines
  for (let i = 0; i < lines.length; i++) {
    const windowText = `${lines[i]} ${lines[i + 1] || ""}`;
    const lineDate = parseSingleDateFromLine(lines[i]) || parseSingleDateFromLine(windowText);
    if (!lineDate) continue;

    if (/\b(proposal|abstract|idea)\b/i.test(lines[i]) && !base.proposalDeadline) {
      base.proposalDeadline = `${lineDate}T23:59`;
    } else if (/\b(registration|register|last date|deadline)\b/i.test(lines[i]) && !base.registrationDeadline) {
      base.registrationDeadline = `${lineDate}T23:59`;
    } else if (/\b(hackathon event|event date|starts|hackathon)\b/i.test(lines[i]) && !base.startDate) {
      base.startDate = lineDate;
    }
  }

  // Fallback chronological fill from all dates detected
  const allDates = parseDateCandidates(text);
  if (!base.proposalDeadline && /\bproposal\b/i.test(text) && allDates.length >= 1) {
    base.proposalDeadline = `${allDates[0]}T23:59`;
  }
  if (!base.registrationDeadline && allDates.length >= 1) {
    base.registrationDeadline = `${allDates[0]}T23:59`;
  }
  if (!base.startDate && allDates.length >= 2) {
    base.startDate = allDates[allDates.length - 1];
  } else if (!base.startDate && allDates.length === 1) {
    base.startDate = allDates[0];
  }
  if (!base.endDate && base.startDate) {
    base.endDate = base.startDate;
  }

  // Themes & tracks
  const knownThemes = [
    "AI", "ML", "Healthcare", "Rural India", "Web", "Blockchain", "Web3",
    "Cybersecurity", "FinTech", "IoT", "Robotics", "Climate", "Sustainability", "Social Good",
  ];
  const foundThemes = knownThemes.filter((t) => new RegExp(`\\b${t}\\b`, "i").test(text));
  base.themes = foundThemes.join(", ");

  base.description = text.replace(/\s+/g, " ").trim().slice(0, 1800);
  return base;
}

async function parseWithGemini(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<ExtractedBrochureData | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = `Extract hackathon details from this brochure/poster into a strict JSON object with these exact string keys:
title, organiserName, themes (comma separated), description, proposalDeadline (YYYY-MM-DDTHH:mm or empty), registrationDeadline (YYYY-MM-DDTHH:mm or empty), startDate (YYYY-MM-DD or empty), endDate (YYYY-MM-DD or empty), eventTiming, mode (ONLINE, OFFLINE, or HYBRID), city, state, prizePoolText, registrationUrl, isCollegeEvent (boolean).
Return ONLY valid JSON, no markdown fences.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType,
                    data: buffer.toString("base64"),
                  },
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(25000),
      }
    );

    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText) as Partial<ExtractedBrochureData>;
    const fallback = emptyExtracted(filename);
    return {
      title: parsed.title || fallback.title,
      organiserName: parsed.organiserName || fallback.organiserName,
      themes: parsed.themes || "",
      description: parsed.description || "",
      proposalDeadline: parsed.proposalDeadline || "",
      registrationDeadline: parsed.registrationDeadline || "",
      startDate: parsed.startDate || "",
      endDate: parsed.endDate || "",
      eventTiming: parsed.eventTiming || "",
      mode: parsed.mode && ["ONLINE", "OFFLINE", "HYBRID"].includes(parsed.mode) ? parsed.mode : "OFFLINE",
      city: parsed.city || fallback.city,
      state: parsed.state || fallback.state,
      prizePoolText: parsed.prizePoolText || "",
      registrationUrl: parsed.registrationUrl || "",
      isCollegeEvent: parsed.isCollegeEvent ?? true,
    };
  } catch {
    return null;
  }
}

export async function parseBrochure(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<{ extracted: ExtractedBrochureData; method: "gemini_vision" | "pdf_text" | "ocr_image" | "fallback" }> {
  // 1. Try Gemini Vision/PDF extraction if API key is configured
  const aiResult = await parseWithGemini(buffer, mimeType, filename);
  if (aiResult) {
    return { extracted: aiResult, method: "gemini_vision" };
  }

  // 2. Local PDF text extraction + smart heuristic parser
  if (mimeType === "application/pdf") {
    try {
      const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
      if (text && text.trim().length > 10) {
        return { extracted: parseTextHeuristics(text, filename), method: "pdf_text" };
      }
    } catch {
      // fall through
    }
  }

  // 3. Local Tesseract OCR for image brochures (PNG, JPG, WebP, GIF)
  if (mimeType.startsWith("image/")) {
    try {
      const worker = await createWorker("eng");
      try {
        const { data } = await worker.recognize(buffer);
        if (data?.text && data.text.trim().length > 10) {
          return { extracted: parseTextHeuristics(data.text, filename), method: "ocr_image" };
        }
      } finally {
        await worker.terminate();
      }
    } catch (err) {
      console.error("Tesseract OCR error:", err);
    }
  }

  // 4. Fallback
  return { extracted: emptyExtracted(filename), method: "fallback" };
}
