// Feature switches. Plain constants (no env var), so server and client code read the same value; restart
// the dev server after changing one.

/**
 * Chests and the sticker Collection. While false, the feature shows as "Coming soon": the Collection page is a
 * placeholder, and chests, chest hints and sticker counts are hidden everywhere else. Chests are still awarded
 * when tasks reach Done, so they are all waiting to be opened when this is switched on.
 */
export const COLLECTION_ENABLED = false;
