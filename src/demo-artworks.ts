export const demoArtworks = {
  greeting: {
    initial: { src: "/artworks/greeting-initial.svg", width: 1200, height: 675 },
    final: { src: "/artworks/greeting-final.svg", width: 1200, height: 675 },
    alternate: { src: "/artworks/greeting-alternate.svg", width: 1200, height: 675 },
  },
  sticker: {
    initial: { src: "/artworks/sticker-initial.svg", width: 900, height: 900 },
    final: { src: "/artworks/sticker-final.svg", width: 900, height: 900 },
    alternate: { src: "/artworks/sticker-alternate.svg", width: 900, height: 900 },
  },
  redpacket: {
    initial: { src: "/artworks/redpacket-initial.svg", width: 957, height: 1278 },
    final: { src: "/artworks/redpacket-final.svg", width: 957, height: 1278 },
    alternate: { src: "/artworks/redpacket-alternate.svg", width: 957, height: 1278 },
  },
  poster: {
    initial: { src: "/artworks/poster-initial.svg", width: 900, height: 1200 },
    final: { src: "/artworks/poster-final.svg", width: 900, height: 1200 },
    alternate: { src: "/artworks/poster-alternate.svg", width: 900, height: 1200 },
  },
} as const;

export type DemoArtworkType = keyof typeof demoArtworks;
export type DemoArtworkVariant = keyof (typeof demoArtworks)[DemoArtworkType];
