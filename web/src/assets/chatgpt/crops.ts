// ChatGPT's Settings › Security and sign-in page, cut to the "App security"
// section, one capture per interface language (security-fi.avif,
// security-en.avif), each cut from the right-hand content only so the account
// sidebar with the person's name never appears. Boxes are in the image's own
// pixels, so a new capture of another size only needs new numbers here. The
// target is the device-code setting's whole row.
export const chatgptCrops = {
  security: {
    fi: {
      box: [0, 0, 2266, 970],
      targets: { deviceCode: [20, 596, 2246, 966] },
    },
    en: {
      box: [0, 0, 2266, 970],
      targets: { deviceCode: [20, 650, 2246, 966] },
    },
  },
} as const;
