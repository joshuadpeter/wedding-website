-- ============================================================
-- Seed data for a FRESH wedding-website deployment.
-- ============================================================
-- Populates `wedding_info` with sensible, generic starter content so a new
-- site looks complete on first boot. Replace it all from Admin -> Settings.
--
-- SAFE TO RUN ANYTIME: every row uses ON CONFLICT (section) DO NOTHING, so it
-- ONLY inserts sections that don't already exist. It will NEVER overwrite or
-- delete settings you've already configured. On an already-configured site
-- this is effectively a no-op.
--
-- Run it in the Supabase SQL Editor AFTER schema.sql. It is optional.
-- ============================================================

INSERT INTO public.wedding_info (section, title, content) VALUES
  -- Couple + date (placeholders — change these first)
  ('couple',           $$Alex$$,                $$Jordan$$),
  ('wedding_date',     $$June 12, 2027$$,       $$2:00 PM$$),
  ('wedding_timezone', $$Wedding Time Zone$$,   $$America/New_York$$),

  -- Story
  ('our_story',        $$Our Story$$,           $$Every love story is beautiful, but ours is our favorite. We can't wait to celebrate the next chapter with the people we love most.$$),

  -- Event details (JSON)
  ('ceremony',  $$Ceremony$$,     $${"time":"2:00 PM","arrivalTime":"1:30 PM","description":"Join us as we exchange our vows surrounded by loved ones."}$$),
  ('cocktail',  $$Cocktail Hour$$,$${"time":"3:00 PM","description":"Enjoy drinks and hors d'oeuvres while we take a few photos."}$$),
  ('reception', $$Reception$$,    $${"time":"5:00 PM","description":"Dinner, toasts, cake, and dancing — let's celebrate the night away!"}$$),

  -- Day-of schedule (JSON array)
  ('schedule',  $$Schedule$$,     $$[
    {"time":"2:00 PM","title":"Guest Arrival","description":"Guests are welcomed with refreshments","icon":"🥂","ceremonyOnly":true},
    {"time":"2:00 PM","title":"Ceremony","description":"Join us as we exchange our vows.","icon":"💒","ceremonyOnly":true},
    {"time":"3:00 PM","title":"Cocktail Hour","description":"Drinks and hors d'oeuvres.","icon":"🍸","ceremonyOnly":false},
    {"time":"5:00 PM","title":"Reception & Dinner","description":"Dinner, toasts, cake, and dancing.","icon":"🍽️","ceremonyOnly":false},
    {"time":"9:00 PM","title":"Farewell","description":"Sparkler send-off","icon":"✨","ceremonyOnly":false}
  ]$$),

  -- Venue
  ('venue',     $$The Grand Ballroom$$, $$123 Celebration Ave, Your City$$),

  -- RSVP page copy (JSON — mirrors lib/settings-defaults.ts)
  ('rsvp_content', $$RSVP Page Content$$, $${"greeting":"Hello {name}, please let us know if you can make it!","acceptLabel":"Joyfully Accept","declineLabel":"Regretfully Decline","messagePlaceholder":"Leave a note or song request...","thankYouTitle":"Thank You, {name}!","thankYouBody":"Your RSVP has been recorded. We can't wait to celebrate with you!","submitLabel":"Submit RSVP","declineTitle":"We'll Miss You, {name}!","declineBody":"Thank you for letting us know. We're sorry you won't be able to make it and hope to celebrate with you another time.","attendingQuestion":"Will you be attending?","partyTitle":"Who will be joining you?","partyHint":"Please confirm who from your party will be attending.","soloMessage":"This invitation has been reserved exclusively for you. We look forward to celebrating with you!","backgroundUrl":""}$$),
  ('rsvp_expired', $$RSVP Expired$$, $$We're sorry, the RSVP deadline for this invitation has passed. If you need to make changes, please contact us directly.$$),

  -- Gifting / registry (hidden by default)
  ('gifting',   $$Gifting$$,      $${"visible":false,"showOnDecline":false,"heading":"Gifts & Registry","message":"","paymentLink":""}$$),

  -- Vendor RSVP form (JSON — mirrors lib/settings-defaults.ts)
  ('vendor_form', $$Vendor Form$$, $${"backgroundUrl":"","cardBg":"#ffffff","cardRadius":"16","accentColor":"#d4af37","headingFont":"Playfair Display","headingSize":"1.75","bodyFont":"Inter","bodySize":"0.9375","headingColor":"#1a1a2e","bodyColor":"#333","heading":"Vendor Information","subheading":"Please confirm your team details for the event.","submitLabel":"Submit Details","thankYouTitle":"Thank You!","thankYouBody":"We've received your details. See you at the event!","showStaffAttending":true,"showMealsNeeded":true,"showDietaryRestrictions":true,"showArrivalTime":true,"showPhone":false,"showEmail":false}$$)
ON CONFLICT (section) DO NOTHING;
