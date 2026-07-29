"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import styles from "./page.module.css";
import type { WeddingInfoMap } from "./page";
import Lightbox, { type LightboxPhoto } from "./components/Lightbox";
import { safeHttpsUrl, safeMapEmbedUrl } from "@/lib/safe-url";

/* ── Intersection Observer Hook ──────────────────────────── */
function useRevealOnScroll() {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return [ref, isVisible] as const;
}

/* ── Helper: Parse JSON event data from wedding_info ──── */
function parseEventData(content: string | undefined, defaults: { time: string; description: string }) {
  if (!content) return defaults;
  try {
    const parsed = JSON.parse(content);
    return {
      time: parsed.time || defaults.time,
      description: parsed.description || defaults.description,
    };
  } catch {
    // Legacy: content was a plain string like "4:00 PM"
    return { time: content, description: defaults.description };
  }
}

/* ── Time-zone helper ────────────────────────────────────── */
// Convert a wall-clock time (as it would read on a wall in `timeZone`) to the
// matching absolute UTC instant. Uses Intl to resolve the zone's offset on that
// exact date, so DST is handled correctly. Runs identically on server and client
// (both have Intl), so it introduces no hydration mismatch.
function zonedWallClockToUtc(
  year: number, month: number, day: number, hour: number, minute: number, timeZone: string
): Date {
  const asUTC = Date.UTC(year, month - 1, day, hour, minute, 0);
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone, hour12: false,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    const parts: Record<string, string> = {};
    for (const p of dtf.formatToParts(new Date(asUTC))) parts[p.type] = p.value;
    const h = parts.hour === '24' ? 0 : Number(parts.hour);
    const tzAsUTC = Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day),
      h, Number(parts.minute), Number(parts.second)
    );
    return new Date(asUTC - (tzAsUTC - asUTC));
  } catch {
    return new Date(asUTC);
  }
}

/* ── Countdown Logic ─────────────────────────────────────── */
function getTimeRemaining(targetDate: Date) {
  const now = new Date();
  const diff = targetDate.getTime() - now.getTime();

  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, complete: true };

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    complete: false,
  };
}

/* ── Main Page Component ─────────────────────────────────── */
export default function LandingClient({
  infoData,
  ceremonyInvited,
  isInvitedGuest,
  giftingInfo,
  galleryPhotos,
}: {
  infoData: WeddingInfoMap;
  ceremonyInvited: boolean;
  isInvitedGuest: boolean;
  giftingInfo: { heading: string; message: string; paymentLink: string } | null;
  galleryPhotos: LightboxPhoto[];
}) {
  
  // ── Extract dynamic content from wedding_info ────────────
  const partner1 = infoData.couple?.title || "Partner One";
  const partner2 = infoData.couple?.content || "Partner Two";
  const weddingDateStr = infoData.wedding_date?.title || "";
  const ceremonyTimeFromDate = infoData.wedding_date?.content || "4:00 PM";

  const storyTitle = infoData.our_story?.title || "Our Story";
  const storyContent = infoData.our_story?.content || "Every love story is beautiful, but ours is our favorite.\n\nFrom the moment we met, we knew there was something special between us. What started as a simple hello blossomed into a love story we never could have imagined. Through laughter and adventures, quiet moments and grand gestures, we found our forever in each other.\n\nNow we invite you to join us as we begin our next chapter — surrounded by the people we love most.";

  const ceremonyEvent = parseEventData(infoData.ceremony?.content, {
    time: ceremonyTimeFromDate,
    description: "Join us for an intimate ceremony as we exchange our vows surrounded by loved ones."
  });
  const cocktailEvent = parseEventData(infoData.cocktail?.content, {
    time: "5:00 PM",
    description: "Enjoy drinks and hors d'oeuvres while we sneak away for a few photos."
  });
  const receptionEvent = parseEventData(infoData.reception?.content, {
    time: "6:30 PM",
    description: "Dinner, toasts, cake, and dancing — let's celebrate the night away!"
  });

  const venueName = infoData.venue?.title || "Venue Name";
  const venueAddress = infoData.venue?.content || "123 Beautiful Venue Lane\nCity, State 00000";
  const venueMapUrl = safeHttpsUrl(infoData.venue_map_url?.content) || '#';
  const venueMapEmbed = safeMapEmbedUrl(infoData.venue_map_embed?.content);
  const storyPhotoUrl = infoData.story_photo?.content || '';

  // ── Build the timeline from dynamic data ──────────────────
  const allTimelineEvents = (() => {
    try {
      const parsed = JSON.parse(infoData.schedule?.content || '');
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch { /* fall through to defaults */ }
    return [
      { time: ceremonyEvent.time, title: "Guest Arrival", description: "Guests are welcomed with refreshments", icon: "🥂", ceremonyOnly: true },
      { time: ceremonyEvent.time, title: "Ceremony", description: ceremonyEvent.description, icon: "💒", ceremonyOnly: true },
      { time: cocktailEvent.time, title: "Cocktail Hour", description: cocktailEvent.description, icon: "🍸", ceremonyOnly: false },
      { time: receptionEvent.time, title: "Reception & Dinner", description: receptionEvent.description, icon: "🍽️", ceremonyOnly: false },
      { time: receptionEvent.time, title: "Dancing", description: "Let's dance the night away!", icon: "💃", ceremonyOnly: false },
      { time: "11:00 PM", title: "Farewell", description: "Sparkler send-off", icon: "✨", ceremonyOnly: false },
    ];
  })();

  // Filter timeline: if reception-only guest, hide ceremony-only events
  const timelineEvents = ceremonyInvited
    ? allTimelineEvents
    : allTimelineEvents.filter((e: { ceremonyOnly: boolean }) => !e.ceremonyOnly);

  // ── Parse a countdown target date ─────────────────────────
  // Anchor midnight-on-the-wedding-day to the couple's configured time zone, so the
  // countdown reads identically for every guest regardless of where they (or the
  // server) are. Falls back to the original site's −04:00 zone when unset.
  const weddingTimezone = infoData.wedding_timezone?.content || "America/Port_of_Spain";
  const WEDDING_DATE = (() => {
    try {
      const parsed = new Date(weddingDateStr);
      if (!isNaN(parsed.getTime())) {
        return zonedWallClockToUtc(
          parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate(),
          0, 0, weddingTimezone
        );
      }
    } catch { /* fallback */ }
    return zonedWallClockToUtc(2026, 10, 10, 0, 0, weddingTimezone);
  })();

  // ── State & hooks ─────────────────────────────────────────
  const [time, setTime] = useState(getTimeRemaining(WEDDING_DATE));
  const [heroRef, heroVisible] = useRevealOnScroll();
  const [storyRef, storyVisible] = useRevealOnScroll();
  const [detailsRef, detailsVisible] = useRevealOnScroll();
  const [timelineRef, timelineVisible] = useRevealOnScroll();
  const [venueRef, venueVisible] = useRevealOnScroll();
  const [giftingRef, giftingVisible] = useRevealOnScroll();
  const [galleryRef, galleryVisible] = useRevealOnScroll();

  // Lightbox state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Particles (random on mount, stable after)
  // Particles: generate only on client to avoid hydration mismatch from Math.random()
  const [particles, setParticles] = useState<Array<{key: number; x: string; y: string; size: string; delay: string; duration: string}>>([]);

  // Firework embers for countdown completion celebration
  const emberColors = ['#ffd700', '#ffb347', '#ff6b35', '#e8a87c', '#daa520', '#fff4c4', '#ffe0a0', '#ffcc00'];
  const [fireworkEmbers, setFireworkEmbers] = useState<Array<{key: number; originX: number; originY: number; angle: number; dist: number; delay: string; color: string; size: number; duration: string; glow: string}>>([]);

  useEffect(() => {
    setParticles(
      Array.from({ length: 20 }, (_, i) => ({
        key: i,
        x: `${Math.random() * 100}%`,
        y: `${Math.random() * 100}%`,
        size: `${Math.random() * 4 + 2}px`,
        delay: `${Math.random() * 5}s`,
        duration: `${Math.random() * 10 + 10}s`,
      }))
    );
    // Create 3 burst points at staggered times
    const bursts = [
      { x: 50, y: 45, delay: 0, count: 35 },
      { x: 30, y: 35, delay: 0.4, count: 30 },
      { x: 70, y: 40, delay: 0.8, count: 30 },
    ];
    const embers: typeof fireworkEmbers = [];
    let key = 0;
    for (const burst of bursts) {
      for (let i = 0; i < burst.count; i++) {
        const color = emberColors[Math.floor(Math.random() * emberColors.length)];
        embers.push({
          key: key++,
          originX: burst.x,
          originY: burst.y,
          angle: Math.random() * 360,
          dist: 80 + Math.random() * 250,
          delay: `${burst.delay + Math.random() * 0.1}s`,
          color,
          size: Math.random() * 5 + 2,
          duration: `${4 + Math.random() * 1.5}s`,
          glow: color,
        });
      }
    }
    setFireworkEmbers(embers);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setTime(getTimeRemaining(WEDDING_DATE)), 1000);
    return () => clearInterval(timer);
  }, [WEDDING_DATE]);

  return (
    <main className={styles.page}>
      {/* ── Floating Particles Background ────────────────── */}
      <div className={styles.particles} aria-hidden="true">
        {particles.map((p) => (
          <span
            key={p.key}
            className={styles.particle}
            style={{
              "--x": p.x,
              "--y": p.y,
              "--size": p.size,
              "--delay": p.delay,
              "--duration": p.duration,
            } as React.CSSProperties}
          />
        ))}
      </div>

      {/* ━━ HERO SECTION ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="hero" className={`${styles.hero} ${heroVisible ? styles.visible : ""}`} ref={heroRef}>
        <div className={styles.heroOverlay} aria-hidden="true" />
        <div className={styles.heroContent}>
          <p className={styles.heroLabel}>Together with their families</p>
          <h1 className={styles.heroTitle}>
            <span className={styles.heroName}>{partner1}</span>
            <span className={styles.heroAmpersand}>&</span>
            <span className={styles.heroName}>{partner2}</span>
          </h1>
          <div className={styles.heroDivider}>
            <span className={styles.heroDividerLine} />
            <span className={styles.heroDividerDot} />
            <span className={styles.heroDividerLine} />
          </div>
          <p className={styles.heroDate}>{weddingDateStr}</p>

          <div className={styles.countdown} aria-label="Countdown to wedding day">
            {time.complete ? (
              <>
                <div className={styles.fireworkContainer} aria-hidden="true">
                  {fireworkEmbers.map(p => {
                    const rad = (p.angle * Math.PI) / 180;
                    const tx = Math.cos(rad) * p.dist;
                    const ty = Math.sin(rad) * p.dist;
                    return (
                      <span
                        key={p.key}
                        className={styles.ember}
                        style={{
                          '--ox': `${p.originX}%`,
                          '--oy': `${p.originY}%`,
                          '--etx': `${tx}px`,
                          '--ety': `${ty}px`,
                          '--ed': p.delay,
                          '--ec': p.color,
                          '--es': `${p.size}px`,
                          '--edur': p.duration,
                          '--eg': p.glow,
                        } as React.CSSProperties}
                      />
                    );
                  })}
                </div>
                <p className={styles.countdownComplete}>Today is the day! 🎉</p>
              </>

            ) : (
              <>
                <CountdownUnit value={time.days} label="Days" />
                <span className={styles.countdownSep}>:</span>
                <CountdownUnit value={time.hours} label="Hours" />
                <span className={styles.countdownSep}>:</span>
                <CountdownUnit value={time.minutes} label="Minutes" />
                <span className={styles.countdownSep}>:</span>
                <CountdownUnit value={time.seconds} label="Seconds" />
              </>
            )}
          </div>

          <a href="#our-story" className={styles.heroScroll} aria-label="Scroll to our story">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M12 5v14M5 12l7 7 7-7" />
            </svg>
          </a>
        </div>
      </section>

      {/* ━━ OUR STORY SECTION ━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="our-story" className={`${styles.section} ${styles.storySection} ${storyVisible ? styles.visible : ""}`} ref={storyRef}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <p className={styles.sectionSubtitle}>A little about us</p>
            <h2 className={styles.sectionTitle}>{storyTitle}</h2>
            <div className={styles.divider}>
              <span className={styles.dividerLine} />
              <span className={styles.dividerIcon}>♥</span>
              <span className={styles.dividerLine} />
            </div>
          </div>
          <div className={styles.storyLayout}>
            <div className={styles.storyPhotoFrame}>
              {storyPhotoUrl ? (
                <Image src={storyPhotoUrl} alt="Our Story" className={styles.storyPhoto} width={800} height={1000} style={{ width: '100%', height: 'auto' }} />
              ) : (
                <div className={styles.storyPhotoPlaceholder}>
                  <span>Our Photo</span>
                </div>
              )}
            </div>
            <div className={styles.storyText}>
              <p className={styles.storyLead}>{storyTitle}</p>
              {storyContent.split('\n').map((paragraph: string, i: number) => (
                paragraph.trim() ? <p key={i}>{paragraph}</p> : null
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ━━ PHOTO GALLERY SECTION ━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {galleryPhotos.length > 0 && (
        <section id="gallery" className={`${styles.section} ${styles.gallerySection} ${galleryVisible ? styles.visible : ''}`} ref={galleryRef}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <p className={styles.sectionSubtitle}>Captured moments</p>
              <h2 className={styles.sectionTitle}>Gallery</h2>
              <div className={styles.divider}>
                <span className={styles.dividerLine} />
                <span className={styles.dividerIcon}>📸</span>
                <span className={styles.dividerLine} />
              </div>
            </div>
            <div className={styles.galleryGrid}>
              {galleryPhotos.map((photo, index) => (
                <div
                  key={index}
                  className={styles.galleryItem}
                  style={{ '--stagger': index } as React.CSSProperties}
                  onClick={() => setLightboxIndex(index)}
                  role="button"
                  tabIndex={0}
                  aria-label={photo.caption || `View photo ${index + 1}`}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLightboxIndex(index); } }}
                >
                  <Image
                    src={photo.url}
                    alt={photo.caption || `Gallery photo ${index + 1}`}
                    className={styles.galleryPhoto}
                    width={600}
                    height={600}
                    style={{ width: '100%', height: 'auto' }}
                  />
                  {photo.caption && (
                    <div className={styles.galleryCaption}>{photo.caption}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <Lightbox
          photos={galleryPhotos}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}

      {/* ━━ INVITED-ONLY SECTIONS (Event Details, Schedule, Venue) ━━ */}
      {isInvitedGuest && (
        <>
      {/* ━━ EVENT DETAILS SECTION ━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="event-details" className={`${styles.section} ${styles.detailsSection} ${detailsVisible ? styles.visible : ""}`} ref={detailsRef}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <p className={styles.sectionSubtitle}>Save the date</p>
            <h2 className={styles.sectionTitle}>Event Details</h2>
            <div className={styles.divider}>
              <span className={styles.dividerLine} />
              <span className={styles.dividerIcon}>✦</span>
              <span className={styles.dividerLine} />
            </div>
          </div>
          <div className={styles.detailsGrid}>
            {/* Ceremony card — only shown if guest is ceremony-invited */}
            {ceremonyInvited && (
              <div className={styles.detailCard}>
                <div className={styles.detailCardIcon}>💒</div>
                <h3 className={styles.detailCardTitle}>Ceremony</h3>
                <p className={styles.detailCardTime}>{ceremonyEvent.time}</p>
                <p className={styles.detailCardDesc}>{ceremonyEvent.description}</p>
              </div>
            )}
            <div className={styles.detailCard}>
              <div className={styles.detailCardIcon}>🥂</div>
              <h3 className={styles.detailCardTitle}>Cocktail Hour</h3>
              <p className={styles.detailCardTime}>{cocktailEvent.time}</p>
              <p className={styles.detailCardDesc}>{cocktailEvent.description}</p>
            </div>
            <div className={styles.detailCard}>
              <div className={styles.detailCardIcon}>🎉</div>
              <h3 className={styles.detailCardTitle}>Reception</h3>
              <p className={styles.detailCardTime}>{receptionEvent.time}</p>
              <p className={styles.detailCardDesc}>{receptionEvent.description}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ━━ TIMELINE SECTION ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="schedule" className={`${styles.section} ${styles.timelineSection} ${timelineVisible ? styles.visible : ""}`} ref={timelineRef}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <p className={styles.sectionSubtitle}>The day at a glance</p>
            <h2 className={styles.sectionTitle}>Schedule</h2>
            <div className={styles.divider}>
              <span className={styles.dividerLine} />
              <span className={styles.dividerIcon}>⏐</span>
              <span className={styles.dividerLine} />
            </div>
          </div>
          <div className={styles.timeline}>
            {timelineEvents.map((event, index) => (
              <div key={index} className={styles.timelineItem} style={{ "--index": index } as React.CSSProperties}>
                <div className={styles.timelineDot} aria-hidden="true" />
                <div className={styles.timelineContent}>
                  <span className={styles.timelineIcon}>{event.icon}</span>
                  <span className={styles.timelineTime}>{event.time}</span>
                  <h3 className={styles.timelineTitle}>{event.title}</h3>
                  <p className={styles.timelineDesc}>{event.description}</p>
                </div>
              </div>
            ))}
            <div className={styles.timelineLine} aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* ━━ VENUE SECTION ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="venue" className={`${styles.section} ${styles.venueSection} ${venueVisible ? styles.visible : ""}`} ref={venueRef}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <p className={styles.sectionSubtitle}>Where to find us</p>
            <h2 className={styles.sectionTitle}>Venue</h2>
            <div className={styles.divider}>
              <span className={styles.dividerLine} />
              <span className={styles.dividerIcon}>📍</span>
              <span className={styles.dividerLine} />
            </div>
          </div>
          <div className={styles.venueContent}>
            <div className={styles.venueInfo}>
              <h3 className={styles.venueName}>{venueName}</h3>
              <p className={styles.venueAddress}>
                {venueAddress.split('\n').map((line: string, i: number) => (
                  <span key={i}>{line}<br /></span>
                ))}
              </p>
              <p className={styles.venueNote}>
                Exact venue details will be updated soon. 
                Please check back or wait for your formal invitation.
              </p>
              <div className={styles.venueLinks}>
                <a href={venueMapUrl} className={styles.venueLink} aria-label="Get directions to venue" target="_blank" rel="noopener noreferrer">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                    <circle cx="12" cy="9" r="2.5" />
                  </svg>
                  Get Directions
                </a>
              </div>
            </div>
            {venueMapEmbed ? (
              <div className={styles.venueMapContainer}>
                <iframe
                  src={venueMapEmbed}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  title="Venue location on Google Maps"
                />
              </div>
            ) : (
              <div className={styles.venueMapPlaceholder}>
                <span className={styles.venueMapIcon}>🗺️</span>
                <p>Map will appear here</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ━━ GIFTING SECTION (token-gated) ━━━━━━━━━━━━━━━━ */}
      {giftingInfo && (
        <section
          id="gifting"
          className={`${styles.section} ${styles.giftingSection} ${giftingVisible ? styles.visible : ''}`}
          ref={giftingRef}
        >
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>{giftingInfo.heading}</h2>
              <div className={styles.divider}>
                <span className={styles.dividerLine} />
                <span className={styles.dividerIcon}>🎁</span>
                <span className={styles.dividerLine} />
              </div>
            </div>
            <div className={styles.giftingCard}>
              <div className={styles.giftingCardMessage}>
                {giftingInfo.message.split('\n').map((line: string, i: number) =>
                  line.trim() ? <p key={i}>{line}</p> : <br key={i} />
                )}
              </div>
              {safeHttpsUrl(giftingInfo.paymentLink) && (
                <a
                  href={safeHttpsUrl(giftingInfo.paymentLink)}
                  className={styles.giftingCardButton}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  💌 Give a Gift
                </a>
              )}
            </div>
          </div>
        </section>
      )}
        </>
      )}

      {/* ━━ FOOTER ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <p className={styles.footerNames}>{partner1} & {partner2}</p>
          <p className={styles.footerDate}>{weddingDateStr}</p>
          <div className={styles.footerDivider}>
            <span className={styles.footerDividerLine} />
            <span className={styles.footerHeart}>♥</span>
            <span className={styles.footerDividerLine} />
          </div>
          <p className={styles.footerTagline}>Made with love</p>
        </div>
      </footer>

      {/* ── Navigation ───────────────────────────────────── */}
      <nav className={styles.nav} aria-label="Page sections">
        <a href="#hero" className={styles.navLink} aria-label="Go to top">↑</a>
        <a href="#our-story" className={styles.navLink} aria-label="Go to our story">Story</a>
        {galleryPhotos.length > 0 && (
          <a href="#gallery" className={styles.navLink} aria-label="Go to gallery">Gallery</a>
        )}
        {isInvitedGuest && (
          <>
            <a href="#event-details" className={styles.navLink} aria-label="Go to event details">Details</a>
            <a href="#schedule" className={styles.navLink} aria-label="Go to schedule">Schedule</a>
            <a href="#venue" className={styles.navLink} aria-label="Go to venue">Venue</a>
            {giftingInfo && (
              <a href="#gifting" className={styles.navLink} aria-label="Go to gifting">Gifts</a>
            )}
          </>
        )}
      </nav>
    </main>
  );
}

/* ── Countdown Unit Subcomponent ─────────────────────────── */
function CountdownUnit({ value, label }: { value: number, label: string }) {
  return (
    <div className={styles.countdownUnit}>
      <span className={styles.countdownValue} suppressHydrationWarning>{String(value).padStart(2, "0")}</span>
      <span className={styles.countdownLabel}>{label}</span>
    </div>
  );
}
