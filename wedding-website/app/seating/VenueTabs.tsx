'use client';

import { useEffect, useRef, useState } from 'react';
import GalleryCarousel from '../components/GalleryCarousel';
import Lightbox, { type LightboxPhoto } from '../components/Lightbox';
import SeatFinder, { type FinderTable } from './SeatFinder';
import { DEFAULT_PHOTOS_MESSAGE, VENUE_TABS, type VenueTab } from '@/lib/venue-page';
// Gifting and Photos reuse the homepage's own section styles so they look and
// animate exactly as they do there.
import home from '../page.module.css';
import styles from './seating-public.module.css';

const LABELS: Record<VenueTab, string> = {
  seating: 'Seating',
  chart: 'Seating chart',
  gifting: 'Gifting',
  photos: 'Photos',
};

/** Same reveal-on-scroll as the homepage (LandingClient): adds `visible` once in view. */
function useRevealOnScroll() {
  const ref = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) { setIsVisible(true); observer.unobserve(el); }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, isVisible] as const;
}

export default function VenueTabs({
  initialTab, tables, totalSeated, layoutUrl, gifting, photosUrl, photosMessage, galleryPhotos,
}: {
  initialTab: VenueTab;
  tables: FinderTable[];
  totalSeated: number;
  layoutUrl: string;
  gifting: { heading: string; message: string; paymentLink: string } | null;
  photosUrl: string;
  photosMessage: string;
  galleryPhotos: LightboxPhoto[];
}) {
  // A tab only appears when it has something to show.
  const tabs = VENUE_TABS.filter(t =>
    t === 'seating'
    || (t === 'chart' && !!layoutUrl)
    || (t === 'gifting' && !!gifting)
    || (t === 'photos' && (!!photosUrl || galleryPhotos.length > 0)));
  const [tab, setTab] = useState<VenueTab>(tabs.includes(initialTab) ? initialTab : 'seating');
  const tabRefs = useRef<Partial<Record<VenueTab, HTMLButtonElement | null>>>({});

  // Keep the tab in the address (?tab=…) so a refresh lands on the same one.
  const select = (t: VenueTab, focus = false) => {
    setTab(t);
    const url = new URL(window.location.href);
    if (t === 'seating') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    window.history.replaceState(null, '', url);
    if (focus) tabRefs.current[t]?.focus();
  };
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = tabs.indexOf(tab);
    const next = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length]
      : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length]
      : e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : null;
    if (next) { e.preventDefault(); select(next, true); }
  };

  return (
    <>
      {tabs.length > 1 && (
        <div className={styles.tabsWrap}>
          <div className={styles.tabs} role="tablist" aria-label="Venue information" onKeyDown={onTabKey}>
            {tabs.map(t => (
              <button
                key={t}
                ref={el => { tabRefs.current[t] = el; }}
                type="button"
                role="tab"
                id={`tab-${t}`}
                aria-selected={tab === t}
                aria-controls={`panel-${t}`}
                tabIndex={tab === t ? 0 : -1}
                className={`${styles.tab} ${tab === t ? styles.tabOn : ''}`}
                onClick={() => select(t)}
              >
                {LABELS[t]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={tabs.length > 1 ? `tab-${tab}` : undefined}>
        {tab === 'seating' && (
          <div className={styles.container}>
            <header className={styles.panelHeader}>
              <h1 className={styles.title}>Find Your Seat</h1>
              <p className={styles.subtitle}>Search for your name to see your table.</p>
            </header>
            {totalSeated === 0 ? (
              <p className={styles.empty}>Seating hasn&apos;t been arranged yet. Please check back closer to the day.</p>
            ) : (
              <SeatFinder tables={tables} totalSeated={totalSeated} />
            )}
          </div>
        )}
        {tab === 'chart' && <ChartPanel layoutUrl={layoutUrl} onFindSeat={() => select('seating')} />}
        {tab === 'gifting' && gifting && <GiftingPanel gifting={gifting} />}
        {tab === 'photos' && (
          <PhotosPanel photosUrl={photosUrl} photosMessage={photosMessage} galleryPhotos={galleryPhotos} />
        )}
      </div>
    </>
  );
}

function ChartPanel({ layoutUrl, onFindSeat }: { layoutUrl: string; onFindSeat: () => void }) {
  return (
    <div className={styles.container}>
      <header className={styles.panelHeader}>
        <h2 className={styles.title}>Seating Chart</h2>
        <p className={styles.subtitle}>
          Look up your table in{' '}
          <button type="button" className={styles.inlineLink} onClick={onFindSeat}>Seating</button>
          , then find it on the room layout.
        </p>
      </header>
      {/* Opens the full-size picture so guests can pinch to zoom. */}
      <a href={layoutUrl} target="_blank" rel="noopener noreferrer" className={styles.layoutLink}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={layoutUrl} alt="Room layout showing where each table is" className={styles.layoutImg} />
      </a>
      <p className={styles.layoutHint}>Tap the picture to open it full size.</p>
    </div>
  );
}

function GiftingPanel({ gifting }: { gifting: { heading: string; message: string; paymentLink: string } }) {
  const [ref, visible] = useRevealOnScroll();
  return (
    <section ref={ref} className={`${home.section} ${home.giftingSection} ${visible ? home.visible : ''}`}>
      <div className={home.sectionInner}>
        <div className={home.sectionHeader}>
          <h2 className={home.sectionTitle}>{gifting.heading}</h2>
          <div className={home.divider}>
            <span className={home.dividerLine} />
            <span className={home.dividerIcon}>🎁</span>
            <span className={home.dividerLine} />
          </div>
        </div>
        <div className={home.giftingCard}>
          <div className={home.giftingCardMessage}>
            {gifting.message.split('\n').map((line, i) =>
              line.trim() ? <p key={i}>{line}</p> : <br key={i} />,
            )}
          </div>
          {gifting.paymentLink && (
            <a href={gifting.paymentLink} className={home.giftingCardButton} target="_blank" rel="noopener noreferrer">
              💌 Give a Gift
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

function PhotosPanel({ photosUrl, photosMessage, galleryPhotos }: {
  photosUrl: string; photosMessage: string; galleryPhotos: LightboxPhoto[];
}) {
  const [shareRef, shareVisible] = useRevealOnScroll();
  const [galleryRef, galleryVisible] = useRevealOnScroll();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  return (
    <>
      {photosUrl && (
        <section ref={shareRef} className={`${home.section} ${home.giftingSection} ${shareVisible ? home.visible : ''}`}>
          <div className={home.sectionInner}>
            <div className={home.sectionHeader}>
              <h2 className={home.sectionTitle}>Share Your Photos</h2>
              <div className={home.divider}>
                <span className={home.dividerLine} />
                <span className={home.dividerIcon}>📷</span>
                <span className={home.dividerLine} />
              </div>
            </div>
            <div className={home.giftingCard}>
              <div className={home.giftingCardMessage}><p>{photosMessage || DEFAULT_PHOTOS_MESSAGE}</p></div>
              <a href={photosUrl} className={home.giftingCardButton} target="_blank" rel="noopener noreferrer">
                Add your photos
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Same markup as the homepage gallery section. */}
      {galleryPhotos.length > 0 && (
        <section ref={galleryRef} className={`${home.section} ${home.gallerySection} ${galleryVisible ? home.visible : ''}`}>
          <div className={home.sectionInner}>
            <div className={home.sectionHeader}>
              <p className={home.sectionSubtitle}>Captured moments</p>
              <h2 className={home.sectionTitle}>Gallery</h2>
              <div className={home.divider}>
                <span className={home.dividerLine} />
                <span className={home.dividerIcon}>📸</span>
                <span className={home.dividerLine} />
              </div>
            </div>
            <GalleryCarousel photos={galleryPhotos} onOpenLightbox={setLightboxIndex} />
          </div>
        </section>
      )}

      {lightboxIndex !== null && (
        <Lightbox
          photos={galleryPhotos}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </>
  );
}
