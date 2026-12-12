// PDF export via html2canvas + jsPDF directly.
// Text is rendered by the browser's own font engine, so umlauts (ä ö ü etc.)
// are always correct — no TTF embedding needed.

import type { ProAnalysisResult } from './cashflow'
import { track } from './analytics'

export interface PdfData {
  person1Name: string
  person2Name?: string
  location?: { plz: string; ort: string; kanton: string }
  retirementAge1: number
  retirementAge2?: number
  analysis: ProAnalysisResult
  monthlyBudget: number
  surplusAfterTax?: number
  displayPkMonthly?: number
  retirementTaxMonthly?: number
  freeAssets?: number
  riskProfile?: 'conservative' | 'balanced' | 'growth'
  canton?: string
  kirchensteuer?: boolean
  konfession?: string
  wealthAtRetirement?: number
  depletionAge?: number | null
  pkCapital1?: number
  pkRate1?: number
  balance3a1?: number
  fzBalance1?: number
  hasProperty?: boolean
  propertyValue?: number
  hasPK?: boolean
  scenarios?: {
    optimistic: ProAnalysisResult
    neutral: ProAnalysisResult
    pessimistic: ProAnalysisResult
  }
  wealthBreakdown?: {
    sparkontoProj: number
    wertProj: number
    p3a: number
    pkCap: number
    fzCap: number
    propEquity: number
    accSavings: number
    total: number
  }
  ahvChoiceLabel?: string
  pkChoiceLabel?: string
  withdrawalStrategyLabel?: string
  taxData?: {
    annualRetirementTax: number
    marginalRate: number
    pkVariant?: {
      rente: { annual: number }
      kapital: { oneTime: number; annual: number }
      mix: { oneTime: number; annual: number }
    }
    thirdPillarSavings?: number
    thirdPillarWorstTax?: number
    thirdPillarOptimalTax?: number
  }
  pkEinkaufData?: {
    proJahr: number
    effJahre: number
    total: number
    taxSaving: number
    marginalRate: number
    renteMonatBefore: number
    renteMonatAfter: number
  }
}

// ── Colours ───────────────────────────────────────────────────────────────────

const C = {
  navy:   '#1a2b4a',
  navy2:  '#2e4878',
  green:  '#15803d',
  red:    '#b91c1c',
  amber:  '#92400e',
  ink:    '#0f172a',
  ink5:   '#64748b',
  ink1:   '#f8fafc',
  border: '#e2e8f0',
  white:  '#ffffff',
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'")
}

function pageDiv(content: string, isFirst = false): string {
  const breakStyle = isFirst ? '' : 'break-before:page;'
  return `<div class="pdf-page" style="${breakStyle}width:210mm;min-height:297mm;padding:14mm 18mm;box-sizing:border-box;background:white;font-family:system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:10px;color:${C.ink}">${content}</div>`
}

function pageHeader(names: string, dateStr: string, pageNum: number): string {
  return `<div style="background:${C.navy};color:white;margin:-14mm -18mm 10mm;padding:7px 18mm">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div><strong style="font-size:9px">WealthWise</strong> <span style="font-size:8px;color:#a0c0e0">Persönliche Vorsorgeanalyse</span></div>
      <div style="font-size:8px;color:#a0c0e0">${names}</div>
      <div style="font-size:8px;color:#a0c0e0">${dateStr} · Seite ${pageNum}</div>
    </div>
  </div>`
}

function sectionBar(title: string, subtitle?: string): string {
  return `<div style="background:${C.navy};color:white;padding:7px 12px;border-radius:4px;margin:10px 0 ${subtitle ? 3 : 8}px">
    <span style="font-size:13px;font-weight:700">${title}</span>
  </div>${subtitle ? `<p style="font-size:8.5px;color:${C.ink5};margin:0 0 8px">${subtitle}</p>` : ''}`
}

function subBar(title: string): string {
  return `<div style="background:${C.navy2};color:white;padding:5px 12px;border-radius:3px;margin:6px 0 8px">
    <span style="font-size:11px;font-weight:700">${title}</span>
  </div>`
}

function tableRow(label: string, value: string, opts: { bold?: boolean; color?: string; bg?: string } = {}): string {
  const { bold = false, color = C.ink, bg = 'transparent' } = opts
  const fw = bold ? '700' : '400'
  return `<tr style="background:${bg}">
    <td style="padding:5px 8px;font-size:9.5px;font-weight:${fw};color:${bold ? C.navy : color}">${label}</td>
    <td style="padding:5px 8px;text-align:right;font-size:9.5px;font-weight:${fw};color:${color}">${value}</td>
  </tr>`
}

// ── Scenario SVG chart ─────────────────────────────────────────────────────────

function buildScenarioSvg(data: PdfData): string {
  if (!data.scenarios) {
    return `<p style="color:${C.ink5};font-style:italic;font-size:10px">Szenarien-Daten nicht verfügbar.</p>`
  }
  const ra = data.retirementAge1
  const maxAge = 95
  const ageRange = maxAge - ra
  const W = 700, H = 200, padL = 46, padB = 26, padT = 8, padR = 8
  const plotW = W - padL - padR
  const plotH = H - padB - padT

  const scens = [
    { rows: data.scenarios.optimistic.yearlyCashflow,  color: '#15803d', label: 'Optimistisch (5% / 1%)',  broke: data.scenarios.optimistic.ageWhenBroke },
    { rows: data.scenarios.neutral.yearlyCashflow,     color: '#1e3a8a', label: 'Neutral (3.5% / 1.5%)',   broke: data.scenarios.neutral.ageWhenBroke },
    { rows: data.scenarios.pessimistic.yearlyCashflow, color: '#c2410c', label: 'Pessimistisch (1% / 2.5%)', broke: data.scenarios.pessimistic.ageWhenBroke },
  ]

  const allW = scens.flatMap(s =>
    s.rows.filter(r => r.age >= ra && r.age <= maxAge).map(r => Math.max(0, r.wealthEndOfYear) + (r.wealthImmobilien || 0))
  )
  const maxWealth = Math.max(...allW, 1)
  const tickSz = maxWealth > 5e6 ? 2e6 : maxWealth > 2e6 ? 1e6 : maxWealth > 1e6 ? 5e5 : maxWealth > 5e5 ? 25e4 : 1e5
  const yMax = Math.ceil(maxWealth / tickSz) * tickSz

  const xA = (age: number) => padL + ((age - ra) / ageRange) * plotW
  const yW = (w: number) => padT + plotH - (Math.max(0, w) / yMax) * plotH

  let svg = `<svg width="${W}" height="${H + 28}" style="display:block;overflow:visible" xmlns="http://www.w3.org/2000/svg">`
  svg += `<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#f8fafc" stroke="${C.border}" stroke-width="0.5"/>`

  // Y grid + labels
  for (let i = 0; i <= 5; i++) {
    const val = (yMax / 5) * i
    const gy = yW(val)
    if (i > 0) svg += `<line x1="${padL}" y1="${gy}" x2="${padL + plotW}" y2="${gy}" stroke="#d1d9e6" stroke-width="0.5" stroke-dasharray="4 3"/>`
    const lbl = val >= 1e6 ? `${(val / 1e6).toFixed(1)}M` : val >= 1e3 ? `${Math.round(val / 1e3)}k` : `${val}`
    svg += `<text x="${padL - 3}" y="${gy + 3.5}" text-anchor="end" fill="${C.ink5}" font-size="9" font-family="system-ui,sans-serif">${lbl}</text>`
  }

  // X axis labels
  for (let a = ra; a <= maxAge; a += 5) {
    const ax = xA(a)
    svg += `<line x1="${ax}" y1="${padT}" x2="${ax}" y2="${padT + plotH}" stroke="#d1d9e6" stroke-width="0.5" stroke-dasharray="4 3"/>`
    svg += `<text x="${ax}" y="${padT + plotH + 14}" text-anchor="middle" fill="${C.ink5}" font-size="9" font-family="system-ui,sans-serif">${a}</text>`
  }

  // Lines
  scens.forEach(sc => {
    const pts = sc.rows.filter(r => r.age >= ra && r.age <= maxAge)
    if (pts.length < 2) return
    let d = ''
    pts.forEach((r, i) => {
      const x = xA(r.age)
      const y = yW((r.wealthEndOfYear || 0) + (r.wealthImmobilien || 0))
      d += i === 0 ? `M${x} ${y}` : ` L${x} ${y}`
    })
    svg += `<path d="${d}" fill="none" stroke="${sc.color}" stroke-width="2.2" stroke-linejoin="round"/>`
    if (sc.broke && sc.broke < 99) {
      const bx = xA(Math.min(sc.broke, maxAge))
      svg += `<line x1="${bx}" y1="${padT}" x2="${bx}" y2="${padT + plotH}" stroke="${sc.color}" stroke-width="1" stroke-dasharray="5 3" opacity="0.7"/>`
    }
  })

  // Legend
  const legY = padT + plotH + 26
  scens.forEach((sc, i) => {
    const lx = padL + i * 220
    const brokeLabel = sc.broke == null || sc.broke >= 99 ? 'Reicht bis 95+' : `Aufgebraucht Alter ${sc.broke}`
    svg += `<rect x="${lx}" y="${legY - 7}" width="18" height="4" fill="${sc.color}" rx="1.5"/>`
    svg += `<text x="${lx + 22}" y="${legY - 1}" fill="${C.ink}" font-size="9.5" font-family="system-ui,sans-serif" font-weight="600">${sc.label}</text>`
    svg += `<text x="${lx + 22}" y="${legY + 10}" fill="${sc.color}" font-size="8.5" font-family="system-ui,sans-serif">${brokeLabel}</text>`
  })

  svg += `</svg>`
  return svg
}

// ── Page builders ─────────────────────────────────────────────────────────────

function buildPage1(data: PdfData): string {
  const { analysis } = data
  const ahvInkl13  = Math.round(analysis.ahv.combinedYearlyInkl13 / 12)
  const pkMonthly  = data.displayPkMonthly ?? analysis.pk.combinedMonthly
  const total      = ahvInkl13 + pkMonthly
  const surplus    = data.surplusAfterTax ?? analysis.surplus
  const names      = data.person2Name ? `${data.person1Name} & ${data.person2Name}` : data.person1Name
  const dateStr    = new Date().toLocaleDateString('de-CH')
  const riskLabel  = data.riskProfile === 'conservative' ? 'Konservativ' : data.riskProfile === 'growth' ? 'Wachstum' : 'Ausgewogen'
  const vColor     = analysis.verdict === 'green' ? C.green : analysis.verdict === 'yellow' ? C.amber : C.red
  const vLabel     = analysis.verdict === 'green' ? 'Gut aufgestellt' : analysis.verdict === 'yellow' ? 'Anpassungen empfohlen' : 'Handlungsbedarf'
  const depAge     = data.depletionAge ?? (analysis.ageWhenBroke ?? 99)
  const depColor   = depAge >= 90 ? C.green : depAge >= 85 ? C.amber : C.red
  const covPct     = data.monthlyBudget > 0 ? Math.round((total / data.monthlyBudget) * 100) : 0
  const covColor   = covPct >= 100 ? C.green : covPct >= 70 ? C.amber : C.red
  const sColor     = surplus >= 0 ? C.green : C.red
  const sSign      = surplus >= 0 ? '+' : '−'

  let h = `<div style="background:${C.navy};color:white;margin:-14mm -18mm 0;padding:9px 18mm">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div><strong>WealthWise</strong> <span style="color:#a0c0f0;font-size:10px">Digitale Vorsorgeplanung Schweiz</span></div>
      <div style="color:#a0c0f0;font-size:10px">${dateStr}</div>
    </div>
  </div>
  <div style="background:${C.navy2};height:3px;margin:-14mm -18mm 14mm"></div>`

  h += `<h1 style="font-size:22px;color:${C.navy};margin:0 0 4px;font-weight:800">Persönliche Vorsorgeanalyse</h1>
    <div style="font-size:14px;color:${C.ink};margin-bottom:3px">${names}</div>
    ${data.location ? `<div style="font-size:10px;color:${C.ink5}">${data.location.ort}, Kanton ${data.location.kanton}</div>` : ''}
    <div style="border-top:2px solid ${C.navy};margin:10px 0 12px"></div>`

  h += `<div style="background:${vColor};color:white;padding:10px 14px;border-radius:6px;display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
    <strong style="font-size:13px">${vLabel}</strong>
    <div style="text-align:right;font-size:10px">
      <div>Score ${analysis.sustainabilityScore}/100</div>
      <div>${sSign}CHF ${fmt(surplus)}/Mt.</div>
    </div>
  </div>`

  const chips = [['Pensionierung', `${data.retirementAge1} Jahre`], ['Risikoprofil', riskLabel], ['Kanton', data.location?.kanton ?? (data.canton ?? '–')], ['Datum', dateStr]]
  h += `<div style="display:flex;gap:6px;margin-bottom:14px">${chips.map(([l, v]) =>
    `<div style="flex:1;background:${C.ink1};padding:8px;border-radius:4px;text-align:center">
      <div style="font-size:8px;color:${C.ink5}">${l}</div>
      <div style="font-size:10px;font-weight:700;color:${C.navy}">${v}</div>
    </div>`).join('')}</div>`

  h += sectionBar('Zusammenfassung', 'Deine Vorsorgesituation auf einen Blick')
  const kpis = [
    { l: 'Monatliche Situation', v: `${sSign}CHF ${fmt(surplus)}/Mt.`, s: surplus >= 0 ? 'Überschuss nach Pensionierung' : 'Lücke pro Monat', c: sColor },
    { l: 'Vermögen reicht bis', v: depAge >= 99 ? 'Alter 95+' : `Alter ${depAge}`, s: 'Stat. Lebenserwartung ~85–87 J.', c: depColor },
    { l: 'Deckungsgrad Renten', v: `${covPct}%`, s: `CHF ${fmt(total)} / CHF ${fmt(data.monthlyBudget)}/Mt.`, c: covColor },
  ]
  h += `<div style="display:flex;gap:6px;margin-bottom:14px">${kpis.map(k =>
    `<div style="flex:1;border:1.5px solid ${C.border};border-radius:5px;padding:12px 8px;text-align:center;background:white;position:relative;overflow:hidden">
      <div style="position:absolute;top:0;left:20%;right:20%;height:2.5px;background:${k.c};border-radius:0 0 3px 3px"></div>
      <div style="font-size:8.5px;color:${C.ink5};margin-bottom:6px">${k.l}</div>
      <div style="font-size:15px;font-weight:700;color:${k.c};margin-bottom:3px">${k.v}</div>
      <div style="font-size:7.5px;color:${C.ink5}">${k.s}</div>
    </div>`).join('')}</div>`

  h += sectionBar('Einnahmen & Ausgaben im Ruhestand')
  const pct2 = data.monthlyBudget > 0 ? Math.round(total / data.monthlyBudget * 100) : 0
  h += `<table style="width:100%;border-collapse:collapse">
    <tr style="background:${C.ink1}">
      <td style="padding:6px 8px">
        <div style="font-size:10px">AHV (1. Säule, inkl. 13. Monatsrente)</div>
        <div style="font-size:8px;color:${C.ink5}">Basisrente: CHF ${fmt(analysis.ahv.combinedMonthly)}/Mt. + 13. Rente: CHF ${fmt(Math.round(analysis.ahv.combinedMonthly / 12))}/Mt.</div>
      </td>
      <td style="padding:6px 8px;text-align:right;font-size:10px">CHF ${fmt(ahvInkl13)}/Mt.</td>
    </tr>
    <tr style="background:white">
      <td style="padding:5px 8px;font-size:10px">Pensionskasse (2. Säule)</td>
      <td style="padding:5px 8px;text-align:right;font-size:10px">CHF ${fmt(pkMonthly)}/Mt.</td>
    </tr>
    <tr style="background:${C.navy};color:white">
      <td style="padding:6px 8px">
        <div style="font-size:10px;font-weight:700">Total Renteneinnahmen</div>
        <div style="font-size:8px;color:#b0c8f0">${pct2}% des monatlichen Bedarfs</div>
      </td>
      <td style="padding:6px 8px;text-align:right;font-size:10px;font-weight:700">CHF ${fmt(total)}/Mt.</td>
    </tr>
    <tr style="background:${C.ink1}">
      <td style="padding:5px 8px;font-size:10px">Monatliches Budget</td>
      <td style="padding:5px 8px;text-align:right;font-size:10px">−CHF ${fmt(data.monthlyBudget)}/Mt.</td>
    </tr>
    ${data.retirementTaxMonthly && data.retirementTaxMonthly > 0 ? `
    <tr style="background:white">
      <td style="padding:5px 8px;font-size:10px">Einkommenssteuer (geschätzt)</td>
      <td style="padding:5px 8px;text-align:right;font-size:10px;color:${C.red}">−CHF ${fmt(data.retirementTaxMonthly)}/Mt.</td>
    </tr>` : ''}
  </table>
  <div style="background:${surplus >= 0 ? '#ecfdf5' : '#fef2f2'};border-radius:5px;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;margin-top:5px">
    <strong style="font-size:11px;color:${sColor}">${surplus >= 0 ? 'Monatlicher Überschuss (n. St.)' : 'Monatliche Vorsorgelücke (n. St.)'}</strong>
    <strong style="font-size:12px;color:${sColor}">${sSign}CHF ${fmt(surplus)}/Mt.</strong>
  </div>`

  return pageDiv(h, true)
}

function buildPage2(data: PdfData): string {
  const { analysis } = data
  const names   = data.person2Name ? `${data.person1Name} & ${data.person2Name}` : data.person1Name
  const dateStr = new Date().toLocaleDateString('de-CH')
  const riskLabel = data.riskProfile === 'conservative' ? 'Konservativ' : data.riskProfile === 'growth' ? 'Wachstum' : 'Ausgewogen'

  let h = pageHeader(names, dateStr, 2)
  h += sectionBar('Vermögensverlauf', `Vermögensentwicklung bis Alter 95 · Risikoprofil: ${riskLabel}`)
  h += buildScenarioSvg(data)
  h += sectionBar('Szenarien im Vergleich')

  const scens = [
    { l: 'Optimistisch', c: C.green, rate: '5.0%', infl: '1.0%', s: data.scenarios?.optimistic },
    { l: 'Neutral',      c: C.navy,  rate: '3.5%', infl: '1.5%', s: data.scenarios?.neutral },
    { l: 'Pessimistisch',c: C.red,   rate: '1.0%', infl: '2.5%', s: data.scenarios?.pessimistic },
  ]
  h += `<table style="width:100%;border-collapse:collapse">
    <thead><tr style="background:${C.navy};color:white">
      <th style="padding:6px 8px;text-align:left;font-size:9px">Szenario</th>
      <th style="padding:6px 8px;text-align:left;font-size:9px">Rendite / Inflation</th>
      <th style="padding:6px 8px;text-align:right;font-size:9px">Vermögen Alter 80</th>
      <th style="padding:6px 8px;text-align:right;font-size:9px">Vermögen Alter 90</th>
      <th style="padding:6px 8px;text-align:right;font-size:9px">Reicht bis</th>
    </tr></thead><tbody>`

  scens.forEach((sc, i) => {
    const bg = i % 2 === 0 ? C.ink1 : 'white'
    const broke = sc.s?.ageWhenBroke
    const w80 = sc.s?.yearlyCashflow?.find(r => r.age === 80)?.wealthEndOfYear ?? 0
    const w90 = sc.s?.yearlyCashflow?.find(r => r.age === 90)?.wealthEndOfYear ?? 0
    const brokeLabel = broke == null || broke >= 99 ? 'Bis 95+' : `Bis Alter ${broke}`
    h += `<tr style="background:${bg}">
      <td style="padding:6px 5px 6px 8px">
        <span style="display:inline-block;width:9px;height:9px;background:${sc.c};border-radius:2px;margin-right:6px;vertical-align:middle"></span>
        <strong style="font-size:9.5px">${sc.l}</strong>
      </td>
      <td style="padding:6px 8px;font-size:9px">${sc.rate} / ${sc.infl}</td>
      <td style="padding:6px 8px;text-align:right;font-size:9px;color:${w80 > 0 ? C.green : C.red}">${w80 > 0 ? `CHF ${fmt(w80)}` : 'Aufgezehrt'}</td>
      <td style="padding:6px 8px;text-align:right;font-size:9px;color:${w90 > 0 ? C.green : C.red}">${w90 > 0 ? `CHF ${fmt(w90)}` : 'Aufgezehrt'}</td>
      <td style="padding:6px 8px;text-align:right;font-size:9px">${brokeLabel}</td>
    </tr>`
  })
  h += `</tbody></table>`
  return pageDiv(h)
}

function buildPage3(data: PdfData): string {
  const names   = data.person2Name ? `${data.person1Name} & ${data.person2Name}` : data.person1Name
  const dateStr = new Date().toLocaleDateString('de-CH')

  let h = pageHeader(names, dateStr, 3)
  h += sectionBar('Vermögen bei Pensionierung', 'Aufschlüsselung der Vermögenskomponenten')

  if (data.wealthBreakdown) {
    const wb = data.wealthBreakdown
    const rows: [string, number][] = [
      ['Sparkonto / Bankguthaben (proj.)', wb.sparkontoProj],
      ['Wertschriften (proj.)', wb.wertProj],
      ['Säule 3a (proj. bei Pensionierung)', wb.p3a],
      ['PK-Kapitalbezug (brutto)', wb.pkCap],
      ['Freizügigkeitsguthaben (proj.)', wb.fzCap],
      ['Wohneigentum (Nettowert)', wb.propEquity],
      ['Angesparte Ersparnisse (proj.)', wb.accSavings],
    ].filter(r => (r[1] as number) > 0) as [string, number][]

    h += `<table style="width:100%;border-collapse:collapse">
      ${rows.map(([l, v], i) => tableRow(l, `CHF ${fmt(v)}`, { bg: i % 2 === 0 ? C.ink1 : 'white' })).join('')}
      <tr style="background:${C.navy};color:white">
        <td style="padding:6px 8px;font-size:10px;font-weight:700">Total Vermögen bei Pensionierung</td>
        <td style="padding:6px 8px;text-align:right;font-size:10px;font-weight:700">CHF ${fmt(wb.total)}</td>
      </tr>
    </table>
    <p style="font-size:8px;color:${C.ink5};margin:4px 0 10px">(inkl. Projektion bis Pensionierungsalter)</p>`
  } else if (data.wealthAtRetirement && data.wealthAtRetirement > 0) {
    const fallback: [string, string][] = [
      ...(data.freeAssets ? [['Bankguthaben / Sparkonten', `CHF ${fmt(data.freeAssets)}`] as [string, string]] : []),
      ...(data.balance3a1 ? [['Säule 3a (proj.)', `CHF ${fmt(data.balance3a1)}`] as [string, string]] : []),
      ...(data.fzBalance1 ? [['Freizügigkeitsguthaben', `CHF ${fmt(data.fzBalance1)}`] as [string, string]] : []),
      ...(data.pkCapital1 ? [['PK-Kapitalbezug (brutto)', `CHF ${fmt(data.pkCapital1)}`] as [string, string]] : []),
      ['Total Vermögen bei Pensionierung', `CHF ${fmt(data.wealthAtRetirement)}`],
    ]
    h += `<table style="width:100%;border-collapse:collapse">
      ${fallback.map(([l, v], i) => {
        const isLast = i === fallback.length - 1
        return isLast
          ? `<tr style="background:${C.navy};color:white"><td style="padding:6px 8px;font-size:10px;font-weight:700">${l}</td><td style="padding:6px 8px;text-align:right;font-size:10px;font-weight:700">${v}</td></tr>`
          : tableRow(l, v, { bg: i % 2 === 0 ? C.ink1 : 'white' })
      }).join('')}
    </table>`
  }

  if (data.retirementAge1 < 65) {
    const bridge = 65 - data.retirementAge1
    const cost = bridge * data.monthlyBudget * 12
    h += sectionBar('Frühpensionierung', `${bridge} Jahr(e) vor Altersrente 65`)
    h += `<table style="width:100%;border-collapse:collapse">
      ${[
        ['Überbrückungsjahre (bis AHV-Alter 65)', `${bridge} Jahr(e)`],
        ['Geschätzte Überbrückungskosten', `CHF ${fmt(cost)}`],
        ['AHV-Vorbezug ab 62 möglich', 'Kürzung: 6.8% pro Jahr (lebenslang)'],
        ['AHV-Nichterwerbstätige Beitrag (ca.)', `CHF ${fmt(Math.round(data.monthlyBudget * 0.12 * 12))}/Jahr`],
      ].map(([l, v], i) => tableRow(l, v, { bg: i % 2 === 0 ? C.ink1 : 'white' })).join('')}
    </table>
    <div style="background:#fffbeb;border-radius:5px;padding:10px 14px;margin-top:8px;font-size:9px;color:#78350f">
      Hinweis: Frühpensionierung erfordert genügendes Privatvermögen zur Überbrückung. PK-Rente wird früher ausgezahlt (ggf. mit Kürzung). AHV-Beiträge als Nichterwerbstätige weiter entrichten.
    </div>`
  }

  return pageDiv(h)
}

function buildPage4(data: PdfData): string {
  const { analysis } = data
  const names      = data.person2Name ? `${data.person1Name} & ${data.person2Name}` : data.person1Name
  const dateStr    = new Date().toLocaleDateString('de-CH')
  const pkMonthly  = data.displayPkMonthly ?? analysis.pk.combinedMonthly
  const ahvInkl13  = Math.round(analysis.ahv.combinedYearlyInkl13 / 12)
  const total      = ahvInkl13 + pkMonthly
  const isCouple   = !!(analysis.ahv.person2 && data.person2Name)

  let h = pageHeader(names, dateStr, 4)
  h += sectionBar('Vorsorgeübersicht', 'Deine drei Vorsorgesäulen im Detail')

  // 1. Säule
  h += subBar('1. Säule · AHV / IV')
  const ahvRows: [string, string, boolean][] = [
    [isCouple ? 'AHV-Rente Person 1' : 'AHV-Rente', `CHF ${fmt(analysis.ahv.person1?.monthlyRente ?? 0)}/Mt.`, false],
    ...(isCouple ? [[`AHV-Rente Person 2`, `CHF ${fmt(analysis.ahv.person2?.monthlyRente ?? 0)}/Mt.`, false] as [string, string, boolean]] : []),
    ...(analysis.ahv.plafonReduction > 0 ? [[`Plafonierung (Ehepaar)`, `−CHF ${fmt(analysis.ahv.plafonReduction)}/Mt.`, false] as [string, string, boolean]] : []),
    ['13. AHV-Rente (auf 12 Mt. verteilt)', `+CHF ${fmt(Math.round(analysis.ahv.combinedMonthly / 12))}/Mt.`, false],
    ['Total AHV inkl. 13. Rente', `CHF ${fmt(ahvInkl13)}/Mt.`, true],
  ]
  h += `<table style="width:100%;border-collapse:collapse;margin-bottom:10px">
    ${ahvRows.map(([l, v, bold], i) => tableRow(l, v, { bold, bg: bold ? C.ink1 : i % 2 === 0 ? 'white' : C.ink1 })).join('')}
  </table>`

  // 2. Säule
  h += subBar('2. Säule · Pensionskasse')
  const pkRows: [string, string, boolean][] = [
    ...(data.pkCapital1 && data.pkCapital1 > 0 ? [[isCouple ? 'PK-Kapitalbezug P1' : 'PK-Kapitalbezug (brutto)', `CHF ${fmt(data.pkCapital1)}`, false] as [string, string, boolean]] : []),
    ...(pkMonthly > 0 ? [[isCouple ? 'PK-Rente Person 1' : 'PK-Rente', `CHF ${fmt(pkMonthly)}/Mt.`, false] as [string, string, boolean]] : []),
    ...(data.pkRate1 ? [[`Umwandlungssatz`, `${data.pkRate1}%`, false] as [string, string, boolean]] : []),
    ['Total PK-Rente', `CHF ${fmt(pkMonthly)}/Mt.`, true],
  ]
  h += `<table style="width:100%;border-collapse:collapse;margin-bottom:10px">
    ${pkRows.map(([l, v, bold], i) => tableRow(l, v, { bold, bg: bold ? C.ink1 : i % 2 === 0 ? 'white' : C.ink1 })).join('')}
  </table>`

  // 3. Säule
  h += subBar('3. Säule · Privates Vorsorgevermögen')
  const p3Rows: [string, string][] = [
    ...(data.balance3a1 && data.balance3a1 > 0 ? [['Säule 3a (bei Pensionierung)', `CHF ${fmt(data.balance3a1)}`] as [string, string]] : []),
    ...(data.fzBalance1 && data.fzBalance1 > 0 ? [['Freizügigkeitsguthaben (bei Pensionierung)', `CHF ${fmt(data.fzBalance1)}`] as [string, string]] : []),
    ...(data.hasProperty ? [['Wohneigentum (Marktwert)', `CHF ${fmt(data.propertyValue ?? 0)}`] as [string, string]] : []),
  ]
  if (p3Rows.length === 0) {
    h += `<p style="font-size:9px;color:${C.ink5};font-style:italic;padding:4px 8px;margin-bottom:8px">Keine privaten Vorsorgewerte erfasst.</p>`
  } else {
    h += `<table style="width:100%;border-collapse:collapse;margin-bottom:8px">
      ${p3Rows.map(([l, v], i) => tableRow(l, v, { bg: i % 2 === 0 ? C.ink1 : 'white' })).join('')}
    </table>`
  }

  h += `<div style="background:${C.navy};color:white;padding:8px 12px;border-radius:4px;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
    <div>
      <div style="font-size:10px;font-weight:700">Total monatliches Renteneinkommen</div>
      <div style="font-size:8px;color:#b0c8f0">Pensionierungsalter ${data.retirementAge1} Jahre · AHV inkl. 13. Rente + PK</div>
    </div>
    <div style="font-size:12px;font-weight:700">CHF ${fmt(total)}/Mt.</div>
  </div>`

  if (data.taxData) {
    const td = data.taxData
    h += sectionBar('Steueranalyse', 'Steuerliche Auswirkungen im Ruhestand')
    h += `<table style="width:100%;border-collapse:collapse;margin-bottom:10px">
      ${tableRow('Einkommenssteuer im Ruhestand (geschätzt)', `CHF ${fmt(td.annualRetirementTax)}/Jahr`, { bg: C.ink1, color: C.red })}
      ${tableRow('Grenzsteuersatz', `${Math.round(td.marginalRate * 100)}%`, { bg: 'white' })}
    </table>`

    if (td.pkVariant) {
      h += `<p style="font-size:10px;font-weight:700;color:${C.navy};margin:6px 0 4px">PK-Bezugsvarianten: Steuervergleich</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px">
        <thead><tr style="background:${C.navy2};color:white">
          <th style="padding:5px 8px;text-align:left;font-size:9px">Variante</th>
          <th style="padding:5px 8px;text-align:right;font-size:9px">Einmalige Steuer</th>
          <th style="padding:5px 8px;text-align:right;font-size:9px">Laufend/Jahr</th>
          <th style="padding:5px 8px;text-align:right;font-size:9px">Total 20 J.</th>
        </tr></thead><tbody>
        ${[
          { l: 'Vollrente',  ot: 0,                          an: td.pkVariant.rente.annual },
          { l: 'Vollkapital', ot: td.pkVariant.kapital.oneTime, an: td.pkVariant.kapital.annual },
          { l: 'Mix 50/50',  ot: td.pkVariant.mix.oneTime,   an: td.pkVariant.mix.annual },
        ].map((r, i) => `<tr style="background:${i % 2 === 0 ? C.ink1 : 'white'}">
          <td style="padding:5px 8px;font-size:9px">${r.l}</td>
          <td style="padding:5px 8px;text-align:right;font-size:9px">${r.ot > 0 ? `CHF ${fmt(r.ot)}` : '–'}</td>
          <td style="padding:5px 8px;text-align:right;font-size:9px">CHF ${fmt(r.an)}</td>
          <td style="padding:5px 8px;text-align:right;font-size:9px">CHF ${fmt(r.ot + r.an * 20)}</td>
        </tr>`).join('')}
        </tbody>
      </table>`
    }

    if (td.thirdPillarSavings != null && td.thirdPillarWorstTax != null && td.thirdPillarOptimalTax != null) {
      h += `<p style="font-size:10px;font-weight:700;color:${C.navy};margin:6px 0 4px">Säule 3a: Staffelbezug Steueroptimierung</p>
      <table style="width:100%;border-collapse:collapse">
        ${tableRow('Schlechtester Fall (alle auf einmal)', `CHF ${fmt(td.thirdPillarWorstTax)}`, { bg: C.ink1 })}
        ${tableRow('Optimaler Staffelbezug', `CHF ${fmt(td.thirdPillarOptimalTax)}`, { bg: 'white' })}
        ${tableRow('Steuerersparnis durch Staffelung', `CHF ${fmt(td.thirdPillarSavings)}`, { bold: true, bg: C.ink1, color: C.green })}
      </table>`
    }

    if (data.pkEinkaufData && data.pkEinkaufData.proJahr > 0) {
      const pk = data.pkEinkaufData
      h += `<p style="font-size:10px;font-weight:700;color:${C.navy};margin:10px 0 4px">PK-Einkauf: Steuerersparnis</p>
      <table style="width:100%;border-collapse:collapse">
        ${[
          ['Einkauf pro Jahr', `CHF ${fmt(pk.proJahr)}`],
          ['Effektive Jahre', `${pk.effJahre} Jahre`],
          ['Total Einkauf', `CHF ${fmt(pk.total)}`],
          ['Steuerersparnis gesamt', `CHF ${fmt(pk.taxSaving)}`],
          ['PK-Rente vorher', `CHF ${fmt(pk.renteMonatBefore)}/Mt.`],
          ['PK-Rente nachher', `CHF ${fmt(pk.renteMonatAfter)}/Mt.`],
        ].map(([l, v], i) => tableRow(l, v, { bg: i % 2 === 0 ? C.ink1 : 'white', bold: i === 3, color: i === 3 ? C.green : C.ink })).join('')}
      </table>`
    }
  }

  return pageDiv(h)
}

function buildPage5(data: PdfData): string {
  const { analysis } = data
  const names   = data.person2Name ? `${data.person1Name} & ${data.person2Name}` : data.person1Name
  const dateStr = new Date().toLocaleDateString('de-CH')
  const vLabel  = analysis.verdict === 'green' ? 'Gut aufgestellt' : analysis.verdict === 'yellow' ? 'Anpassungen empfohlen' : 'Handlungsbedarf'
  const vColor  = analysis.verdict === 'green' ? C.green : analysis.verdict === 'yellow' ? C.amber : C.red

  let h = pageHeader(names, dateStr, 5)
  h += sectionBar('Meine Entscheidungen', 'Deine getroffenen Vorsorgeentscheide')

  const decisions = [
    { t: 'AHV-Bezug', v: data.ahvChoiceLabel ?? 'Noch nicht gewählt',
      i: data.ahvChoiceLabel?.includes('Vorbezug') ? 'Kürzung wirkt lebenslang. Gut abwägen!'
        : data.ahvChoiceLabel?.includes('Aufschub') ? 'Erhöht Rente lebenslang. Kapital erforderlich.'
        : 'Ordentlicher Bezug mit 65.' },
    { t: 'PK-Bezug', v: data.pkChoiceLabel ?? 'Noch nicht gewählt',
      i: data.pkChoiceLabel === 'Vollrente' ? 'Lebenslange Rente, kein Kapitalrisiko.'
        : data.pkChoiceLabel === 'Vollkapitalbezug' ? 'Einmaliger Kapitalzufluss, selbst anlegen/verwalten.'
        : data.pkChoiceLabel === 'Mix 50/50' ? 'Kombination: Teils Rente, teils Kapital.'
        : 'Noch kein Entscheid getroffen.' },
    { t: 'Vermögensstrategie', v: data.withdrawalStrategyLabel ?? 'Noch nicht gewählt',
      i: data.withdrawalStrategyLabel?.includes('Vermögensverzehr') ? 'Kapital wird bis Zielalter aufgebraucht.'
        : data.withdrawalStrategyLabel?.includes('Kapitalerhalt') ? 'Nur Rendite wird konsumiert, Kapital bleibt erhalten.'
        : 'Noch kein Entscheid getroffen.' },
  ]
  decisions.forEach((d, i) => {
    h += `<div style="background:${i % 2 === 0 ? '#f5f7fc' : 'white'};border:1px solid ${C.border};border-radius:5px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;margin-bottom:7px">
      <div>
        <div style="font-size:8px;color:${C.navy2};font-weight:700;text-transform:uppercase;letter-spacing:0.06em">${d.t}</div>
        <div style="font-size:12px;font-weight:700;color:${C.navy};margin-top:3px">${d.v}</div>
      </div>
      <div style="font-size:9px;color:${C.ink5};max-width:45%;text-align:right">${d.i}</div>
    </div>`
  })

  h += sectionBar('Handlungsempfehlungen', `Priorisierte Massnahmen · Bewertung: ${vLabel}`)

  const recs = analysis.verdict === 'green' ? [
    { t: 'Säule-3a-Gelder gestaffelt beziehen.', p: 'mittel', d: 'Bezug über 3–5 Jahre nutzt den Progressionsvorteil und spart erheblich Steuern.' },
    { t: 'Anlagestrategie auf Pensionierungsrisiko prüfen.', p: 'mittel', d: 'Aktienquote 5–10 Jahre vor Pensionierung auf 40–50% reduzieren.' },
    { t: 'PK-Einkauf zur steuerlichen Optimierung prüfen.', p: 'niedrig', d: 'Steuerlich voll abzugsfähig; bei Grenzsteuersatz 25% spart CHF 50\'000 ca. CHF 12\'500 Steuern.' },
    { t: 'Nachlassplanung aktualisieren.', p: 'niedrig', d: 'Testament, PK-Begünstigungsklauseln und Lebensversicherungen regelmässig prüfen.' },
  ] : analysis.verdict === 'yellow' ? [
    { t: 'AHV-Beitragslücken schliessen.', p: 'hoch', d: 'Jedes fehlende Beitragsjahr kürzt die AHV-Rente lebenslang um ~2.3%.' },
    { t: 'PK-Einkauf prüfen.', p: 'hoch', d: 'CHF 50\'000 Einkauf spart ~CHF 12\'500 Steuern und steigert die PK-Rente nachhaltig.' },
    { t: '3a-Einzahlungen maximieren.', p: 'mittel', d: 'CHF 7\'258/Jahr (mit PK). Senkt das steuerbare Einkommen direkt.' },
    { t: 'Teilpensionierung prüfen.', p: 'mittel', d: 'Stufenpensionierung optimiert die Steuerbelastung und reduziert Einkommensverlust.' },
  ] : [
    { t: 'PK-Einkauf dringend prüfen.', p: 'hoch', d: 'Wirksamste Massnahme – steuerlich optimal und erhöht die lebenslange Rente.' },
    { t: 'AHV-Aufschub evaluieren.', p: 'hoch', d: 'Aufschub um 1 Jahr erhöht die AHV-Rente lebenslang um 5.2%.' },
    { t: 'Rentenbeginn verschieben oder Budget anpassen.', p: 'hoch', d: 'Jedes zusätzliche Erwerbsjahr verbessert AHV, PK und reduziert Vermögensverzehr.' },
    { t: 'Professionelle Vorsorgeberatung in Anspruch nehmen.', p: 'hoch', d: 'Bei kritischer Vorsorgelücke ist CFP-Beratung dringend empfohlen.' },
  ]

  recs.forEach((r, i) => {
    const pColor = r.p === 'hoch' ? C.red : r.p === 'mittel' ? C.amber : C.green
    const pLabel = r.p === 'hoch' ? 'Dringend' : r.p === 'mittel' ? 'Empfohlen' : 'Optional'
    h += `<div style="border-left:4px solid ${pColor};background:#fafafa;border-radius:0 5px 5px 0;padding:9px 14px;margin-bottom:7px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:3px">
        <span style="background:${pColor};color:white;font-size:8px;font-weight:700;padding:2px 7px;border-radius:10px;white-space:nowrap">${pLabel}</span>
        <strong style="font-size:10px;color:${C.ink}">${i + 1}. ${r.t}</strong>
      </div>
      <div style="font-size:8.5px;color:${C.ink5}">${r.d}</div>
    </div>`
  })

  return pageDiv(h)
}

function buildPage6(data: PdfData): string {
  const names   = data.person2Name ? `${data.person1Name} & ${data.person2Name}` : data.person1Name
  const dateStr = new Date().toLocaleDateString('de-CH')
  const riskLabel = data.riskProfile === 'conservative' ? 'Konservativ' : data.riskProfile === 'growth' ? 'Wachstum' : 'Ausgewogen'

  let h = pageHeader(names, dateStr, 6)
  h += sectionBar('Annahmen & Grundlagen', 'Verwendete Parameter für diese Analyse')

  const kirchensteuerVal = data.konfession
    ? ({ ohne: 'Nein', reformiert: 'Ja (evang.-ref.)', katholisch: 'Ja (röm.-kath.)', christkatholisch: 'Ja (christkath.)', anderes: 'Ja (andere)' }[data.konfession] ?? 'Nein')
    : (data.kirchensteuer ? 'Ja' : 'Nein')

  const assumptions: [string, string][] = [
    ['AHV-Daten', "Rentenskala 44, BSV 2026 · Min. CHF 14'700 / Max. CHF 29'400"],
    ['Umwandlungssatz PK', `${data.pkRate1 ?? 5.4}% (BVG-Kennzahlen 2026)`],
    ['Risikoprofil', riskLabel],
    ['Rendite Neutral', '3.5% p.a. Anlagerendite, 1.5% p.a. Inflation'],
    ['Rendite Optimistisch', '5.0% p.a. Anlagerendite, 1.0% p.a. Inflation'],
    ['Rendite Pessimistisch', '1.0% p.a. Anlagerendite, 2.5% p.a. Inflation'],
    ['Planungshorizont', 'Bis Alter 95 Jahre'],
    ['Steuerkanton', data.location?.kanton ?? (data.canton ?? '–')],
    ['Kirchensteuer', kirchensteuerVal],
    ['Steuergrundlagen', 'DBG 2026, kantonale Tarife (ESTV)'],
    ['3a-Maximum 2026', data.hasPK === false ? "CHF 36'288 p.a. (ohne PK)" : "CHF 7'258 p.a. (mit Pensionskasse)"],
    ['Lebenserwartung', 'Mann: 85 Jahre, Frau: 87 Jahre (BFS 2024)'],
  ]

  h += `<table style="width:100%;border-collapse:collapse;margin-bottom:14px">
    ${assumptions.map(([l, v], i) => `<tr style="background:${i % 2 === 0 ? C.ink1 : 'white'}">
      <td style="padding:5px 8px;font-size:9px;font-weight:700;color:${C.navy};width:40%">${l}</td>
      <td style="padding:5px 8px;font-size:9px;color:${C.ink}">${v}</td>
    </tr>`).join('')}
  </table>`

  h += `<div style="border:2px solid ${C.navy};border-radius:6px;padding:14px 18px;background:#f8f8fc">
    <h3 style="color:${C.navy};font-size:11px;margin:0 0 9px">Wichtiger Hinweis</h3>
    <p style="font-size:8.5px;color:${C.ink};margin:0 0 6px">Diese Analyse wurde von WealthWise auf Basis deiner persönlichen Angaben erstellt und dient ausschliesslich der Orientierung. Sie ersetzt keine professionelle Finanz- oder Vorsorgeberatung durch eine qualifizierte Fachperson (CFP, Vorsorgeberater).</p>
    <p style="font-size:8.5px;color:${C.ink};margin:0 0 6px">Alle Berechnungen sind Richtwerte auf Basis vereinfachter Annahmen. Änderungen der gesetzlichen Grundlagen, deiner persönlichen Situation oder der Kapitalmarktentwicklung können die Ergebnisse wesentlich beeinflussen.</p>
    <p style="font-size:8.5px;color:${C.ink};margin:0 0 6px">Für verbindliche Auskünfte wende dich an deine Pensionskasse, die zuständige Ausgleichskasse (SVA) oder einen zertifizierten Finanzplaner (fpvs.ch).</p>
    <p style="font-size:8.5px;color:${C.ink5};margin:0">Dieser Prototyp wurde im Rahmen einer Masterarbeit an der Fachhochschule Nordwestschweiz (FHNW), MAS Information Systems Management 2026, entwickelt.</p>
  </div>
  <div style="background:${C.navy};color:white;padding:8px 12px;border-radius:4px;display:flex;justify-content:space-between;align-items:center;margin-top:12px">
    <div><strong style="font-size:10px">WealthWise</strong>
      <div style="font-size:8.5px;color:#b0c8f0">Digitale Vorsorgeplanung Schweiz</div>
    </div>
    <div style="text-align:right;font-size:8.5px;color:#b0c8f0">
      <div>${dateStr}</div><div>Analyse für: ${names}</div>
    </div>
  </div>`

  return pageDiv(h)
}

// ── Main export ────────────────────────────────────────────────────────────────

export async function exportPDF(data: PdfData): Promise<void> {
  // Dynamic imports — keep heavy libs out of the main bundle
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const html2canvas = ((await import('html2canvas')) as any).default
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { jsPDF } = (await import('jspdf')) as any

  const pages = [
    buildPage1(data), buildPage2(data), buildPage3(data),
    buildPage4(data), buildPage5(data), buildPage6(data),
  ]
  const baseCSS = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; }
  `

  const filename = `WealthWise-Analyse-${(data.person1Name || 'Analyse').replace(/\s+/g, '-')}.pdf`
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const pdfW = pdf.internal.pageSize.getWidth() as number
  const pdfH = pdf.internal.pageSize.getHeight() as number

  const savedScroll = { x: window.scrollX, y: window.scrollY }
  window.scrollTo(0, 0)

  // Render each page separately to avoid opacity issues with parent containers
  for (let i = 0; i < pages.length; i++) {
    const wrapper = document.createElement('div')
    wrapper.style.cssText = 'position:absolute;top:0;left:0;width:210mm;background:white'
    wrapper.innerHTML = `<style>${baseCSS}</style>${pages[i]}`
    document.body.appendChild(wrapper)

    try {
      const canvas = await html2canvas(wrapper, {
        scale: 2, useCORS: true, logging: false, letterRendering: true,
        scrollX: 0, scrollY: 0,
        backgroundColor: '#ffffff',
        windowWidth: wrapper.offsetWidth,
        windowHeight: wrapper.scrollHeight,
      })
      const imgData = canvas.toDataURL('image/jpeg', 0.97)
      const canvasRatio = canvas.height / canvas.width
      const imgH = pdfW * canvasRatio
      if (i > 0) pdf.addPage()
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, imgH)
    } finally {
      document.body.removeChild(wrapper)
    }
  }

  pdf.save(filename)
  track('pdf_export')

  window.scrollTo(savedScroll.x, savedScroll.y)
}
