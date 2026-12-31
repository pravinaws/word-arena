export interface VocabEntry {
  word: string;
  category:
    | 'nature'
    | 'animals'
    | 'objects'
    | 'food'
    | 'transport'
    | 'science'
    | 'geography';
  icon: string;
  clueText: string;
  colorAccent: string;
}

/**
 * Curated, unambiguous vocabulary with cartoon-style visual icons & clues
 * spanning 3-letter beginner words up to 12-letter expert words.
 */
export const PICTURE_VOCABULARY: VocabEntry[] = [
  // 3-letter words (Levels 1-40)
  { word: 'SUN', category: 'nature', icon: '☀️', clueText: 'Bright star shining in the daytime sky', colorAccent: '#FFCA57' },
  { word: 'OWL', category: 'animals', icon: '🦉', clueText: 'Wise nocturnal bird that hoots at night', colorAccent: '#A78BFA' },
  { word: 'EYE', category: 'objects', icon: '👁️', clueText: 'Organ used for seeing the world', colorAccent: '#36E5FF' },
  { word: 'BEE', category: 'animals', icon: '🐝', clueText: 'Yellow and black insect that makes honey', colorAccent: '#FBBF24' },
  { word: 'CAR', category: 'transport', icon: '🚗', clueText: 'Four-wheeled road vehicle', colorAccent: '#FF5268' },
  { word: 'HAT', category: 'objects', icon: '🎩', clueText: 'Headwear worn for style or sun protection', colorAccent: '#C084FC' },
  { word: 'CUP', category: 'objects', icon: '☕', clueText: 'Small container for hot tea or coffee', colorAccent: '#FB923C' },
  { word: 'DOG', category: 'animals', icon: '🐶', clueText: 'Loyal barking pet', colorAccent: '#F59E0B' },
  { word: 'CAT', category: 'animals', icon: '🐱', clueText: 'Whiskered pet that purrs', colorAccent: '#F472B6' },
  { word: 'KEY', category: 'objects', icon: '🔑', clueText: 'Metal tool that opens a lock', colorAccent: '#FFCA57' },
  { word: 'ICE', category: 'nature', icon: '🧊', clueText: 'Frozen solid water cube', colorAccent: '#38BDF8' },
  { word: 'MAP', category: 'geography', icon: '🗺️', clueText: 'Chart showing roads, cities, and countries', colorAccent: '#34D399' },
  { word: 'ANT', category: 'animals', icon: '🐜', clueText: 'Tiny hardworking colony insect', colorAccent: '#FB7185' },
  { word: 'FOX', category: 'animals', icon: '🦊', clueText: 'Clever orange forest animal with a bushy tail', colorAccent: '#F97316' },
  { word: 'BUS', category: 'transport', icon: '🚌', clueText: 'Large public passenger vehicle', colorAccent: '#FACC15' },
  { word: 'PEN', category: 'objects', icon: '🖊️', clueText: 'Ink tool used for writing', colorAccent: '#60A5FA' },
  { word: 'BAT', category: 'animals', icon: '🦇', clueText: 'Flying nocturnal mammal', colorAccent: '#818CF8' },
  { word: 'PIG', category: 'animals', icon: '🐷', clueText: 'Pink farm animal with a curly tail', colorAccent: '#F472B6' },
  { word: 'NET', category: 'objects', icon: '🥅', clueText: 'Mesh used to catch fish or score goals', colorAccent: '#2DD4BF' },
  { word: 'PIE', category: 'food', icon: '🥧', clueText: 'Baked pastry dish with sweet filling', colorAccent: '#FB923C' },

  // 4-letter words (Levels 11-200)
  { word: 'ROSE', category: 'nature', icon: '🌹', clueText: 'Fragrant red flower with thorns', colorAccent: '#FF5268' },
  { word: 'SHOE', category: 'objects', icon: '👟', clueText: 'Footwear worn for walking or running', colorAccent: '#36E5FF' },
  { word: 'STAR', category: 'science', icon: '⭐', clueText: 'Glowing celestial body in the night sky', colorAccent: '#FFCA57' },
  { word: 'MOON', category: 'science', icon: '🌙', clueText: 'Earth’s natural glowing satellite', colorAccent: '#A5B4FC' },
  { word: 'BOOK', category: 'objects', icon: '📖', clueText: 'Bound pages filled with stories or knowledge', colorAccent: '#60A5FA' },
  { word: 'FISH', category: 'animals', icon: '🐠', clueText: 'Underwater creature with fins and scales', colorAccent: '#38BDF8' },
  { word: 'TREE', category: 'nature', icon: '🌳', clueText: 'Tall woody plant with leaves and branches', colorAccent: '#29E68C' },
  { word: 'CAKE', category: 'food', icon: '🎂', clueText: 'Sweet frosted birthday dessert', colorAccent: '#F472B6' },
  { word: 'RING', category: 'objects', icon: '💍', clueText: 'Circular band of jewelry worn on a finger', colorAccent: '#FFCA57' },
  { word: 'BOAT', category: 'transport', icon: '⛵', clueText: 'Vessel that sails across water', colorAccent: '#36E5FF' },
  { word: 'BIRD', category: 'animals', icon: '🐦', clueText: 'Feathered animal with wings', colorAccent: '#60A5FA' },
  { word: 'FROG', category: 'animals', icon: '🐸', clueText: 'Green leaping amphibian near ponds', colorAccent: '#29E68C' },
  { word: 'DRUM', category: 'objects', icon: '🥁', clueText: 'Percussion instrument beaten with sticks', colorAccent: '#FB7185' },
  { word: 'LAMP', category: 'objects', icon: '💡', clueText: 'Device that produces light', colorAccent: '#FACC15' },
  { word: 'FIRE', category: 'nature', icon: '🔥', clueText: 'Hot glowing flames from burning fuel', colorAccent: '#F97316' },
  { word: 'BELL', category: 'objects', icon: '🔔', clueText: 'Hollow metal object that rings', colorAccent: '#FFCA57' },
  { word: 'LION', category: 'animals', icon: '🦁', clueText: 'Big cat known as king of the jungle', colorAccent: '#F59E0B' },
  { word: 'LEAF', category: 'nature', icon: '🍃', clueText: 'Flat green part of a plant', colorAccent: '#29E68C' },

  // 5-letter words (Levels 41-400)
  { word: 'APPLE', category: 'food', icon: '🍎', clueText: 'Crisp red or green orchard fruit', colorAccent: '#FF5268' },
  { word: 'TIGER', category: 'animals', icon: '🐯', clueText: 'Striped orange big cat', colorAccent: '#F97316' },
  { word: 'WHALE', category: 'animals', icon: '🐋', clueText: 'Giant ocean mammal', colorAccent: '#38BDF8' },
  { word: 'CLOUD', category: 'nature', icon: '☁️', clueText: 'Fluffy white mass floating in the sky', colorAccent: '#93C5FD' },
  { word: 'TRAIN', category: 'transport', icon: '🚆', clueText: 'Connected rail cars traveling on tracks', colorAccent: '#36E5FF' },
  { word: 'PIZZA', category: 'food', icon: '🍕', clueText: 'Cheesy sliced Italian flatbread', colorAccent: '#FBBF24' },
  { word: 'CLOCK', category: 'objects', icon: '⏰', clueText: 'Instrument that measures hours and minutes', colorAccent: '#C084FC' },
  { word: 'CROWN', category: 'objects', icon: '👑', clueText: 'Royal jeweled headpiece', colorAccent: '#FFCA57' },
  { word: 'HEART', category: 'objects', icon: '❤️', clueText: 'Symbol of love and vital organ', colorAccent: '#FF5268' },
  { word: 'ROBOT', category: 'science', icon: '🤖', clueText: 'Programmable mechanical assistant', colorAccent: '#36E5FF' },
  { word: 'GLOBE', category: 'geography', icon: '🌍', clueText: 'Spherical model of planet Earth', colorAccent: '#29E68C' },
  { word: 'HOUSE', category: 'objects', icon: '🏠', clueText: 'Building where a family lives', colorAccent: '#FB923C' },
  { word: 'PLANE', category: 'transport', icon: '✈️', clueText: 'Winged aircraft that flies through clouds', colorAccent: '#60A5FA' },
  { word: 'SNAKE', category: 'animals', icon: '🐍', clueText: 'Long legless slithering reptile', colorAccent: '#29E68C' },

  // 6-letter words (Levels 101-600)
  { word: 'ROCKET', category: 'science', icon: '🚀', clueText: 'Spacecraft launched into orbit', colorAccent: '#FF5268' },
  { word: 'PLANET', category: 'science', icon: '🪐', clueText: 'Large ringed world orbiting a star', colorAccent: '#A78BFA' },
  { word: 'CASTLE', category: 'geography', icon: '🏰', clueText: 'Fortified medieval palace with towers', colorAccent: '#C084FC' },
  { word: 'BRIDGE', category: 'geography', icon: '🌉', clueText: 'Structure built to cross a river or valley', colorAccent: '#36E5FF' },
  { word: 'GUITAR', category: 'objects', icon: '🎸', clueText: 'Six-stringed musical instrument', colorAccent: '#F97316' },
  { word: 'CAMERA', category: 'objects', icon: '📷', clueText: 'Device for capturing photographs', colorAccent: '#60A5FA' },
  { word: 'FLOWER', category: 'nature', icon: '🌸', clueText: 'Blooming colorful blossom', colorAccent: '#F472B6' },
  { word: 'DRAGON', category: 'animals', icon: '🐉', clueText: 'Mythical fire-breathing winged creature', colorAccent: '#29E68C' },
  { word: 'ISLAND', category: 'geography', icon: '🏝️', clueText: 'Piece of land surrounded by ocean water', colorAccent: '#FACC15' },
  { word: 'TROPHY', category: 'objects', icon: '🏆', clueText: 'Golden cup awarded to a champion', colorAccent: '#FFCA57' },

  // 7-10+ letter words (Levels 201-1000+)
  { word: 'COMPASS', category: 'geography', icon: '🧭', clueText: 'Magnetic tool pointing toward north', colorAccent: '#36E5FF' },
  { word: 'DIAMOND', category: 'objects', icon: '💎', clueText: 'Sparkling precious gemstone', colorAccent: '#38BDF8' },
  { word: 'VOLCANO', category: 'geography', icon: '🌋', clueText: 'Mountain that erupts molten lava', colorAccent: '#FF5268' },
  { word: 'RAINBOW', category: 'nature', icon: '🌈', clueText: 'Multicolored arc appearing after rain', colorAccent: '#C084FC' },
  { word: 'PENGUIN', category: 'animals', icon: '🐧', clueText: 'Flightless tuxedo bird of Antarctica', colorAccent: '#60A5FA' },
  { word: 'OCTOPUS', category: 'animals', icon: '🐙', clueText: 'Intelligent eight-armed sea creature', colorAccent: '#A78BFA' },
  { word: 'ELEPHANT', category: 'animals', icon: '🐘', clueText: 'Largest land mammal with a long trunk', colorAccent: '#94A3B8' },
  { word: 'TELESCOPE', category: 'science', icon: '🔭', clueText: 'Optical instrument for viewing distant stars', colorAccent: '#36E5FF' },
  { word: 'BUTTERFLY', category: 'animals', icon: '🦋', clueText: 'Colorful winged insect emerging from a cocoon', colorAccent: '#F472B6' },
  { word: 'ASTRONAUT', category: 'science', icon: '🧑‍🚀', clueText: 'Explorer trained to travel in outer space', colorAccent: '#FFCA57' },
  { word: 'LIGHTHOUSE', category: 'geography', icon: '🗼', clueText: 'Tall coastal tower guiding ships at night', colorAccent: '#FB7185' },
];
