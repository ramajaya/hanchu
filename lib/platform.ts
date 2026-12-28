/**
 * What differs between the website and the iPhone and Android apps. The website keeps these
 * defaults. The apps fill them in before the first screen is drawn (see mobile/src/main.tsx).
 */
export const platform = {
  isApp: false,
  /** Where the API, the group links and the privacy page live. Empty means "this website". */
  origin: "",
  /** The apps copy what they remember to the phone's own storage. null removes it. */
  persist: (_key: string, _value: string | null): void => {},
  /** Opens the phone's share sheet. */
  share: null as null | ((options: { title: string; text: string; url: string }) => Promise<void>),
};
