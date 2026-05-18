import CountUp from './CountUp';

import { tmAsset } from '../teamMarketingAssets';

export default function StorySection() {
  return (
    <section className="story-section" id="about">
      <div className="story-left">
        <div className="story-eyebrow">MY STORY</div>
        <div className="story-body">
          A 21 year old Founder, based in Islamabad, Pakistan. I work with scaling businesses to get their operations in order.<br /><br />
          I&apos;ve worked across interior design, hospitality, sports, and tech, mostly at the stage where things are growing faster than the structure can handle, or where the business has hit a wall and keeps running into the same problems. I come in, figure out what&apos;s breaking, and build the systems and processes to fix it.<br /><br />
          I have already worked with businesses in the United States - United Kingdom - France - Switzerland and delivered results.
        </div>
        <div className="story-stats">
          <div>
            <div className="story-stat-num"><CountUp end={25} suffix="+" /></div>
            <div className="story-stat-label">Projects<br />completed</div>
          </div>
          <div>
            <div className="story-stat-num"><CountUp end={25} prefix="$" suffix="M+" /></div>
            <div className="story-stat-label">Revenue<br />Generated</div>
          </div>
          <div>
            <div className="story-stat-num"><CountUp end={5} /></div>
            <div className="story-stat-label">Sectors<br />served</div>
          </div>
          <div>
            <div className="story-stat-num"><CountUp end={6} suffix="+" /></div>
            <div className="story-stat-label">Countries with<br />active clients</div>
          </div>
        </div>
      </div>

      <div className="story-right">
        <img src={tmAsset('/images/story-right.png')} alt="Aubi Khan" />
      </div>
    </section>
  );
}
