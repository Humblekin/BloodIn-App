import React from 'react';
import {
  Bell,
  ChevronRight,
  Droplet,
  MessageCircle,
  PlusCircle,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import './_group.css';

const campaignSlides = [
  {
    image: '/__mockup/images/bloodin-home/refined-community.jpg',
    eyebrow: 'Discover your community',
    title: <>Find community around<br />your blood group.</>,
  },
  {
    image: '/__mockup/images/bloodin-home/refined-nearby.jpg',
    eyebrow: 'Find nearby donors',
    title: <>Discover members near<br />you, when location is on.</>,
  },
  {
    image: '/__mockup/images/bloodin-home/refined-emergency.jpg',
    eyebrow: 'Emergency support',
    title: <>When help is needed,<br />people can come together.</>,
  },
  {
    image: '/__mockup/images/bloodin-home/refined-donation.jpg',
    eyebrow: 'Voluntary donation',
    title: <>Choose to give, with<br />a care team by your side.</>,
  },
  {
    image: '/__mockup/images/bloodin-home/refined-journey.jpg',
    eyebrow: 'Track your donor journey',
    title: <>Your donor record,<br />close at hand.</>,
  },
];

const sampleRequest = {
  bloodGroup: 'O+',
  units: 2,
  urgency: 'Urgent',
};

const samplePost = {
  author: 'Community member',
  time: 'Preview sample',
  content: 'A community member shared an update with their network.',
  purpose: 'Community update',
};

function CampaignCarousel() {
  const slide = campaignSlides[0];
  return (
    <div className="bh-campaign" aria-label="BloodIn community stories">
      <img className="bh-campaign-image" src={slide.image} alt="" />
      <div className="bh-campaign-tint" />
      <div className="bh-campaign-copy">
        <div className="bh-campaign-eyebrow">{slide.eyebrow}</div>
        <div className="bh-campaign-title">{slide.title}</div>
        <div className="bh-campaign-link">BloodIn, together <span aria-hidden="true">↗</span></div>
      </div>
      <div className="bh-pagination" aria-label="Slide 1 of 5">
        {campaignSlides.map((item, index) => (
          <span key={item.eyebrow} className={`bh-dot${index === 0 ? ' is-active' : ''}`} />
        ))}
      </div>
    </div>
  );
}

function QuickAction({ icon, label, caption }: { icon: React.ReactNode; label: string; caption: string }) {
  return (
    <button className="bh-quick-action" type="button" aria-label={`${label}: ${caption}`}>
      <span className="bh-quick-icon">{icon}</span>
      <span className="bh-quick-copy">
        <span className="bh-quick-label">{label}</span>
        <span className="bh-quick-caption">{caption}</span>
      </span>
    </button>
  );
}

function CompactPostCard() {
  return (
    <button className="bh-post-card" type="button">
      <span className="bh-avatar bh-post-avatar">CM</span>
      <span className="bh-post-body">
        <span className="bh-post-header">
          <span className="bh-post-author">{samplePost.author}</span>
          <span className="bh-post-time">{samplePost.time}</span>
        </span>
        <span className="bh-post-content">{samplePost.content}</span>
        <span className="bh-post-footer">
          <span className="bh-post-purpose">{samplePost.purpose}</span>
        </span>
      </span>
    </button>
  );
}

export function Current() {
  return (
    <main className="bloodin-home">
      <div className="bh-scroll-content">
        <header className="bh-red-panel">
          <div className="bh-greeting-row">
            <button className="bh-avatar bh-profile-avatar" type="button" aria-label="Profile">?</button>
            <div className="bh-greeting-copy">
              <div className="bh-greeting">Hi, there</div>
              <div className="bh-welcome">Welcome to BloodIn</div>
            </div>
            <button className="bh-header-action" type="button" aria-label="Notifications"><Bell size={17} /></button>
            <button className="bh-header-action" type="button" aria-label="Messages"><MessageCircle size={17} /></button>
          </div>

          <CampaignCarousel />

          <div className="bh-search-row">
            <div className="bh-search-field">
              <Search className="bh-search-muted" size={16} />
              <input aria-label="Search donors and community" placeholder="Search nearby" readOnly />
              <button className="bh-search-submit" type="button" aria-label="Search"><Search size={16} /></button>
            </div>
            <button className="bh-filter-button" type="button" aria-label="Open discovery filters">
              <SlidersHorizontal size={17} />
            </button>
          </div>
        </header>

        <div className="bh-body-content">
          <section className="bh-section">
            <div className="bh-quick-grid">
              <QuickAction icon={<Search size={19} />} label="Find Donors" caption="Search nearby people" />
              <QuickAction icon={<PlusCircle size={19} />} label="Request Blood" caption="Post an urgent need" />
              <QuickAction icon={<Droplet size={19} />} label="Blood Orders" caption="View open requests" />
              <QuickAction icon={<MessageCircle size={19} />} label="Messages" caption="Coordinate with people" />
            </div>
          </section>

          <section className="bh-section">
            <div className="bh-section-header">
              <h2 className="bh-section-title">Emergency Blood</h2>
              <button className="bh-see-all" type="button"><span>See all</span><ChevronRight size={16} /></button>
            </div>
            <button className="bh-emergency-card" type="button" aria-label="Preview sample, O positive, 2 units needed">
              <img src="/__mockup/images/bloodin-home/blood_donation_care.jpg" alt="" />
              <div className="bh-emergency-scrim">
                <div className="bh-emergency-title-row">
                  <span className="bh-emergency-title">Preview sample</span>
                  <span className="bh-urgency">{sampleRequest.urgency}</span>
                </div>
                <div className="bh-emergency-detail">{sampleRequest.bloodGroup} · {sampleRequest.units} units needed</div>
              </div>
            </button>
          </section>

          <section className="bh-availability-strip">
            <div className="bh-availability-copy">
              <div className="bh-availability-title">Available to donate</div>
              <div className="bh-availability-detail">Manage your donor availability</div>
            </div>
            <span className="bh-switch" role="switch" aria-checked="true" aria-label="Donor availability">
              <span />
            </span>
          </section>

          <section className="bh-section bh-network-section">
            <div className="bh-section-header">
              <h2 className="bh-section-title">Latest from Your Network</h2>
              <button className="bh-see-all" type="button"><span>See feed</span><ChevronRight size={16} /></button>
            </div>
            <CompactPostCard />
          </section>
        </div>
      </div>
    </main>
  );
}
