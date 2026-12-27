/** The words of a sentence, as the tiles a learner puts in order. */
export const wordTiles = (sentence: string) => sentence.replace(/[।॥?!.,;:…«»]/g, ' ').split(/\s+/).filter(Boolean)
