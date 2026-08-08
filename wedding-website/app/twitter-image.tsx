/**
 * X/Twitter reuses the Open Graph card verbatim — Next.js keeps the two file
 * conventions separate and does not fall back from one to the other, so this
 * re-export is what puts a `twitter:image` tag on the page.
 */
export { default, alt, size, contentType } from './opengraph-image';

// Route segment config has to be declared here, not re-exported — Next reads
// it statically and rejects a re-export it can't follow. Keep in step with the
// value in opengraph-image.tsx.
export const revalidate = 3600;
