import { useState, useRef, useEffect } from 'react'
import { useStore } from '../store'

type StepKey = 'situation' | 'vorsorge' | 'ausgaben' | 'analyse'

const QUICK_QUESTIONS: Record<StepKey, string[]> = {
  situation: [
    'Was sind Erziehungsgutschriften?',
    'Was ist die AHV-Plafonierung?',
    'Wie wirkt sich eine Frühpensionierung auf meine AHV aus?',
    'Ab wann kann ich frühzeitig pensionieren?',
  ],
  vorsorge: [
    'Lohnt sich ein PK-Einkauf für mich?',
    'Was ist der Unterschied zwischen Rente und Kapital?',
    'Wie viel 3a kann ich einzahlen?',
    'Was ist ein guter Umwandlungssatz?',
  ],
  ausgaben: [
    'Was sind typische Ausgaben im Alter?',
    'Wie berechne ich meinen Bedarf?',
    'Was ändert sich bei den Ausgaben nach Pensionierung?',
    'Muss ich Steuern auf Renten zahlen?',
  ],
  analyse: [
    'Was bedeutet dieser Score?',
    'Was kann ich tun wenn das Geld nicht reicht?',
    'Wie hoch ist meine voraussichtliche Vorsorgelücke?',
    'Was ist eine Überbrückungsrente?',
  ],
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function calcAge(dob: string): number {
  if (!dob) return 0
  const birth = new Date(dob)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  if (today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--
  return age
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString('de-CH')
}

// Approximate marginal tax rate (federal + cantonal, no AHV/social)
function estMarginalRate(grossIncome: number, canton: string): number {
  const fed = grossIncome > 200000 ? 0.1175
    : grossIncome > 150000 ? 0.115
    : grossIncome > 100000 ? 0.10
    : grossIncome > 75000 ? 0.085
    : grossIncome > 50000 ? 0.07
    : 0.055
  const cantonal: Record<string, number> = {
    ZH: 0.22, BE: 0.24, LU: 0.18, UR: 0.14, SZ: 0.12, OW: 0.13, NW: 0.13,
    GL: 0.17, ZG: 0.11, FR: 0.22, SO: 0.22, BS: 0.23, BL: 0.22, SH: 0.20,
    AR: 0.17, AI: 0.14, SG: 0.20, GR: 0.18, AG: 0.20, TG: 0.19, TI: 0.20,
    VD: 0.24, VS: 0.20, NE: 0.24, GE: 0.24, JU: 0.23,
  }
  return fed + (cantonal[canton] ?? 0.20)
}

const DISCLAIMER = '\n\nHinweis: Diese Einschätzung basiert auf deinen Angaben und vereinfachten Annahmen. Für eine verbindliche Empfehlung besprich das mit einer Fachperson.'

// ── Context ────────────────────────────────────────────────────────────────────

interface ChatCtx {
  age: number
  retireAge: number
  income: number
  hasPK: boolean
  pkCapital: number
  pkCurrentCapital: number
  pkMaxGuthaben: number
  pkRate: number
  pkBezugsart: string
  balance3a: number
  yearly3a: number
  has3a: boolean
  ahvBezugAge: number
  canton: string | null
  hasPartner: boolean
  lastTopic: string | null
}

// ── Response builders ──────────────────────────────────────────────────────────

function buildPkEinkaufResponse(ctx: ChatCtx): string {
  const { age, income, canton, retireAge, pkRate, pkMaxGuthaben, pkCurrentCapital } = ctx
  const yearsToRetire = retireAge - age
  const marginalRate = canton && income > 0 ? estMarginalRate(income, canton) : 0
  const typicalEinkauf = income > 120000 ? 30000 : income > 80000 ? 25000 : income > 50000 ? 20000 : 15000

  let reply = ''

  if (income > 0 && canton && marginalRate > 0) {
    const taxSaving = Math.round(typicalEinkauf * marginalRate)
    reply += `Bei deinem Bruttoeinkommen von CHF ${fmt(income)} und ca. ${Math.round(marginalRate * 100)}% Grenzsteuersatz (Kanton ${canton}) würde ein PK-Einkauf von CHF ${fmt(typicalEinkauf)} eine Steuerersparnis von ca. CHF ${fmt(taxSaving)} bringen.`
  } else {
    reply += `Ein PK-Einkauf ist bis zur Beitragslücke vollständig steuerlich abziehbar – je nach Kanton und Einkommen typisch 25–35% Steuerersparnis.`
  }

  const einkaufPotenzial = pkMaxGuthaben > 0 ? Math.max(0, pkMaxGuthaben - pkCurrentCapital) : 0
  if (einkaufPotenzial > 0) {
    reply += ` Dein Einkaufspotenzial beträgt ca. CHF ${fmt(einkaufPotenzial)}.`
  } else {
    reply += ` Den maximalen Einkaufsbetrag findest du auf deinem PK-Ausweis unter «Maximaler Einkaufsbetrag».`
  }

  if (age > 0 && retireAge > 0) {
    if (yearsToRetire >= 3) {
      reply += ` Sperrfrist: ✅ ${yearsToRetire} Jahre bis Pension (≥ 3 Jahre) – Kapitalbezug bleibt möglich.`
    } else if (yearsToRetire > 0) {
      reply += ` ⚠️ Sperrfrist-Problem: Nur noch ${yearsToRetire} Jahr(e) bis Pension mit ${retireAge} – ein Einkauf jetzt sperrt den Kapitalbezug für 3 Jahre. Prüfe mit deiner PK.`
    }
  } else {
    reply += ` Beachte: Nach dem Einkauf gilt eine 3-Jahres-Sperrfrist für Kapitalbezüge.`
  }

  if (pkRate > 0) {
    const extraMonthly = Math.round(typicalEinkauf * (pkRate / 100) / 12)
    reply += ` Bei UWS ${pkRate}%: CHF ${fmt(typicalEinkauf)} Einkauf = +CHF ${extraMonthly}/Mt. mehr Rente.`
  }

  reply += ` Simuliere den Einkauf auf dem Tab «PK & Kapital».`
  reply += DISCLAIMER
  return reply
}

function buildPkEinkaufAuswirkungenResponse(ctx: ChatCtx): string {
  const { age, income, canton, retireAge, pkRate, pkMaxGuthaben, pkCurrentCapital } = ctx
  const yearsToRetire = Math.max(1, retireAge - age)
  const marginalRate = canton && income > 0 ? estMarginalRate(income, canton) : 0.30
  const einkaufJahr = income > 120000 ? 30000 : income > 80000 ? 25000 : income > 50000 ? 20000 : 15000
  const jahre = Math.min(yearsToRetire, 5)
  const totalEinkauf = einkaufJahr * jahre
  const totalSteuern = Math.round(totalEinkauf * marginalRate)
  const extraMonthly = pkRate > 0 ? Math.round(totalEinkauf * (pkRate / 100) / 12) : 0
  const sperrfristOk = yearsToRetire >= 3
  const maxNote = pkMaxGuthaben > 0 && pkCurrentCapital > 0
    ? ` (Potenzial ca. CHF ${fmt(Math.max(0, pkMaxGuthaben - pkCurrentCapital))})`
    : ''

  let reply = `Ein PK-Einkauf von CHF ${fmt(einkaufJahr)}/Jahr über ${jahre} Jahre (Alter ${age}–${age + jahre - 1}) hätte folgende Auswirkungen${maxNote}:`
  reply += `\n• PK-Guthaben bei Pension: +CHF ${fmt(totalEinkauf)} (vor Verzinsung)`
  if (extraMonthly > 0) reply += `\n• Zusatzrente: +CHF ${extraMonthly}/Mt. (UWS ${pkRate}%)`
  reply += `\n• Steuerersparnis total: ca. CHF ${fmt(totalSteuern)}`
  reply += `\n• Dafür sinkt dein freies Vermögen um CHF ${fmt(totalEinkauf)}`
  if (sperrfristOk) {
    reply += `\n• Sperrfrist: ✅ letzter Einkauf mit ${age + jahre - 1}, Pension mit ${retireAge} = ${retireAge - (age + jahre - 1)} Jahre Abstand`
  } else {
    reply += `\n• ⚠️ Sperrfrist: prüfe ob Kapitalbezug bei dieser Planung noch möglich ist`
  }
  reply += `\nDu kannst das auf dem Tab «PK & Kapital» direkt durchspielen.`
  reply += DISCLAIMER
  return reply
}

function build3aResponse(ctx: ChatCtx): string {
  const { income, hasPK, balance3a, yearly3a, canton } = ctx
  const max3a = hasPK ? 7258 : Math.min(Math.round((income * 0.85) * 0.20), 36288)
  const current3a = yearly3a || 0
  const remaining = Math.max(0, max3a - current3a)
  const marginalRate = canton && income > 0 ? estMarginalRate(income, canton) : 0
  const taxSavingMax = marginalRate > 0 ? Math.round(max3a * marginalRate) : 0
  const taxSavingCurrent = marginalRate > 0 ? Math.round(current3a * marginalRate) : 0

  let reply = hasPK
    ? `Mit Pensionskasse: max. CHF 7'258/Jahr (2026 Limite).`
    : income > 0
      ? `Ohne Pensionskasse: max. CHF ${fmt(max3a)}/Jahr (20% des Nettoerwerbseinkommens, max. CHF 36'288).`
      : `Ohne Pensionskasse: max. 20% des Nettoerwerbseinkommens, höchstens CHF 36'288.`

  if (current3a > 0 && current3a < max3a) {
    reply += ` Du zahlst aktuell CHF ${fmt(current3a)}/Jahr – noch CHF ${fmt(remaining)} Spielraum bis zum Maximum.`
    if (taxSavingCurrent > 0) reply += ` Steuerersparnis jetzt: ca. CHF ${fmt(taxSavingCurrent)}/Jahr, bei maximalem Beitrag ca. CHF ${fmt(taxSavingMax)}/Jahr (Kanton ${canton}).`
  } else if (current3a >= max3a) {
    reply += ` Du schöpfst das Maximum bereits aus – sehr gut!`
    if (taxSavingMax > 0) reply += ` Das bringt dir ca. CHF ${fmt(taxSavingMax)}/Jahr Steuerersparnis.`
  } else {
    if (taxSavingMax > 0) reply += ` Steuerersparnis beim Maximum: ca. CHF ${fmt(taxSavingMax)}/Jahr (Kanton ${canton}).`
  }

  if (balance3a > 0) {
    reply += ` Du hast bereits CHF ${fmt(balance3a)} auf dem 3a-Konto angespart.`
  }

  reply += ` Tipp: Beim Bezug gestaffelt über mehrere Jahre auszahlen – senkt die Kapitalbezugssteuer.`
  reply += DISCLAIMER
  return reply
}

function buildFrühpensionierungResponse(ctx: ChatCtx): string {
  const { age, retireAge, ahvBezugAge } = ctx

  if (retireAge >= 65) {
    return `Du planst mit ${retireAge} zu pensionieren – das entspricht dem Referenzalter. Kein AHV-Vorbezug nötig.\n\nFalls du früher planst: AHV-Vorbezug ist frühestens ab 62 möglich (Kürzung 6.8%/Jahr, lebenslang), PK-Pensionierung je nach Kasse ab 58–60.` + DISCLAIMER
  }

  const gapYears = Math.max(0, 65 - retireAge)
  const ahvVorbezugYears = Math.max(0, 65 - ahvBezugAge)
  const ahvKürzungPct = Math.round(ahvVorbezugYears * 6.8 * 10) / 10
  const missingBeitragsjahre = Math.max(0, gapYears - Math.max(0, age - 20))
  const rentenverlust = missingBeitragsjahre > 0 ? Math.round(missingBeitragsjahre * (2520 / 44)) : 0

  let reply = `Du planst mit ${retireAge} in Pension – das ist ${gapYears} Jahr(e) vor Referenzalter 65.`

  if (ahvBezugAge < 65) {
    reply += ` AHV-Vorbezug ab ${ahvBezugAge}: lebenslange Rentenkürzung von ${ahvKürzungPct}%.`
  } else {
    reply += ` AHV-Bezug erst ab ${ahvBezugAge} → Überbrückung von ${retireAge} bis ${ahvBezugAge} Jahre nötig.`
  }

  if (rentenverlust > 0) {
    reply += ` Fehlende Beitragsjahre: ca. CHF ${fmt(rentenverlust)}/Mt. tiefere AHV-Rente.`
  }

  reply += ` Den Break-Even zwischen Vorbezug und Normalrente siehst du auf dem Tab «AHV».`
  reply += DISCLAIMER
  return reply
}

function buildÜberbrückungResponse(ctx: ChatCtx): string {
  const { retireAge, ahvBezugAge } = ctx
  const überbrückungJahre = Math.max(0, ahvBezugAge - retireAge)

  if (überbrückungJahre <= 0) {
    return `Du beziehst die AHV gleichzeitig mit der Pension (ab Alter ${retireAge}) – keine Überbrückung nötig.` + DISCLAIMER
  }

  const ahvEstMonthly = 2200
  const überbrückungskosten = Math.round(ahvEstMonthly * 12 * überbrückungJahre)

  let reply = `Du gehst mit ${retireAge} in Pension, AHV-Start erst mit ${ahvBezugAge} → ${überbrückungJahre} Jahr(e) Überbrückung nötig.`
  reply += ` Geschätzter Bedarf: ca. CHF ${fmt(Math.round(ahvEstMonthly * 12))}/Jahr (~ AHV-Jahresrente), total ca. CHF ${fmt(überbrückungskosten)}.`
  reply += `\nOptionen: (1) Überbrückungsrente deiner PK anfragen, (2) 3a-Bezug vorziehen, (3) PK-Anteil als Kapital beziehen, (4) freies Vermögen nutzen.`
  reply += ` Details zum Überbrückungsbedarf siehst du auf dem Tab «Früh-Pensionierung».`
  reply += DISCLAIMER
  return reply
}

function buildLückeResponse(ctx: ChatCtx): string {
  const { income } = ctx

  let reply = `Die Vorsorgelücke ist die Differenz zwischen deinen Renten (AHV + PK + 3a) und deinem geplanten Budget im Alter.`
  if (income > 0) {
    const roughBudget = Math.round(income * 0.75 / 12)
    reply += ` Bei deinem Einkommen von CHF ${fmt(income)} wäre ein typisches Altersbudget ca. CHF ${fmt(roughBudget)}/Mt. (Faustregel 75%).`
  }
  reply += ` Auf dem Tab «Übersicht» in Schritt 4 siehst du deine konkrete Lücke und wie lange das Vermögen reicht.`
  reply += DISCLAIMER
  return reply
}

function buildRenteVsKapitalResponse(ctx: ChatCtx): string {
  const { pkCapital, pkRate, pkBezugsart, age, retireAge } = ctx
  const monthlyRente = pkCapital > 0 && pkRate > 0 ? Math.round(pkCapital * (pkRate / 100) / 12) : 0
  const breakEvenYears = pkRate > 0 ? Math.round(100 / pkRate) + 3 : 20
  const breakEvenAge = retireAge + breakEvenYears

  let reply = `Rente vs. Kapitalbezug – die wichtigsten Punkte:`
  reply += `\n• Rente: monatliche Zahlung lebenslang, unabhängig von Lebenserwartung`
  reply += `\n• Kapital: einmalig, du verwaltest es selbst – flexibel, aber Anlagerisiko`

  if (monthlyRente > 0) {
    reply += `\n• Bei deinem PK-Kapital ca. CHF ${fmt(pkCapital)} × ${pkRate}% UWS: ca. CHF ${fmt(monthlyRente)}/Mt. Rente`
  }

  reply += `\n• Break-Even: ab ca. Alter ${breakEvenAge} hat die Rente mehr eingebracht als Kapital`
  reply += `\n• Für viele sinnvoll: Mix (z.B. 50% Rente für Sicherheit, 50% Kapital für Flexibilität)`

  const currentChoice = pkBezugsart === 'rente' ? '«Rente»' : pkBezugsart === 'kapital' ? '«Kapital»' : '«Mix»'
  if (pkBezugsart) reply += `\nDu hast aktuell ${currentChoice} gewählt – Szenarien vergleichst du auf dem Tab «PK & Kapital».`

  if (age > 0) reply += ` Deine Lebenserwartung (Alter ${age}) liegt statistisch bei ca. ${age > 60 ? 25 - (age - 60) : 25} weiteren Jahren.`
  reply += DISCLAIMER
  return reply
}

// ── Static answers (Du-Form) ──────────────────────────────────────────────────

const STATIC: Record<string, string> = {
  'Was sind Erziehungsgutschriften?':
    `Erziehungsgutschriften erhöhen dein massgebendes Durchschnittseinkommen für die AHV-Rente. Pro Kind unter 16 Jahren werden jährlich CHF 44'100 angerechnet (bei Ehepaaren hälftig je Person). Das kann deine AHV-Rente um bis zu mehrere hundert Franken pro Monat steigern.`,
  'Was ist die AHV-Plafonierung?':
    `Bei Ehepaaren werden die AHV-Renten auf maximal 150% der Maximalrente begrenzt – also CHF 3'780 pro Monat (2026). Das bedeutet: Auch wenn beide jeweils CHF 2'520 erhalten würden, bekommt ihr zusammen maximal CHF 3'780 statt CHF 5'040. Die 13. AHV-Rente ist von der Plafonierung ausgenommen.`,
  'Was ist ein guter Umwandlungssatz?':
    `Der gesetzliche Mindest-Umwandlungssatz beträgt 6.8% (nur für das BVG-Obligatorium). Viele Kassen zahlen auf dem überobligatorischen Teil nur 4.5–6.0%. Je tiefer der Satz, desto tiefer die monatliche Rente aus dem gleichen Kapital – das macht die Rente-vs-Kapital-Entscheidung wichtiger.`,
  'Was sind typische Ausgaben im Alter?':
    `Gemäss BFS (HABE 2022) gibt ein Rentner-Haushalt im Schnitt CHF 3'381 pro Monat aus. Wohnen: CHF 1'476, Gesundheit: CHF 615, Nahrung + Restaurants: CHF 1'080. Im Ruhestand fallen Berufskosten weg, dafür steigen Gesundheits- und Freizeitkosten.`,
  'Wie berechne ich meinen Bedarf?':
    `Faustregel: 75–85% des letzten Nettoeinkommens. Genauer: Was geht jetzt raus? Was fällt weg nach Pension (Berufskosten, PK-Beiträge, Hypothekar-Amortisation, Kinderkosten), was kommt dazu (Ferien, Hobbies, Gesundheit)? Dann hast du eine realistische Zahl.`,
  'Was ändert sich bei den Ausgaben nach Pensionierung?':
    `Typisch fallen weg: Berufskosten (Fahrweg, Mittagessen, Kleider), PK- und 3a-Beiträge, Hypothekar-Amortisation, Kinderunterhalt. Hinzu kommen können: mehr Ferien, Hobbies, Gesundheitskosten. Netto oft 15–20% weniger Ausgaben als vor der Pensionierung.`,
  'Muss ich Steuern auf Renten zahlen?':
    `Ja: AHV-Renten und PK-Renten werden als Einkommen besteuert (100%). Das Gesamteinkommen im Alter ist aber meist tiefer als während der Erwerbsphase – also auch die Steuerbelastung. Ein PK-Kapitalbezug wird separat mit der Kapitalbezugssteuer besteuert (einmalig, progressiv, kantonal).`,
  'Was bedeutet dieser Score?':
    `Der Nachhaltigkeits-Score (0–100) misst, wie gut deine Vorsorge fürs Alter gerüstet ist:\n• 70–100: Gut aufgestellt – Vermögen reicht voraussichtlich lebenslang\n• 45–70: Anpassungen sinnvoll – einige Stellschrauben optimieren\n• < 45: Handlungsbedarf – konkrete Massnahmen empfohlen\n\nEr berücksichtigt Deckungsgrad und wie lange das Vermögen reicht. Auf dem Tab «Übersicht» siehst du, welche Hebel den grössten Einfluss haben.`,
  'Was kann ich tun wenn das Geld nicht reicht?':
    `Die wirksamsten Hebel: (1) Etwas länger arbeiten (+2 Jahre = grosse Wirkung), (2) Ausgaben im Alter etwas reduzieren, (3) PK-Einkauf machen wenn noch Zeit und Potenzial da ist, (4) 3a maximieren, (5) Anlagestrategie überprüfen – mehr Rendite möglich? Kombination ist oft besser als eine Massnahme allein.`,
  'Wie wird das Vermögen berechnet?':
    `Die Projektion berechnet Jahr für Jahr: Erwerbseinkommen (bis Pension) minus Ausgaben = Sparbetrag. Ab Pension: Renten minus Ausgaben = Lücke, die aus dem Vermögen gedeckt wird. Das Vermögen wird jährlich mit der Anlagerendite verzinst und durch die Lücke reduziert.`,
  'Was ist ein PK-Einkauf?':
    `Du kannst freiwillig in deine Pensionskasse einzahlen bis zur maximalen Lücke (auf dem Vorsorgeausweis unter «Maximaler Einkaufsbetrag»). Der Betrag ist vollständig vom steuerbaren Einkommen abziehbar – Steuerersparnis typisch 25–35%. Danach gilt eine 3-Jahres-Sperrfrist für den Kapitalbezug.`,
}

// ── Main response engine ───────────────────────────────────────────────────────

function getAutoResponse(question: string, ctx: ChatCtx): { reply: string; topic: string | null } {
  const directMatch = STATIC[question]
  if (directMatch) return { reply: directMatch, topic: null }

  const q = question.toLowerCase()

  // Context-aware follow-up: "Auswirkungen" after PK-Einkauf topic
  if (ctx.lastTopic === 'pk-einkauf' && (q.includes('auswirkung') || q.includes('konkret') || q.includes('zahlen') || q.includes('berechnung') || q.includes('ergebnis'))) {
    return { reply: buildPkEinkaufAuswirkungenResponse(ctx), topic: 'pk-einkauf-auswirkungen' }
  }

  // PK-Einkauf
  if (q.includes('einkauf') && (q.includes('pk') || q.includes('pensionskasse') || q.includes('lohnt') || q.includes('soll'))) {
    return { reply: buildPkEinkaufResponse(ctx), topic: 'pk-einkauf' }
  }
  if (q.includes('einkauf') && !q.includes('einkaufs')) {
    return { reply: buildPkEinkaufResponse(ctx), topic: 'pk-einkauf' }
  }

  // 3a
  if (q.includes('3a') || (q.includes('säule') && q.includes('3'))) {
    return { reply: build3aResponse(ctx), topic: '3a' }
  }

  // Rente vs Kapital
  if ((q.includes('unterschied') && (q.includes('rente') || q.includes('kapital'))) ||
    (q.includes('rente') && q.includes('kapital'))) {
    return { reply: buildRenteVsKapitalResponse(ctx), topic: 'rente-kapital' }
  }

  // Frühpensionierung / AHV Vorbezug
  if (q.includes('frühpension') || q.includes('fruh') ||
    (q.includes('früh') && q.includes('pension')) ||
    (q.includes('vorbezug') && q.includes('ahv'))) {
    return { reply: buildFrühpensionierungResponse(ctx), topic: 'früh-pension' }
  }
  if (q.includes('vorbezug') || (q.includes('früh') && q.includes('ahv'))) {
    return { reply: buildFrühpensionierungResponse(ctx), topic: 'früh-pension' }
  }

  // Überbrückung
  if (q.includes('überbrückung') || q.includes('uberbruckung') || q.includes('bridging')) {
    return { reply: buildÜberbrückungResponse(ctx), topic: 'überbrückung' }
  }

  // Vorsorgelücke
  if (q.includes('lücke') || q.includes('lucke') || q.includes('vorsorgelücke') || q.includes('gap')) {
    return { reply: buildLückeResponse(ctx), topic: 'lücke' }
  }

  // AHV
  if (q.includes('ahv') && q.includes('plafon')) return { reply: STATIC['Was ist die AHV-Plafonierung?'], topic: 'ahv' }
  if (q.includes('erziehung') || q.includes('kzg')) return { reply: STATIC['Was sind Erziehungsgutschriften?'], topic: 'ahv' }
  if (q.includes('umwandlung') || q.includes('uws')) return { reply: STATIC['Was ist ein guter Umwandlungssatz?'], topic: 'pk' }
  if (q.includes('steuer') && (q.includes('rente') || q.includes('pension'))) return { reply: STATIC['Muss ich Steuern auf Renten zahlen?'], topic: 'steuern' }
  if (q.includes('score') || q.includes('bewertung') || q.includes('ergebnis')) return { reply: STATIC['Was bedeutet dieser Score?'], topic: 'score' }
  if (q.includes('ausgaben') || q.includes('budget') || q.includes('bedarf')) return { reply: STATIC['Was sind typische Ausgaben im Alter?'], topic: 'ausgaben' }
  if (q.includes('nicht reicht') || q.includes('zu wenig') || q.includes('massnahmen')) return { reply: STATIC['Was kann ich tun wenn das Geld nicht reicht?'], topic: 'massnahmen' }
  if (q.includes('berechnet') || q.includes('berechnung') || q.includes('projektion')) return { reply: STATIC['Wie wird das Vermögen berechnet?'], topic: 'berechnung' }

  return {
    reply: `Das ist eine gute Frage rund um deine Vorsorgeplanung. Für eine konkrete Antwort helfen mir mehr Details – nutze gerne die Schnellfragen unten oder stelle deine Frage etwas spezifischer (z.B. «Lohnt sich ein PK-Einkauf?», «Was kostet mich die Frühpensionierung?»).`,
    topic: null,
  }
}

// ── Component ──────────────────────────────────────────────────────────────────

interface Message {
  role: 'user' | 'assistant'
  content: string
  type?: 'proactive' | 'warning' | 'answer'
  ts: number
  acknowledged?: boolean
}

interface Props {
  currentStep: StepKey
}

export default function ChatPanel({ currentStep }: Props) {
  const { person1, persons, location, hasPartner } = useStore()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [greeted, setGreeted] = useState(false)
  const [lastTopic, setLastTopic] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const prevStepRef = useRef<StepKey | null>(null)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, isTyping])

  useEffect(() => {
    if (!open || greeted || prevStepRef.current === currentStep) return
    prevStepRef.current = currentStep
    const greetings: Record<StepKey, string> = {
      situation: `Hallo! Ich beantworte dir Fragen zur Schweizer Vorsorge- und Pensionierungsplanung. Hier erfassen wir deine persönliche Ausgangslage. Was möchtest du wissen?`,
      vorsorge: `Jetzt geht es um deine Vorsorgesituation – AHV, Pensionskasse und Säule 3a. Hier steckt oft das grösste Optimierungspotenzial. Stelle mir gerne deine Fragen dazu.`,
      ausgaben: `In diesem Schritt erfassen wir dein geplantes Budget im Alter. Eine realistische Einschätzung der Ausgaben ist die Grundlage für eine belastbare Vorsorgeanalyse. Wie kann ich dir helfen?`,
      analyse: `Hier siehst du das Ergebnis deiner persönlichen Vorsorgeanalyse. Ich erkläre dir gerne die Berechnungsgrundlagen und was die Zahlen für deine Situation bedeuten.`,
    }
    setGreeted(true)
    setTimeout(() => {
      setIsTyping(true)
      setTimeout(() => {
        setIsTyping(false)
        setMessages((m) => [...m, {
          role: 'assistant',
          content: greetings[currentStep],
          type: 'proactive',
          ts: Date.now(),
        }])
      }, 1200)
    }, 800)
  }, [open, currentStep, greeted])

  async function sendMessage(text: string) {
    if (!text.trim() || isTyping) return
    setMessages((m) => [...m, { role: 'user', content: text.trim(), ts: Date.now() }])
    setInput('')
    setIsTyping(true)
    await new Promise((r) => setTimeout(r, 600 + Math.random() * 800))
    setIsTyping(false)

    // Build context from current store state
    const p1Vorsorge = persons.find(p => p.id === 1) || persons[0]
    const ctx: ChatCtx = {
      age: calcAge(person1.dob),
      retireAge: person1.retireAge || 65,
      income: p1Vorsorge.income || 0,
      hasPK: p1Vorsorge.hasPK,
      pkCapital: p1Vorsorge.pkCapital || 0,
      pkCurrentCapital: p1Vorsorge.pkCurrentCapital || 0,
      pkMaxGuthaben: p1Vorsorge.pkMaxGuthaben || 0,
      pkRate: p1Vorsorge.pkRate || 5.4,
      pkBezugsart: p1Vorsorge.pkBezugsart || 'rente',
      balance3a: p1Vorsorge.balance3a || 0,
      yearly3a: p1Vorsorge.yearly3a || 0,
      has3a: p1Vorsorge.has3a,
      ahvBezugAge: p1Vorsorge.ahvBezugAge || 65,
      canton: location?.kanton || null,
      hasPartner,
      lastTopic,
    }

    const { reply, topic } = getAutoResponse(text.trim(), ctx)
    if (topic) setLastTopic(topic)
    setMessages((m) => [...m, { role: 'assistant', content: reply, type: 'answer', ts: Date.now() }])
  }

  const quick = QUICK_QUESTIONS[currentStep] || []

  return (
    <>
      <button
        className="ww-chat-fab"
        onClick={() => setOpen(v => !v)}
        aria-label={open ? 'Assistent schliessen' : 'Assistent öffnen'}
        aria-expanded={open}
        aria-controls="ww-chat-panel"
        style={{ display: open ? 'none' : undefined }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span>Assistent</span>
        {messages.length > 0 && <span className="ww-chat-fab-dot" />}
      </button>

      {open && (
        <aside
          id="ww-chat-panel"
          className="ww-chat-panel"
          role="dialog"
          aria-modal="false"
          aria-label="WealthWise Assistent"
        >
          <header className="ww-chat-head">
            <div className="ww-chat-head-left">
              <div className="ww-chat-avatar">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              <div>
                <div className="ww-chat-title">Assistent</div>
                <div className="ww-chat-sub">{isTyping ? 'schreibt …' : 'online'}</div>
              </div>
            </div>
            <button className="ww-chat-close" onClick={() => setOpen(false)} aria-label="Schliessen">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </header>

          <div className="ww-chat-body" ref={scrollRef} aria-live="polite" aria-label="Chat-Nachrichten" role="log">
            {messages.length === 0 && !isTyping && (
              <div className="ww-chat-empty">
                <div className="ww-chat-empty-icon">💬</div>
                <div className="ww-chat-empty-title">Ich bin hier, falls du Fragen hast.</div>
                <div className="ww-chat-empty-sub">
                  Ich beantworte Fragen zur Schweizer Vorsorge – konkret, auf deine Daten bezogen.
                </div>
              </div>
            )}

            {messages.map((m, i) => {
              if (m.role === 'user') {
                return (
                  <div key={i} className="ww-msg ww-msg-user">
                    <div className="ww-msg-bubble">{m.content}</div>
                  </div>
                )
              }
              if (m.type === 'proactive' || m.type === 'warning') {
                const isWarn = m.type === 'warning'
                return (
                  <div key={i} className={`ww-msg ww-msg-hint ${isWarn ? 'warn' : 'info'} ${m.acknowledged ? 'opacity-60' : ''}`}>
                    <div className="ww-msg-hint-head">
                      {isWarn ? '⚠️' : '💡'}
                      <span>{isWarn ? 'Achtung' : 'Hinweis'}</span>
                    </div>
                    <div className="ww-msg-hint-body">{m.content}</div>
                    {!m.acknowledged && (
                      <div className="ww-msg-hint-actions">
                        <button className="ww-hint-btn ghost" onClick={() => sendMessage('Kannst du mehr dazu sagen?')}>
                          Mehr erfahren
                        </button>
                        <button className="ww-hint-btn primary" onClick={() =>
                          setMessages((ms) => ms.map((msg, j) => j === i ? { ...msg, acknowledged: true } : msg))}>
                          Verstanden ✓
                        </button>
                      </div>
                    )}
                  </div>
                )
              }
              return (
                <div key={i} className="ww-msg ww-msg-assistant">
                  <div className="ww-msg-bubble" style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                </div>
              )
            })}

            {isTyping && (
              <div className="ww-msg ww-msg-assistant ww-typing">
                <div className="ww-msg-bubble"><span /><span /><span /></div>
              </div>
            )}
          </div>

          {quick.length > 0 && (
            <div className="ww-chat-quick">
              {quick.map((q) => (
                <button key={q} className="ww-chat-quick-chip" onClick={() => sendMessage(q)} disabled={isTyping}>
                  {q}
                </button>
              ))}
            </div>
          )}

          <form className="ww-chat-input" onSubmit={(e) => { e.preventDefault(); sendMessage(input) }}>
            <input
              type="text"
              placeholder="Frage stellen …"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isTyping}
              aria-label="Nachricht eingeben"
            />
            <button type="submit" disabled={!input.trim() || isTyping}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </form>

          <footer className="ww-chat-foot">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            Unverbindliche Informationen – keine Finanzberatung.
          </footer>
        </aside>
      )}
    </>
  )
}
