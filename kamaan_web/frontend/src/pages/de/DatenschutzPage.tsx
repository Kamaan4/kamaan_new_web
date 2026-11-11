import '@/css/privacy.css';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';
import { SITE_URL } from '@/lib/siteUrl';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { clearConsent } from '@/lib/consent';
import { REOPEN_CONSENT_EVENT } from '@/components/ConsentBanner';
import { DE_PHONE_DISPLAY, DE_PHONE_TEL, DE_WHATSAPP_NUMBER, IMPRESSUM } from '@/i18n/de';

const LAST_UPDATED = '11. November 2026';
const LAST_UPDATED_ISO = '2026-11-11';
const SITE_HOST = SITE_URL.replace(/^https:\/\//, '');

const SECTIONS = [
  { id: 'verantwortlicher', title: 'Verantwortlicher' },
  { id: 'ueberblick', title: 'Worum es geht' },
  { id: 'hosting', title: 'Hosting & Server-Logs' },
  { id: 'kontakt', title: 'Kontaktformular, E-Mail & WhatsApp' },
  { id: 'termin', title: 'Terminbuchung' },
  { id: 'cookies', title: 'Cookies & Einwilligung' },
  { id: 'analyse', title: 'Analyse & Werbung' },
  { id: 'drittland', title: 'Übermittlung in Drittländer' },
  { id: 'speicherdauer', title: 'Speicherdauer & Sicherheit' },
  { id: 'rechte', title: 'Ihre Rechte' },
  { id: 'aenderungen', title: 'Änderungen' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function PolicySection({ id, children }: { id: SectionId; children: ReactNode }) {
  const index = SECTIONS.findIndex((s) => s.id === id);
  return (
    <section className="privacy-block" id={id} aria-labelledby={`${id}-title`}>
      <div className="privacy-block-head">
        <span className="privacy-block-num">{String(index + 1).padStart(2, '0')}</span>
        <h2 className="privacy-block-title" id={`${id}-title`}>
          {SECTIONS[index].title}
        </h2>
      </div>
      <div className="privacy-block-content">{children}</div>
    </section>
  );
}

export function DatenschutzPage() {
  const { data: settings } = useSiteSettings();
  const email = settings.contact_email;

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, []);

  const reopenConsent = () => {
    clearConsent();
    window.dispatchEvent(new Event(REOPEN_CONSENT_EVENT));
  };

  return (
    <>
      <Seo
        title="Datenschutzerklärung · Kamaan"
        description="Wie Kamaan Solutions personenbezogene Daten auf dieser Website erhebt, nutzt und schützt."
      />
      <main className="privacy-page" aria-label="Datenschutzerklärung" lang="de">
        <header className="privacy-hero">
          <p className="privacy-eyebrow">
            Rechtliches · Stand <time dateTime={LAST_UPDATED_ISO}>{LAST_UPDATED}</time>
          </p>
          {/* Soft hyphen: on narrow phones the title breaks as "Datenschutz-/erklärung". */}
          <h1>{'Datenschutz­erklärung'}</h1>
          <p className="privacy-hero-sub">
            Welche Daten wir auf dieser Website erheben, wofür wir sie nutzen und welche Rechte Sie haben.
            Verständlich formuliert, ohne Überraschungen.
          </p>
        </header>

        <nav className="privacy-jump" aria-label="Zu Abschnitt springen">
          <ul>
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="privacy-blocks">
          <PolicySection id="verantwortlicher">
            <p>Verantwortlich für die Datenverarbeitung auf dieser Website ist:</p>
            <p>
              <strong>{IMPRESSUM.company}</strong>, vertreten durch {IMPRESSUM.representative}
              {IMPRESSUM.addressLines.map((line) => (
                <span key={line}>
                  <br />
                  {line}
                </span>
              ))}
              <br />
              E-Mail: <a href={`mailto:${email}`}>{email}</a>
              <br />
              Telefon: <a href={`tel:${DE_PHONE_TEL}`}>{DE_PHONE_DISPLAY}</a>
            </p>
            <p>
              Weitere Angaben finden Sie im <Link to="/de/impressum">Impressum</Link>.
            </p>
          </PolicySection>

          <PolicySection id="ueberblick">
            <ul>
              <li>Wir nutzen Ihre Angaben aus Formularen, um zu antworten, Projekte zu planen und umzusetzen.</li>
              <li>Analyse- und Werbedienste laufen nur, wenn Sie im Cookie-Banner zustimmen.</li>
              <li>Wir verkaufen, vermieten oder tauschen keine personenbezogenen Daten.</li>
              <li>Für das Lesen dieser Website brauchen Sie kein Konto.</li>
            </ul>
          </PolicySection>

          <PolicySection id="hosting">
            <p>
              Diese Website ({SITE_HOST}) läuft auf Cloud-Servern externer Hosting-Dienstleister; Daten
              speichern wir in einer PostgreSQL-Datenbank bei Supabase. Beim Aufruf der Seiten verarbeitet
              der Server technisch notwendige Daten wie IP-Adresse, Datum und Uhrzeit, aufgerufene Seite und
              Browserinformationen, um die Website auszuliefern und vor Missbrauch zu schützen.
            </p>
            <p>
              Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und funktionierenden
              Webangebot (Art. 6 Abs. 1 lit. f DSGVO). Mit unseren Dienstleistern bestehen, soweit
              erforderlich, Verträge zur Auftragsverarbeitung (Art. 28 DSGVO).
            </p>
          </PolicySection>

          <PolicySection id="kontakt">
            <p>
              Wenn Sie uns über das Kontaktformular oder das Formular im Seitenfuß schreiben, verarbeiten wir
              die Angaben, die Sie machen: Name, E-Mail-Adresse, optional Telefonnummer und Unternehmen, die
              gewünschte Leistung, Betreff und Nachricht. Die Nachricht wird an unser Team-Postfach
              gesendet und in unserer Datenbank und unserem CRM gespeichert, damit wir antworten und
              nachfassen können. Ein verstecktes Feld dient nur der Spam-Abwehr.
            </p>
            <p>
              Schreiben Sie uns per E-Mail oder auf{' '}
              <External href={`https://wa.me/${DE_WHATSAPP_NUMBER}`}>WhatsApp ({DE_PHONE_DISPLAY})</External>,
              nutzen wir Ihre Nachricht, um zu antworten. WhatsApp wird von der WhatsApp Ireland Limited
              (Meta) betrieben; dabei gelten zusätzlich die Datenschutzbestimmungen von WhatsApp.
            </p>
            <p>
              Rechtsgrundlage ist die Anbahnung oder Durchführung eines Vertrags (Art. 6 Abs. 1 lit. b DSGVO)
              bzw. unser berechtigtes Interesse an der Beantwortung von Anfragen (Art. 6 Abs. 1 lit. f DSGVO).
            </p>
          </PolicySection>

          <PolicySection id="termin">
            <p>
              Für Terminbuchungen binden wir die Terminbuchung von Google Kalender ein (Google Ireland
              Limited). Dort geben Sie in der Regel Name, E-Mail-Adresse und den gewünschten Termin ein.
              Google kann dabei eigene Cookies setzen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO. Mehr
              dazu in der <External href="https://policies.google.com/privacy">Datenschutzerklärung von Google</External>.
            </p>
          </PolicySection>

          <PolicySection id="cookies">
            <p>
              Technisch notwendig ist nur wenig: Wir speichern in Ihrem Browser Ihre Cookie-Entscheidung
              sowie kleine Merker, damit Intro-Animation und WhatsApp-Hinweis nur einmal pro Besuch
              erscheinen. Diese Daten verlassen Ihr Gerät nicht.
            </p>
            <p>
              Alle Analyse- und Werbedienste (siehe nächster Abschnitt) laden wir nur mit Ihrer
              Einwilligung (§ 25 Abs. 1 TDDDG, Art. 6 Abs. 1 lit. a DSGVO). Ohne Einwilligung funktioniert
              die Website vollständig. Sie können Ihre Einwilligung jederzeit mit Wirkung für die Zukunft
              widerrufen:
            </p>
            <p>
              <button type="button" className="privacy-btn privacy-btn--ghost" onClick={reopenConsent}>
                Cookie-Einstellungen ändern
              </button>
            </p>
            <div className="privacy-table" role="region" aria-label="Eingesetzte Cookies" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Anbieter</th>
                    <th scope="col">Zweck</th>
                    <th scope="col">Dauer</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <code>_ga</code>, <code>_ga_*</code>
                    </td>
                    <td>Google Analytics</td>
                    <td>Besuche und Nutzung der Website zusammengefasst messen.</td>
                    <td>bis zu 2 Jahre</td>
                  </tr>
                  <tr>
                    <td>
                      <code>_clck</code>, <code>_clsk</code>
                    </td>
                    <td>Microsoft Clarity</td>
                    <td>Seitenaufrufe für Heatmaps und Sitzungsaufzeichnungen verknüpfen.</td>
                    <td>1 Jahr / 1 Tag</td>
                  </tr>
                  <tr>
                    <td>
                      <code>_fbp</code>, <code>_fbc</code>
                    </td>
                    <td>Meta Pixel</td>
                    <td>Besuche über unsere Anzeigen messen.</td>
                    <td>ca. 90 Tage</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </PolicySection>

          <PolicySection id="analyse">
            <p>Nur mit Ihrer Einwilligung setzen wir ein:</p>
            <ul>
              <li>
                <strong>Google Analytics 4 und Google Tag Manager</strong> (Google Ireland Limited):
                Seitenaufrufe und Aktionen wie Formularversand oder Klicks auf „Termin buchen“.
              </li>
              <li>
                <strong>Microsoft Clarity</strong> (Microsoft Ireland Operations Limited): Heatmaps und
                anonymisierte Sitzungsaufzeichnungen, um unübersichtliche Seiten zu erkennen. Eingaben in
                Formularfelder lesen wir damit nicht.
              </li>
              <li>
                <strong>Meta Pixel und Conversions API</strong> (Meta Platforms Ireland Limited): Messung,
                ob unsere Anzeigen funktionieren. Senden Sie ein Formular ab, kann unser Server ein passendes
                Ereignis an Meta übermitteln, mit E-Mail-Adresse und Vorname nur in verschlüsselter
                (gehashter) Form sowie IP-Adresse und Browserdaten.
              </li>
            </ul>
            <p>
              Ohne Ihre Einwilligung laden wir keinen dieser Dienste und senden auch serverseitig keine
              Ereignisse an Meta. Weitere Informationen:{' '}
              <External href="https://policies.google.com/privacy">Google</External>,{' '}
              <External href="https://privacy.microsoft.com/privacystatement">Microsoft</External>,{' '}
              <External href="https://www.facebook.com/privacy/policy/">Meta</External>.
            </p>
          </PolicySection>

          <PolicySection id="drittland">
            <p>
              Einige unserer Dienstleister (u. a. Google, Microsoft und Meta sowie unsere Hosting-Anbieter)
              verarbeiten Daten auch außerhalb der EU, insbesondere in den USA. Für Unternehmen, die nach dem
              EU-US Data Privacy Framework zertifiziert sind, besteht ein Angemessenheitsbeschluss der
              EU-Kommission. Im Übrigen stützen wir Übermittlungen auf die Standardvertragsklauseln der
              EU-Kommission (Art. 46 Abs. 2 lit. c DSGVO).
            </p>
          </PolicySection>

          <PolicySection id="speicherdauer">
            <ul>
              <li>
                <strong>Anfragen:</strong> solange eine Zusammenarbeit möglich ist, danach so lange, wie
                steuer- und handelsrechtliche Aufbewahrungspflichten es verlangen.
              </li>
              <li>
                <strong>Analysedaten:</strong> gemäß den Aufbewahrungseinstellungen von Google, Microsoft
                und Meta.
              </li>
              <li>
                <strong>Ihre Cookie-Entscheidung:</strong> bis Sie sie ändern oder Ihre Browserdaten löschen.
              </li>
            </ul>
            <p>
              Die Website ist verschlüsselt (HTTPS), unsere Formulare sind gegen Missbrauch geschützt.
              Sollte es dennoch zu einer Datenpanne kommen, informieren wir Sie und die zuständige Behörde
              wie gesetzlich vorgesehen.
            </p>
          </PolicySection>

          <PolicySection id="rechte">
            <p>Sie haben nach der DSGVO das Recht auf:</p>
            <ul>
              <li>Auskunft über Ihre gespeicherten Daten (Art. 15)</li>
              <li>Berichtigung unrichtiger Daten (Art. 16)</li>
              <li>Löschung, soweit keine Aufbewahrungspflicht besteht (Art. 17)</li>
              <li>Einschränkung der Verarbeitung (Art. 18)</li>
              <li>Datenübertragbarkeit (Art. 20)</li>
              <li>Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 21)</li>
              <li>Widerruf einer Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3)</li>
            </ul>
            <p>
              Schreiben Sie uns dazu an <a href={`mailto:${email}`}>{email}</a>. Wir antworten innerhalb
              eines Monats. Außerdem können Sie sich bei einer Datenschutz-Aufsichtsbehörde beschweren, zum
              Beispiel bei der Behörde Ihres Wohnorts.
            </p>
          </PolicySection>

          <PolicySection id="aenderungen">
            <p>
              Ändern wir, welche Daten wir erheben oder wie wir sie nutzen, passen wir diese Seite und das
              Datum oben an.
            </p>
          </PolicySection>
        </div>
      </main>

      <section className="privacy-cta" aria-labelledby="privacy-cta-title" lang="de">
        <h2 id="privacy-cta-title">Fragen zu Ihren Daten?</h2>
        <p>Schreiben Sie uns. Wir sagen Ihnen, was wir gespeichert haben, oder löschen es.</p>
        <div className="privacy-cta-actions">
          <a className="privacy-btn privacy-btn--accent" href={`mailto:${email}`}>
            E-Mail schreiben →
          </a>
          <Link className="privacy-btn privacy-btn--ghost" to="/de/contact">
            Kontaktformular
          </Link>
        </div>
      </section>
    </>
  );
}
