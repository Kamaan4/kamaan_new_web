import '@/css/privacy.css';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { DE_PHONE_DISPLAY, DE_PHONE_TEL, IMPRESSUM } from '@/i18n/de';

export function ImpressumPage() {
  const { data: settings } = useSiteSettings();
  const email = settings.contact_email;

  return (
    <>
      <Seo title="Impressum · Kamaan" description="Anbieterkennzeichnung von Kamaan Solutions nach § 5 DDG." />
      <main className="privacy-page" aria-label="Impressum" lang="de">
        <header className="privacy-hero">
          <p className="privacy-eyebrow">Rechtliches</p>
          <h1>Impressum</h1>
          <p className="privacy-hero-sub">Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG).</p>
        </header>

        <div className="privacy-blocks">
          <section className="privacy-block" aria-labelledby="anbieter-title">
            <div className="privacy-block-head">
              <span className="privacy-block-num">01</span>
              <h2 className="privacy-block-title" id="anbieter-title">
                Anbieter
              </h2>
            </div>
            <div className="privacy-block-content">
              <p>
                <strong>{IMPRESSUM.company}</strong>
                {IMPRESSUM.addressLines.map((line) => (
                  <span key={line}>
                    <br />
                    {line}
                  </span>
                ))}
              </p>
              <p>Vertreten durch: {IMPRESSUM.representative}</p>
              {IMPRESSUM.register ? <p>{IMPRESSUM.register}</p> : null}
              {IMPRESSUM.vatId ? <p>{IMPRESSUM.vatId}</p> : null}
            </div>
          </section>

          <section className="privacy-block" aria-labelledby="kontakt-title">
            <div className="privacy-block-head">
              <span className="privacy-block-num">02</span>
              <h2 className="privacy-block-title" id="kontakt-title">
                Kontakt
              </h2>
            </div>
            <div className="privacy-block-content">
              <p>
                Telefon: <a href={`tel:${DE_PHONE_TEL}`}>{DE_PHONE_DISPLAY}</a>
                <br />
                E-Mail: <a href={`mailto:${email}`}>{email}</a>
              </p>
            </div>
          </section>

          <section className="privacy-block" aria-labelledby="verantwortlich-title">
            <div className="privacy-block-head">
              <span className="privacy-block-num">03</span>
              <h2 className="privacy-block-title" id="verantwortlich-title">
                Verantwortlich für den Inhalt
              </h2>
            </div>
            <div className="privacy-block-content">
              <p>
                Verantwortlich für den Inhalt nach § 18 Abs. 2 Medienstaatsvertrag (MStV):{' '}
                {IMPRESSUM.representative}
                {IMPRESSUM.addressLines.length ? ', Anschrift wie oben' : ''}.
              </p>
            </div>
          </section>

          <section className="privacy-block" aria-labelledby="streit-title">
            <div className="privacy-block-head">
              <span className="privacy-block-num">04</span>
              <h2 className="privacy-block-title" id="streit-title">
                {/* Soft hyphens (­): the word only splits at these points, with a visible hyphen. */}
                {'Verbraucher­streit­beilegung'}
              </h2>
            </div>
            <div className="privacy-block-content">
              <p>
                Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer
                Verbraucherschlichtungsstelle teilzunehmen.
              </p>
            </div>
          </section>

          <section className="privacy-block" aria-labelledby="haftung-title">
            <div className="privacy-block-head">
              <span className="privacy-block-num">05</span>
              <h2 className="privacy-block-title" id="haftung-title">
                Haftung für Inhalte und Links
              </h2>
            </div>
            <div className="privacy-block-content">
              <p>
                Wir erstellen die Inhalte dieser Website mit Sorgfalt, übernehmen aber keine Gewähr für
                Richtigkeit, Vollständigkeit und Aktualität. Für Inhalte externer Websites, auf die wir
                verlinken, sind ausschließlich deren Betreiber verantwortlich. Bei Bekanntwerden von
                Rechtsverletzungen entfernen wir entsprechende Inhalte oder Links umgehend.
              </p>
              <p>
                Informationen zum Umgang mit Ihren Daten finden Sie in unserer{' '}
                <Link to="/de/datenschutz">Datenschutzerklärung</Link>.
              </p>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
