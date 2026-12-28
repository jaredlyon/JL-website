/*
 * Seven roses, one after another. Each has its own colours, slightly different petals and a poem to
 * be written in. The poems are long out of copyright; texts from the Oxford Book of English Verse
 * (1919), Songs of Innocence and of Experience, In Bohemia, and The Countess Kathleen.
 */
export type RGB = readonly [number, number, number];
export interface Shape { petals: number; length: number; lip: number; ruffle: number; lean: number; spread: number }
export interface Rose {
  name: string; title: string; by: string;
  deep: RGB; mid: RGB; pale: RGB; // in shade, in light, in full light
  edge?: RGB; // two-tone: the colour towards the rim
  shape: Shape; text: string;
}

const REEL: Shape = { petals: 42, length: 1, lip: 1, ruffle: 1, lean: 1, spread: 1 };

export const ROSES: Rose[] = [
  {
    name: 'pink', title: 'Go, Lovely Rose', by: 'Edmund Waller', deep: [0.3, 0.02, 0.13], mid: [0.88, 0.13, 0.41], pale: [0.97, 0.46, 0.69], shape: REEL,
    text: 'Go, lovely Rose-- Tell her that wastes her time and me, That now she knows, When I resemble her to thee, How sweet and fair she seems to be. Tell her that\'s young, And shuns to have her graces spied, That hadst thou sprung In deserts where no men abide, Thou must have uncommended died. Small is the worth Of beauty from the light retired: Bid her come forth, Suffer herself to be desired, And not blush so to be admired. Then die--that she The common fate of all things rare May read in thee; How small a part of time they share That are so wondrous sweet and fair!',
  },
  {
    name: 'red', title: 'A Red, Red Rose', by: 'Robert Burns', deep: [0.26, 0.005, 0.02], mid: [0.9, 0.04, 0.07], pale: [1, 0.33, 0.27], shape: { ...REEL, petals: 44, lip: 1.12, ruffle: 0.7 },
    text: 'O my Luve\'s like a red, red rose That\'s newly sprung in June: O my Luve\'s like the melodie That\'s sweetly play\'d in tune! As fair art thou, my bonnie lass, So deep in luve am I: And I will luve thee still, my dear, Till a\' the seas gang dry: Till a\' the seas gang dry, my dear, And the rocks melt wi\' the sun; I will luve thee still, my dear, While the sands o\' life shall run. And fare thee weel, my only Luve, And fare thee weel a while! And I will come again, my Luve, Tho\' it were ten thousand mile.',
  },
  {
    name: 'white', title: 'A White Rose', by: 'John Boyle O\'Reilly', deep: [0.2, 0.2, 0.17], mid: [0.86, 0.85, 0.77], pale: [1, 1, 0.95], shape: { ...REEL, petals: 38, ruffle: 1.5, spread: 1.06 },
    text: 'The red rose whispers of passion, And the white rose breathes of love; Oh, the red rose is a falcon, And the white rose is a dove. But I send you a cream-white rosebud With a flush on its petal tips; For the love that is purest and sweetest Has a kiss of desire on the lips.',
  },
  {
    name: 'yellow', title: 'To the Virgins, to Make Much of Time', by: 'Robert Herrick', deep: [0.34, 0.15, 0], mid: [0.98, 0.66, 0.06], pale: [1, 0.92, 0.45], shape: { ...REEL, petals: 40, length: 1.03, lip: 0.85 },
    text: 'Gather ye rosebuds while ye may, Old Time is still a-flying: And this same flower that smiles to-day To-morrow will be dying. The glorious lamp of heaven, the sun, The higher he\'s a-getting, The sooner will his race be run, And nearer he\'s to setting. That age is best which is the first, When youth and blood are warmer; But being spent, the worse, and worst Times still succeed the former. Then be not coy, but use your time, And while ye may, go marry: For having lost but once your prime, You may for ever tarry.',
  },
  {
    name: 'lavender', title: 'The Sick Rose', by: 'William Blake', deep: [0.15, 0.05, 0.28], mid: [0.62, 0.38, 0.94], pale: [0.88, 0.76, 1], shape: { ...REEL, petals: 36, ruffle: 1.9, lip: 1.08 },
    text: 'O rose, thou art sick! The invisible worm, That flies in the night, In the howling storm, Has found out thy bed Of crimson joy, And his dark secret love Does thy life destroy.',
  },
  {
    name: 'peach', title: 'Sonnet 54', by: 'William Shakespeare', deep: [0.36, 0.1, 0.05], mid: [1, 0.45, 0.27], pale: [1, 0.79, 0.62], shape: { ...REEL, petals: 46, length: 0.97, lean: 0.94, lip: 1.05 },
    text: 'O how much more doth beauty beauteous seem By that sweet ornament which truth doth give! The Rose looks fair, but fairer we it deem For that sweet odour which doth in it live. The Canker-blooms have full as deep a dye As the perfumed tincture of the Roses, Hang on such thorns, and play as wantonly When summer\'s breath their masked buds discloses: But--for their virtue only is their show-- They live unwoo\'d and unrespected fade, Die to themselves. Sweet Roses do not so; Of their sweet deaths are sweetest odours made. And so of you, beauteous and lovely youth, When that shall vade, my verse distils your truth.',
  },
  {
    name: 'two-tone', title: 'The Rose of the World', by: 'W. B. Yeats', deep: [0.28, 0.18, 0.1], mid: [0.95, 0.8, 0.55], pale: [1, 0.96, 0.82], edge: [0.95, 0.05, 0.2], shape: { ...REEL, petals: 40, lip: 0.95, ruffle: 1.3, spread: 1.04 },
    text: 'Who dreamed that beauty passes like a dream? For these red lips, with all their mournful pride, Mournful that no new wonder may betide, Troy passed away in one high funeral gleam, And Usna\'s children died. We and the labouring world are passing by: Amid men\'s souls, that waver and give place Like the pale waters in their wintry race, Under the passing stars, foam of the sky, Lives on this lonely face. Bow down, archangels, in your dim abode: Before you were, or any hearts to beat, Weary and kind one lingered by His seat; He made the world to be a grassy road Before her wandering feet.',
  },
];
