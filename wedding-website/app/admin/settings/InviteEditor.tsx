'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import type {
  TextLayer, LayerType, DateFormat, DividerStyle,
} from '@/app/api/invite/shared';
import {
  DEFAULT_P1_LAYERS, DEFAULT_P2_LAYERS, GROUP_GAPS,
  LAYER_TYPE_OPTIONS, DATE_FORMAT_OPTIONS,
  DIVIDER_STYLE_OPTIONS,
  TEMPLATE_VARIABLES,
  resolveLayerPreview, resolveLayerDefault, resolveTemplateVars,
} from '@/app/api/invite/shared';
import styles from './invite-editor.module.css';

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Props
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

interface InviteEditorProps {
  initialP1Layers?: TextLayer[];
  initialP2Layers?: TextLayer[];
  page1ImageUrl: string;
  page2ImageUrl: string;
  weddingData: {
    partner1: string;
    partner2: string;
    weddingDate: string;
    ceremonyTime: string;
    venueName: string;
    venueAddress: string;
    giftingHeading?: string;
    giftingMessage?: string;
    giftingPaymentLink?: string;
  };
  onChange: (p1Layers: TextLayer[], p2Layers: TextLayer[]) => void;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Constants
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

const FONT_OPTIONS: { value: TextLayer['fontFamily']; label: string }[] = [
  { value: 'Cormorant', label: 'Cormorant Garamond' },
  { value: 'CormorantBold', label: 'Cormorant Bold' },
  { value: 'GreatVibes', label: 'Great Vibes' },
  { value: 'PlayfairDisplay', label: 'Playfair Display' },
  { value: 'Lora', label: 'Lora' },
];

const TRANSFORM_OPTIONS: { value: TextLayer['textTransform']; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'uppercase', label: 'UPPERCASE' },
  // For times especially: "2:00 PM" set in small caps reads as shouting on an
  // otherwise quiet card.
  { value: 'lowercase', label: 'lowercase' },
];

const ALIGN_OPTIONS: { value: TextLayer['textAlign']; label: string }[] = [
  { value: 'center', label: 'Center' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
];

const FONT_FAMILY_MAP: Record<string, string> = {
  'Cormorant': "'Cormorant Garamond', serif",
  'CormorantBold': "'Cormorant Garamond', serif",
  'GreatVibes': "'Great Vibes', cursive",
  'PlayfairDisplay': "'Playfair Display', serif",
  'Lora': "'Lora', serif",
};

type ActivePage = 'p1' | 'p2';

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Component
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export default function InviteEditor({
  initialP1Layers,
  initialP2Layers,
  page1ImageUrl,
  page2ImageUrl,
  weddingData,
  onChange,
}: InviteEditorProps) {
  const [p1Layers, setP1Layers] = useState<TextLayer[]>(() => initialP1Layers ?? [...DEFAULT_P1_LAYERS]);
  const [p2Layers, setP2Layers] = useState<TextLayer[]>(() => initialP2Layers ?? [...DEFAULT_P2_LAYERS]);
  const [activePage, setActivePage] = useState<ActivePage>('p1');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [serverPreviewUrl, setServerPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const layers = activePage === 'p1' ? p1Layers : p2Layers;

  const setLayers = useCallback((newLayers: TextLayer[]) => {
    if (activePage === 'p1') {
      setP1Layers(newLayers);
      onChange(newLayers, p2Layers);
    } else {
      setP2Layers(newLayers);
      onChange(p1Layers, newLayers);
    }
  }, [activePage, p1Layers, p2Layers, onChange]);

  // ── Layer mutation helpers ──
  const updateLayer = useCallback((id: string, updates: Partial<TextLayer>) => {
    setLayers(layers.map(l => l.id === id ? { ...l, ...updates } : l));
  }, [layers, setLayers]);

  const deleteLayer = useCallback((id: string) => {
    setLayers(layers.filter(l => l.id !== id));
    if (expandedId === id) setExpandedId(null);
  }, [layers, setLayers, expandedId]);

  const moveLayer = useCallback((id: string, direction: -1 | 1) => {
    const idx = layers.findIndex(l => l.id === id);
    if (idx < 0) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= layers.length) return;
    const updated = [...layers];
    [updated[idx], updated[newIdx]] = [updated[newIdx], updated[idx]];
    setLayers(updated);
  }, [layers, setLayers]);

  const addLayer = useCallback(() => {
    const newId = `${activePage}-${Date.now()}`;
    const newLayer: TextLayer = {
      id: newId,
      label: 'Custom Text',
      type: 'text',
      text: 'New line',
      fontFamily: 'Cormorant',
      fontSize: 0.02,
      color: '#1a2844',
      letterSpacing: '0em',
      textTransform: 'none',
      textAlign: 'center',
      x: 0.5,
      y: 0.5,
    };
    setLayers([...layers, newLayer]);
    setExpandedId(newId);
  }, [layers, activePage, setLayers]);

  const resetToDefaults = useCallback(() => {
    const defaults = activePage === 'p1' ? [...DEFAULT_P1_LAYERS] : [...DEFAULT_P2_LAYERS];
    setLayers(defaults);
    setExpandedId(null);
  }, [activePage, setLayers]);

  const generateServerPreview = useCallback(async () => {
    setPreviewLoading(true);
    try {
      const params = new URLSearchParams({
        name: 'John & Jane Smith',
        printed: 'true',
        page: activePage,
        t: Date.now().toString(),
      });
      setServerPreviewUrl(`/api/invite/test?${params.toString()}`);
    } finally {
      setPreviewLoading(false);
    }
  }, [activePage]);

  // ── Layer context for preview resolution ──
  const layerCtx = {
    partner1Name: weddingData.partner1,
    partner2Name: weddingData.partner2,
    weddingDate: weddingData.weddingDate,
    ceremonyTime: weddingData.ceremonyTime,
    venueName: weddingData.venueName,
    venueAddress: weddingData.venueAddress,
    guestName: 'John & Jane Smith',
    partyMembers: ['Jane Smith', 'Guest 1'],
    rsvpDeadline: 'September 1st 2026',
    giftingHeading: weddingData.giftingHeading || 'Gifts & Registry',
    giftingMessage: weddingData.giftingMessage || '',
    giftingPaymentLink: weddingData.giftingPaymentLink || '',
  };

  // ── Preview dimensions ──
  const PREVIEW_WIDTH = 280;
  const ASPECT_RATIO = 2100 / 1500;
  const PREVIEW_HEIGHT = PREVIEW_WIDTH * ASPECT_RATIO;
  const SCALE = PREVIEW_WIDTH / 1500;
  const bgUrl = activePage === 'p1' ? page1ImageUrl : (page2ImageUrl || page1ImageUrl);

  // ── Scroll-based sticky preview ──
  const editorRef = useRef<HTMLDivElement>(null);
  const previewColRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const col = previewColRef.current;
    const sticky = stickyRef.current;
    if (!col || !sticky) return;

    const PAD = 16;
    let ticking = false;

    const update = () => {
      ticking = false;
      const colRect = col.getBoundingClientRect();
      const stickyH = sticky.offsetHeight;

      // How far the column top has scrolled above the viewport top
      const overshoot = PAD - colRect.top;

      if (overshoot <= 0) {
        sticky.style.transform = 'translateY(0px)';
      } else {
        const maxOffset = col.offsetHeight - stickyH;
        const offset = Math.min(overshoot, Math.max(0, maxOffset));
        sticky.style.transform = `translateY(${offset}px)`;
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    // Listen on window with capture to catch scroll on any ancestor
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    update();
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, []);

  return (
    <div className={styles.editor}>
      {/* ── Page Toggle ── */}
      <div className={styles.pageToggle}>
        <button
          type="button"
          className={activePage === 'p1' ? styles.pageTabActive : styles.pageTab}
          onClick={() => { setActivePage('p1'); setServerPreviewUrl(null); setExpandedId(null); }}
        >
          Page 1 — Front
        </button>
        <button
          type="button"
          className={activePage === 'p2' ? styles.pageTabActive : styles.pageTab}
          onClick={() => { setActivePage('p2'); setServerPreviewUrl(null); setExpandedId(null); }}
        >
          Page 2 — Back
        </button>
      </div>

      <div className={styles.editorLayout} ref={editorRef}>
        {/* ── Live Preview ── */}
        <div className={styles.previewColumn} ref={previewColRef}>
          <div className={styles.stickyWrapper} ref={stickyRef}>
          <div className={styles.previewFrame} style={{ width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT }}>
            {bgUrl ? (
              <img src={bgUrl} alt="Background" className={styles.previewBg} />
            ) : (
              <div className={styles.previewBgFallback} />
            )}

            <div className={styles.previewOverlay}>
              {layers.map(l => {
                // guest_name + party_heading + party_members render as ONE
                // flowing group anchored at the guest_name layer (mirrors the
                // server's renderLayersJsx) — heading/members x/y are ignored.
                const groupNameLayer = layers.find(g => g.type === 'guest_name');
                if (groupNameLayer && (l.type === 'party_heading' || l.type === 'party_members')) return null;
                if (l.type === 'guest_name') {
                  const headingLayer = layers.find(g => g.type === 'party_heading');
                  const membersLayer = layers.find(g => g.type === 'party_members');
                  const members = layerCtx.partyMembers;
                  const nameFontPx = 1500 * l.fontSize * SCALE;
                  // Solo guest: centre the name in the reserved group area
                  // (marked by the members layer's y), mirroring the server.
                  const anchorY = members.length === 0 && membersLayer
                    ? (l.y + membersLayer.y) / 2
                    : l.y;
                  const partText = (t: TextLayer): React.CSSProperties => ({
                    fontSize: `${1500 * t.fontSize * SCALE}px`,
                    fontFamily: FONT_FAMILY_MAP[t.fontFamily] || "'Cormorant Garamond', serif",
                    fontWeight: t.fontFamily === 'CormorantBold' ? 600 : 400,
                    color: t.color,
                    letterSpacing: t.letterSpacing,
                    textTransform: t.textTransform,
                  });
                  return (
                    <div key={l.id} style={{
                      position: 'absolute',
                      left: `${l.x * 100}%`,
                      top: `calc(${anchorY * 100}% - ${nameFontPx * 0.6}px)`,
                      transform: 'translate(-50%, 0)',
                      display: 'flex', flexDirection: 'column', alignItems: 'center',
                      whiteSpace: 'nowrap',
                    }}>
                      <div style={partText(l)}>{resolveLayerPreview(l, layerCtx)}</div>
                      {members.length > 0 && headingLayer && (
                        <div style={{ ...partText(headingLayer), marginTop: `${PREVIEW_HEIGHT * GROUP_GAPS.heading}px` }}>
                          {resolveLayerPreview(headingLayer, layerCtx)}
                        </div>
                      )}
                      {members.length > 0 && membersLayer && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: `${PREVIEW_HEIGHT * GROUP_GAPS.members}px` }}>
                          {members.map((name, i) => (
                            <div key={i} style={{ ...partText(membersLayer), marginTop: i > 0 ? `${6 * SCALE}px` : 0 }}>
                              {name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                const preview = resolveLayerPreview(l, layerCtx);
                if (!preview && l.type !== 'qr_code' && l.type !== 'gifting') return null;

                const baseFontSize = 1500 * l.fontSize * SCALE;
                const fontFamily = FONT_FAMILY_MAP[l.fontFamily] || "'Cormorant Garamond', serif";
                const fontWeight = l.fontFamily === 'CormorantBold' ? 600 : 400;
                const posLeft = `${l.x * 100}%`;
                const posTop = `${l.y * 100}%`;
                const translateX = l.textAlign === 'left' ? '0%' : l.textAlign === 'right' ? '-100%' : '-50%';

                const baseAbsStyle: React.CSSProperties = {
                  position: 'absolute',
                  left: posLeft,
                  top: posTop,
                  transform: `translate(${translateX}, -50%)`,
                };

                if (l.type === 'divider') {
                  const divW = 1500 * (l.dividerWidth ?? 0.15) * SCALE;
                  const divH = (l.dividerThickness ?? 1) * SCALE;
                  const dStyle = l.dividerStyle ?? 'solid';
                  const containerCss: React.CSSProperties = {
                    ...baseAbsStyle,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: 'translate(-50%, -50%)',
                  };

                  // Ornamental SVG dividers
                  if (dStyle === 'ornament_classic' || dStyle === 'ornament_scroll' || dStyle === 'ornament_floral') {
                    const svgH = dStyle === 'ornament_floral' ? 36 : 40;
                    const vbW = dStyle === 'ornament_floral' ? 400 : 400;
                    return (
                      <div key={l.id} style={containerCss}>
                        <svg width={divW} height={Math.max(divH * 20, svgH * SCALE)} viewBox={`0 0 ${vbW} ${svgH}`} fill="none" xmlns="http://www.w3.org/2000/svg">
                          {dStyle === 'ornament_classic' && (<>
                            <path d="M0 20 H150 M250 20 H400" stroke={l.color} strokeWidth="1" opacity="0.5" />
                            <path d="M175 20 C175 8, 200 2, 200 14 C200 2, 225 8, 225 20 C225 32, 200 38, 200 26 C200 38, 175 32, 175 20Z" fill={l.color} opacity="0.6" />
                            <circle cx="165" cy="20" r="2.5" fill={l.color} opacity="0.4" />
                            <circle cx="235" cy="20" r="2.5" fill={l.color} opacity="0.4" />
                            <path d="M155 20 Q160 12, 165 20 Q160 28, 155 20" fill={l.color} opacity="0.3" />
                            <path d="M245 20 Q240 12, 235 20 Q240 28, 245 20" fill={l.color} opacity="0.3" />
                          </>)}
                          {dStyle === 'ornament_scroll' && (<>
                            <path d="M0 20 H160 M240 20 H400" stroke={l.color} strokeWidth="1" opacity="0.5" />
                            <path d="M170 20 L185 10 L200 20 L215 10 L230 20" stroke={l.color} strokeWidth="1.5" fill="none" opacity="0.6" />
                            <path d="M170 20 L185 30 L200 20 L215 30 L230 20" stroke={l.color} strokeWidth="1.5" fill="none" opacity="0.6" />
                            <circle cx="200" cy="20" r="3" fill={l.color} opacity="0.5" />
                          </>)}
                          {dStyle === 'ornament_floral' && (<>
                            <path d="M0 18 H155 M245 18 H400" stroke={l.color} strokeWidth="1" opacity="0.4" />
                            <path d="M200 4 C208 4, 214 10, 214 18 C214 26, 208 32, 200 32 C192 32, 186 26, 186 18 C186 10, 192 4, 200 4Z" stroke={l.color} strokeWidth="1" fill="none" opacity="0.5" />
                            <path d="M200 8 C204 8, 208 12, 208 18 C208 24, 204 28, 200 28 C196 28, 192 24, 192 18 C192 12, 196 8, 200 8Z" fill={l.color} opacity="0.15" />
                            <circle cx="200" cy="18" r="2.5" fill={l.color} opacity="0.5" />
                            <path d="M168 18 C168 12, 176 8, 180 14 C176 8, 168 12, 168 18Z" fill={l.color} opacity="0.3" />
                            <path d="M232 18 C232 12, 224 8, 220 14 C224 8, 232 12, 232 18Z" fill={l.color} opacity="0.3" />
                            <path d="M168 18 C168 24, 176 28, 180 22 C176 28, 168 24, 168 18Z" fill={l.color} opacity="0.3" />
                            <path d="M232 18 C232 24, 224 28, 220 22 C224 28, 232 24, 232 18Z" fill={l.color} opacity="0.3" />
                          </>)}
                        </svg>
                      </div>
                    );
                  }

                  // Line-based styles
                  const lineCss: React.CSSProperties = { width: `${divW}px`, opacity: 0.4 };
                  if (dStyle === 'dashed') {
                    lineCss.borderTop = `${divH}px dashed ${l.color}`;
                    lineCss.height = '0';
                  } else if (dStyle === 'dotted') {
                    lineCss.borderTop = `${divH}px dotted ${l.color}`;
                    lineCss.height = '0';
                  } else if (dStyle === 'double') {
                    lineCss.borderTop = `${Math.max(1, Math.floor(divH / 3))}px solid ${l.color}`;
                    lineCss.borderBottom = `${Math.max(1, Math.floor(divH / 3))}px solid ${l.color}`;
                    lineCss.height = `${divH}px`;
                  } else {
                    lineCss.backgroundColor = l.color;
                    lineCss.height = `${divH}px`;
                  }

                  return (
                    <div key={l.id} style={containerCss}>
                      <div style={lineCss} />
                    </div>
                  );
                }

                if (l.type === 'qr_code') {
                  const qrSize = 1500 * l.fontSize * SCALE;
                  return (
                    <div key={l.id} style={{
                      ...baseAbsStyle,
                      width: `${qrSize}px`, height: `${qrSize}px`,
                      backgroundColor: 'rgba(26, 40, 68, 0.08)',
                      border: `2px dashed ${l.color}40`,
                      borderRadius: `${12 * SCALE}px`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: `${12 * SCALE}px`, color: l.color,
                      transform: 'translate(-50%, -50%)',
                    }}>
                      QR Code
                    </div>
                  );
                }

                if (l.type === 'party_members') {
                  return (
                    <div key={l.id} style={{ ...baseAbsStyle, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: 'translate(-50%, -50%)' }}>
                      {layerCtx.partyMembers.map((name, i) => (
                        <div key={i} style={{
                          fontSize: `${baseFontSize}px`, fontFamily, fontWeight,
                          color: l.color, letterSpacing: l.letterSpacing,
                          textTransform: l.textTransform,
                          marginTop: i > 0 ? `${6 * SCALE}px` : 0,
                        }}>
                          {name}
                        </div>
                      ))}
                    </div>
                  );
                }

                if (l.type === 'gifting') {
                  const heading = layerCtx.giftingHeading || 'Gifts & Registry';
                  const msgLines = (layerCtx.giftingMessage || '').split(/\r?\n/).filter(Boolean);
                  const payLines = (layerCtx.giftingPaymentLink || '').split('\n').filter(Boolean);
                  if (!heading && msgLines.length === 0 && payLines.length === 0) return null;
                  const bodyFontSize = 1500 * (l.bodyFontSize ?? 0.015) * SCALE;
                  return (
                    <div key={l.id} style={{ ...baseAbsStyle, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', transform: 'translate(-50%, -50%)' }}>
                      {/* Heading */}
                      <div style={{
                        fontSize: `${baseFontSize}px`, fontFamily, fontWeight,
                        color: l.color, letterSpacing: l.letterSpacing,
                        textTransform: l.textTransform,
                        marginTop: `${8 * SCALE}px`,
                      }}>
                        {heading}
                      </div>
                      {/* Message lines */}
                      {msgLines.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: `${4 * SCALE}px` }}>
                          {msgLines.map((line, i) => (
                            <div key={i} style={{ fontSize: `${bodyFontSize}px`, fontFamily: "'Cormorant Garamond', serif", color: l.color, lineHeight: 1.5 }}>
                              {line.trim()}
                            </div>
                          ))}
                        </div>
                      )}
                      {/* Payment lines */}
                      {payLines.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: `${4 * SCALE}px` }}>
                          {payLines.map((line, i) => (
                            <div key={i} style={{ fontSize: `${bodyFontSize}px`, fontFamily: "'Cormorant Garamond', serif", color: l.color, letterSpacing: '0.05em' }}>
                              {line.trim()}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={l.id} style={{
                    ...baseAbsStyle,
                    fontSize: `${baseFontSize}px`,
                    fontFamily, fontWeight,
                    color: l.color,
                    letterSpacing: l.letterSpacing,
                    textTransform: l.textTransform,
                    textAlign: l.textAlign,
                    whiteSpace: 'nowrap',
                  }}>
                    {preview}
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.previewActions}>
            <button type="button" className={styles.previewBtn} onClick={generateServerPreview} disabled={previewLoading}>
              {previewLoading ? 'Generating…' : '🖨️ Generate Server Preview'}
            </button>
            <button type="button" className={styles.resetBtn} onClick={resetToDefaults}>
              ↺ Reset to Defaults
            </button>
          </div>

          {serverPreviewUrl && (
            <div className={styles.serverPreview}>
              <p className={styles.serverPreviewLabel}>Server-rendered output:</p>
              <img src={serverPreviewUrl} alt="Server preview" className={styles.serverPreviewImg} />
            </div>
          )}
          </div>{/* end stickyWrapper */}
        </div>

        {/* ── Layer List ── */}
        <div className={styles.controlsColumn}>
          <h3 className={styles.controlsTitle}>
            {activePage === 'p1' ? 'Page 1 — Layers' : 'Page 2 — Layers'}
          </h3>
          <p className={styles.controlsHint}>
            Click a layer to expand its settings. Drag ↑/↓ to reorder.
          </p>

          <div className={styles.layerList}>
            {layers.map((l, idx) => {
              const isExpanded = expandedId === l.id;
              const preview = resolveLayerPreview(l, layerCtx);

              return (
                <div key={l.id} className={`${styles.layerRow} ${isExpanded ? styles.layerRowExpanded : ''}`}>
                  {/* ── Collapsed header ── */}
                  <div
                    className={styles.layerHeader}
                    onClick={() => setExpandedId(isExpanded ? null : l.id)}
                  >
                    <span className={styles.layerToggle}>{isExpanded ? '▾' : '▸'}</span>
                    <span className={styles.layerType}>{l.type}</span>
                    <span className={styles.layerPreviewText}>
                      {preview.length > 30 ? preview.slice(0, 30) + '…' : preview}
                    </span>
                    <div className={styles.layerActions} onClick={e => e.stopPropagation()}>
                      <button
                        type="button" className={styles.layerActionBtn}
                        disabled={idx === 0}
                        onClick={() => moveLayer(l.id, -1)}
                        aria-label="Move up"
                      >↑</button>
                      <button
                        type="button" className={styles.layerActionBtn}
                        disabled={idx === layers.length - 1}
                        onClick={() => moveLayer(l.id, 1)}
                        aria-label="Move down"
                      >↓</button>
                      <button
                        type="button" className={`${styles.layerActionBtn} ${styles.layerDeleteBtn}`}
                        onClick={() => deleteLayer(l.id)}
                        aria-label="Delete layer"
                      >✕</button>
                    </div>
                  </div>

                  {/* ── Expanded controls ── */}
                  {isExpanded && (
                    <div className={styles.layerControls}>
                      {/* Label */}
                      <div className={styles.fieldRow}>
                        <label className={styles.fieldLabel}>Label</label>
                        <input
                          type="text" className={styles.fieldInput}
                          value={l.label}
                          onChange={e => updateLayer(l.id, { label: e.target.value })}
                        />
                      </div>

                      {/* Type dropdown */}
                      <div className={styles.fieldRow}>
                        <label className={styles.fieldLabel}>Type</label>
                        <select
                          className={styles.fieldSelect}
                          value={l.type}
                          onChange={e => {
                            const newType = e.target.value as LayerType;
                            const typeOpt = LAYER_TYPE_OPTIONS.find(o => o.value === newType);
                            updateLayer(l.id, {
                              type: newType,
                              label: typeOpt?.label || l.label,
                              text: newType === 'text' ? (l.text || 'Custom text') : l.text,
                            });
                          }}
                        >
                          {Object.entries(
                            LAYER_TYPE_OPTIONS.reduce<Record<string, typeof LAYER_TYPE_OPTIONS>>((groups, opt) => {
                              (groups[opt.group] = groups[opt.group] || []).push(opt);
                              return groups;
                            }, {})
                          ).map(([group, options]) => (
                            <optgroup key={group} label={group}>
                              {options.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>

                      {/* Editable text for all layer types */}
                      {(() => {
                        const isSpecial = l.type === 'qr_code' || l.type === 'gifting' || l.type === 'party_members' || l.type === 'divider';
                        const isText = l.type === 'text';
                        const defaultText = !isText && !isSpecial ? (resolveLayerDefault(l, layerCtx as any) || '') : '';
                        const hasOverride = !isText && !isSpecial && l.text !== undefined && l.text !== '' && l.text !== defaultText;

                        if (isSpecial) {
                          return (
                            <div className={styles.fieldRow}>
                              <label className={styles.fieldLabel}>Preview</label>
                              <span className={styles.fieldPreview}>{preview}</span>
                            </div>
                          );
                        }

                        return (
                          <div className={styles.fieldRow}>
                            <label className={styles.fieldLabel}>{isText ? 'Text' : 'Text'}</label>
                            <input
                              type="text" className={styles.fieldInput}
                              value={l.text !== undefined && l.text !== '' ? l.text : (isText ? '' : defaultText)}
                              onChange={e => updateLayer(l.id, { text: e.target.value })}
                              placeholder={isText ? 'Enter custom text...' : defaultText}
                            />
                            {hasOverride && (
                              <div className={styles.overrideNote}>
                                <span className={styles.overrideText}>⚠ Custom override — not using default</span>
                                <button
                                  type="button"
                                  className={styles.overrideReset}
                                  onClick={() => updateLayer(l.id, { text: '' })}
                                >
                                  Reset
                                </button>
                              </div>
                            )}
                            {/* Template variable chips */}
                            <div className={styles.varChips}>
                              <span className={styles.varChipsLabel}>Variables:</span>
                              {TEMPLATE_VARIABLES.map(v => (
                                <button
                                  key={v.token}
                                  type="button"
                                  className={styles.varChip}
                                  title={`${v.label} — e.g. ${v.example}`}
                                  onClick={() => {
                                    const current = l.text || (isText ? '' : defaultText);
                                    updateLayer(l.id, { text: current + v.token });
                                  }}
                                >
                                  {v.token}
                                </button>
                              ))}
                            </div>
                            {/* Show resolved preview when text contains variables */}
                            {l.text && /\{[a-z_]+\}/i.test(l.text) && (
                              <div className={styles.resolvedPreview}>
                                <span className={styles.resolvedLabel}>Resolves to:</span>
                                <span className={styles.resolvedText}>
                                  {resolveTemplateVars(l.text, layerCtx as any)}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Date format selector (only for date-type layers) */}
                      {(l.type === 'wedding_date' || l.type === 'rsvp_deadline') && (
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Date Format</label>
                          <select
                            className={styles.fieldSelect}
                            value={l.dateFormat || 'default'}
                            onChange={e => updateLayer(l.id, { dateFormat: e.target.value as DateFormat })}
                          >
                            {DATE_FORMAT_OPTIONS.map(f => (
                              <option key={f.value} value={f.value}>{f.label} — {f.example}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Body font size for gifting layers */}
                      {l.type === 'gifting' && (
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Body Size</label>
                          <div className={styles.fieldInline}>
                            <input
                              type="number" className={styles.fieldNumberInput}
                              value={l.bodyFontSize ?? 0.015}
                              min={0.005} max={0.05} step={0.001}
                              onChange={e => updateLayer(l.id, { bodyFontSize: parseFloat(e.target.value) || 0.015 })}
                            />
                            <span className={styles.fieldUnit}>{((l.bodyFontSize ?? 0.015) * 100).toFixed(1)}%</span>
                          </div>
                        </div>
                      )}

                      {/* Divider style, width & thickness */}
                      {l.type === 'divider' && (
                        <>
                          <div className={styles.fieldRow}>
                            <label className={styles.fieldLabel}>Style</label>
                            <select
                              className={styles.fieldSelect}
                              value={l.dividerStyle ?? 'solid'}
                              onChange={e => updateLayer(l.id, { dividerStyle: e.target.value as DividerStyle })}
                            >
                              {DIVIDER_STYLE_OPTIONS.map(ds => (
                                <option key={ds.value} value={ds.value}>{ds.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className={styles.fieldRow}>
                            <label className={styles.fieldLabel}>Divider Width</label>
                            <div className={styles.fieldInline}>
                              <input
                                type="number" className={styles.fieldNumberInput}
                                value={l.dividerWidth ?? 0.15}
                                min={0.01} max={1} step={0.01}
                                onChange={e => updateLayer(l.id, { dividerWidth: parseFloat(e.target.value) || 0.15 })}
                              />
                              <span className={styles.fieldUnit}>{((l.dividerWidth ?? 0.15) * 100).toFixed(0)}%</span>
                            </div>
                          </div>
                          <div className={styles.fieldRow}>
                            <label className={styles.fieldLabel}>Thickness</label>
                            <div className={styles.fieldInline}>
                              <input
                                type="number" className={styles.fieldNumberInput}
                                value={l.dividerThickness ?? 1}
                                min={1} max={10} step={1}
                                onChange={e => updateLayer(l.id, { dividerThickness: parseInt(e.target.value) || 1 })}
                              />
                              <span className={styles.fieldUnit}>px</span>
                            </div>
                          </div>
                        </>
                      )}
                      {/* 2-column grid for style controls */}
                      <div className={styles.fieldGrid}>
                        {/* Font — hide for QR code & divider */}
                        {l.type !== 'qr_code' && l.type !== 'divider' && (
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Font</label>
                          <select
                            className={styles.fieldSelect}
                            value={l.fontFamily}
                            onChange={e => updateLayer(l.id, { fontFamily: e.target.value as TextLayer['fontFamily'] })}
                          >
                            {FONT_OPTIONS.map(f => (
                              <option key={f.value} value={f.value}>{f.label}</option>
                            ))}
                          </select>
                        </div>
                        )}

                        {/* Size — hide for divider */}
                        {l.type !== 'divider' && (
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>
                            {l.type === 'qr_code' ? 'QR Size' : 'Font Size'}
                          </label>
                          <div className={styles.fieldInline}>
                            <input
                              type="number" className={styles.fieldNumberInput}
                              value={l.fontSize}
                              min={0.005} max={0.5} step={0.001}
                              onChange={e => updateLayer(l.id, { fontSize: parseFloat(e.target.value) || 0.02 })}
                            />
                            <span className={styles.fieldUnit}>{(l.fontSize * 100).toFixed(1)}%</span>
                          </div>
                        </div>
                        )}

                        {/* Color */}
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Color</label>
                          <div className={styles.fieldInline}>
                            <input
                              type="color" className={styles.fieldColorPicker}
                              value={l.color}
                              onChange={e => updateLayer(l.id, { color: e.target.value })}
                            />
                            <span className={styles.fieldColorHex}>{l.color}</span>
                          </div>
                        </div>

                        {/* Letter Spacing — hide for QR code & divider */}
                        {l.type !== 'qr_code' && l.type !== 'divider' && (
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Letter Spacing</label>
                          <input
                            type="text" className={styles.fieldInput}
                            value={l.letterSpacing}
                            onChange={e => updateLayer(l.id, { letterSpacing: e.target.value })}
                            placeholder="0.18em"
                          />
                        </div>
                        )}

                        {/* Text Transform — hide for QR code & divider */}
                        {l.type !== 'qr_code' && l.type !== 'divider' && (
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Transform</label>
                          <select
                            className={styles.fieldSelect}
                            value={l.textTransform}
                            onChange={e => updateLayer(l.id, { textTransform: e.target.value as TextLayer['textTransform'] })}
                          >
                            {TRANSFORM_OPTIONS.map(t => (
                              <option key={t.value} value={t.value}>{t.label}</option>
                            ))}
                          </select>
                        </div>
                        )}

                        {/* Text Align — hide for QR code & divider */}
                        {l.type !== 'qr_code' && l.type !== 'divider' && (
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Align</label>
                          <select
                            className={styles.fieldSelect}
                            value={l.textAlign}
                            onChange={e => updateLayer(l.id, { textAlign: e.target.value as TextLayer['textAlign'] })}
                          >
                            {ALIGN_OPTIONS.map(a => (
                              <option key={a.value} value={a.value}>{a.label}</option>
                            ))}
                          </select>
                        </div>
                        )}

                        {/* party_heading / party_members flow beneath the Guest
                            Name layer — their own position is ignored. */}
                        {(l.type === 'party_heading' || l.type === 'party_members') &&
                          layers.some(g => g.type === 'guest_name') ? (
                          <div className={styles.fieldRow}>
                            <span className={styles.fieldUnit}>
                              Position follows the Guest Name layer — this text flows directly beneath it.
                            </span>
                          </div>
                        ) : (<>
                        {/* Position X — 0.001 step for fine nudging (0.1% of the page).
                            NaN-guard rather than `|| 0.5` so a legitimate 0 sticks. */}
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Position X</label>
                          <div className={styles.fieldInline}>
                            <input
                              type="number" className={styles.fieldNumberInput}
                              value={l.x}
                              min={0} max={1} step={0.001}
                              onChange={e => {
                                const v = parseFloat(e.target.value);
                                updateLayer(l.id, { x: Number.isFinite(v) ? v : 0.5 });
                              }}
                            />
                            <span className={styles.fieldUnit}>{(l.x * 100).toFixed(1)}%</span>
                          </div>
                        </div>

                        {/* Position Y */}
                        <div className={styles.fieldRow}>
                          <label className={styles.fieldLabel}>Position Y</label>
                          <div className={styles.fieldInline}>
                            <input
                              type="number" className={styles.fieldNumberInput}
                              value={l.y}
                              min={0} max={1} step={0.001}
                              onChange={e => {
                                const v = parseFloat(e.target.value);
                                updateLayer(l.id, { y: Number.isFinite(v) ? v : 0.5 });
                              }}
                            />
                            <span className={styles.fieldUnit}>{(l.y * 100).toFixed(1)}%</span>
                          </div>
                        </div>
                        </>)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" className={styles.addLayerBtn} onClick={addLayer}>
            + Add Layer
          </button>
        </div>
      </div>

      {/* Hidden inputs to serialize layer arrays for form submission */}
      <input type="hidden" name="inviteP1Layers" value={JSON.stringify(p1Layers)} />
      <input type="hidden" name="inviteP2Layers" value={JSON.stringify(p2Layers)} />
    </div>
  );
}
