import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export default function Datenschutz() {
  const navigate = useNavigate()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  function handleDeleteAll() {
    localStorage.clear()
    navigate('/')
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Nav */}
      <nav className="nav">
        <div className="nav-inner">
          <Link to="/" className="brand" style={{ textDecoration: 'none' }}>
            <div className="brand-mark">W</div>
            <span>WealthWise</span>
          </Link>
          <Link to="/" style={{ color: 'var(--ink-700)', textDecoration: 'none', fontSize: 14 }}>
            ← Zurück zur Startseite
          </Link>
        </div>
      </nav>

      {/* Content */}
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '64px 40px 96px' }}>
        <div className="eyebrow" style={{ color: 'var(--navy-700)', marginBottom: 14 }}>Rechtliches</div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 44, lineHeight: 1.1, letterSpacing: '-.02em', margin: '0 0 12px', color: 'var(--navy-900)' }}>
          Datenschutzerklärung
        </h1>
        <p style={{ fontSize: 18, color: 'var(--ink-500)', margin: '0 0 40px' }}>
          Angaben gemäss nDSG (Schweizer Datenschutzgesetz) und DSGVO-Richtlinien.
        </p>

        {/* Forschungsprototyp-Disclaimer */}
        <div style={{ background: '#fffbeb', border: '2px solid #f59e0b', borderRadius: 14, padding: '20px 24px', margin: '0 0 28px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <div style={{ fontSize: 22, flexShrink: 0 }}>⚠️</div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, color: '#92400e', marginBottom: 6 }}>
              Forschungsprototyp
            </div>
            <div style={{ fontSize: 14, color: '#78350f', lineHeight: 1.6 }}>
              Dieser Service wurde im Rahmen einer Masterarbeit an der FHNW entwickelt und dient ausschliesslich zu Demonstrations- und Forschungszwecken. WealthWise bietet keine Finanzberatung und übernimmt keine Haftung für die Richtigkeit der Berechnungen.
            </div>
          </div>
        </div>

        {/* Prominenter Lösch-Button */}
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 14, padding: '20px 24px', margin: '0 0 32px', display: 'flex', gap: 16, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 16, color: '#991b1b', marginBottom: 4 }}>Alle deine Daten löschen</div>
            <div style={{ fontSize: 14, color: '#7f1d1d', lineHeight: 1.5 }}>Entfernt alle gespeicherten Eingaben aus deinem Browser-Speicher (localStorage).</div>
          </div>
          {!showDeleteConfirm ? (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              style={{ padding: '10px 20px', background: '#dc2626', color: 'white', border: 'none', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              🗑 Alle Daten löschen
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: '#7f1d1d', fontWeight: 600 }}>Wirklich löschen?</span>
              <button
                onClick={handleDeleteAll}
                style={{ padding: '8px 16px', background: '#dc2626', color: 'white', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                Ja, löschen
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                style={{ padding: '8px 16px', background: 'transparent', color: '#7f1d1d', border: '1px solid #fca5a5', borderRadius: 6, fontWeight: 500, fontSize: 13, cursor: 'pointer' }}
              >
                Abbrechen
              </button>
            </div>
          )}
        </div>

        {/* Lokale Speicherung Callout */}
        <div style={{ background: 'var(--navy-50)', border: '1px solid var(--navy-200)', borderRadius: 14, padding: '20px 24px', margin: '0 0 32px', display: 'flex', gap: 16, alignItems: 'flex-start' }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--navy-800)', display: 'grid', placeItems: 'center', color: 'white', fontSize: 18, flexShrink: 0 }}>🔒</div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 16, color: 'var(--navy-900)', marginBottom: 6 }}>Minimale Datenübertragung – deine Eingaben werden lokal gespeichert</div>
            <div style={{ fontSize: 15, color: 'var(--navy-800)', lineHeight: 1.6 }}>
              WealthWise speichert deine Daten ausschliesslich lokal in deinem Browser (localStorage). Nur für Steuerberechnungen und PLZ-Abfragen werden <strong>anonymisierte</strong> Daten an Drittdienste übermittelt. Es werden keine Namen, AHV-Nummern oder vollständigen Profile an Server gesendet.
            </div>
          </div>
        </div>

        {/* Section 1 */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 22, letterSpacing: '-.01em', color: 'var(--navy-900)', margin: '40px 0 12px' }}>
          1. Verantwortliche Stelle
        </h2>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--ink-200)', borderRadius: 14, padding: '22px 24px', margin: '0 0 20px' }}>
          <dl style={{ margin: 0 }}>
            <dt style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink-500)', marginBottom: 4 }}>Projekt</dt>
            <dd style={{ margin: '0 0 16px', color: 'var(--ink-900)', fontSize: 16 }}>WealthWise (Forschungsprototyp)</dd>
            <dt style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink-500)', marginBottom: 4 }}>Verantwortlich</dt>
            <dd style={{ margin: '0 0 16px', color: 'var(--ink-900)', fontSize: 16 }}>Linus Thalmann</dd>
            <dt style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink-500)', marginBottom: 4 }}>Rahmen</dt>
            <dd style={{ margin: '0 0 16px', color: 'var(--ink-900)', fontSize: 16 }}>Masterarbeit MAS Information Systems Management, FHNW 2026</dd>
            <dt style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink-500)', marginBottom: 4 }}>Kontakt</dt>
            <dd style={{ margin: 0, color: 'var(--ink-900)', fontSize: 16 }}>
              <a href="mailto:linus_thalmann@hotmail.com" style={{ color: 'var(--navy-700)' }}>linus_thalmann@hotmail.com</a>
            </dd>
          </dl>
        </div>

        {/* Section 2 */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 22, letterSpacing: '-.01em', color: 'var(--navy-900)', margin: '40px 0 12px' }}>
          2. Welche Daten werden verarbeitet
        </h2>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          WealthWise verarbeitet ausschliesslich Daten, die du aktiv eingibst. Diese Daten werden lokal in deinem Browser gespeichert und nur in anonymisierter Form für Steuerberechnungen und PLZ-Abfragen übermittelt.
        </p>
        <ul style={{ paddingLeft: 22, color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.8 }}>
          <li style={{ marginBottom: 6 }}>Persönliche Angaben (Alter, Wohnort, Zivilstand) – lokal + PLZ an openplzapi.org</li>
          <li style={{ marginBottom: 6 }}>Einkommens- und Vermögensdaten – lokal + anonymisiert an ESTV-Steuerrechner</li>
          <li style={{ marginBottom: 6 }}>Vorsorgedaten (AHV, PK, 3a) – nur lokal im Browser</li>
          <li style={{ marginBottom: 6 }}>Ausgabenbudget – nur lokal im Browser</li>
        </ul>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Deine Eingaben werden im lokalen Browserspeicher (localStorage) deines Geräts gespeichert, damit du den Fragebogen unterbrechen und später fortsetzen kannst. <strong>Diese Daten bleiben auf deinem Gerät gespeichert, bis du sie aktiv löschst.</strong>
        </p>
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '12px 16px', margin: '0 0 14px', fontSize: 13.5, color: '#78350f' }}>
          <strong>Auf gemeinsam genutzten Geräten</strong> empfehlen wir, die Daten nach der Nutzung aktiv zu löschen: Nutze den Lösch-Button oben oder leere den Browser-Cache.
        </div>

        {/* PK Upload */}
        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 18, color: 'var(--navy-900)', margin: '28px 0 10px' }}>
          Dokument-Upload (PK-Ausweis / IK-Auszug)
        </h3>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Falls du einen PDF-Ausweis oder ein Foto hochlädst, wird dieses <strong>ausschliesslich lokal in deinem Browser</strong> verarbeitet. Das Dokument wird nicht an Server übertragen, nicht gespeichert und nach der Extraktion der Zahlenwerte sofort verworfen. Deine AHV-Nummer und Arbeitgeber-Angaben werden nicht gespeichert.
        </p>

        {/* Chatbot */}
        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 18, color: 'var(--navy-900)', margin: '28px 0 10px' }}>
          Hilfe-Assistent (Anthropic Claude)
        </h3>
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: '16px 20px', margin: '0 0 14px', color: '#78350f', fontSize: 15 }}>
          <b style={{ color: '#92400e' }}>Externe Übertragung bei Nutzung des Assistenten:</b> Wenn du den Chat-Assistenten verwendest, werden deine Fragen sowie anonymisierte Finanzdaten (Einkommen, Vermögen, Alter, Kanton – <strong>keine</strong> Namen, AHV-Nummern oder vollständigen Identitätsmerkmale) an <strong>Anthropic (USA)</strong> übermittelt, um personalisierte Antworten zu generieren. Anthropic speichert diese Daten gemäss eigener Datenschutzrichtlinie nicht dauerhaft für Trainingszwecke. Die Übermittlung erfolgt verschlüsselt (HTTPS). Die Nutzung des Assistenten ist freiwillig.
        </div>

        {/* Section 3 */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 22, letterSpacing: '-.01em', color: 'var(--navy-900)', margin: '40px 0 12px' }}>
          3. Drittanbieter
        </h2>

        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 18, color: 'var(--navy-900)', margin: '20px 0 10px' }}>
          Postleitzahlen-Verzeichnis (openplzapi.org)
        </h3>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Bei der Eingabe deiner Postleitzahl wird diese an den Dienst <strong>openplzapi.org</strong> übermittelt, um den Ortsnamen automatisch zu ergänzen. Dabei wird deine IP-Adresse an diesen Dienst übertragen. Es werden keine weiteren persönlichen Daten gesendet. Die Nutzung erfolgt ausschliesslich zur Verbesserung der Benutzerfreundlichkeit.
        </p>

        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 18, color: 'var(--navy-900)', margin: '20px 0 10px' }}>
          Steuerberechnung (ESTV / swisstaxcalculator)
        </h3>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Für die Steuerberechnung werden anonymisierte Daten (Einkommen, Vermögen, Kanton, Gemeinde, Zivilstand, Alter, Konfession) an den Schweizer Steuerrechner übermittelt. Es werden <strong>keine Namen, Adressen oder AHV-Nummern</strong> übertragen. Die Daten dienen ausschliesslich der einmaligen Berechnung und werden nicht gespeichert.
        </p>

        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 18, color: 'var(--navy-900)', margin: '20px 0 10px' }}>
          Hilfe-Assistent (Anthropic Claude)
        </h3>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Bei Nutzung des Chat-Assistenten werden deine Fragen sowie anonymisierte Finanzdaten (Einkommen, Vermögen, Alter, Kanton – keine Namen oder AHV-Nummern) an <strong>Anthropic, Inc. (USA)</strong> übermittelt, um personalisierte Antworten zu generieren. Anthropic speichert diese Daten nicht dauerhaft für Trainingszwecke. Die Datenübertragung in die USA erfolgt auf Basis der Standardvertragsklauseln (SCCs). Die Nutzung des Assistenten ist freiwillig – alle anderen Funktionen von WealthWise arbeiten ohne externe KI-Dienste.
        </p>

        {/* Section 4 */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 22, letterSpacing: '-.01em', color: 'var(--navy-900)', margin: '40px 0 12px' }}>
          4. Cookies und Tracking
        </h2>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          WealthWise verwendet <strong>keine Tracking-Cookies und kein Analytics</strong>. Es werden ausschliesslich technisch notwendige Browser-APIs (localStorage) verwendet, die für die Funktionalität der Anwendung erforderlich sind.
        </p>

        {/* Section 5 */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 22, letterSpacing: '-.01em', color: 'var(--navy-900)', margin: '40px 0 12px' }}>
          5. Hosting
        </h2>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          WealthWise wird über <strong>Netlify</strong> gehostet (Netlify Inc., San Francisco, USA). Der Hosting-Server befindet sich in den USA, nicht in der Schweiz. Netlify verarbeitet Standard-Server-Logs (IP-Adressen, Zeitstempel) zum Betrieb der Infrastruktur. Diese werden nicht mit Nutzerprofilen verknüpft. Datenübertragungen in die USA erfolgen auf Basis der Standardvertragsklauseln (SCCs) gemäss Art. 46 DSGVO.
        </p>

        {/* Section 6 */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 22, letterSpacing: '-.01em', color: 'var(--navy-900)', margin: '40px 0 12px' }}>
          6. Deine Rechte
        </h2>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Da WealthWise keine personenbezogenen Daten dauerhaft auf Servern speichert, gibt es keine Server-Daten, die gelöscht, auskunftspflichtig oder übertragbar wären. Du hast die vollständige Kontrolle über deine Daten im Browser – nutze den Lösch-Button oben.
        </p>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Bei Fragen zum Datenschutz erreichst du uns unter:{' '}
          <a href="mailto:linus_thalmann@hotmail.com" style={{ color: 'var(--navy-700)' }}>linus_thalmann@hotmail.com</a>
        </p>

        {/* Section 7 */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 22, letterSpacing: '-.01em', color: 'var(--navy-900)', margin: '40px 0 12px' }}>
          7. Änderungen dieser Erklärung
        </h2>
        <p style={{ color: 'var(--ink-700)', margin: '0 0 14px', lineHeight: 1.7 }}>
          Wir behalten uns vor, diese Datenschutzerklärung bei Bedarf anzupassen. Die aktuelle Version ist stets auf dieser Seite verfügbar.
        </p>

        <p style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-500)', marginTop: 48, paddingTop: 24, borderTop: '1px solid var(--ink-200)' }}>
          Stand: 2026 · Version 1.2 · Masterarbeit MAS Information Systems Management, FHNW
        </p>
      </main>

      {/* Footer */}
      <footer style={{ background: 'var(--navy-900)', color: 'rgba(255,255,255,.7)', padding: 0 }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 26, height: 26, borderRadius: 7, background: 'rgba(255,255,255,.12)', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 14, fontFamily: 'var(--font-display)' }}>W</div>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 15, color: '#fff' }}>WealthWise</span>
          </div>
          <div style={{ display: 'flex', gap: 22 }}>
            <Link to="/impressum" style={{ color: 'rgba(255,255,255,.65)', textDecoration: 'none', fontSize: 14 }}>Impressum</Link>
            <Link to="/datenschutz" style={{ color: 'rgba(255,255,255,.65)', textDecoration: 'none', fontSize: 14 }}>Datenschutz</Link>
            <a href="mailto:linus_thalmann@hotmail.com" style={{ color: 'rgba(255,255,255,.65)', textDecoration: 'none', fontSize: 14 }}>Kontakt</a>
          </div>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '.04em', color: 'rgba(255,255,255,.5)' }}>
            © 2026 WealthWise · Forschungsprototyp FHNW 🇨🇭
          </span>
        </div>
      </footer>
    </div>
  )
}
