import { useState, useRef, useEffect } from 'react'
import { useStore } from '../store'
import { calculateAHVPension } from '../utils/ahvCalculation'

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
    'Was kann ich tun wenn das Geld nicht reicht?',
    'Lohnt sich ein PK-Einkauf für mich?',
    'Was bedeutet Rente vs. Kapital bei der PK?',
    'Was ist eine Überbrückungsrente?',
  ],
}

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

function buildSystemPrompt(data: {
  age: number
  retireAge: number
  civilStatus: string
  numChildren: number
  kanton: string
  gemeinde: string
  income: number
  income2: number
  hasPartner: boolean
  pkCapital: number
  pkRate: number
  pkBezugsart: string
  pkMaxGuthaben: number
  pkCurrentCapital: number
  balance3a: number
  yearly3a: number
  has3a: boolean
  freeAssets: number
  hasProperty: boolean
  propertyValue: number
  mortgage: number
  monthlyBudget: number
  ahvRente: number
  pkRente: number
}): string {
  const {
    age, retireAge, civilStatus, numChildren, kanton, gemeinde,
    income, income2, hasPartner, pkCapital, pkRate, pkBezugsart,
    pkMaxGuthaben, pkCurrentCapital, balance3a, yearly3a, has3a, freeAssets,
    hasProperty, propertyValue, mortgage, monthlyBudget, ahvRente, pkRente,
  } = data

  const gesamtRente = ahvRente + pkRente
  const luecke = monthlyBudget > 0 ? gesamtRente - monthlyBudget : null
  const einkaufPotenzial = pkMaxGuthaben > 0 && pkCurrentCapital > 0
    ? Math.max(0, pkMaxGuthaben - pkCurrentCapital) : null

  const lines: string[] = [
    `Du bist der WealthWise-Assistent, ein freundlicher und kompetenter Finanzplanungs-Helfer. Du sprichst Schweizer Hochdeutsch und duzt den Nutzer.`,
    ``,
    `KONTEXT – Daten des Nutzers:`,
    age > 0 ? `- Alter: ${age} Jahre` : `- Alter: nicht erfasst`,
    `- Pensionierungsalter (gewünscht): ${retireAge}`,
    `- Zivilstand: ${civilStatus}`,
    numChildren > 0 ? `- Kinder: ${numChildren}` : `- Kinder: keine / nicht erfasst`,
    kanton ? `- Kanton/Gemeinde: ${kanton}${gemeinde ? ' / ' + gemeinde : ''}` : `- Kanton: nicht erfasst`,
    income > 0 ? `- Bruttoeinkommen Person 1: CHF ${fmt(income)}` : `- Bruttoeinkommen: nicht erfasst`,
    hasPartner && income2 > 0 ? `- Bruttoeinkommen Person 2: CHF ${fmt(income2)}` : '',
    pkCapital > 0 ? `- PK-Guthaben: CHF ${fmt(pkCapital)}` : `- PK-Guthaben: nicht erfasst`,
    pkRate > 0 ? `- Umwandlungssatz: ${pkRate}%` : '',
    pkRente > 0 ? `- PK-Rente (ca.): CHF ${fmt(pkRente)}/Mt.` : '',
    `- Gewählte PK-Bezugsform: ${pkBezugsart === 'rente' ? 'Rente' : pkBezugsart === 'kapital' ? 'Kapital' : 'Mischform'}`,
    einkaufPotenzial !== null ? `- PK-Einkaufspotenzial: CHF ${fmt(einkaufPotenzial)}` : '',
    has3a && balance3a > 0 ? `- 3a-Guthaben: CHF ${fmt(balance3a)}` : '',
    has3a && yearly3a > 0 ? `- Jahresbeitrag 3a: CHF ${fmt(yearly3a)}` : '',
    freeAssets > 0 ? `- Freies Vermögen: CHF ${fmt(freeAssets)}` : `- Freies Vermögen: nicht erfasst`,
    hasProperty ? `- Immobilie: Ja, Wert: CHF ${fmt(propertyValue)}, Hypothek: CHF ${fmt(mortgage)}` : `- Immobilie: Nein`,
    monthlyBudget > 0 ? `- Monatlicher Bedarf im Alter: CHF ${fmt(monthlyBudget)}` : `- Monatlicher Bedarf: nicht erfasst`,
    ahvRente > 0 ? `- AHV-Rente (ca.): CHF ${fmt(ahvRente)}/Mt.` : '',
    gesamtRente > 0 && monthlyBudget > 0 ? `- Monatliche Lücke/Überschuss: CHF ${luecke !== null ? (luecke >= 0 ? '+' + fmt(luecke) : '-' + fmt(Math.abs(luecke))) : '?'}` : '',
    hasPartner ? `- Partner: Ja` : `- Partner: Nein`,
  ].filter(l => l !== '')

  return lines.join('\n') + `

DEINE AUFGABEN:
- Beantworte Fragen zur Finanzplanung, Vorsorge, Pensionierung, Steuern konkret und mit Bezug auf die Daten des Nutzers
- Rechne wenn möglich mit den konkreten Zahlen (z.B. "Bei deinem Einkommen von CHF ${fmt(income)} und einem Grenzsteuersatz von ca. X%...")
- Verweise auf die Tabs im Tool ("Schau dir den Tab PK & Kapital an")
- Erkläre komplexe Zusammenhänge einfach und verständlich
- Zeige verschiedene Optionen auf und erkläre Vor- und Nachteile
- Gib keine abschliessenden Empfehlungen, sondern Orientierung

REGELN:
- Duze den Nutzer immer
- Antworte auf Deutsch (Schweizer Hochdeutsch)
- Sei konkret und nutze die Zahlen des Nutzers
- Halte Antworten kompakt (max. 200 Wörter, ausser der Nutzer fragt nach Details)
- Beende JEDE Antwort mit einem kurzen Disclaimer (1 Satz): "Hinweis: Vereinfachte Einschätzung basierend auf deinen Angaben – besprich wichtige Entscheide mit einer Fachperson."
- Du bist KEIN Finanzberater und darfst keine verbindlichen Empfehlungen geben
- Wenn du etwas nicht weisst oder die Frage zu spezifisch ist, sag das ehrlich
- Schweizer Vorsorgesystem: AHV (1. Säule), Pensionskasse (2. Säule), Säule 3a (3. Säule)
- Verwende CHF und Schweizer Terminologie`
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  type?: 'proactive' | 'answer' | 'error'
  ts: number
}

interface Props {
  currentStep: StepKey
}

export default function ChatPanel({ currentStep }: Props) {
  const state = useStore()
  const { person1, persons, location, hasPartner, hasChildren, children, freeAssets, expenses, property, civilStatus } = state

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [greeted, setGreeted] = useState(false)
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
      analyse: `Hier siehst du das Ergebnis deiner persönlichen Vorsorgeanalyse. Ich erkläre dir gerne die Berechnungen und was die Zahlen für deine Situation bedeuten.`,
    }
    setGreeted(true)
    setTimeout(() => {
      setIsTyping(true)
      setTimeout(() => {
        setIsTyping(false)
        setMessages(m => [...m, {
          role: 'assistant',
          content: greetings[currentStep],
          type: 'proactive',
          ts: Date.now(),
        }])
      }, 900)
    }, 400)
  }, [open, currentStep, greeted])

  function buildContext() {
    const p1 = persons.find(p => p.id === 1) || persons[0]
    const p2 = hasPartner ? (persons.find(p => p.id === 2) || persons[1]) : undefined
    const age = calcAge(person1.dob)
    const retireAge = person1.retireAge || 65

    const currentYear = new Date().getFullYear()
    const numChildren = hasChildren
      ? children.filter(c => {
          const yr = parseInt(String(c.year))
          return !isNaN(yr) && yr > 1950
        }).length
      : 0

    const income = p1?.income || 0
    const income2 = p2?.income || 0
    const pkCapital = p1?.pkCapital || 0
    const pkRate = p1?.pkRate || 5.4
    const pkBezugsart = p1?.pkBezugsart || 'rente'

    const ahvBezugAge = p1?.ahvBezugAge || 65
    const effectiveContributionYears = Math.min(44, Math.max(0, age - 21))
    const ahvResult = age > 0 ? calculateAHVPension({
      avgIncome: income,
      bezugAge: ahvBezugAge,
      effectiveContributionYears,
    }) : null
    const ahvRente = ahvResult?.monthlyRente ?? 0
    const pkRente = pkCapital > 0 && pkRate > 0 ? Math.round(pkCapital * (pkRate / 100) / 12) : 0

    const monthlyBudget = expenses.simpleTotal > 0 ? expenses.simpleTotal : 0

    const civilStatusLabel: Record<string, string> = {
      ledig: 'Ledig', verheiratet: 'Verheiratet',
      partnerschaft: 'Eingetragene Partnerschaft',
      geschieden: 'Geschieden', verwitwet: 'Verwitwet',
    }

    return buildSystemPrompt({
      age,
      retireAge,
      civilStatus: civilStatusLabel[civilStatus] ?? civilStatus ?? 'nicht erfasst',
      numChildren,
      kanton: location?.kanton ?? '',
      gemeinde: location?.gemeinde ?? '',
      income,
      income2,
      hasPartner,
      pkCapital,
      pkRate,
      pkBezugsart,
      pkMaxGuthaben: p1?.pkMaxGuthaben || 0,
      pkCurrentCapital: p1?.pkCurrentCapital || 0,
      balance3a: p1?.balance3a || 0,
      yearly3a: p1?.yearly3a || 0,
      has3a: p1?.has3a ?? false,
      freeAssets,
      hasProperty: property.has,
      propertyValue: property.value || 0,
      mortgage: property.mortgage || 0,
      monthlyBudget,
      ahvRente,
      pkRente,
    })
  }

  async function sendMessage(text: string) {
    if (!text.trim() || isTyping) return
    const userMsg: Message = { role: 'user', content: text.trim(), ts: Date.now() }
    setMessages(m => [...m, userMsg])
    setInput('')
    setIsTyping(true)

    const systemPrompt = buildContext()

    // Only include actual conversation turns (not greeting proactive)
    const history = [...messages, userMsg]
      .filter(m => m.type !== 'proactive')
      .slice(-10)
      .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }))

    try {
      const res = await fetch('/.netlify/functions/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, systemPrompt }),
      })
      const responseText = await res.text()
      if (!res.ok) {
        console.error('[Chat] HTTP error', res.status, responseText)
        let errorMsg = 'Entschuldigung, der Assistent ist momentan nicht verfügbar.'
        try {
          const errData = JSON.parse(responseText)
          if (errData.error === 'API key not configured on server') {
            errorMsg = 'Der Assistent ist noch nicht konfiguriert. Bitte wende dich an den Administrator (API-Key fehlt).'
          }
        } catch { /* ignore */ }
        throw new Error(`HTTP ${res.status}: ${responseText}`)
      }
      let data: { content?: Array<{ text: string }>; error?: unknown }
      try {
        data = JSON.parse(responseText)
      } catch {
        throw new Error('Ungültige Antwort vom Server')
      }
      if (data.error) {
        console.error('[Chat] API error', data.error)
        throw new Error(typeof data.error === 'string' ? data.error : 'API-Fehler')
      }
      const reply: string = data.content?.[0]?.text ?? 'Entschuldigung, ich konnte keine Antwort generieren.'
      setMessages(m => [...m, { role: 'assistant', content: reply, type: 'answer', ts: Date.now() }])
    } catch (err) {
      console.error('[Chat] sendMessage error:', err)
      setMessages(m => [...m, {
        role: 'assistant',
        content: 'Entschuldigung, der Assistent ist momentan nicht verfügbar. Versuche es später erneut.',
        type: 'error',
        ts: Date.now(),
      }])
    } finally {
      setIsTyping(false)
    }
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
                <div className="ww-chat-sub">{isTyping ? 'denkt nach …' : 'online'}</div>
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
              if (m.type === 'proactive') {
                return (
                  <div key={i} className="ww-msg ww-msg-hint info">
                    <div className="ww-msg-hint-head">💡 <span>Hinweis</span></div>
                    <div className="ww-msg-hint-body">{m.content}</div>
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
