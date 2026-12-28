// What the menus say about each map, and how its places sound. Texts: { uk, en }.
// diff 1..5 · moods: presets of core/sky.js, the first one is the default · air: per section [city, wind, forest, walls close by (echo), blowing sand], 0..1
export const MAPS = [
  { id: 'rail', name: { uk: 'RAIL RUSH', en: 'RAIL RUSH' }, place: { uk: 'Альпійська залізнична долина', en: 'Alpine railway valley' }, col: '#ff8748', diff: 3, moods: ['golden', 'storm', 'night'],
    text: { uk: 'Траса злітає на дахи вантажних вагонів, пробиває бар’єр і стрибає через підірваний міст назустріч експресу.', en: 'The route climbs onto the roofs of a freight train, bursts through a barrier and leaps a blown bridge towards the express.' },
    traits: { uk: ['Дахи вагонів', 'Стрибок', 'Зустрічний експрес'], en: ['Freight roofs', 'Big jump', 'Oncoming express'] }, cond: { uk: 'Мокрий асфальт · сонце, гроза або ніч', en: 'Wet tarmac · sun, storm or night' },
    air: { } },
  { id: 'tokyo', name: { uk: 'НЕОНОВИЙ ТОКІО', en: 'NEON TOKYO' }, place: { uk: 'Естакади нічного мегаполіса', en: 'Elevated expressways at night' }, col: '#ff3fa8', diff: 4, moods: ['neon', 'neonnight'],
    text: { uk: 'Багатосмугова естакада між хмарочосами, довгий неоновий тунель під містом і міст над затокою. Дощ, неон і відблиски на мокрому асфальті.', en: 'A multi-lane expressway between skyscrapers, a long neon tunnel under the city and a bridge over the bay. Rain, neon and reflections on the wet road.' },
    traits: { uk: ['Швидкі смуги', 'Неоновий тунель', 'Мокрий асфальт'], en: ['Fast lanes', 'Neon tunnel', 'Wet asphalt'] }, cond: { uk: 'Ніч · дрібний дощ або після дощу', en: 'Night · light rain or after the rain' },
    air: { bay: [.7, .35, 0, .1, 0], canyon: [1, .1, 0, .8, 0], under: [.4, 0, 0, .5, 0], street: [1, .1, .1, .6, 0], bridge: [.4, .8, 0, 0, 0], loop: [.9, .2, 0, .5, 0] } },
  { id: 'alpine', name: { uk: 'АЛЬПІЙСЬКИЙ ПЕРЕВАЛ', en: 'ALPINE PASS' }, place: { uk: 'Засніжений гірський перевал', en: 'Snowbound mountain pass' }, col: '#7fd0ff', diff: 5, moods: ['sunrise', 'snowfall'],
    text: { uk: 'Підйом крізь сосновий ліс, дерев’яні мости над ущелиною, шпильки на стіні гори й довгий спуск до села.', en: 'A climb through pine forest, timber bridges over a gorge, hairpins stacked on a mountain wall and a long descent to the village.' },
    traits: { uk: ['Шпильки', 'Вузькі мости', 'Довгий спуск'], en: ['Hairpins', 'Narrow bridges', 'Long descent'] }, cond: { uk: 'Сніг на дорозі · схід сонця або снігопад', en: 'Snow on the road · sunrise or snowfall' },
    air: { forest: [0, .25, 1, .1, 0], bridge1: [0, .8, .4, .2, 0], ridge: [0, .9, .1, .7, 0], hairpins: [0, .8, .1, .8, 0], gorge: [0, .7, .3, .7, 0], descent: [0, .4, .9, .3, 0], village: [0, .35, .6, .3, 0] } },
  { id: 'desert', name: { uk: 'ПУСТЕЛЬНЕ ШОСЕ', en: 'DESERT HIGHWAY' }, place: { uk: 'Дюни й червоний каньйон', en: 'Dunes and a red canyon' }, col: '#ffb14a', diff: 3, moods: ['sunset', 'sandstorm'],
    text: { uk: 'Довгі прямі до обрію, швидкі дуги між дюнами, червоний каньйон, високий міст і місто-привид. Наприкінці — піщана буря.', en: 'Straights that run to the horizon, fast sweepers through the dunes, a red canyon, a high bridge and a ghost town. A sandstorm waits near the end.' },
    traits: { uk: ['Максимальна швидкість', 'Каньйон', 'Пісок на дорозі'], en: ['Top speed', 'Canyon run', 'Sand on the road'] }, cond: { uk: 'Сухо й спекотно · захід сонця або буря', en: 'Dry and hot · sunset or sandstorm' },
    air: { flats: [0, .55, 0, 0, .15], dunes: [0, .7, 0, .1, .4], canyon: [0, .4, 0, 1, .1], bridge: [0, 1, 0, .1, .1], ghost: [0, .6, 0, .3, .3], storm: [0, 1, 0, 0, 1] } }];
export const mapById = id => MAPS.find(m => m.id === id) || MAPS[0];
