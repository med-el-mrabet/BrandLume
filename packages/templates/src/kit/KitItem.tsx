"use client";

import { Banner } from "../Banner";
import { BannerSpec } from "../spec";
import { getTheme } from "../themes";
import { applyTokens } from "../tokens";
import { emailSignatureHtml } from "./signature";
import type { KitItemId, KitSpec } from "./spec";
import { KIT_ITEMS } from "./spec";
import {
  FeaturedBookCall, FeaturedGuide, FeaturedTestimonial, FeaturedWebsite, ItemNotAvailable,
  PostAnnouncement, PostQuote, ProfilePhoto, VideoBackground,
} from "./items";

/** The banner spec a kit implies (same style, palette, photo). */
export function kitBannerSpec(spec: KitSpec): BannerSpec {
  return BannerSpec.parse({ ...spec.banner, style: spec.style, palette: spec.palette, photo: spec.photo });
}

/** One kit item, by id. `attempt` = art-director regenerate step (0 = first try). */
export function KitItem({ item, spec, attempt = 0, photoCircleSrc }: {
  item: KitItemId; spec: KitSpec; attempt?: number; photoCircleSrc?: string;
}) {
  const theme = applyTokens(getTheme(spec.style), spec.palette);
  const p = { spec, theme, attempt };
  switch (item) {
    case "banner": return <Banner spec={kitBannerSpec(spec)} />;
    case "profile-400": return <ProfilePhoto {...p} px={400} />;
    case "profile-800": return <ProfilePhoto {...p} px={800} />;
    case "featured-book-call": return spec.bookCall ? <FeaturedBookCall {...p} /> : <ItemNotAvailable />;
    case "featured-website": return spec.website ? <FeaturedWebsite {...p} /> : <ItemNotAvailable />;
    case "featured-testimonial": return spec.testimonial ? <FeaturedTestimonial {...p} /> : <ItemNotAvailable />;
    case "featured-guide": return spec.guide ? <FeaturedGuide {...p} /> : <ItemNotAvailable />;
    case "post-quote": return spec.posts.quote ? <PostQuote {...p} /> : <ItemNotAvailable />;
    case "post-announcement": return spec.posts.announcement ? <PostAnnouncement {...p} /> : <ItemNotAvailable />;
    case "video-background": return <VideoBackground {...p} />;
    case "email-signature": {
      const s = KIT_ITEMS["email-signature"];
      return (
        // Transparent canvas around the table: the PNG is the signature exactly as mail shows it.
        <div data-ready="true" data-overflow="false" style={{ width: s.w, height: s.h, background: "transparent" }}
          dangerouslySetInnerHTML={{ __html: emailSignatureHtml(spec, theme, { photoSrc: photoCircleSrc, withQa: true }) }} />
      );
    }
  }
}
