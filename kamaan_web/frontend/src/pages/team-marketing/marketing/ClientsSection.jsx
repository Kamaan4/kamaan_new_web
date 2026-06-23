import { useState } from 'react';
import { tmAsset } from '../teamMarketingAssets';

const FEATURED_BG = tmAsset('/images/featured-bg.png');

export default function ClientsSection() {
  const [hovered, setHovered] = useState(null);
  const [mobileTab, setMobileTab] = useState('left');
  const [leftKey, setLeftKey] = useState(0);
  const [rightKey, setRightKey] = useState(0);

  function handleEnterLeft() {
    setHovered('left');
    setLeftKey(k => k + 1);
  }
  function handleEnterRight() {
    setHovered('right');
    setRightKey(k => k + 1);
  }

  return (
    <section id="clients" className={`clients-section clients-tab-${mobileTab}`}>

      {/* Mobile toggle */}
      <div className="clients-toggle">
        <button
          className={`clients-toggle-btn${mobileTab === 'left' ? ' active' : ''}`}
          onClick={() => { setMobileTab('left'); setLeftKey(k => k + 1); }}
        >
          Off the Job
        </button>
        <button
          className={`clients-toggle-btn${mobileTab === 'right' ? ' active' : ''}`}
          onClick={() => { setMobileTab('right'); setRightKey(k => k + 1); }}
        >
          On the Job
        </button>
        <div className={`clients-toggle-pill${mobileTab === 'right' ? ' right' : ''}`} />
      </div>

      {/* Image layer */}
      <div
        className="clients-parallax-img"
        style={{ '--clients-featured-bg': `url("${FEATURED_BG}")` }}
      >
        <img src={FEATURED_BG} alt="Aubi Khan" />
        <div className={`clients-color-half clients-color-half--left${hovered === 'left' ? ' active' : ''}`} />
        <div className={`clients-color-half clients-color-half--right${hovered === 'right' ? ' active' : ''}`} />
      </div>

      {/* Left hover zone */}
      <div
        className={`clients-zone clients-zone--left${hovered === 'left' ? ' active' : ''}${mobileTab === 'left' ? ' mobile-active' : ''}`}
        onMouseEnter={handleEnterLeft}
        onMouseLeave={() => setHovered(null)}
      >
        <div className="clients-zone-label" key={leftKey}>
          <span className="clients-zone-eyebrow clients-word" style={{animationDelay:'0s'}}>/ Off the Job</span>
          <span className="clients-zone-title">
            {['VIDEO GAMES','ANIME','MUSIC','FOOTBALL'].map((w,i) => (
              <span key={w} className="clients-word clients-word-line" style={{animationDelay:`${(i+1)*0.25}s`}}>{w}</span>
            ))}
          </span>
        </div>
      </div>

      {/* Right hover zone */}
      <div
        className={`clients-zone clients-zone--right${hovered === 'right' ? ' active' : ''}${mobileTab === 'right' ? ' mobile-active' : ''}`}
        onMouseEnter={handleEnterRight}
        onMouseLeave={() => setHovered(null)}
      >
        <div className="clients-zone-label" key={rightKey}>
          <span className="clients-zone-eyebrow clients-word" style={{animationDelay:'0s'}}>/ On the Job</span>
          <span className="clients-zone-title">
            {['CEO','FOUNDER','OPERATOR','STRATEGIST'].map((w,i) => (
              <span key={w} className="clients-word clients-word-line" style={{animationDelay:`${(i+1)*0.25}s`}}>{w}</span>
            ))}
          </span>
        </div>
      </div>

    </section>
  );
}
