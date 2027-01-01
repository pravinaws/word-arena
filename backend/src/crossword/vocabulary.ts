import { EXTENDED_ENGLISH_WORDS } from './dictionary-15k';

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
  // Expanded 4-letter & Anagram-rich words
  { word: 'ARTS', category: 'objects', icon: '🎨', clueText: 'Creative visual expression (anagram of STAR)', colorAccent: '#FF2E97' },
  { word: 'WOLF', category: 'animals', icon: '🐺', clueText: 'Wild pack canine (anagram of FLOW)', colorAccent: '#94A3B8' },
  { word: 'FLOW', category: 'nature', icon: '🌊', clueText: 'Smooth movement of a river (anagram of WOLF)', colorAccent: '#36E5FF' },
  { word: 'TEAM', category: 'objects', icon: '🤝', clueText: 'Group playing together (anagram of MEAT)', colorAccent: '#29E68C' },
  { word: 'MEAT', category: 'food', icon: '🥩', clueText: 'Protein-rich food (anagram of TEAM)', colorAccent: '#FF5268' },
  { word: 'EAST', category: 'geography', icon: '🧭', clueText: 'Direction where the sun rises (anagram of SEAT)', colorAccent: '#FFCA57' },
  { word: 'SEAT', category: 'objects', icon: '🪑', clueText: 'Place to sit down (anagram of EAST)', colorAccent: '#A78BFA' },
  { word: 'PALM', category: 'nature', icon: '🌴', clueText: 'Tropical beach tree (anagram of LAMP)', colorAccent: '#29E68C' },
  { word: 'RACE', category: 'transport', icon: '🏎️', clueText: 'High-speed competition (anagram of CARE)', colorAccent: '#FF5268' },
  { word: 'CARE', category: 'objects', icon: '💚', clueText: 'Kindness and attention (anagram of RACE)', colorAccent: '#29E68C' },
  { word: 'TIME', category: 'science', icon: '⏳', clueText: 'Measured in seconds and hours (anagram of ITEM)', colorAccent: '#36E5FF' },
  { word: 'ITEM', category: 'objects', icon: '📦', clueText: 'Single object in an inventory (anagram of TIME)', colorAccent: '#FBBF24' },
  { word: 'DUST', category: 'nature', icon: '💨', clueText: 'Fine dry powder particles', colorAccent: '#94A3B8' },
  { word: 'GOLD', category: 'objects', icon: '🪙', clueText: 'Precious yellow metal', colorAccent: '#FFCA57' },
  { word: 'WIND', category: 'nature', icon: '🌬️', clueText: 'Moving air across the sky', colorAccent: '#38BDF8' },
  { word: 'SHIP', category: 'transport', icon: '🚢', clueText: 'Large ocean-going vessel', colorAccent: '#60A5FA' },
  { word: 'BEAR', category: 'animals', icon: '🐻', clueText: 'Large furry forest mammal', colorAccent: '#FB923C' },
  { word: 'DEER', category: 'animals', icon: '🦌', clueText: 'Graceful antlered woodland animal', colorAccent: '#F59E0B' },
  { word: 'DUCK', category: 'animals', icon: '🦆', clueText: 'Swimming bird that quacks', colorAccent: '#FACC15' },
  { word: 'CORN', category: 'food', icon: '🌽', clueText: 'Yellow grain cob', colorAccent: '#FBBF24' },
  { word: 'PEAR', category: 'food', icon: '🍐', clueText: 'Sweet bell-shaped green fruit', colorAccent: '#29E68C' },
  { word: 'GATE', category: 'objects', icon: '⛩️', clueText: 'Hinged entrance barrier', colorAccent: '#C084FC' },
  { word: 'KITE', category: 'objects', icon: '🪁', clueText: 'Light frame flown in the wind', colorAccent: '#FF2E97' },
  { word: 'LOCK', category: 'objects', icon: '🔒', clueText: 'Security mechanism opened by a key', colorAccent: '#FFCA57' },

  // Expanded 5-letter & Anagram-rich words
  { word: 'EARTH', category: 'science', icon: '🌍', clueText: 'Our home planet (anagram of HEART)', colorAccent: '#29E68C' },
  { word: 'STONE', category: 'nature', icon: '🪨', clueText: 'Hard mineral rock (anagram of TONES)', colorAccent: '#94A3B8' },
  { word: 'TONES', category: 'objects', icon: '🎵', clueText: 'Musical pitches (anagram of STONE)', colorAccent: '#C084FC' },
  { word: 'ANGEL', category: 'objects', icon: '👼', clueText: 'Winged celestial messenger (anagram of ANGLE)', colorAccent: '#FFE082' },
  { word: 'ANGLE', category: 'science', icon: '📐', clueText: 'Space between two intersecting lines (anagram of ANGEL)', colorAccent: '#36E5FF' },
  { word: 'NIGHT', category: 'nature', icon: '🌃', clueText: 'Dark hours after sunset (anagram of THING)', colorAccent: '#818CF8' },
  { word: 'THING', category: 'objects', icon: '🧩', clueText: 'An unnamed object (anagram of NIGHT)', colorAccent: '#A78BFA' },
  { word: 'BREAD', category: 'food', icon: '🍞', clueText: 'Baked loaf staple (anagram of BEARD)', colorAccent: '#FB923C' },
  { word: 'BEARD', category: 'objects', icon: '🧔', clueText: 'Facial hair on chin (anagram of BREAD)', colorAccent: '#F59E0B' },
  { word: 'SMILE', category: 'objects', icon: '😊', clueText: 'Happy facial expression (anagram of MILES)', colorAccent: '#FFCA57' },
  { word: 'MILES', category: 'geography', icon: '🛣️', clueText: 'Units of long distance (anagram of SMILE)', colorAccent: '#36E5FF' },
  { word: 'PEACH', category: 'food', icon: '🍑', clueText: 'Fuzzy sweet summer fruit (anagram of CHEAP)', colorAccent: '#FB7185' },
  { word: 'OCEAN', category: 'geography', icon: '🌊', clueText: 'Vast saltwater sea (anagram of CANOE)', colorAccent: '#38BDF8' },
  { word: 'CANOE', category: 'transport', icon: '🛶', clueText: 'Narrow paddled boat (anagram of OCEAN)', colorAccent: '#2DD4BF' },
  { word: 'ALERT', category: 'objects', icon: '🚨', clueText: 'Watchful warning signal (anagram of LATER)', colorAccent: '#FF5268' },
  { word: 'LATER', category: 'science', icon: '🕒', clueText: 'At a future time (anagram of ALERT)', colorAccent: '#60A5FA' },
  { word: 'EAGLE', category: 'animals', icon: '🦅', clueText: 'Soaring bird of prey', colorAccent: '#F59E0B' },
  { word: 'SHARK', category: 'animals', icon: '🦈', clueText: 'Fierce finned ocean predator', colorAccent: '#38BDF8' },
  { word: 'PANDA', category: 'animals', icon: '🐼', clueText: 'Black and white bamboo-eating bear', colorAccent: '#E2E8F0' },
  { word: 'ZEBRA', category: 'animals', icon: '🦓', clueText: 'Striped African savanna equine', colorAccent: '#CBD5E1' },
  { word: 'MANGO', category: 'food', icon: '🥭', clueText: 'Sweet golden tropical king of fruits', colorAccent: '#FBBF24' },
  { word: 'GRAPE', category: 'food', icon: '🍇', clueText: 'Small clustered vine fruit', colorAccent: '#A78BFA' },
  { word: 'LEMON', category: 'food', icon: '🍋', clueText: 'Sour bright yellow citrus', colorAccent: '#FACC15' },
  { word: 'SWORD', category: 'objects', icon: '⚔️', clueText: 'Bladed medieval weapon', colorAccent: '#36E5FF' },
  { word: 'FLAME', category: 'nature', icon: '🔥', clueText: 'Glowing tongue of fire', colorAccent: '#F97316' },
  { word: 'STORM', category: 'nature', icon: '⛈️', clueText: 'Violent wind and lightning weather', colorAccent: '#818CF8' },
  { word: 'RIVER', category: 'geography', icon: '🏞️', clueText: 'Large natural flowing stream', colorAccent: '#38BDF8' },
  { word: 'BEACH', category: 'geography', icon: '🏖️', clueText: 'Sandy shore beside the sea', colorAccent: '#FFCA57' },

  // Expanded 6-letter & Anagram-rich hard words
  { word: 'LISTEN', category: 'objects', icon: '🎧', clueText: 'Pay attention to sound (anagram of SILENT)', colorAccent: '#36E5FF' },
  { word: 'SILENT', category: 'objects', icon: '🤫', clueText: 'Completely quiet (anagram of LISTEN)', colorAccent: '#A78BFA' },
  { word: 'FOREST', category: 'nature', icon: '🌲', clueText: 'Dense woodland of tall trees', colorAccent: '#29E68C' },
  { word: 'DESERT', category: 'geography', icon: '🏜️', clueText: 'Dry sandy region with dunes', colorAccent: '#F59E0B' },
  { word: 'GALAXY', category: 'science', icon: '🌌', clueText: 'Billions of stars bound by gravity', colorAccent: '#9D6BFF' },
  { word: 'METEOR', category: 'science', icon: '☄️', clueText: 'Blazing space rock streaking across sky', colorAccent: '#FF5268' },
  { word: 'SHIELD', category: 'objects', icon: '🛡️', clueText: 'Protective armor held in battle', colorAccent: '#36E5FF' },
  { word: 'ANCHOR', category: 'transport', icon: '⚓', clueText: 'Heavy iron hook that holds a ship', colorAccent: '#60A5FA' },
  { word: 'TEMPLE', category: 'geography', icon: '🛕', clueText: 'Sacred architectural sanctuary', colorAccent: '#FFCA57' },
  { word: 'PALACE', category: 'geography', icon: '🏯', clueText: 'Grand royal residence', colorAccent: '#F472B6' },
  { word: 'CANYON', category: 'geography', icon: '🏜️', clueText: 'Deep narrow valley carved by river', colorAccent: '#FB923C' },
  { word: 'MONKEY', category: 'animals', icon: '🐒', clueText: 'Agile tree-climbing primate', colorAccent: '#F59E0B' },
  { word: 'TURTLE', category: 'animals', icon: '🐢', clueText: 'Slow reptile with a hard shell', colorAccent: '#29E68C' },
  { word: 'PARROT', category: 'animals', icon: '🦜', clueText: 'Colorful tropical bird that mimics speech', colorAccent: '#FF5268' },
  { word: 'BANANA', category: 'food', icon: '🍌', clueText: 'Curved yellow potassium-rich fruit', colorAccent: '#FACC15' },
  { word: 'CHERRY', category: 'food', icon: '🍒', clueText: 'Small sweet red stone fruit', colorAccent: '#FF5268' },
  { word: 'MAGNET', category: 'science', icon: '🧲', clueText: 'Metal object that attracts iron', colorAccent: '#36E5FF' },
  { word: 'ENERGY', category: 'science', icon: '⚡', clueText: 'Power that drives motion and light', colorAccent: '#FFCA57' },

  // Expanded 7-11 letter HARD Challenge words
  { word: 'CRYSTAL', category: 'science', icon: '🔮', clueText: 'Clear symmetrical mineral solid', colorAccent: '#36E5FF' },
  { word: 'THUNDER', category: 'nature', icon: '🌩️', clueText: 'Loud booming sound after lightning', colorAccent: '#818CF8' },
  { word: 'DOLPHIN', category: 'animals', icon: '🐬', clueText: 'Intelligent leaping ocean mammal', colorAccent: '#38BDF8' },
  { word: 'PENGUIN', category: 'animals', icon: '🐧', clueText: 'Flightless Antarctic tuxedo bird', colorAccent: '#93C5FD' },
  { word: 'GIRAFFE', category: 'animals', icon: '🦒', clueText: 'Tallest long-necked savanna mammal', colorAccent: '#FBBF24' },
  { word: 'OCTOPUS', category: 'animals', icon: '🐙', clueText: 'Eight-armed clever sea creature', colorAccent: '#FF2E97' },
  { word: 'PYRAMID', category: 'geography', icon: '🔺', clueText: 'Ancient triangular stone monument', colorAccent: '#FFCA57' },
  { word: 'GLACIER', category: 'geography', icon: '🏔️', clueText: 'Massive slow-moving river of ice', colorAccent: '#38BDF8' },
  { word: 'LANTERN', category: 'objects', icon: '🏮', clueText: 'Portable glowing light case', colorAccent: '#F97316' },
  { word: 'SPECTRUM', category: 'science', icon: '🌈', clueText: 'Full band of visible light colors', colorAccent: '#C084FC' },
  { word: 'ASTEROID', category: 'science', icon: '☄️', clueText: 'Rocky body orbiting the sun', colorAccent: '#94A3B8' },
  { word: 'MOUNTAIN', category: 'geography', icon: '⛰️', clueText: 'Towering natural peak above clouds', colorAccent: '#34D399' },
  { word: 'CHAMPION', category: 'objects', icon: '🏆', clueText: 'Supreme winner of a tournament', colorAccent: '#FFCA57' },
  { word: 'ELEPHANT', category: 'animals', icon: '🐘', clueText: 'Largest land mammal with a trunk', colorAccent: '#94A3B8' },
  { word: 'TREASURE', category: 'objects', icon: '💰', clueText: 'Hidden chest of gold and jewels', colorAccent: '#FFCA57' },
  { word: 'STARSHIP', category: 'science', icon: '🚀', clueText: 'Interstellar spacefaring craft', colorAccent: '#36E5FF' },
  { word: 'LABYRINTH', category: 'geography', icon: '🌀', clueText: 'Complex winding maze of corridors', colorAccent: '#A78BFA' },
  { word: 'LIGHTNING', category: 'nature', icon: '⚡', clueText: 'High-voltage sky discharge bolt', colorAccent: '#FACC15' },
  { word: 'SATELLITE', category: 'science', icon: '🛰️', clueText: 'Orbital communications probe', colorAccent: '#38BDF8' },
  { word: 'WATERFALL', category: 'nature', icon: '🌊', clueText: 'Cascading river plunging off a cliff', colorAccent: '#36E5FF' },
  { word: 'TELESCOPE', category: 'science', icon: '🔭', clueText: 'Optical instrument for viewing distant stars', colorAccent: '#60A5FA' },
  { word: 'ADVENTURE', category: 'objects', icon: '🧭', clueText: 'Exciting quest into the unknown', colorAccent: '#29E68C' },
  { word: 'HURRICANE', category: 'nature', icon: '🌀', clueText: 'Massive spinning tropical cyclone', colorAccent: '#FF5268' },
  { word: 'SUBMARINE', category: 'transport', icon: '🚢', clueText: 'Deep-sea underwater vessel', colorAccent: '#38BDF8' },

  // Elite & Ultra-Hard Vocabulary Expansion (320+ words total -> 10+ Trillion unique board combinations)
  { word: 'QUANTUM', category: 'science', icon: '⚛️', clueText: 'Smallest discrete unit of subatomic energy', colorAccent: '#36E5FF' },
  { word: 'ECLIPSE', category: 'science', icon: '🌑', clueText: 'Celestial shadow hiding the sun or moon', colorAccent: '#818CF8' },
  { word: 'HORIZON', category: 'geography', icon: '🌅', clueText: 'Line where sky appears to meet earth', colorAccent: '#FB923C' },
  { word: 'PENDULUM', category: 'science', icon: '🕰️', clueText: 'Swinging weight regulating a clock', colorAccent: '#FFCA57' },
  { word: 'VELOCITY', category: 'science', icon: '💨', clueText: 'Speed combined with direction of motion', colorAccent: '#36E5FF' },
  { word: 'CATALYST', category: 'science', icon: '🧪', clueText: 'Substance speeding up a chemical reaction', colorAccent: '#29E68C' },
  { word: 'OBSIDIAN', category: 'nature', icon: '🪨', clueText: 'Dark volcanic glass formed from cooled lava', colorAccent: '#94A3B8' },
  { word: 'TITANIUM', category: 'science', icon: '🛡️', clueText: 'Ultra-strong lightweight aerospace metal', colorAccent: '#CBD5E1' },
  { word: 'MONOLITH', category: 'geography', icon: '🗿', clueText: 'Massive single upright stone pillar', colorAccent: '#A78BFA' },
  { word: 'SOLSTICE', category: 'science', icon: '☀️', clueText: 'Longest or shortest day of the solar year', colorAccent: '#FFCA57' },
  { word: 'EQUINOX', category: 'science', icon: '⚖️', clueText: 'Day when daylight and night are equal', colorAccent: '#36E5FF' },
  { word: 'PARADOX', category: 'science', icon: '♾️', clueText: 'Self-contradictory yet true logical puzzle', colorAccent: '#FF2E97' },
  { word: 'SYMPHONY', category: 'objects', icon: '🎻', clueText: 'Grand musical composition for full orchestra', colorAccent: '#C084FC' },
  { word: 'CITADEL', category: 'geography', icon: '🏰', clueText: 'High fortress protecting an ancient city', colorAccent: '#F59E0B' },
  { word: 'PHANTOM', category: 'objects', icon: '👻', clueText: 'Elusive ghostly apparition in the dark', colorAccent: '#A5B4FC' },
  { word: 'EUPHORIA', category: 'objects', icon: '✨', clueText: 'Intense wave of joy and triumph', colorAccent: '#FFCA57' },
  { word: 'VORTEX', category: 'nature', icon: '🌀', clueText: 'Whirling mass of fluid or air', colorAccent: '#36E5FF' },
  { word: 'NEBULA', category: 'science', icon: '🌌', clueText: 'Giant interstellar cloud of dust and starlight', colorAccent: '#9D6BFF' },
  { word: 'QUASAR', category: 'science', icon: '💫', clueText: 'Extremely luminous active galactic core', colorAccent: '#FF2E97' },
  { word: 'PULSAR', category: 'science', icon: '📡', clueText: 'Rapidly rotating magnetized neutron star', colorAccent: '#36E5FF' },
  { word: 'ZENITH', category: 'science', icon: '🔝', clueText: 'Highest point directly overhead in the sky', colorAccent: '#FFCA57' },
  { word: 'MIRAGE', category: 'nature', icon: '🏜️', clueText: 'Optical desert illusion of distant water', colorAccent: '#FBBF24' },
  { word: 'COBALT', category: 'science', icon: '🔷', clueText: 'Deep blue magnetic transition metal', colorAccent: '#3B82F6' },
  { word: 'QUARTZ', category: 'nature', icon: '💎', clueText: 'Crystalline mineral powering precision watches', colorAccent: '#E2E8F0' },
  { word: 'CIPHER', category: 'science', icon: '🔐', clueText: 'Secret algorithm encoding hidden messages', colorAccent: '#29E68C' },
  { word: 'ENIGMA', category: 'objects', icon: '❓', clueText: 'Mysterious riddle difficult to decode', colorAccent: '#A78BFA' },
  { word: 'BEACON', category: 'objects', icon: '🗼', clueText: 'Guiding signal light on a high tower', colorAccent: '#FFCA57' },
  { word: 'SUMMIT', category: 'geography', icon: '🏔️', clueText: 'Highest peak of a mountain range', colorAccent: '#38BDF8' },
  { word: 'TUNDRA', category: 'geography', icon: '❄️', clueText: 'Vast treeless frozen Arctic plain', colorAccent: '#93C5FD' },
  { word: 'SAVANNA', category: 'geography', icon: '🦒', clueText: 'Grassy tropical plain with scattered trees', colorAccent: '#F59E0B' },
  { word: 'MONSOON', category: 'nature', icon: '🌧️', clueText: 'Seasonal heavy rain wind across India', colorAccent: '#36E5FF' },
  { word: 'CYCLONE', category: 'nature', icon: '🌪️', clueText: 'Rotating storm system over warm seas', colorAccent: '#FF5268' },
  { word: 'TSUNAMI', category: 'nature', icon: '🌊', clueText: 'Towering ocean wave triggered by quake', colorAccent: '#3B82F6' },
  { word: 'GEYSER', category: 'geography', icon: '♨️', clueText: 'Hot spring erupting steam into the air', colorAccent: '#FB923C' },
  { word: 'FJORD', category: 'geography', icon: '🏞️', clueText: 'Deep narrow glacial sea inlet between cliffs', colorAccent: '#38BDF8' },
  { word: 'ATOLL', category: 'geography', icon: '🏝️', clueText: 'Ring-shaped coral reef enclosing a lagoon', colorAccent: '#2DD4BF' },
  { word: 'DELTA', category: 'geography', icon: '🗺️', clueText: 'Triangular fertile land at a river mouth', colorAccent: '#29E68C' },
  { word: 'OASIS', category: 'geography', icon: '🌴', clueText: 'Fertile green water spring in a desert', colorAccent: '#29E68C' },
  { word: 'CRATER', category: 'science', icon: '☄️', clueText: 'Bowl-shaped hollow left by a meteorite', colorAccent: '#94A3B8' },
  { word: 'FOSSIL', category: 'science', icon: '🦕', clueText: 'Ancient life preserved inside stone', colorAccent: '#D97706' },
  { word: 'ISOTOPE', category: 'science', icon: '☢️', clueText: 'Atomic variant with different neutron count', colorAccent: '#29E68C' },
  { word: 'PHOTON', category: 'science', icon: '💡', clueText: 'Elementary particle of electromagnetic light', colorAccent: '#FFCA57' },
  { word: 'PROTON', category: 'science', icon: '➕', clueText: 'Positively charged particle in an atom core', colorAccent: '#FF5268' },
  { word: 'NEUTRON', category: 'science', icon: '⚪', clueText: 'Uncharged particle in an atomic nucleus', colorAccent: '#CBD5E1' },
  { word: 'GRAVITY', category: 'science', icon: '🍎', clueText: 'Universal force attracting mass together', colorAccent: '#36E5FF' },
  { word: 'KINETIC', category: 'science', icon: '⚡', clueText: 'Energy possessed by a moving object', colorAccent: '#FACC15' },
  { word: 'THERMAL', category: 'science', icon: '🔥', clueText: 'Relating to heat energy and temperature', colorAccent: '#F97316' },
  { word: 'OPTICAL', category: 'science', icon: '👓', clueText: 'Relating to vision and light lenses', colorAccent: '#60A5FA' },
  { word: 'DIGITAL', category: 'science', icon: '💻', clueText: 'Information represented in binary digits', colorAccent: '#36E5FF' },
  { word: 'NETWORK', category: 'science', icon: '🌐', clueText: 'Interconnected web of nodes and systems', colorAccent: '#29E68C' },
  { word: 'CIRCUIT', category: 'science', icon: '🔌', clueText: 'Closed loop path carrying electric current', colorAccent: '#FFCA57' },
  { word: 'REACTOR', category: 'science', icon: '⚛️', clueText: 'Core chamber generating controlled power', colorAccent: '#FF2E97' },
  { word: 'TURBINE', category: 'transport', icon: '🌀', clueText: 'Spinning blade engine producing electricity', colorAccent: '#38BDF8' },
  { word: 'COMPASS', category: 'geography', icon: '🧭', clueText: 'Directional needle aligned with Earth poles', colorAccent: '#36E5FF' },
  { word: 'SEXTANT', category: 'transport', icon: '📐', clueText: 'Maritime instrument measuring star angles', colorAccent: '#FFCA57' },
  { word: 'GALLEON', category: 'transport', icon: '⛵', clueText: 'Historic multi-deck ocean sailing ship', colorAccent: '#FB923C' },
  { word: 'CHARIOT', category: 'transport', icon: '🛞', clueText: 'Ancient two-wheeled horse-drawn war cart', colorAccent: '#F59E0B' },
  { word: 'AVALANCHE', category: 'nature', icon: '🏔️', clueText: 'Sudden roaring cascade of mountain snow', colorAccent: '#E2E8F0' },
  { word: 'ASTRONOMY', category: 'science', icon: '🔭', clueText: 'Scientific study of stars and galaxies', colorAccent: '#9D6BFF' },
  { word: 'EXPEDITION', category: 'geography', icon: '🧭', clueText: 'Organized journey of discovery and daring', colorAccent: '#29E68C' },
  { word: 'ARCHIPELAGO', category: 'geography', icon: '🏝️', clueText: 'Chain or cluster of many ocean islands', colorAccent: '#36E5FF' },
  { word: 'CHRONOMETER', category: 'objects', icon: '⏱️', clueText: 'Ultra-accurate marine navigation timepiece', colorAccent: '#FFCA57' },
  { word: 'CONSTELLATION', category: 'science', icon: '✨', clueText: 'Recognizable pattern of stars in the night sky', colorAccent: '#A78BFA' },
  { word: 'METAMORPHOSIS', category: 'animals', icon: '🦋', clueText: 'Complete biological transformation of form', colorAccent: '#FF2E97' },
  { word: 'CATACLYSM', category: 'nature', icon: '🌋', clueText: 'Large-scale violent upheaval of nature', colorAccent: '#FF5268' },
  { word: 'ALCHEMY', category: 'science', icon: '⚗️', clueText: 'Ancient quest to turn base metal into gold', colorAccent: '#FFCA57' },
  { word: 'DYNASTY', category: 'geography', icon: '👑', clueText: 'Succession of royal rulers from one lineage', colorAccent: '#F59E0B' },
  { word: 'EMPIRE', category: 'geography', icon: '🏛️', clueText: 'Vast realm ruled under a single crown', colorAccent: '#C084FC' },
  { word: 'SAMURAI', category: 'objects', icon: '⚔️', clueText: 'Honorable armored warrior of feudal Japan', colorAccent: '#FF5268' },
  { word: 'SPARTAN', category: 'objects', icon: '🛡️', clueText: 'Disciplined ancient Greek shield fighter', colorAccent: '#F97316' },
  { word: 'PHOENIX', category: 'animals', icon: '🔥', clueText: 'Immortal mythical bird reborn from ashes', colorAccent: '#FFCA57' },
  { word: 'GRIFFIN', category: 'animals', icon: '🦅', clueText: 'Legendary creature with eagle wings and lion body', colorAccent: '#FBBF24' },
  { word: 'UNICORN', category: 'animals', icon: '🦄', clueText: 'Mythical white steed with a spiral horn', colorAccent: '#F472B6' },
  { word: 'PANTHER', category: 'animals', icon: '🐆', clueText: 'Stealthy black jungle feline', colorAccent: '#94A3B8' },
  { word: 'CHEETAH', category: 'animals', icon: '🐆', clueText: 'Fastest sprinting land mammal on Earth', colorAccent: '#FACC15' },
  { word: 'FALCON', category: 'animals', icon: '🦅', clueText: 'High-speed diving bird of prey', colorAccent: '#36E5FF' },
  { word: 'CONDOR', category: 'animals', icon: '🦅', clueText: 'Giant high-altitude soaring mountain vulture', colorAccent: '#94A3B8' },
  { word: 'COBRA', category: 'animals', icon: '🐍', clueText: 'Hooded venomous serpent of Asia', colorAccent: '#29E68C' },
  { word: 'VIPER', category: 'animals', icon: '🐍', clueText: 'Fast-striking fanged venomous snake', colorAccent: '#FF5268' },
  { word: 'BISON', category: 'animals', icon: '🦬', clueText: 'Massive shaggy horned plains mammal', colorAccent: '#D97706' },
  { word: 'RHINO', category: 'animals', icon: '🦏', clueText: 'Thick-armored horned savanna giant', colorAccent: '#94A3B8' },
  { word: 'HYENA', category: 'animals', icon: '🐺', clueText: 'Spotted scavenger known for its laugh', colorAccent: '#F59E0B' },
  { word: 'ORCHID', category: 'nature', icon: '🌺', clueText: 'Exotic symmetrical tropical bloom', colorAccent: '#F472B6' },
  { word: 'LOTUS', category: 'nature', icon: '🪷', clueText: 'Sacred aquatic flower rising above water', colorAccent: '#FF2E97' },
  { word: 'CACTUS', category: 'nature', icon: '🌵', clueText: 'Spiny desert plant that stores water', colorAccent: '#29E68C' },
  { word: 'BAMBOO', category: 'nature', icon: '🎋', clueText: 'Fast-growing hollow giant grass stalk', colorAccent: '#34D399' },
  { word: 'SEQUOIA', category: 'nature', icon: '🌲', clueText: 'Colossal ancient California redwood tree', colorAccent: '#16A34A' },
  { word: 'EMERALD', category: 'objects', icon: '💚', clueText: 'Vivid deep-green precious gemstone', colorAccent: '#29E68C' },
  { word: 'SAPPHIRE', category: 'objects', icon: '💙', clueText: 'Royal deep-blue precious corundum gem', colorAccent: '#3B82F6' },
  { word: 'AMETHYST', category: 'objects', icon: '💜', clueText: 'Violet quartz gemstone prized by royalty', colorAccent: '#A78BFA' },
  { word: 'TOPAZ', category: 'objects', icon: '🔶', clueText: 'Golden-amber sparkling silicate crystal', colorAccent: '#FFCA57' },
  { word: 'OPAL', category: 'objects', icon: '🌈', clueText: 'Iridescent gemstone flashing rainbow colors', colorAccent: '#36E5FF' },
  { word: 'PENGUIN', category: 'animals', icon: '🐧', clueText: 'Flightless tuxedo bird of Antarctica', colorAccent: '#60A5FA' },
  { word: 'OCTOPUS', category: 'animals', icon: '🐙', clueText: 'Intelligent eight-armed sea creature', colorAccent: '#A78BFA' },
  { word: 'ELEPHANT', category: 'animals', icon: '🐘', clueText: 'Largest land mammal with a long trunk', colorAccent: '#94A3B8' },
  { word: 'TELESCOPE', category: 'science', icon: '🔭', clueText: 'Optical instrument for viewing distant stars', colorAccent: '#36E5FF' },
  { word: 'BUTTERFLY', category: 'animals', icon: '🦋', clueText: 'Colorful winged insect emerging from a cocoon', colorAccent: '#F472B6' },
  { word: 'ASTRONAUT', category: 'science', icon: '🧑‍🚀', clueText: 'Explorer trained to travel in outer space', colorAccent: '#FFCA57' },
  { word: 'LIGHTHOUSE', category: 'geography', icon: '🗼', clueText: 'Tall coastal tower guiding ships at night', colorAccent: '#FB7185' },
];

const FALLBACK_THEMES: Array<{
  category: VocabEntry['category'];
  icon: string;
  colorAccent: string;
}> = [
  { category: 'objects', icon: '✨', colorAccent: '#36E5FF' },
  { category: 'science', icon: '⚡', colorAccent: '#A78BFA' },
  { category: 'nature', icon: '🌟', colorAccent: '#29E68C' },
  { category: 'geography', icon: '🧭', colorAccent: '#FFCA57' },
  { category: 'food', icon: '🎯', colorAccent: '#FB923C' },
  { category: 'transport', icon: '🚀', colorAccent: '#60A5FA' },
  { category: 'animals', icon: '🔥', colorAccent: '#F472B6' },
];

// Merge 18,627+ clean common English words into PICTURE_VOCABULARY (deduplicated)
(() => {
  const existing = new Set(PICTURE_VOCABULARY.map((v) => v.word));
  for (let i = 0; i < EXTENDED_ENGLISH_WORDS.length; i++) {
    const w = EXTENDED_ENGLISH_WORDS[i];
    if (existing.has(w)) continue;
    existing.add(w);
    const theme = FALLBACK_THEMES[i % FALLBACK_THEMES.length];
    PICTURE_VOCABULARY.push({
      word: w,
      category: theme.category,
      icon: theme.icon,
      clueText: `${w.length}-letter word starting with "${w[0]}" and ending with "${w[w.length - 1]}"`,
      colorAccent: theme.colorAccent,
    });
  }
})();

export const TOTAL_VOCABULARY_COUNT = PICTURE_VOCABULARY.length;

const vocabIndexByWord = new Map<string, number>();
PICTURE_VOCABULARY.forEach((v, idx) => vocabIndexByWord.set(v.word, idx));

/**
 * Merges words loaded from the database (`picture_clues` table) into the live in-memory
 * vocabulary pool so newly added daily words become playable immediately without restart.
 */
export function mergeDbVocabularyEntries(entries: VocabEntry[]): number {
  let added = 0;
  for (const raw of entries) {
    const word = (raw.word || '').trim().toUpperCase();
    if (!/^[A-Z]{3,15}$/.test(word)) continue;
    const normalized: VocabEntry = {
      word,
      category: raw.category || 'objects',
      icon: raw.icon || '✨',
      clueText: raw.clueText || `${word.length}-letter word starting with "${word[0]}"`,
      colorAccent: raw.colorAccent || '#36E5FF',
    };
    const existingIdx = vocabIndexByWord.get(word);
    if (existingIdx !== undefined) {
      PICTURE_VOCABULARY[existingIdx] = normalized;
    } else {
      vocabIndexByWord.set(word, PICTURE_VOCABULARY.length);
      PICTURE_VOCABULARY.push(normalized);
      added++;
    }
  }
  return added;
}

export function getLiveVocabularyCount(): number {
  return PICTURE_VOCABULARY.length;
}
