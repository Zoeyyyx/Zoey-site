// Preview only. Each rectangle references the artwork area of the supplied design.
const reference = new URL('./gallery-reference.png', import.meta.url).href;
const covers = [
  ['老闵行', 'navy', [384, 247, 218, 242]],
  ['江岸', 'slate', [687, 246, 213, 250]],
  ['雨后', 'teal', [983, 247, 212, 249]],
  ['西北的沙', 'ochre', [384, 649, 218, 249]],
  ['校园散步', 'olive', [688, 649, 213, 250]],
  ['人物局部', 'linen', [980, 651, 215, 246]],
];

const fieldTrip = [
  ['image19.jpeg', '风沙中的公路'],
  ['image8.jpeg', '托素湖附近的道路'],
  ['image6.jpeg', '柏树山的山体与溪流'],
  ['image3.jpeg', '旅途初段'],
  ['image4.jpeg', '沿湖公路'],
  ['image9.jpeg', '傍晚途中'],
  ['image11.jpeg', '阴天中的荒漠公路'],
  ['image12.jpeg', '察尔汗盐湖'],
  ['image13.jpeg', '盐湖细节'],
  ['image14.jpeg', '盐湖与远山'],
  ['image15.jpeg', '前往水上雅丹'],
  ['image17.jpeg', '水上雅丹'],
  ['image18.jpeg', '雅丹水岸'],
  ['image20.png', '雅丹沿途'],
  ['image22.jpeg', '路边石堆'],
  ['image23.png', '石堆细节'],
].map(([name, title]) => ({
  title,
  image_url: new URL('../../images/articles/northwest-sand/media/' + name, import.meta.url).href,
  thumbnail_url: new URL('./viewer-thumbs/' + name.replace(/\.[^.]+$/, '.jpg'), import.meta.url).href,
}));

function sampleWorks(title, index) {
  if (index === 3) return fieldTrip;
  const image_url = new URL('./viewer-thumbs/cover-' + (index + 1) + '.jpg', import.meta.url).href;
  return [{ title, image_url }];
}

export const albums = covers.map(([title, binding, [x, y, width, height]], index) => ({
  id: 'fixture-' + (index + 1),
  title,
  binding,
  category: index === 5 ? 'drawing' : 'photo',
  coverUrl: reference,
  crop: {
    size: `${1586 / width * 100}% ${992 / height * 100}%`,
    position: `${x / (1586 - width) * 100}% ${y / (992 - height) * 100}%`,
  },
  series: 'Z 视界 ' + String(index + 1).padStart(2, '0'),
  works: sampleWorks(title, index),
  ...(index === 0 && {
    date: '2026-12-12',
    location: '上海 · 闵行',
    essay: '那天下午，沿着老街走到江边。阳光落在红砖墙上，像是很久以前的事。',
    camera: {
      model: 'Nikon Z30',
      focalLength: '35 mm',
      aperture: 'f/5.6',
      shutter: '1/500 s',
      iso: '200',
    },
  }),
}));
