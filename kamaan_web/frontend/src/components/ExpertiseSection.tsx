import { useEffect, useRef, useState } from 'react';
import {
  EXPERTISE_CARDS,
  EXPERTISE_HERO_COPY,
  SUIT_GLYPH,
  suitTone,
  type ExpertiseCard,
  type ExpertiseSuit,
} from '@/data/expertiseCards';

function CardSuit({
  suit,
  size = 'md',
  className = '',
}: {
  suit: ExpertiseSuit;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const tone = suitTone(suit);
  return (
    <span
      className={`kamaan-suit kamaan-suit--${tone} kamaan-suit--${size}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      {SUIT_GLYPH[suit]}
    </span>
  );
}

function CardFrontCorners({ card }: { card: ExpertiseCard }) {
  return (
    <>
      <h3 className="kamaan-card-front-title">{card.title}</h3>
      <div className="kamaan-card-index kamaan-card-index--tr" aria-hidden="true">
        <CardSuit suit={card.suit} size="lg" />
      </div>
      <div className="kamaan-card-index kamaan-card-index--bl kamaan-card-index--inverted" aria-hidden="true">
        <CardSuit suit={card.suit} size="lg" />
      </div>
    </>
  );
}

function CardBack({ suit }: { suit: ExpertiseSuit }) {
  return (
    <div className="kamaan-card-back-pattern" data-suit={suit}>
      <CardSuit suit={suit} size="sm" className="kamaan-card-back-pattern__corner kamaan-card-back-pattern__corner--tl" />
      <CardSuit suit={suit} size="sm" className="kamaan-card-back-pattern__corner kamaan-card-back-pattern__corner--br" />
      <CardSuit suit={suit} size="xl" className="kamaan-card-back-pattern__center" />
    </div>
  );
}

export function ExpertiseSection() {
  const [openCards, setOpenCards] = useState(() => new Set<string>());
  const rowRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        setOpenCards((current) => {
          const next = new Set(current);

          for (const entry of entries) {
            const id = entry.target.getAttribute('data-card-id');
            if (!id) continue;

            if (entry.isIntersecting) {
              next.add(id);
            } else if (entry.boundingClientRect.top > 0) {
              next.delete(id);
            }
          }

          return next;
        });
      },
      {
        root: null,
        threshold: 0.52,
        rootMargin: '-8% 0px -8% 0px',
      },
    );

    for (const row of rowRefs.current) {
      if (row) observer.observe(row);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="expertise"
      className="kamaan-expertise-section"
      aria-labelledby="expertise-title"
    >
      <div className="kamaan-expertise-hero">
        <div className="kamaan-expertise-copy">
          <p>{EXPERTISE_HERO_COPY}</p>
          <div aria-hidden="true" className="kamaan-expertise-mini-tabs">
            {EXPERTISE_CARDS.map((card) => (
              <span key={card.id} className={`kamaan-expertise-mini-tabs__suit kamaan-suit--${suitTone(card.suit)}`}>
                {SUIT_GLYPH[card.suit]}
              </span>
            ))}
          </div>
        </div>
        <h2 id="expertise-title" className="kamaan-expertise-title">
          <span>What we</span>
          <span>Deliver</span>
        </h2>
      </div>

      <div className="kamaan-expertise-track">
        {EXPERTISE_CARDS.map((card, index) => {
          const isOpen = openCards.has(card.id);

          return (
            <article
              className={`kamaan-expertise-row${isOpen ? ' is-open' : ''}`}
              data-card-id={card.id}
              data-suit={card.suit}
              key={card.id}
              ref={(node) => {
                rowRefs.current[index] = node;
              }}
            >
              <div className="kamaan-expertise-row-copy">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <h3>{card.title}</h3>
                <p>{card.kicker}</p>
              </div>

              <div className="kamaan-expertise-card">
                <div className="kamaan-expertise-card-inner">
                  <div className="kamaan-expertise-card-face kamaan-expertise-card-back">
                    <CardBack suit={card.suit} />
                  </div>
                  <div className="kamaan-expertise-card-face kamaan-expertise-card-front" data-suit={card.suit}>
                    <CardFrontCorners card={card} />
                    <div className="kamaan-card-body">
                      <ul>
                        {card.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
