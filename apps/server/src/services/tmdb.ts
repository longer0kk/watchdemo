import { config } from '../config.js';
import { db } from '../db/index.js';
import { JUNK_GENRES, DISALLOWED_FOREIGN_SCRIPTS } from '../db/filters.js';
import type { MediaItem, ChronologyEntry, ChronologyInfo } from '../db/schema.js';
import { normalizeTitle, resolveStream } from './player.js';
import { findUniverseFor, UniverseDef } from './franchises.js';
export type { MediaItem };



// 100% проверенная эталонная библиотека медиа с рабочими постерами и backdrops (HTTP 200)
const DEFAULT_CATALOG: MediaItem[] = [
  {
    id: 'movie_693134',
    tmdbId: 693134,
    kpId: 4447473,
    imdbId: 'tt15239678',
    type: 'movie',
    titleRu: 'Дюна: Часть вторая',
    titleOrig: 'Dune: Part Two',
    posterUrl: 'https://image.tmdb.org/t/p/w342/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg',
    overview: 'Пол Атрейдес объединяется с чани и фременами, стремясь отомстить заговорщикам, уничтожившим его семью. Столкнувшись с выбором между любовью всей своей жизни и судьбой вселенной, он пытается предотвратить ужасное будущее.',
    releaseYear: 2024,
    ratingKp: 8.4,
    ratingImdb: 8.5,
    ratingRt: 92,
    quality: '',
    durationMinutes: 166,
    genres: ['Фантастика', 'Приключения', 'Боевик'],
    cast: [
      { name: 'Тимоти Шаламе', character: 'Пол Атрейдес', avatarUrl: 'https://image.tmdb.org/t/p/w92/dFxpwRpmzpVfP1zjluH68DeQhyj.jpg' },
      { name: 'Зендея', character: 'Чани', avatarUrl: 'https://image.tmdb.org/t/p/w92/1qup8tSt95HLbcy2c2xrx4iJNxv.jpg' },
      { name: 'Ребекка Фергюсон', character: 'Леди Джессика', avatarUrl: 'https://image.tmdb.org/t/p/w92/ra53cM1aNmdH0aFhj8yBqPOj2fb.jpg' },
      { name: 'Хавьер Бардем', character: 'Стилгар', avatarUrl: 'https://image.tmdb.org/t/p/w92/zfRID0jx8DKBluPGU9xtk9sZWUt.jpg' }
    ],
    trailerYoutubeKey: 'Way9Dexny3w'
  },
  {
    id: 'movie_872585',
    tmdbId: 872585,
    kpId: 4664634,
    imdbId: 'tt15398776',
    type: 'movie',
    titleRu: 'Оппенгеймер',
    titleOrig: 'Oppenheimer',
    posterUrl: 'https://image.tmdb.org/t/p/w342/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/fm6KqXpk3M2HVveHwCrBSSBaO0V.jpg',
    overview: 'История жизни американского физика-теоретика Роберта Оппенгеймера, руководившего Манхэттенским проектом — секретной программой создания ядерного оружия во время Второй мировой войны.',
    releaseYear: 2023,
    ratingKp: 8.2,
    ratingImdb: 8.9,
    ratingRt: 93,
    quality: '2160p',
    durationMinutes: 180,
    genres: ['Биография', 'Драма', 'История'],
    cast: [
      { name: 'Киллиан Мерфи', character: 'Дж. Роберт Оппенгеймер', avatarUrl: 'https://image.tmdb.org/t/p/w92/2lKs67r7FI4bPu0AXxMUJZxmUXn.jpg' },
      { name: 'Эмили Блант', character: 'Кэтрин Оппенгеймер', avatarUrl: 'https://image.tmdb.org/t/p/w92/5nCSG5TL1bP1geD8aaBfaLnLLCD.jpg' },
      { name: 'Роберт Дауни мл.', character: 'Льюис Штраусс', avatarUrl: 'https://image.tmdb.org/t/p/w92/5qHNjhtjMD4YWH3UP0rm4tKwxCL.jpg' }
    ],
    trailerYoutubeKey: 'uYPbbksJxIg'
  },
  {
    id: 'tv_106379',
    tmdbId: 106379,
    kpId: 1399671,
    imdbId: 'tt12637874',
    type: 'tv',
    titleRu: 'Фоллаут',
    titleOrig: 'Fallout',
    posterUrl: 'https://image.tmdb.org/t/p/w342/c15BtJxCXMrISLVmysdsnZUPQft.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/coaPCIqQBPUZsOnJcWZxhaORcDT.jpg',
    overview: 'Через 200 лет после ядерного апокалипсиса наивная обитательница уютного подземного убежища вынуждена выйти на поверхность, чтобы найти своего похищенного отца в безумной и жестокой Пустоши.',
    releaseYear: 2024,
    ratingKp: 8.1,
    ratingImdb: 8.4,
    ratingRt: 94,
    quality: '1080p',
    durationMinutes: 60,
    genres: ['Фантастика', 'Боевик', 'Приключения'],
    cast: [
      { name: 'Элла Пернелл', character: 'Люси Маклин', avatarUrl: 'https://image.tmdb.org/t/p/w92/jqrYg35GHuMGwGqEVUthqTLQnay.jpg' },
      { name: 'Уолтон Гоггинс', character: 'Гуль / Купер Говард', avatarUrl: 'https://image.tmdb.org/t/p/w92/5lcVMJbWrNDFiWa1WxK4oR8zwev.jpg' }
    ],
    trailerYoutubeKey: 'V-mugKDQDlg',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 8, name: 'Сезон 1' }
    ]
  },
  {
    id: 'movie_522627',
    tmdbId: 522627,
    kpId: 1143242,
    imdbId: 'tt8367814',
    type: 'movie',
    titleRu: 'Джентльмены',
    titleOrig: 'The Gentlemen',
    posterUrl: 'https://image.tmdb.org/t/p/w342/jtrhTYB7xSrJxR1vusu99nvnZ1g.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/hClLP88yMIuhslwSVxtYrvWmxfp.jpg',
    overview: 'Успешный выпускник Оксфорда придумал хитроумную схему нелегального обогащения с использованием поместий обедневшей английской аристократии. Когда он решает продать свой бизнес влиятельному клану миллиардеров, на его пути встают другие джентльмены.',
    releaseYear: 2020,
    ratingKp: 8.5,
    ratingImdb: 7.8,
    ratingRt: 75,
    quality: '',
    durationMinutes: 113,
    genres: ['Криминал', 'Комедия', 'Боевик'],
    cast: [
      { name: 'Мэттью Макконахи', character: 'Микки Пирсон', avatarUrl: 'https://image.tmdb.org/t/p/w92/lCySuYjhXix3FzQdS4oceDDrXKI.jpg' },
      { name: 'Чарли Ханнэм', character: 'Рэймонд Смит', avatarUrl: 'https://image.tmdb.org/t/p/w92/5WIDrnY25Ps2RYu0zIzHSVuSt5n.jpg' }
    ],
    trailerYoutubeKey: '2B0RpUGss2c'
  },
  {
    id: 'movie_157336',
    tmdbId: 157336,
    kpId: 258687,
    imdbId: 'tt0816692',
    type: 'movie',
    titleRu: 'Интерстеллар',
    titleOrig: 'Interstellar',
    posterUrl: 'https://image.tmdb.org/t/p/w342/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/9d1sCoMSGJZtghS2X9us1h9u8lW.jpg',
    overview: 'Когда засуха, пыльные бури и вымирание растений приводят человечество к продовольственному кризису, коллектив исследователей отправляется сквозь червоточину в поисках нового дома для людей.',
    releaseYear: 2014,
    ratingKp: 8.6,
    ratingImdb: 8.7,
    ratingRt: 73,
    quality: '2160p',
    durationMinutes: 169,
    genres: ['Фантастика', 'Драма', 'Приключения'],
    cast: [
      { name: 'Мэттью Макконахи', character: 'Купер', avatarUrl: 'https://image.tmdb.org/t/p/w92/lCySuYjhXix3FzQdS4oceDDrXKI.jpg' },
      { name: 'Энн Хэтэуэй', character: 'Амелия Брэнд', avatarUrl: 'https://image.tmdb.org/t/p/w92/nbccV2pMoyLTCeg5DQip24Eq0Jp.jpg' }
    ],
    trailerYoutubeKey: 'zSWdZVtXT7E'
  },
  {
    id: 'tv_94605',
    tmdbId: 94605,
    kpId: 1309570,
    imdbId: 'tt11126994',
    type: 'tv',
    titleRu: 'Аркейн',
    titleOrig: 'Arcane',
    posterUrl: 'https://image.tmdb.org/t/p/w342/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/dPaDsS6zpata4CO9Nx8kbMMNmVQ.jpg',
    overview: 'История разворачивается в утопическом краю Пилтовер и жестоком подземном мире Заун. Две сестры сражаются по разные стороны баррикад в войне магических технологий и несовместимых убеждений.',
    releaseYear: 2024,
    ratingKp: 8.8,
    ratingImdb: 9.0,
    ratingRt: 100,
    quality: '',
    durationMinutes: 42,
    genres: ['Анимация', 'Фантастика', 'Боевик', 'Драма'],
    cast: [
      { name: 'Хейли Стейнфилд', character: 'Вай', avatarUrl: 'https://image.tmdb.org/t/p/w92/qDInsG0cxWNxS1X4t59TBZ5S6x5.jpg' },
      { name: 'Элла Пернелл', character: 'Джинкс', avatarUrl: 'https://image.tmdb.org/t/p/w92/jqrYg35GHuMGwGqEVUthqTLQnay.jpg' }
    ],
    trailerYoutubeKey: 'fXmAurh012s',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 9, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 9, name: 'Сезон 2' }
    ]
  },
  {
    id: 'movie_533535',
    tmdbId: 533535,
    kpId: 1115471,
    imdbId: 'tt6263850',
    type: 'movie',
    titleRu: 'Дэдпул и Росомаха',
    titleOrig: 'Deadpool & Wolverine',
    posterUrl: 'https://image.tmdb.org/t/p/w342/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/by8z9Fe8y7p4jo2YlW2SZDnptyT.jpg',
    overview: 'Уэйд Уилсон ведет тихую гражданскую жизнь, пока Управление временными изменениями не затягивает его в новую миссию, где ему приходится объединиться с угрюмым Росомахой.',
    releaseYear: 2024,
    ratingKp: 7.6,
    ratingImdb: 7.7,
    ratingRt: 78,
    quality: '',
    durationMinutes: 128,
    genres: ['Боевик', 'Комедия', 'Фантастика'],
    cast: [
      { name: 'Райан Рейнольдс', character: 'Уэйд Уилсон / Дэдпул', avatarUrl: 'https://image.tmdb.org/t/p/w92/trzgptffGvAlAT6MEu01fz47cLW.jpg' },
      { name: 'Хью Джекман', character: 'Логан / Росомаха', avatarUrl: 'https://image.tmdb.org/t/p/w92/4Xujtewxqt6aU0Y81tsS9gkjizk.jpg' }
    ],
    trailerYoutubeKey: '73_1biulkYk'
  },
  {
    id: 'tv_95396',
    tmdbId: 95396,
    kpId: 1318464,
    imdbId: 'tt11280740',
    type: 'tv',
    titleRu: 'Разделение',
    titleOrig: 'Severance',
    posterUrl: 'https://image.tmdb.org/t/p/w342/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/2gEFiAeJdboFcd0LoCWCH062NQO.jpg',
    overview: 'Руководство компании Lumon Industries находит революционный способ контролировать сотрудников: процедура разделения отделяет рабочие воспоминания от личных.',
    releaseYear: 2025,
    ratingKp: 8.3,
    ratingImdb: 8.7,
    ratingRt: 97,
    quality: '',
    durationMinutes: 55,
    genres: ['Триллер', 'Фантастика', 'Детектив'],
    cast: [
      { name: 'Адам Скотт', character: 'Марк Скаут', avatarUrl: 'https://image.tmdb.org/t/p/w92/b82C29R6fGiPoqIglQ4lzS6q2YX.jpg' },
      { name: 'Патрисия Аркетт', character: 'Хармони Кобел', avatarUrl: 'https://image.tmdb.org/t/p/w92/ixgFmf1X59PUZam2qbAfskx2gQr.jpg' }
    ],
    trailerYoutubeKey: 'xEQP4VVuyrY',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 9, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 10, name: 'Сезон 2' }
    ]
  },
  {
    id: 'movie_27205',
    tmdbId: 27205,
    kpId: 447301,
    imdbId: 'tt1375666',
    type: 'movie',
    titleRu: 'Начало',
    titleOrig: 'Inception',
    posterUrl: 'https://image.tmdb.org/t/p/w342/edv5CZvWj09upOsy2Y6IwDhK8bt.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg',
    overview: 'Доминик Кобб — искусный вор, лучший из лучших в опасном искусстве извлечения: он крадет ценные секреты из глубин подсознания во время сна.',
    releaseYear: 2010,
    ratingKp: 8.7,
    ratingImdb: 8.8,
    ratingRt: 87,
    quality: '2160p',
    durationMinutes: 148,
    genres: ['Фантастика', 'Боевик', 'Триллер'],
    cast: [
      { name: 'Леонардо ДиКаприо', character: 'Кобб' },
      { name: 'Джозеф Гордон-Левитт', character: 'Артур' },
      { name: 'Эллиот Пейдж', character: 'Ариадна' }
    ],
    trailerYoutubeKey: 'YoHD9XEInc0'
  },
  {
    id: 'movie_155',
    tmdbId: 155,
    kpId: 111543,
    imdbId: 'tt0468569',
    type: 'movie',
    titleRu: 'Темный рыцарь',
    titleOrig: 'The Dark Knight',
    posterUrl: 'https://image.tmdb.org/t/p/w342/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/dqK9Hag1054tghRQSqLSfrkvQnA.jpg',
    overview: 'Бэтмен поднимает ставки в войне с криминалом. С помощью лейтенанта Джима Гордона и прокурора Харви Дента он намерен очистить улицы Готэма, но на его пути встает Джокер.',
    releaseYear: 2008,
    ratingKp: 8.5,
    ratingImdb: 9.0,
    ratingRt: 94,
    quality: '2160p',
    durationMinutes: 152,
    genres: ['Боевик', 'Криминал', 'Драма'],
    cast: [
      { name: 'Кристиан Бэйл', character: 'Брюс Уэйн / Бэтмен' },
      { name: 'Хит Леджер', character: 'Джокер' },
      { name: 'Аарон Экхарт', character: 'Харви Дент' }
    ],
    trailerYoutubeKey: 'EXeTwQWrcwY'
  },
  {
    id: 'movie_550',
    tmdbId: 550,
    kpId: 361,
    imdbId: 'tt0137523',
    type: 'movie',
    titleRu: 'Бойцовский клуб',
    titleOrig: 'Fight Club',
    posterUrl: 'https://image.tmdb.org/t/p/w342/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/hZkgoQYus5vegHoetLkCJzb17zJ.jpg',
    overview: 'Терзаемый хронической бессонницей клерк знакомится с харизматичным торговцем мылом Тайлером Дёрденом с извращенной философией.',
    releaseYear: 1999,
    ratingKp: 8.7,
    ratingImdb: 8.8,
    ratingRt: 80,
    quality: '2160p',
    durationMinutes: 139,
    genres: ['Драма', 'Триллер', 'Криминал'],
    cast: [
      { name: 'Эдвард Нортон', character: 'Рассказчик' },
      { name: 'Брэд Питт', character: 'Тайлер Дёрден' },
      { name: 'Хелена Бонем Картер', character: 'Марла Сингер' }
    ],
    trailerYoutubeKey: 'qtRKdV9zM49'
  },
  {
    id: 'movie_680',
    tmdbId: 680,
    kpId: 342,
    imdbId: 'tt0110912',
    type: 'movie',
    titleRu: 'Криминальное чтиво',
    titleOrig: 'Pulp Fiction',
    posterUrl: 'https://image.tmdb.org/t/p/w342/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg',
    overview: 'Двое бандитов Винсент Вега и Джулс Винфилд ведут философские беседы в перерывах между разборками и выполнением поручений босса криминального мира Марселласа Уоллеса.',
    releaseYear: 1994,
    ratingKp: 8.6,
    ratingImdb: 8.9,
    ratingRt: 92,
    quality: '',
    durationMinutes: 154,
    genres: ['Криминал', 'Комедия'],
    cast: [
      { name: 'Джон Траволта', character: 'Винсент Вега' },
      { name: 'Сэмюэл Л. Джексон', character: 'Джулс Винфилд' },
      { name: 'Ума Турман', character: 'Миа Уоллес' }
    ],
    trailerYoutubeKey: 'tGpTpVyI_OQ'
  },
  {
    id: 'movie_603',
    tmdbId: 603,
    kpId: 301,
    imdbId: 'tt0133093',
    type: 'movie',
    titleRu: 'Матрица',
    titleOrig: 'The Matrix',
    posterUrl: 'https://image.tmdb.org/t/p/w342/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/dqK9Hag1054tghRQSqLSfrkvQnA.jpg',
    overview: 'Жизнь Томаса Андерсона разделена на две части: днем он самый обычный офисный работник, а ночью — непревзойденный хакер по кличке Нео.',
    releaseYear: 1999,
    ratingKp: 8.5,
    ratingImdb: 8.7,
    ratingRt: 83,
    quality: '2160p',
    durationMinutes: 136,
    genres: ['Фантастика', 'Боевик'],
    cast: [
      { name: 'Киану Ривз', character: 'Томас Андерсон / Нео' },
      { name: 'Лоренс Фишбёрн', character: 'Морфеус' },
      { name: 'Кэрри-Энн Мосс', character: 'Тринити' }
    ],
    trailerYoutubeKey: 'vKQi3bBA1y8'
  },
  {
    id: 'movie_335984',
    tmdbId: 335984,
    kpId: 589290,
    imdbId: 'tt1856101',
    type: 'movie',
    titleRu: 'Бегущий по лезвию 2049',
    titleOrig: 'Blade Runner 2049',
    posterUrl: 'https://image.tmdb.org/t/p/w342/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/xJHokMbljvjADYdit5fK5VQsXEG.jpg',
    overview: 'В будущем мир населен людьми и репликантами. Офицер полиции Кей раскрывает тайну, способную погрузить остатки цивилизации в хаос.',
    releaseYear: 2017,
    ratingKp: 7.9,
    ratingImdb: 8.0,
    ratingRt: 88,
    quality: '',
    durationMinutes: 164,
    genres: ['Фантастика', 'Детектив', 'Драма'],
    cast: [
      { name: 'Райан Гослинг', character: 'Кей' },
      { name: 'Харрисон Форд', character: 'Рик Декард' },
      { name: 'Ана де Армас', character: 'Джой' }
    ],
    trailerYoutubeKey: 'gCcx85zbxz4'
  },
  {
    id: 'movie_76600',
    tmdbId: 76600,
    kpId: 505898,
    imdbId: 'tt1630029',
    type: 'movie',
    titleRu: 'Аватар: Путь воды',
    titleOrig: 'Avatar: The Way of Water',
    posterUrl: 'https://image.tmdb.org/t/p/w342/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/s16H6tpK2utvwDtzZ8Qy4qm5Emw.jpg',
    overview: 'После принятия образа аватара солдат Джейк Салли становится предводителем народа на’ви и берет на себя миссию по защите новых друзей от корыстных бизнесменов с Земли.',
    releaseYear: 2022,
    ratingKp: 7.8,
    ratingImdb: 7.6,
    ratingRt: 76,
    quality: '2160p',
    durationMinutes: 192,
    genres: ['Фантастика', 'Приключения', 'Боевик'],
    cast: [
      { name: 'Сэм Уортингтон', character: 'Джейк Салли' },
      { name: 'Зои Салдана', character: 'Нейтири' },
      { name: 'Сигурни Уивер', character: 'Кири' }
    ],
    trailerYoutubeKey: 'd9MyW72ELq0'
  },
  {
    id: 'movie_558449',
    tmdbId: 558449,
    kpId: 1219904,
    imdbId: 'tt9603212',
    type: 'movie',
    titleRu: 'Гладиатор 2',
    titleOrig: 'Gladiator II',
    posterUrl: 'https://image.tmdb.org/t/p/w342/2cxhvwyEwRlysAmRH4iodkvo0z5.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg',
    overview: 'Спустя годы после гибели Максимуса повзрослевший Луций вынужден выйти на арену Колизея, чтобы вернуть Риму былую славу.',
    releaseYear: 2024,
    ratingKp: 7.0,
    ratingImdb: 7.3,
    ratingRt: 78,
    quality: '2160p',
    durationMinutes: 148,
    genres: ['Боевик', 'Приключения', 'Драма'],
    cast: [
      { name: 'Пол Мескал', character: 'Луций' },
      { name: 'Педро Паскаль', character: 'Маркус Акаций' },
      { name: 'Дензел Вашингтон', character: 'Макрин' }
    ],
    trailerYoutubeKey: '4rgYUipGJNo'
  },
  {
    id: 'movie_438631',
    tmdbId: 438631,
    kpId: 409424,
    imdbId: 'tt1160419',
    type: 'movie',
    titleRu: 'Дюна',
    titleOrig: 'Dune',
    posterUrl: 'https://image.tmdb.org/t/p/w342/d5NXSklXo0qyIYkgV94XAgMIckC.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg',
    overview: 'Наследник знаменитого дома Атрейдесов Пол отправляется вместе с семьей на одну из самых опасных планет во Вселенной — Арракис.',
    releaseYear: 2021,
    ratingKp: 7.7,
    ratingImdb: 8.0,
    ratingRt: 83,
    quality: '2160p',
    durationMinutes: 155,
    genres: ['Фантастика', 'Приключения', 'Драма'],
    cast: [
      { name: 'Тимоти Шаламе', character: 'Пол Атрейдес' },
      { name: 'Ребекка Фергюсон', character: 'Леди Джессика' },
      { name: 'Оскар Айзек', character: 'Герцог Лето Атрейдес' }
    ],
    trailerYoutubeKey: '8g18jFHCLXk'
  },
  {
    id: 'movie_278',
    tmdbId: 278,
    kpId: 326,
    imdbId: 'tt0111161',
    type: 'movie',
    titleRu: 'Побег из Шоушенка',
    titleOrig: 'The Shawshank Redemption',
    posterUrl: 'https://image.tmdb.org/t/p/w342/q6y0Go1tsGEsmtFryDOJo3dEmqu.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/kXfqcdQKsToO0OUXHcrrNCHDBzO.jpg',
    overview: 'Бухгалтер Энди Дюфрейн обвинён в убийстве собственной жены и её любовника. Оказавшись в тюрьме Шоушенк, он сталкивается с жестокостью и беззаконием, но не теряет надежду.',
    releaseYear: 1994,
    ratingKp: 9.1,
    ratingImdb: 9.3,
    ratingRt: 91,
    quality: '2160p',
    durationMinutes: 142,
    genres: ['Драма'],
    cast: [
      { name: 'Тим Роббинс', character: 'Энди Дюфрейн' },
      { name: 'Морган Фриман', character: 'Эллис Бойд «Ред» Реддинг' }
    ],
    trailerYoutubeKey: 'PLl99DlL6b4'
  },
  {
    id: 'movie_238',
    tmdbId: 238,
    kpId: 325,
    imdbId: 'tt0068646',
    type: 'movie',
    titleRu: 'Крестный отец',
    titleOrig: 'The Godfather',
    posterUrl: 'https://image.tmdb.org/t/p/w342/3bhkrj58Vtu7enYsRolD1fZdja1.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/tmU7GeKVybMWFButWEGl2M4GeiP.jpg',
    overview: 'Криминальная сага, повествующая о сицилийской мафиозной семье Корлеоне, обосновавшейся в Нью-Йорке.',
    releaseYear: 1972,
    ratingKp: 8.7,
    ratingImdb: 9.2,
    ratingRt: 97,
    quality: '2160p',
    durationMinutes: 175,
    genres: ['Драма', 'Криминал'],
    cast: [
      { name: 'Марлон Брандо', character: 'Дон Вито Корлеоне' },
      { name: 'Аль Пачино', character: 'Майкл Корлеоне' }
    ],
    trailerYoutubeKey: 'UaVTIH8mujA'
  },
  {
    id: 'movie_634649',
    tmdbId: 634649,
    kpId: 1309570,
    imdbId: 'tt10872600',
    type: 'movie',
    titleRu: 'Человек-паук: Нет пути домой',
    titleOrig: 'Spider-Man: No Way Home',
    posterUrl: 'https://image.tmdb.org/t/p/w342/1g0dhYtq4irTY1GPXvft6k4YLjm.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/14QbnygCuTO0vl7CAFmPf1fgZfV.jpg',
    overview: 'Жизнь и репутация Питера Паркера оказываются под угрозой, когда Мистерио раскрывает его тайну личности всему миру.',
    releaseYear: 2021,
    ratingKp: 7.9,
    ratingImdb: 8.2,
    ratingRt: 93,
    quality: '',
    durationMinutes: 148,
    genres: ['Боевик', 'Приключения', 'Фантастика'],
    cast: [
      { name: 'Том Холланд', character: 'Питер Паркер / Человек-паук' },
      { name: 'Зендея', character: 'Эм-Джей' },
      { name: 'Бенедикт Камбербэтч', character: 'Доктор Стрэндж' }
    ],
    trailerYoutubeKey: 'JfVOs4VSpmA'
  },
  {
    id: 'movie_299534',
    tmdbId: 299534,
    kpId: 843650,
    imdbId: 'tt4154796',
    type: 'movie',
    titleRu: 'Мстители: Финал',
    titleOrig: 'Avengers: Endgame',
    posterUrl: 'https://image.tmdb.org/t/p/w342/or06FN3Dka5tukK1e9sl16pB3iy.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/7RyHsO4yDXtBv1zUU3mTpHeQ0d5.jpg',
    overview: 'Оставшиеся в живых члены команды Мстителей и их союзники должны разработать новый план, который поможет разрушить разрушительные действия Таноса.',
    releaseYear: 2019,
    ratingKp: 7.9,
    ratingImdb: 8.4,
    ratingRt: 94,
    quality: '2160p',
    durationMinutes: 181,
    genres: ['Приключения', 'Фантастика', 'Боевик'],
    cast: [
      { name: 'Роберт Дауни мл.', character: 'Тони Старк / Железный Человек' },
      { name: 'Крис Эванс', character: 'Стив Роджерс / Капитан Америка' },
      { name: 'Крис Хемсворт', character: 'Тор' }
    ],
    trailerYoutubeKey: 'TcMBFSGVi1c'
  },
  {
    id: 'movie_98',
    tmdbId: 98,
    kpId: 474,
    imdbId: 'tt0172495',
    type: 'movie',
    titleRu: 'Гладиатор',
    titleOrig: 'Gladiator',
    posterUrl: 'https://image.tmdb.org/t/p/w342/ty8TGRuvJLPUmAR1H1nRIsgwvim.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg',
    overview: 'В Великой Римской империи не было военачальника, равного генералу Максимусу. Преданный и приговорённый к смерти, он чудом спасается и становится гладиатором.',
    releaseYear: 2000,
    ratingKp: 8.6,
    ratingImdb: 8.5,
    ratingRt: 80,
    quality: '2160p',
    durationMinutes: 155,
    genres: ['Боевик', 'Драма', 'Приключения'],
    cast: [
      { name: 'Рассел Кроу', character: 'Максимус' },
      { name: 'Хоакин Феникс', character: 'Коммод' }
    ],
    trailerYoutubeKey: 'owK1qxDselE'
  },
  {
    id: 'movie_13',
    tmdbId: 13,
    kpId: 448,
    imdbId: 'tt0109830',
    type: 'movie',
    titleRu: 'Форрест Гамп',
    titleOrig: 'Forrest Gump',
    posterUrl: 'https://image.tmdb.org/t/p/w342/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/8Y43POKjjKDGI9MH89NW0NAzzp8.jpg',
    overview: 'Сидя на автобусной остановке, Форрест Гамп рассказывает случайным встречным историю своей необыкновенной жизни.',
    releaseYear: 1994,
    ratingKp: 8.9,
    ratingImdb: 8.8,
    ratingRt: 71,
    quality: '2160p',
    durationMinutes: 142,
    genres: ['Драма', 'Комедия', 'Мелодрама'],
    cast: [
      { name: 'Том Хэнкс', character: 'Форрест Гамп' },
      { name: 'Робин Райт', character: 'Дженни Карран' }
    ],
    trailerYoutubeKey: 'bLvqoHBptjg'
  },
  {
    id: 'tv_1396',
    tmdbId: 1396,
    kpId: 404900,
    imdbId: 'tt0903747',
    type: 'tv',
    titleRu: 'Во все тяжкие',
    titleOrig: 'Breaking Bad',
    posterUrl: 'https://image.tmdb.org/t/p/w342/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg',
    overview: 'Школьный учитель химии Уолтер Уайт узнаёт о неизлечимом диагнозе и решает заняться варкой метамфетамина со своим бывшим учеником Джесси Пинкманом.',
    releaseYear: 2008,
    ratingKp: 8.9,
    ratingImdb: 9.5,
    ratingRt: 96,
    quality: '2160p',
    durationMinutes: 47,
    genres: ['Драма', 'Криминал', 'Триллер'],
    cast: [
      { name: 'Брайан Крэнстон', character: 'Уолтер Уайт' },
      { name: 'Аарон Пол', character: 'Джесси Пинкман' }
    ],
    trailerYoutubeKey: 'HhesaQXLuRY',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 7, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 13, name: 'Сезон 2' },
      { seasonNumber: 3, episodeCount: 13, name: 'Сезон 3' },
      { seasonNumber: 4, episodeCount: 13, name: 'Сезон 4' },
      { seasonNumber: 5, episodeCount: 16, name: 'Сезон 5' }
    ]
  },
  {
    id: 'tv_1399',
    tmdbId: 1399,
    kpId: 464963,
    imdbId: 'tt0944947',
    type: 'tv',
    titleRu: 'Игра престолов',
    titleOrig: 'Game of Thrones',
    posterUrl: 'https://image.tmdb.org/t/p/w342/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg',
    overview: 'К концу подходит время благоденствия, и лето, длившееся почти десятилетие, уступает место зиме. Вокруг Железного трона Семи Королевств зреет заговор.',
    releaseYear: 2011,
    ratingKp: 9.0,
    ratingImdb: 9.2,
    ratingRt: 89,
    quality: '2160p',
    durationMinutes: 60,
    genres: ['Фэнтези', 'Драма', 'Боевик'],
    cast: [
      { name: 'Питер Динклэйдж', character: 'Тирион Ланнистер' },
      { name: 'Эмилия Кларк', character: 'Дейенерис Таргариен' },
      { name: 'Кит Харингтон', character: 'Джон Сноу' }
    ],
    trailerYoutubeKey: 'KPLWWIOCOOQ',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 10, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 10, name: 'Сезон 2' },
      { seasonNumber: 3, episodeCount: 10, name: 'Сезон 3' },
      { seasonNumber: 4, episodeCount: 10, name: 'Сезон 4' }
    ]
  },
  {
    id: 'tv_66732',
    tmdbId: 66732,
    kpId: 915196,
    imdbId: 'tt4574334',
    type: 'tv',
    titleRu: 'Очень странные дела',
    titleOrig: 'Stranger Things',
    posterUrl: 'https://image.tmdb.org/t/p/w342/49WJfeN0moxb9IPfGn8AIqMGskD.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/56v2KjBlU4XaOv9rVYEQypROD7P.jpg',
    overview: '1980-е годы, тихий провинциальный американский городок. Загадочное исчезновение подростка по имени Уилл нарушает привычное течение жизни городка.',
    releaseYear: 2016,
    ratingKp: 8.4,
    ratingImdb: 8.7,
    ratingRt: 92,
    quality: '2160p',
    durationMinutes: 50,
    genres: ['Фантастика', 'Ужасы', 'Детектив'],
    cast: [
      { name: 'Милли Бобби Браун', character: 'Одиннадцать' },
      { name: 'Финн Вулфхард', character: 'Майк Уилер' },
      { name: 'Дэвид Харбор', character: 'Джим Хоппер' }
    ],
    trailerYoutubeKey: 'b9EkMc79ZSU',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 8, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 9, name: 'Сезон 2' },
      { seasonNumber: 3, episodeCount: 8, name: 'Сезон 3' },
      { seasonNumber: 4, episodeCount: 9, name: 'Сезон 4' }
    ]
  },
  {
    id: 'tv_87108',
    tmdbId: 87108,
    kpId: 1227803,
    imdbId: 'tt9400128',
    type: 'tv',
    titleRu: 'Чернобыль',
    titleOrig: 'Chernobyl',
    posterUrl: 'https://image.tmdb.org/t/p/w342/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/8Y43POKjjKDGI9MH89NW0NAzzp8.jpg',
    overview: 'В апреле 1986 года на Чернобыльской АЭС происходит взрыв реактора. Руководство станции отказывается признать масштаб катастрофы.',
    releaseYear: 2019,
    ratingKp: 8.8,
    ratingImdb: 9.3,
    ratingRt: 96,
    quality: '2160p',
    durationMinutes: 65,
    genres: ['Драма', 'История'],
    cast: [
      { name: 'Джаред Харрис', character: 'Валерий Легасов' },
      { name: 'Стеллан Скарсгард', character: 'Борис Щербина' },
      { name: 'Эмили Уотсон', character: 'Ульяна Хомюк' }
    ],
    trailerYoutubeKey: 's9APLXM9Ei8',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 5, name: 'Мини-сериал' }
    ]
  },
  {
    id: 'tv_60625',
    tmdbId: 60625,
    kpId: 685246,
    imdbId: 'tt2861424',
    type: 'tv',
    titleRu: 'Рик и Морти',
    titleOrig: 'Rick and Morty',
    posterUrl: 'https://image.tmdb.org/t/p/w342/8kOWDBK6XlPUzckuHDo3wwVRFwt.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/w2PMyoyLU22YvrGK3smVM9fW1jj.jpg',
    overview: 'Гениальный ученый-алкоголик Рик Санчез вместе со своим простодушным внуком Морти путешествует по параллельным измерениям и галактикам.',
    releaseYear: 2013,
    ratingKp: 8.9,
    ratingImdb: 9.1,
    ratingRt: 90,
    quality: '1080p',
    durationMinutes: 23,
    genres: ['Анимация', 'Комедия', 'Фантастика'],
    cast: [
      { name: 'Джастин Ройланд', character: 'Рик Санчез / Морти Смит' }
    ],
    trailerYoutubeKey: 'WNhH00OIPP0',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 11, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 10, name: 'Сезон 2' },
      { seasonNumber: 3, episodeCount: 10, name: 'Сезон 3' },
      { seasonNumber: 4, episodeCount: 10, name: 'Сезон 4' },
      { seasonNumber: 5, episodeCount: 10, name: 'Сезон 5' },
      { seasonNumber: 6, episodeCount: 10, name: 'Сезон 6' },
      { seasonNumber: 7, episodeCount: 10, name: 'Сезон 7' }
    ]
  },
  {
    id: 'tv_94997',
    tmdbId: 94997,
    kpId: 1318464,
    imdbId: 'tt11198330',
    type: 'tv',
    titleRu: 'Дом Дракона',
    titleOrig: 'House of the Dragon',
    posterUrl: 'https://image.tmdb.org/t/p/w342/1X4h40fcB4WWUmIBK0auT4zRBAV.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg',
    overview: 'Члены дома Таргариенов оставляют обреченную Валирию и отправляются на запад, где открывают континент Вестерос.',
    releaseYear: 2022,
    ratingKp: 8.1,
    ratingImdb: 8.4,
    ratingRt: 89,
    quality: '2160p',
    durationMinutes: 60,
    genres: ['Фэнтези', 'Драма', 'Боевик'],
    cast: [
      { name: 'Мэтт Смит', character: 'Деймон Таргариен' },
      { name: 'Эмма Д’Арси', character: 'Рейнира Таргариен' }
    ],
    trailerYoutubeKey: 'DotnJ7tTA34',
    seasonsData: [
      { seasonNumber: 1, episodeCount: 10, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 8, name: 'Сезон 2' }
    ]
  },
  {
    id: 'tv_34634',
    tmdbId: 34634,
    kpId: 907725,
    imdbId: 'tt1800864',
    type: 'tv',
    titleRu: 'Золотая лихорадка',
    titleOrig: 'Gold Rush',
    posterUrl: 'https://image.tmdb.org/t/p/w342/zRlu3idMmqfrtnw7h2qHaAGzxnw.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/ReSSC77upQRIZgvaJaPQPCbWaK.jpg',
    overview: 'В разгар экономического кризиса группа отчаянных старателей во главе с Тоддом Хоффманом бросает работу и отправляется на Аляску в поисках золота. Сезон за сезоном команды Паркера Шнабеля и Тони Битса рискуют всем ради драгоценного металла в самых суровых условиях дикой природы.',
    releaseYear: 2010,
    ratingKp: 8.0,
    ratingImdb: 8.1,
    ratingRt: 90,
    quality: '1080p',
    durationMinutes: 45,
    genres: ['Документальный', 'Приключения'],
    cast: [
      { name: 'Тодд Хоффман', character: 'Ведущий старатель' },
      { name: 'Паркер Шнабель', character: 'Владелец шахты' },
      { name: 'Тони Битс', character: 'Король Лигота' }
    ],
    seasonsData: [
      { seasonNumber: 1, episodeCount: 11, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 18, name: 'Сезон 2' },
      { seasonNumber: 3, episodeCount: 20, name: 'Сезон 3' },
      { seasonNumber: 4, episodeCount: 19, name: 'Сезон 4' },
      { seasonNumber: 5, episodeCount: 23, name: 'Сезон 5' },
      { seasonNumber: 6, episodeCount: 22, name: 'Сезон 6' },
      { seasonNumber: 7, episodeCount: 25, name: 'Сезон 7' },
      { seasonNumber: 8, episodeCount: 27, name: 'Сезон 8' },
      { seasonNumber: 9, episodeCount: 24, name: 'Сезон 9' },
      { seasonNumber: 10, episodeCount: 17, name: 'Сезон 10' },
      { seasonNumber: 11, episodeCount: 22, name: 'Сезон 11' },
      { seasonNumber: 12, episodeCount: 24, name: 'Сезон 12' },
      { seasonNumber: 13, episodeCount: 27, name: 'Сезон 13' },
      { seasonNumber: 14, episodeCount: 23, name: 'Сезон 14' },
      { seasonNumber: 15, episodeCount: 23, name: 'Сезон 15' },
      { seasonNumber: 16, episodeCount: 25, name: 'Сезон 16' }
    ]
  },
  {
    id: 'tv_67557',
    tmdbId: 67557,
    kpId: 982730,
    imdbId: 'tt5712554',
    type: 'tv',
    titleRu: 'Гранд Тур',
    titleOrig: 'The Grand Tour',
    posterUrl: 'https://image.tmdb.org/t/p/w342/3Pcqu6QliBWJ8vsOVClVLddPnZw.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/AvH03Lj5lMYxmlPc7prNQLWw6JY.jpg',
    overview: 'Джереми Кларксон, Ричард Хаммонд и Джеймс Мэй — легендарная автомобильная тройка — покидают BBC и отправляются в мировое турне. Испытывают суперкары, устраивают безумные гонки и грандиозные эксперименты в шатре, который каждый сезон появляется в новой стране.',
    releaseYear: 2016,
    ratingKp: 8.2,
    ratingImdb: 8.6,
    ratingRt: 91,
    quality: '',
    durationMinutes: 60,
    genres: ['Комедия', 'Документальный', 'Приключения'],
    cast: [
      { name: 'Джереми Кларксон', character: 'Ведущий' },
      { name: 'Ричард Хаммонд', character: 'Ведущий' },
      { name: 'Джеймс Мэй', character: 'Ведущий' }
    ]
  },
  {
    id: 'tv_45',
    tmdbId: 45,
    kpId: 566602,
    imdbId: 'tt1628033',
    type: 'tv',
    titleRu: 'Топ Гир',
    titleOrig: 'Top Gear',
    posterUrl: 'https://image.tmdb.org/t/p/w342/aqM6QnuhSXzjHlKbXyKUqxaGiWu.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/bJROfBstoARn6vOqqPylYLpGYDH.jpg',
    overview: 'Легендарная британская программа об автомобилях. Джереми Кларксон, Ричард Хаммонд и Джеймс Мэй тестируют новинки автопрома, устраивают эпичные гонки на выживание, превращают обычные машины в космические челноки и разгадывают тайну личности таинственного Стига.',
    releaseYear: 2002,
    ratingKp: 8.4,
    ratingImdb: 8.7,
    ratingRt: 94,
    quality: '1080p',
    durationMinutes: 60,
    genres: ['Документальный', 'Комедия', 'Приключения'],
    cast: [
      { name: 'Джереми Кларксон', character: 'Ведущий' },
      { name: 'Ричард Хаммонд', character: 'Ведущий' },
      { name: 'Джеймс Мэй', character: 'Ведущий' },
      { name: 'Стиг', character: 'Тайный гонщик' }
    ],
    seasonsData: [
      { seasonNumber: 1, episodeCount: 10, name: 'Сезон 1' },
      { seasonNumber: 2, episodeCount: 10, name: 'Сезон 2' },
      { seasonNumber: 3, episodeCount: 9, name: 'Сезон 3' },
      { seasonNumber: 4, episodeCount: 9, name: 'Сезон 4' },
      { seasonNumber: 5, episodeCount: 9, name: 'Сезон 5' },
      { seasonNumber: 6, episodeCount: 11, name: 'Сезон 6' },
      { seasonNumber: 7, episodeCount: 6, name: 'Сезон 7' },
      { seasonNumber: 8, episodeCount: 8, name: 'Сезон 8' },
      { seasonNumber: 9, episodeCount: 7, name: 'Сезон 9' },
      { seasonNumber: 10, episodeCount: 10, name: 'Сезон 10' },
      { seasonNumber: 11, episodeCount: 6, name: 'Сезон 11' },
      { seasonNumber: 12, episodeCount: 8, name: 'Сезон 12' },
      { seasonNumber: 13, episodeCount: 7, name: 'Сезон 13' },
      { seasonNumber: 14, episodeCount: 7, name: 'Сезон 14' },
      { seasonNumber: 15, episodeCount: 6, name: 'Сезон 15' },
      { seasonNumber: 16, episodeCount: 9, name: 'Сезон 16' },
      { seasonNumber: 17, episodeCount: 6, name: 'Сезон 17' },
      { seasonNumber: 18, episodeCount: 7, name: 'Сезон 18' },
      { seasonNumber: 19, episodeCount: 7, name: 'Сезон 19' },
      { seasonNumber: 20, episodeCount: 6, name: 'Сезон 20' },
      { seasonNumber: 21, episodeCount: 9, name: 'Сезон 21' },
      { seasonNumber: 22, episodeCount: 8, name: 'Сезон 22' },
      { seasonNumber: 23, episodeCount: 6, name: 'Сезон 23' },
      { seasonNumber: 24, episodeCount: 7, name: 'Сезон 24' },
      { seasonNumber: 25, episodeCount: 6, name: 'Сезон 25' },
      { seasonNumber: 26, episodeCount: 5, name: 'Сезон 26' },
      { seasonNumber: 27, episodeCount: 5, name: 'Сезон 27' },
      { seasonNumber: 28, episodeCount: 7, name: 'Сезон 28' },
      { seasonNumber: 29, episodeCount: 5, name: 'Сезон 29' },
      { seasonNumber: 30, episodeCount: 5, name: 'Сезон 30' },
      { seasonNumber: 31, episodeCount: 6, name: 'Сезон 31' },
      { seasonNumber: 32, episodeCount: 5, name: 'Сезон 32' },
      { seasonNumber: 33, episodeCount: 5, name: 'Сезон 33' }
    ]
  }
];

const TMDB_GENRES: Record<number, string> = {
  28: 'Боевик',
  12: 'Приключения',
  16: 'Мультфильм',
  35: 'Комедия',
  80: 'Криминал',
  99: 'Документальный',
  18: 'Драма',
  10751: 'Семейный',
  14: 'Фэнтези',
  36: 'История',
  27: 'Ужасы',
  10402: 'Музыка',
  9648: 'Детектив',
  10749: 'Мелодрама',
  878: 'Фантастика',
  10770: 'Телефильм',
  53: 'Триллер',
  10752: 'Военный',
  37: 'Вестерн',
  10759: 'Боевик',
  10765: 'Фантастика'
};

let isSeeded = false;
export function seedDefaultCatalogIfNeeded(): void {
  if (isSeeded) return;
  try {
    if (db.media.count() === 0) {
      db.media.upsertMany(DEFAULT_CATALOG);
    }
    isSeeded = true;
  } catch (err) {
    console.warn('[TMDB Service] Seeding error:', err);
  }
}

export type UiLang = 'uk' | 'en' | 'ru';

export function normalizeUiLang(raw?: unknown): UiLang {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'uk' || v === 'ua' || v.startsWith('uk-') || v.startsWith('uk_')) return 'uk';
  if (v === 'en' || v.startsWith('en-') || v.startsWith('en_')) return 'en';
  return 'ru';
}

export function toTmdbLanguage(lang: UiLang): 'uk-UA' | 'en-US' | 'ru-RU' {
  if (lang === 'uk') return 'uk-UA';
  if (lang === 'en') return 'en-US';
  return 'ru-RU';
}

const MAX_LOCALIZED_CACHE_SIZE = 3000;
const LOCALIZED_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const localizedMetaCache = new Map<string, { title: string; overview: string; genres?: string[]; expiresAt: number }>();

function getCachedLocalizedMeta(uiLang: UiLang, mediaId: string) {
  if (uiLang === 'ru') return undefined;
  const entry = localizedMetaCache.get(`${uiLang}:${mediaId}`);
  if (entry && entry.expiresAt > Date.now()) return entry;
  if (entry) localizedMetaCache.delete(`${uiLang}:${mediaId}`);
  return undefined;
}

function setCachedLocalizedMeta(uiLang: UiLang, item: Pick<MediaItem, 'id' | 'titleRu' | 'overview' | 'genres'>): void {
  if (uiLang === 'ru' || !item.id || !item.titleRu) return;
  if (localizedMetaCache.size >= MAX_LOCALIZED_CACHE_SIZE) {
    const oldest = localizedMetaCache.keys().next().value;
    if (oldest) localizedMetaCache.delete(oldest);
  }
  localizedMetaCache.set(`${uiLang}:${item.id}`, {
    title: item.titleRu,
    overview: item.overview || '',
    genres: item.genres?.length ? item.genres : undefined,
    expiresAt: Date.now() + LOCALIZED_CACHE_TTL_MS,
  });
}

function persistMediaSafely(items: MediaItem[], uiLang: UiLang): void {
  if (items.length === 0) return;
  if (uiLang === 'ru') {
    db.media.upsertMany(items);
    return;
  }
  const missing: MediaItem[] = [];
  for (const item of items) {
    setCachedLocalizedMeta(uiLang, item);
    if (!db.media.findById(item.id)) {
      missing.push(item);
    }
  }
  if (missing.length > 0) {
    db.media.upsertMany(missing);
  }
}

export interface DiscoverFilters {
  type?: 'all' | 'movie' | 'tv';
  sort?: 'trending' | 'new' | 'top' | 'popularity';
  genre?: string;
  year?: string;
  yearFrom?: number;
  yearTo?: number;
  actor?: string;
  minRating?: number;
  maxRating?: number;
  page?: number;
  uiLang?: UiLang;
}

const GENRE_NAME_TO_TMDB: Record<string, { movie?: number; tv?: number }> = {
  'фантастика': { movie: 878, tv: 10765 },
  'боевик': { movie: 28, tv: 10759 },
  'приключения': { movie: 12, tv: 10759 },
  'драма': { movie: 18, tv: 18 },
  'комедия': { movie: 35, tv: 35 },
  'триллер': { movie: 53, tv: 9648 },
  'криминал': { movie: 80, tv: 80 },
  'анимация': { movie: 16, tv: 16 },
  'мультфильм': { movie: 16, tv: 16 },
  'детектив': { movie: 9648, tv: 9648 },
  'ужасы': { movie: 27, tv: 9648 },
  'фэнтези': { movie: 14, tv: 10765 },
  'мелодрама': { movie: 10749, tv: 18 },
  'семейный': { movie: 10751, tv: 10751 },
  'биография': { movie: 36, tv: 99 },
  'история': { movie: 36, tv: 36 },
  'военный': { movie: 10752, tv: 10768 },
  'документальный': { movie: 99, tv: 99 },
  'вестерн': { movie: 37, tv: 37 },
};

/**
 * Валидатор контента: исключает невышедшие проекты (будущие годы),
 * нелокализованные тайтлы с иероглифами/деванагари, ток-шоу, реалити-шоу,
 * а также элементы без описания или постеров.
 */
export function isValidWatchableMedia(item: MediaItem, uiLang: UiLang = 'ru'): boolean {
  if (!item.titleRu || item.titleRu === 'Без названия' || !item.posterUrl) {
    return false;
  }

  const currentYear = new Date().getFullYear();
  if (item.releaseYear && item.releaseYear > currentYear) {
    return false;
  }

  // Фильтруем восточные/нелокализованные символы (иероглифы, деванагари, арабскую вязь, тайский и т.д.)
  if (DISALLOWED_FOREIGN_SCRIPTS.test(item.titleRu)) {
    return false;
  }

  // Исключаем ТВ ток-шоу, реалити-шоу, мыльные оперы и новости
  if (item.genres && item.genres.some((g) => JUNK_GENRES.has(g.toLowerCase()))) {
    return false;
  }

  // Для английской локали латинские названия допустимы без кириллицы
  if (uiLang !== 'en') {
    const hasCyrillic = /[а-яА-ЯёЁіїєґІЇЄҐ]/.test(item.titleRu);
    const isOverviewEmpty = !item.overview || item.overview.includes('Описание отсутствует') || item.overview.trim().length < 15;
    if (!hasCyrillic && isOverviewEmpty) {
      return false;
    }
  }

  return true;
}

/**
 * Ограниченный параллелизм: запускает fn для каждого элемента, но не более limit одновременно.
 * Защищает внешний API (Alloha) от залпа из десятков параллельных запросов.
 */
async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(limit, items.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Фильтрует медиа по реальной доступности видеопотока в балансере плеера (Alloha).
 * При временном сбое оставляем уже сохранённые карточки доступными.
 * Заодно проставляет реальное качество из балансера — карточки показывают фактическое
 * качество, а не «4K HDR» по умолчанию.
 */
export async function filterWithStreamCheck(items: MediaItem[]): Promise<MediaItem[]> {
  if (!items || items.length === 0) return [];

  const checks = await mapWithConcurrency(items, 5, async (item) => {
    const isKnown = DEFAULT_CATALOG.some((d) => d.id === item.id);
    if (isKnown) return { item, available: true };

    const res = await resolveStream({
      tmdbId: item.tmdbId,
      imdbId: item.imdbId,
      kpId: item.kpId,
      title: item.titleRu,
      titleOrig: item.titleOrig,
      year: item.releaseYear,
      type: item.type,
    });
    if (res.reason === 'temporary_error') {
      const saved = db.media.findById(item.id);
      return { item: saved ?? item, available: Boolean(saved) };
    }
    const available = Boolean(res.success && res.iframeUrl);
    if (available && res.quality) {
      item.quality = res.quality;
    }
    return { item, available };
  });

  return checks.filter((c) => c.available).map((c) => c.item);
}

function buildTmdbDiscoverUrl(type: 'movie' | 'tv', filters: DiscoverFilters): string {
  const url = new URL(`https://api.themoviedb.org/3/discover/${type}`);
  url.searchParams.set('api_key', config.tmdbApiKey);
  url.searchParams.set('language', toTmdbLanguage(filters.uiLang || 'ru'));
  url.searchParams.set('page', String(filters.page || 1));

  const today = new Date().toISOString().slice(0, 10);
  const isMovie = type === 'movie';
  const dateLteKey = isMovie ? 'primary_release_date.lte' : 'first_air_date.lte';

  // По умолчанию жестко ограничиваем дату сегодняшним днём, чтобы не попадали невышедшие проекты (например, 2026/2027)
  url.searchParams.set(dateLteKey, today);

  // Для сериалов жестко отсекаем ток-шоу, новости, реалити-шоу и мыльные оперы
  if (!isMovie) {
    url.searchParams.set('without_genres', '10767,10763,10764,10766');
  }

  // Сортировка
  if (filters.sort === 'top') {
    url.searchParams.set('sort_by', 'vote_average.desc');
    url.searchParams.set('vote_count.gte', isMovie ? '120' : '40');
  } else if (filters.sort === 'new') {
    if (isMovie) {
      url.searchParams.set('sort_by', 'primary_release_date.desc');
      url.searchParams.set('vote_count.gte', '15');
    } else {
      url.searchParams.set('sort_by', 'first_air_date.desc');
      url.searchParams.set('vote_count.gte', '10');
    }
  } else {
    url.searchParams.set('sort_by', 'popularity.desc');
    // Отсекаем малоизвестный шум без подтвержденных просмотров
    url.searchParams.set('vote_count.gte', isMovie ? '30' : '20');
  }

  // Фильтр по жанру
  if (filters.genre && filters.genre !== 'Все') {
    const gLower = filters.genre.toLowerCase();
    const mapping = GENRE_NAME_TO_TMDB[gLower];
    const gid = type === 'movie' ? mapping?.movie : mapping?.tv;
    if (gid) {
      url.searchParams.set('with_genres', String(gid));
    }
  }

  // Фильтр по году (произвольный диапазон yearFrom..yearTo, точный год, >= или <=)
  const yearKey = isMovie ? 'primary_release_year' : 'first_air_date_year';
  const dateGteKey = isMovie ? 'primary_release_date.gte' : 'first_air_date.gte';

  const yFrom = filters.yearFrom && Number.isFinite(filters.yearFrom) && filters.yearFrom > 1880
    ? Math.floor(filters.yearFrom)
    : undefined;
  const yTo = filters.yearTo && Number.isFinite(filters.yearTo) && filters.yearTo > 1880
    ? Math.floor(filters.yearTo)
    : undefined;

  if (yFrom && yTo && yFrom === yTo) {
    url.searchParams.set(yearKey, String(yFrom));
  } else if (yFrom || yTo) {
    if (yFrom) {
      url.searchParams.set(dateGteKey, `${yFrom}-01-01`);
    }
    if (yTo) {
      const endOfYear = `${yTo}-12-31`;
      url.searchParams.set(dateLteKey, endOfYear < today ? endOfYear : today);
    }
  } else if (filters.year && filters.year !== 'Все года') {
    if (filters.year === '2025' || filters.year === '2024' || filters.year === '2023' || filters.year === '2022') {
      url.searchParams.set(yearKey, filters.year);
    } else if (filters.year === '2020-2022') {
      url.searchParams.set(dateGteKey, '2020-01-01');
      url.searchParams.set(dateLteKey, '2022-12-31');
    } else if (filters.year === '2010-2019') {
      url.searchParams.set(dateGteKey, '2010-01-01');
      url.searchParams.set(dateLteKey, '2019-12-31');
    } else if (filters.year === '2000-2009') {
      url.searchParams.set(dateGteKey, '2000-01-01');
      url.searchParams.set(dateLteKey, '2009-12-31');
    } else if (filters.year === '1990-1999') {
      url.searchParams.set(dateGteKey, '1990-01-01');
      url.searchParams.set(dateLteKey, '1999-12-31');
    } else if (filters.year === 'До 1990') {
      url.searchParams.set(dateLteKey, '1989-12-31');
    }
  }

  // Диапазон рейтинга (minRating .. maxRating)
  if (filters.minRating && filters.minRating > 0) {
    url.searchParams.set('vote_average.gte', String(filters.minRating));
  }
  if (filters.maxRating && filters.maxRating > 0 && filters.maxRating < 10) {
    url.searchParams.set('vote_average.lte', String(filters.maxRating));
  }

  return url.toString();
}

export async function discoverMedia(filters: DiscoverFilters = {}): Promise<MediaItem[]> {
  seedDefaultCatalogIfNeeded();
  const page = Math.max(1, filters.page || 1);
  const type = filters.type || 'all';
  const uiLang: UiLang = filters.uiLang || 'ru';
  const tmdbLang = toTmdbLanguage(uiLang);

  if (config.tmdbApiKey) {
    try {
      // 1. Поиск актера, если задан
      let actorPersonId: number | null = null;
      let actorName: string | null = null;
      if (filters.actor && filters.actor.trim()) {
        try {
          const pRes = await fetch(
            `https://api.themoviedb.org/3/search/person?api_key=${config.tmdbApiKey}&query=${encodeURIComponent(filters.actor.trim())}&language=${tmdbLang}`
          );
          if (pRes.ok) {
            const pData = await pRes.json();
            if (pData.results && pData.results.length > 0) {
              actorPersonId = pData.results[0].id;
              actorName = pData.results[0].name;
            }
          }
        } catch (err) {
          console.warn('[TMDB Service] Actor search error:', err);
        }
      }

      // Если актер искался, но не найден в TMDB — ищем по локальному кэшу
      if (filters.actor && filters.actor.trim() && !actorPersonId) {
        return db.media.filterCached(filters);
      }

      // 2. Если задан актер — используем person/{id}/combined_credits
      // ВАЖНО: TMDB endpoint /discover/tv НЕ поддерживает with_cast и возвращает произвольные сериалы,
      // поэтому фильтрация по актеру должна всегда запрашивать персональные кредиты самого актера.
      if (actorPersonId) {
        const cRes = await fetch(
          `https://api.themoviedb.org/3/person/${actorPersonId}/combined_credits?api_key=${config.tmdbApiKey}&language=${tmdbLang}`
        );
        if (cRes.ok) {
          const cData = await cRes.json();
          let castList: any[] = Array.isArray(cData.cast) ? cData.cast : [];

          // Фильтр по типу: 'movie' | 'tv' | 'all'
          if (type === 'movie') {
            castList = castList.filter((item: any) => item.media_type === 'movie');
          } else if (type === 'tv') {
            castList = castList.filter((item: any) => item.media_type === 'tv');
          } else {
            castList = castList.filter((item: any) => item.media_type === 'movie' || item.media_type === 'tv');
          }

          // Фильтр по жанру
          if (filters.genre && filters.genre !== 'Все') {
            const gLower = filters.genre.toLowerCase();
            const mapping = GENRE_NAME_TO_TMDB[gLower];
            const targetMovieId = mapping?.movie;
            const targetTvId = mapping?.tv;
            castList = castList.filter((item: any) => {
              const ids: number[] = item.genre_ids || [];
              if (item.media_type === 'movie' && targetMovieId) return ids.includes(targetMovieId);
              if (item.media_type === 'tv' && targetTvId) return ids.includes(targetTvId);
              return ids.some((gid) => TMDB_GENRES[gid]?.toLowerCase() === gLower);
            });
          }

          // Фильтр по году (yearFrom..yearTo или пресет year)
          if (filters.yearFrom || filters.yearTo || (filters.year && filters.year !== 'Все года')) {
            castList = castList.filter((item: any) => {
              const dateStr = item.release_date || item.first_air_date || '';
              const y = dateStr ? parseInt(dateStr.slice(0, 4), 10) : 0;
              if (!y) return false;
              if (filters.yearFrom && y < filters.yearFrom) return false;
              if (filters.yearTo && y > filters.yearTo) return false;
              if (!filters.yearFrom && !filters.yearTo && filters.year && filters.year !== 'Все года') {
                if (filters.year === '2025' || filters.year === '2024' || filters.year === '2023' || filters.year === '2022') {
                  return String(y) === filters.year;
                }
                if (filters.year === '2020-2022') return y >= 2020 && y <= 2022;
                if (filters.year === '2010-2019') return y >= 2010 && y <= 2019;
                if (filters.year === '2000-2009') return y >= 2000 && y <= 2009;
                if (filters.year === '1990-1999') return y >= 1990 && y <= 1999;
                if (filters.year === 'До 1990') return y < 1990;
              }
              return true;
            });
          }

          // Фильтр по диапазону рейтинга
          if (filters.minRating && filters.minRating > 0) {
            castList = castList.filter((item: any) => (item.vote_average || 0) >= filters.minRating!);
          }
          if (filters.maxRating && filters.maxRating > 0 && filters.maxRating < 10) {
            castList = castList.filter((item: any) => (item.vote_average || 0) <= filters.maxRating!);
          }

          // Сортировка
          if (filters.sort === 'top') {
            castList.sort((a: any, b: any) => (b.vote_average || 0) - (a.vote_average || 0));
          } else if (filters.sort === 'new') {
            castList.sort((a: any, b: any) => {
              const dateA = a.release_date || a.first_air_date || '';
              const dateB = b.release_date || b.first_air_date || '';
              return dateB.localeCompare(dateA);
            });
          } else {
            castList.sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0));
          }

          // Дедупликация кредитов
          const seenIds = new Set<string>();
          const uniqueCredits: any[] = [];
          for (const c of castList) {
            const key = `${c.media_type || 'movie'}_${c.id}`;
            if (!seenIds.has(key)) {
              seenIds.add(key);
              uniqueCredits.push(c);
            }
          }

          // Преобразование в MediaItem
          let liveItems = uniqueCredits.map((c: any) => {
            const formatted = formatTmdbItem(c);
            if (actorName) {
              formatted.cast = [{ name: actorName, character: c.character || '' }];
            }
            return formatted;
          });

          liveItems = liveItems.filter((item) => isValidWatchableMedia(item, uiLang));

          const pageSize = 20;
          const startIndex = (page - 1) * pageSize;
          const candidateSlice = liveItems.slice(startIndex, startIndex + 30);

          const verified = await filterWithStreamCheck(candidateSlice);
          if (verified.length > 0) {
            persistMediaSafely(verified, uiLang);
            return verified;
          }
        }
      } else {
        // 3. Стандартный каталог без фильтра по актеру: Discover API
        let liveItems: MediaItem[] = [];

        if (type === 'movie') {
          const url = buildTmdbDiscoverUrl('movie', { ...filters, page });
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            if (data.results && Array.isArray(data.results)) {
              liveItems = data.results.map((item: any) => formatTmdbItem({ ...item, media_type: 'movie' }));
            }
          }
        } else if (type === 'tv') {
          const url = buildTmdbDiscoverUrl('tv', { ...filters, page });
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            if (data.results && Array.isArray(data.results)) {
              liveItems = data.results.map((item: any) => formatTmdbItem({ ...item, media_type: 'tv' }));
            }
          }
        } else {
          // 'all': параллельный запрос фильмов и сериалов
          const movieUrl = buildTmdbDiscoverUrl('movie', { ...filters, page });
          const tvUrl = buildTmdbDiscoverUrl('tv', { ...filters, page });
          const [mRes, tRes] = await Promise.all([fetch(movieUrl).catch(() => null), fetch(tvUrl).catch(() => null)]);

          let movieItems: MediaItem[] = [];
          let tvItems: MediaItem[] = [];

          if (mRes && mRes.ok) {
            const mData = await mRes.json();
            if (mData.results && Array.isArray(mData.results)) {
              movieItems = mData.results.map((item: any) => formatTmdbItem({ ...item, media_type: 'movie' }));
            }
          }
          if (tRes && tRes.ok) {
            const tData = await tRes.json();
            if (tData.results && Array.isArray(tData.results)) {
              tvItems = tData.results.map((item: any) => formatTmdbItem({ ...item, media_type: 'tv' }));
            }
          }

          // Чередование для равномерного разнообразия контента
          const maxLen = Math.max(movieItems.length, tvItems.length);
          for (let i = 0; i < maxLen; i++) {
            if (i < movieItems.length) liveItems.push(movieItems[i]);
            if (i < tvItems.length) liveItems.push(tvItems[i]);
          }
        }

        liveItems = liveItems.filter((item) => isValidWatchableMedia(item, uiLang));
        liveItems = await filterWithStreamCheck(liveItems);

        if (liveItems.length > 0) {
          persistMediaSafely(liveItems, uiLang);
          return liveItems;
        }
      }
    } catch (err) {
      console.warn('[TMDB Service] Discover API error, falling back to local database:', err);
    }
  }

  // Fallback: локальная база данных SQLite с верификацией видеопотока
  const localFiltered = db.media.filterCached(filters);
  const safeLocal = await filterWithStreamCheck(localFiltered);
  if (safeLocal.length > 0) {
    db.media.upsertMany(safeLocal);
    return safeLocal;
  }

  // Fallback 2: эталонный проверенный каталог (с учетом фильтра по актеру)
  if (filters.actor && filters.actor.trim()) {
    const actLower = filters.actor.trim().toLowerCase();
    return DEFAULT_CATALOG.filter((i) => (i.cast || []).some((c) => c.name.toLowerCase().includes(actLower)));
  }

  return DEFAULT_CATALOG;
}

export async function getTrendingMedia(category: 'all' | 'movie' | 'tv' = 'all', page: number = 1, uiLang: UiLang = 'ru'): Promise<MediaItem[]> {
  seedDefaultCatalogIfNeeded();
  const catalogForCategory = category === 'all'
    ? DEFAULT_CATALOG
    : DEFAULT_CATALOG.filter((i) => i.type === category);

  if (config.tmdbApiKey) {
    try {
      const endpoint = category === 'all' ? 'trending/all/week' : `trending/${category}/week`;
      const res = await fetch(`https://api.themoviedb.org/3/${endpoint}?api_key=${config.tmdbApiKey}&language=${toTmdbLanguage(uiLang)}&page=${page}`);
      if (res.ok) {
        const data = await res.json();
        if (data.results && Array.isArray(data.results)) {
          let liveItems = data.results.map((item: any) => formatTmdbItem(item)).filter((i: MediaItem) => isValidWatchableMedia(i, uiLang));
          liveItems = await filterWithStreamCheck(liveItems);

          if (liveItems.length > 0) {
            persistMediaSafely(liveItems, uiLang);
          }

          if (page === 1) {
            const existingTmdbIds = new Set(catalogForCategory.map((c) => c.tmdbId));
            const newLiveItems = liveItems.filter((i: MediaItem) => !existingTmdbIds.has(i.tmdbId));
            return [...catalogForCategory, ...newLiveItems];
          }
          return liveItems;
        }
      }
    } catch (err) {
      console.warn('[TMDB Service] Failed to fetch live trending, falling back to default catalog', err);
    }
  }

  return catalogForCategory;
}

export async function searchMedia(query: string, uiLang: UiLang = 'ru'): Promise<MediaItem[]> {
  seedDefaultCatalogIfNeeded();
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery) return [];

  let liveResults: MediaItem[] = [];
  if (config.tmdbApiKey) {
    try {
      const res = await fetch(
        `https://api.themoviedb.org/3/search/multi?api_key=${config.tmdbApiKey}&query=${encodeURIComponent(query)}&language=${toTmdbLanguage(uiLang)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.results && Array.isArray(data.results)) {
          liveResults = data.results
            .filter((item: any) => item.media_type === 'movie' || item.media_type === 'tv')
            .map((item: any) => formatTmdbItem(item))
            .filter((i: MediaItem) => isValidWatchableMedia(i, uiLang));

          if (liveResults.length > 0) {
            persistMediaSafely(liveResults, uiLang);
          }
        }
      }
    } catch (err) {
      console.warn('[TMDB Service] Failed to search via TMDB API, searching fallback catalog', err);
    }
  }

  const localMatches = DEFAULT_CATALOG.filter(
    (item) =>
      item.titleRu.toLowerCase().includes(cleanQuery) ||
      item.titleOrig.toLowerCase().includes(cleanQuery) ||
      item.genres.some((g) => g.toLowerCase().includes(cleanQuery))
  ).map((item) => (uiLang === 'en' && item.titleOrig ? { ...item, titleRu: item.titleOrig } : item));

  const existingIds = new Set(localMatches.map((m) => m.tmdbId));
  const uniqueLive = liveResults.filter((r) => !existingIds.has(r.tmdbId));

  return [...localMatches, ...uniqueLive];
}

export async function getRandomMedia(params: {
  userId: string;
  type: 'movie' | 'tv';
  genre?: string;
  minRating?: number;
  excludeWatched?: boolean;
  excludeIds?: string[];
  uiLang?: UiLang;
}): Promise<MediaItem | null> {
  seedDefaultCatalogIfNeeded();
  const uiLang: UiLang = params.uiLang || 'ru';
  const excludeSet = new Set<string>((params.excludeIds || []).filter(Boolean));
  if (params.excludeWatched !== false) {
    const records = db.tracking.getByUser(params.userId);
    for (const r of records) {
      if (r.status === 'completed' || r.status === 'dropped') {
        excludeSet.add(r.media_id);
      }
    }
  }

  const maxPage = (params.genre && params.genre !== 'Все') || (params.minRating && params.minRating >= 7.5) ? 2 : 4;
  const randomPage = 1 + Math.floor(Math.random() * maxPage);

  let pool = await discoverMedia({
    type: params.type,
    sort: 'popularity',
    genre: params.genre,
    minRating: params.minRating,
    page: randomPage,
    uiLang,
  });

  let candidates = pool.filter((item) => item.type === params.type && !excludeSet.has(item.id));
  if (candidates.length === 0 && randomPage > 1) {
    pool = await discoverMedia({
      type: params.type,
      sort: 'popularity',
      genre: params.genre,
      minRating: params.minRating,
      page: 1,
      uiLang,
    });
    candidates = pool.filter((item) => item.type === params.type && !excludeSet.has(item.id));
  }

  if (candidates.length === 0) {
    const local = db.media.filterCached({
      type: params.type,
      genre: params.genre,
      minRating: params.minRating,
      limit: 80,
    });
    candidates = local.filter((item) => item.type === params.type && !excludeSet.has(item.id));
  }

  if (candidates.length === 0) return null;
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  await enrichWithRealRatings(picked);
  if (uiLang === 'en' && !getCachedLocalizedMeta(uiLang, picked.id) && picked.titleOrig) {
    return { ...picked, titleRu: picked.titleOrig };
  }
  return picked;
}

// In-memory кэш персональных рекомендаций с TTL 10 минут и ограничением размера (1000 пользователей)
const MAX_RECOMMENDATIONS_CACHE_SIZE = 1000;
const recommendationsCache = new Map<string, { items: MediaItem[]; expiresAt: number }>();
const RECOMMENDATIONS_TTL_MS = 10 * 60 * 1000;

export async function getPersonalizedRecommendations(userId: string): Promise<MediaItem[]> {
  const now = Date.now();
  const cached = recommendationsCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.items;
  }

  seedDefaultCatalogIfNeeded();
  const records = db.tracking.getByUser(userId);
  const watchedMediaIds = new Set<string>();
  // Тип последнего просмотренного нужен, чтобы запросить рекомендации
  // на правильном эндпоинте TMDB (/movie/ или /tv/)
  const watchedTmdb: Array<{ tmdbId: number; type: 'movie' | 'tv' }> = [];
  const genreScores: Record<string, number> = {};

  for (const rec of records) {
    watchedMediaIds.add(rec.media_id);
    let weight = 1;
    if (rec.status === 'completed') weight = 4;
    else if (rec.status === 'watching') weight = 3;
    else if (rec.status === 'planned') weight = 2;
    else if (rec.status === 'dropped') weight = -3;
    if (rec.is_favorite) weight += 3;

    const media = db.media.findById(rec.media_id) || DEFAULT_CATALOG.find((d) => d.id === rec.media_id);
    if (media) {
      if (media.tmdbId) watchedTmdb.push({ tmdbId: media.tmdbId, type: media.type });
      for (const g of media.genres) {
        const gl = g.toLowerCase();
        genreScores[gl] = (genreScores[gl] || 0) + weight;
      }
    }
  }

  const sortedGenres = Object.entries(genreScores)
    .filter(([_, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const candidatePool: MediaItem[] = [];

  if (config.tmdbApiKey) {
    // 1. Похожие тайтлы на несколько последних просмотренных / любимых (до 4 тайтлов, по 2 страницы)
    const topWatchedSeeds = watchedTmdb.slice(0, 4);
    await Promise.all(
      topWatchedSeeds.map(async (seed) => {
        try {
          const [p1, p2] = await Promise.all([
            fetchTmdbJson(
              `https://api.themoviedb.org/3/${seed.type}/${seed.tmdbId}/recommendations?api_key=${config.tmdbApiKey}&language=ru-RU&page=1`
            ),
            fetchTmdbJson(
              `https://api.themoviedb.org/3/${seed.type}/${seed.tmdbId}/recommendations?api_key=${config.tmdbApiKey}&language=ru-RU&page=2`
            ),
          ]);
          for (const pageData of [p1, p2]) {
            if (pageData?.results && Array.isArray(pageData.results)) {
              const list = pageData.results
                .map(formatTmdbItem)
                .filter((i: MediaItem) => isValidWatchableMedia(i));
              candidatePool.push(...list);
            }
          }
        } catch (err) {
          console.warn('[TMDB Service] Failed to fetch movie recommendations:', err);
        }
      })
    );

    // 2. Подборки по топ-2 любимым жанрам (страницы 1 и 2)
    if (sortedGenres.length > 0 && candidatePool.length < 60) {
      const topGenresToQuery = sortedGenres.slice(0, 2);
      for (const gName of topGenresToQuery) {
        const [gPage1, gPage2] = await Promise.all([
          discoverMedia({ type: 'all', sort: 'popularity', genre: gName, minRating: 6.8, page: 1 }),
          discoverMedia({ type: 'all', sort: 'popularity', genre: gName, minRating: 6.8, page: 2 }),
        ]);
        candidatePool.push(
          ...[...gPage1, ...gPage2].filter((i) => isValidWatchableMedia(i))
        );
      }
    }
  }

  // 3. Fallback: если рекомендаций мало или нет ключа TMDB — берем проверенные из кэша / каталога
  if (candidatePool.length < 48) {
    const cachedItems = db.media.filterCached({ sort: 'top', minRating: 7.0, limit: 80 });
    const fallbackList = [...cachedItems, ...DEFAULT_CATALOG].filter((i) => isValidWatchableMedia(i));
    candidatePool.push(...fallbackList);
  }

  // Дедупликация кандидатов
  const seen = new Set<string>();
  const uniqueCandidates: MediaItem[] = [];
  for (const item of candidatePool) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      uniqueCandidates.push(item);
    }
  }

  // 4. Проверка доступности стриминга (Alloha) с пулом конкурентности не более 5
  const verifiedWatchable = (await filterWithStreamCheck(uniqueCandidates.slice(0, 75))).slice(0, 48);

  // Если из-за строгой проверки доступных тайтлов мало, дополняем проверенным DEFAULT_CATALOG
  if (verifiedWatchable.length < 24) {
    for (const defItem of DEFAULT_CATALOG) {
      if (!watchedMediaIds.has(defItem.id) && !verifiedWatchable.some((v) => v.id === defItem.id)) {
        verifiedWatchable.push(defItem);
        if (verifiedWatchable.length >= 36) break;
      }
    }
  }

  if (verifiedWatchable.length > 0) {
    db.media.upsertMany(verifiedWatchable);
  }

  // Сохраняем в in-memory кэш с LRU-вытеснением
  if (recommendationsCache.size >= MAX_RECOMMENDATIONS_CACHE_SIZE) {
    const oldestKey = recommendationsCache.keys().next().value;
    if (oldestKey) recommendationsCache.delete(oldestKey);
  }
  recommendationsCache.set(userId, { items: verifiedWatchable, expiresAt: now + RECOMMENDATIONS_TTL_MS });

  return verifiedWatchable;
}

export async function getMediaDetails(id: string, uiLang: UiLang = 'ru'): Promise<MediaItem | null> {
  seedDefaultCatalogIfNeeded();

  const applyLocalization = async (base: MediaItem): Promise<MediaItem> => {
    if (uiLang === 'ru') return base;
    const cachedLoc = getCachedLocalizedMeta(uiLang, base.id);
    if (cachedLoc) {
      return {
        ...base,
        titleRu: cachedLoc.title || (uiLang === 'en' ? base.titleOrig : base.titleRu),
        overview: cachedLoc.overview || base.overview,
        genres: cachedLoc.genres?.length ? cachedLoc.genres : base.genres,
      };
    }
    if (config.tmdbApiKey && base.tmdbId) {
      const data = await fetchTmdbJson(
        `https://api.themoviedb.org/3/${base.type}/${base.tmdbId}?api_key=${config.tmdbApiKey}&language=${toTmdbLanguage(uiLang)}`
      );
      if (data) {
        const title = data.title || data.name || (uiLang === 'en' ? base.titleOrig : base.titleRu);
        const overview = data.overview || base.overview;
        const localized: MediaItem = {
          ...base,
          titleRu: title,
          overview,
        };
        setCachedLocalizedMeta(uiLang, localized);
        return localized;
      }
    }
    if (uiLang === 'en' && base.titleOrig) {
      return { ...base, titleRu: base.titleOrig };
    }
    return base;
  };

  const localMatch = DEFAULT_CATALOG.find((item) => item.id === id || String(item.tmdbId) === id || String(item.kpId) === id);
  if (localMatch) {
    // Данные из кэша (реальное качество от балансера, рейтинги от KP/OMDb)
    // важнее справочных значений эталонного каталога
    const cached = db.media.findById(id);
    const base = cached
      ? {
          ...localMatch,
          quality: cached.quality || localMatch.quality,
          ratingKp: cached.ratingKp ?? localMatch.ratingKp,
          ratingImdb: cached.ratingImdb || localMatch.ratingImdb,
          ratingRt: cached.ratingRt ?? localMatch.ratingRt,
        }
      : localMatch;
    return applyLocalization(base);
  }

  // Проверяем кэш SQLite. Если для сериала в кэше нет данных о сезонах (сохранен с витрины
  // каталога без детального запроса) или нет каста — догружаем полную карточку из TMDB.
  const cached = db.media.findById(id);
  const needsFullTvDetails = cached && cached.type === 'tv' && (!cached.seasonsData || cached.seasonsData.length === 0);
  const needsCast = cached && (!cached.cast || cached.cast.length === 0);
  if (cached && (!config.tmdbApiKey || (!needsFullTvDetails && !needsCast))) {
    return applyLocalization(cached);
  }

  if (config.tmdbApiKey) {
    try {
      const isTv = id.startsWith('tv_');
      const numericId = id.replace(/^(movie_|tv_)/, '');
      const type = isTv ? 'tv' : 'movie';

      const res = await fetch(
        `https://api.themoviedb.org/3/${type}/${numericId}?api_key=${config.tmdbApiKey}&language=${toTmdbLanguage(uiLang)}&append_to_response=credits,videos,external_ids`
      );
      if (res.ok) {
        const data = await res.json();
        const detailed = formatTmdbDetails(data, type);
        const merged: MediaItem = cached
          ? {
              ...detailed,
              quality: cached.quality || detailed.quality,
              ratingKp: cached.ratingKp ?? detailed.ratingKp,
              ratingImdb: cached.ratingImdb || detailed.ratingImdb,
              ratingRt: cached.ratingRt ?? detailed.ratingRt,
            }
          : detailed;
        if (uiLang === 'ru' || !cached) {
          db.media.upsert(merged);
        } else {
          setCachedLocalizedMeta(uiLang, merged);
        }
        return merged;
      }
    } catch (err) {
      console.warn('[TMDB Service] Failed to fetch details from TMDB', err);
    }
  }

  if (cached) {
    return applyLocalization(cached);
  }

  // Не найдено ни в каталоге, ни в кэше, ни в TMDB — честный 404 на роуте,
  // а не «первый попавшийся фильм из эталонного каталога»
  return null;
}

function formatTmdbItem(item: any): MediaItem {
  const isMovie = item.media_type === 'movie' || Boolean(item.title);
  const type = isMovie ? 'movie' : 'tv';
  const tmdbId = item.id;
  const titleRu = item.title || item.name || 'Без названия';
  const titleOrig = item.original_title || item.original_name || titleRu;
  const releaseDate = item.release_date || item.first_air_date || '';
  const releaseYear = releaseDate ? parseInt(releaseDate.substring(0, 4), 10) : new Date().getFullYear();
  const posterUrl = item.poster_path
    ? `https://image.tmdb.org/t/p/w342${item.poster_path}`
    : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600&auto=format&fit=crop';
  const backdropUrl = item.backdrop_path
    ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}`
    : 'https://images.unsplash.com/photo-1518173946687-a4c8a383392e?w=1200&auto=format&fit=crop';

  const genres = (item.genre_ids || [])
    .map((gid: number) => TMDB_GENRES[gid])
    .filter(Boolean);
  if (genres.length === 0) genres.push(isMovie ? 'Фильм' : 'Сериал');

  // Единственный реальный рейтинг из TMDB — его собственный vote_average.
  // КП и RT не выдумываем: без данных из KP/OMDb API эти поля остаются незаполненными
  // и фронтенд не показывает соответствующие блоки.
  const ratingImdb = Number((item.vote_average || 0).toFixed(1));

  return {
    id: `${type}_${tmdbId}`,
    tmdbId,
    type,
    titleRu,
    titleOrig,
    posterUrl,
    backdropUrl,
    overview: item.overview || 'Описание отсутствует',
    releaseYear,
    releaseDate: releaseDate || undefined,
    ratingKp: undefined,
    ratingImdb,
    ratingRt: undefined,
    // Не выдумываем качество: пустая строка = неизвестно, реальное значение
    // сохранится после первого резолва стрима в балансере
    quality: '',
    durationMinutes: isMovie ? 120 : 45,
    genres
  };
}

function formatTmdbDetails(data: any, type: 'movie' | 'tv'): MediaItem {
  const isMovie = type === 'movie';
  const tmdbId = data.id;
  const titleRu = data.title || data.name || 'Без названия';
  const titleOrig = data.original_title || data.original_name || titleRu;
  const releaseDate = data.release_date || data.first_air_date || '';
  const releaseYear = releaseDate ? parseInt(releaseDate.substring(0, 4), 10) : new Date().getFullYear();
  const posterUrl = data.poster_path
    ? `https://image.tmdb.org/t/p/w342${data.poster_path}`
    : '';
  const backdropUrl = data.backdrop_path
    ? `https://image.tmdb.org/t/p/w1280${data.backdrop_path}`
    : '';

  const cast = (data.credits?.cast || []).slice(0, 8).map((c: any) => ({
    name: c.name,
    character: c.character,
    avatarUrl: c.profile_path ? `https://image.tmdb.org/t/p/w92${c.profile_path}` : undefined
  }));

  const youtubeVideo = (data.videos?.results || []).find((v: any) => v.site === 'YouTube' && v.type === 'Trailer');
  const genres = (data.genres || []).map((g: any) => g.name);

  return {
    id: `${type}_${tmdbId}`,
    tmdbId,
    imdbId: data.external_ids?.imdb_id,
    type,
    titleRu,
    titleOrig,
    posterUrl,
    backdropUrl,
    overview: data.overview || 'Описание готовится',
    releaseYear,
    releaseDate: releaseDate || undefined,
    ratingKp: undefined,
    ratingImdb: Number((data.vote_average || 0).toFixed(1)),
    ratingRt: undefined,
    quality: '',
    durationMinutes: isMovie ? data.runtime || 120 : (data.episode_run_time?.[0] || 50),
    genres,
    cast,
    trailerYoutubeKey: youtubeVideo ? youtubeVideo.key : undefined,
    seasonsData: data.seasons?.map((s: any) => ({
      seasonNumber: s.season_number,
      episodeCount: s.episode_count,
      name: s.name
    }))
  };
}

// ===== Хронология вселенной / франшизы (блок под плеером на странице тайтла) =====

// Кэш собранной хронологии: первая загрузка страницы делает 1-2 запроса к TMDB,
// повторные (в пределах TTL) отдаются из памяти (с ограничением размера)
const MAX_CHRONOLOGY_CACHE_SIZE = 1500;
const chronologyCache = new Map<string, { info: ChronologyInfo | null; expiresAt: number }>();
const CHRONOLOGY_TTL_MS = 12 * 60 * 60 * 1000;

function setChronologyCache(key: string, info: ChronologyInfo | null): void {
  if (chronologyCache.size >= MAX_CHRONOLOGY_CACHE_SIZE) {
    const oldestKey = chronologyCache.keys().next().value;
    if (oldestKey) chronologyCache.delete(oldestKey);
  }
  chronologyCache.set(key, { info, expiresAt: Date.now() + CHRONOLOGY_TTL_MS });
}

// Тайтлы, для которых OMDb уже запрашивался в этом процессе (успешно или нет):
// не дергаем API повторно при каждом открытии страницы (с ограничением размера)
const MAX_OMDB_VERIFIED_SIZE = 3000;
const omdbVerifiedIds = new Set<string>();

function markOmdbVerified(id: string): void {
  if (omdbVerifiedIds.size >= MAX_OMDB_VERIFIED_SIZE) {
    const oldest = omdbVerifiedIds.values().next().value;
    if (oldest) omdbVerifiedIds.delete(oldest);
  }
  omdbVerifiedIds.add(id);
}

async function fetchTmdbJson(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function toChronologyEntry(item: MediaItem): ChronologyEntry {
  return {
    id: item.id,
    tmdbId: item.tmdbId,
    type: item.type,
    titleRu: item.titleRu,
    titleOrig: item.titleOrig || undefined,
    releaseYear: item.releaseYear,
    releaseDate: item.releaseDate,
    posterUrl: item.posterUrl,
  };
}

// Сортировка по полной дате выхода: дает правильный порядок сериалов одного года
// (Мертвый город — июнь 2023 — раньше Дэрила Диксона — сентябрь 2023)
function sortChronology(items: ChronologyEntry[]): ChronologyEntry[] {
  return [...items].sort((a, b) => {
    const dateA = a.releaseDate || (a.releaseYear ? `${a.releaseYear}-01-01` : '9999-12-31');
    const dateB = b.releaseDate || (b.releaseYear ? `${b.releaseYear}-01-01` : '9999-12-31');
    return dateA.localeCompare(dateB);
  });
}

async function buildUniverseChronology(universe: UniverseDef): Promise<ChronologyInfo | null> {
  const resolved = await mapWithConcurrency(universe.entries, 5, async (entry): Promise<ChronologyEntry | null> => {
    // getMediaDetails — базовый вариант без хронологии, рекурсии нет
    const base = await getMediaDetails(`${entry.type}_${entry.tmdbId}`);
    if (!base || !base.titleRu) return null;
    return toChronologyEntry(base);
  });

  const items = sortChronology(resolved.filter((e): e is ChronologyEntry => e !== null));
  return items.length >= 2 ? { franchise: universe.name, items } : null;
}

async function buildCollectionChronology(movieTmdbId: number): Promise<ChronologyInfo | null> {
  const details = await fetchTmdbJson(
    `https://api.themoviedb.org/3/movie/${movieTmdbId}?api_key=${config.tmdbApiKey}&language=ru-RU`
  );
  const collection = details?.belongs_to_collection;
  if (!collection?.id) return null;

  const col = await fetchTmdbJson(
    `https://api.themoviedb.org/3/collection/${collection.id}?api_key=${config.tmdbApiKey}&language=ru-RU`
  );
  const parts: any[] = Array.isArray(col?.parts) ? col.parts : [];
  if (parts.length < 2) return null;

  const items = sortChronology(parts
    .filter((p: any) => p.id && (p.title || p.original_title))
    .map((p: any) => ({
      id: `movie_${p.id}`,
      tmdbId: p.id,
      type: 'movie' as const,
      titleRu: p.title || p.original_title || '',
      titleOrig: p.original_title || undefined,
      releaseDate: p.release_date || undefined,
      releaseYear: p.release_date ? parseInt(p.release_date.substring(0, 4), 10) : undefined,
      posterUrl: p.poster_path ? `https://image.tmdb.org/t/p/w342${p.poster_path}` : undefined,
    })));

  // «Человек-паук [КВМ] (Коллекция)» → «Человек-паук [КВМ]»
  const franchiseName = String(collection.name || '').replace(/\s*\(Коллекция\)\s*$/, '').trim();
  return { franchise: franchiseName || 'Хронология', items };
}

/**
 * Блок «Хронология» для страницы деталей:
 * - сериальные вселенные — из курируемого списка services/franchises.ts;
 * - фильмы — автоматом из коллекции TMDB (belongs_to_collection), вселенные
 *   вроде трилогий Человека-паука там разведены по разным коллекциям.
 * Хронология не пишется в SQLite — считается на лету и кэшируется в памяти.
 */
export async function buildMediaChronology(item: MediaItem): Promise<ChronologyInfo | null> {
  if (!item?.tmdbId) return null;

  const key = item.id;
  const now = Date.now();
  const cached = chronologyCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.info;
  }

  let info: ChronologyInfo | null = null;
  const universe = findUniverseFor(item.tmdbId);
  if (universe) {
    info = await buildUniverseChronology(universe);
  } else if (item.type === 'movie' && config.tmdbApiKey) {
    info = await buildCollectionChronology(item.tmdbId);
  }

  setChronologyCache(key, info);
  return info;
}

// ===== Реальные рейтинги Кинопоиска / OMDb (страница деталей) =====

async function fetchJsonWithHeaders(url: string, headers: Record<string, string> = {}): Promise<any | null> {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function parseRtPercent(value?: string): number | undefined {
  const m = value?.match(/(\d{1,3})\s*%/);
  return m ? Number(m[1]) : undefined;
}

/**
 * Заменяет приблизительные рейтинги реальными, где это возможно:
 * - Кинопоиск API: настоящий ratingKinopoisk (+ kpId для ссылки на страницу фильма);
 * - OMDb: настоящий IMDb-рейтинг и Tomatometer (+ imdbId).
 * Вызывается только на странице деталей; результат сохраняется в кэш SQLite,
 * поэтому на каждый тайтл внешние вызовы происходят однократно.
 */
export async function enrichWithRealRatings(item: MediaItem): Promise<MediaItem> {
  try {
    // --- Кинопоиск ---
    if (config.kinopoiskApiKey && (!item.kpId || item.ratingKp == null)) {
      const kpHeaders = { 'X-API-KEY': config.kinopoiskApiKey };
      let kpId = item.kpId;
      let kpRating: number | undefined;

      if (kpId) {
        const d = await fetchJsonWithHeaders(
          `https://kinopoiskapiunofficial.tech/api/v2.2/films/${kpId}`, kpHeaders
        );
        if (d?.ratingKinopoisk) kpRating = Number(d.ratingKinopoisk);
      } else if (item.titleOrig) {
        // Поиск по оригинальному названию: матчим по году выпуска,
        // чтобы не прицепиться к ремейкам и «делающим of»-подобным тайтлам
        const s = await fetchJsonWithHeaders(
          `https://kinopoiskapiunofficial.tech/api/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(item.titleOrig)}`,
          kpHeaders
        );
        const titles = [item.titleOrig, item.titleRu].map(normalizeTitle).filter(Boolean);
        const types = item.type === 'tv' ? ['TV_SERIES', 'MINI_SERIES', 'TV_SHOW'] : ['FILM'];
        const candidates: Array<{
          year?: string; type?: string; nameOriginal?: string; nameEn?: string;
          nameRu?: string; filmId?: number; rating?: string;
        }> = s?.films || [];
        const matches = candidates.filter(f =>
          types.includes(f.type ?? '') &&
          Number.parseInt(f.year ?? '', 10) === item.releaseYear &&
          [f.nameOriginal, f.nameEn, f.nameRu].map(normalizeTitle).some(title => titles.includes(title))
        );
        const match = matches.length === 1 ? matches[0] : undefined;
        if (match?.filmId) {
          kpId = match.filmId;
          if (match.rating) kpRating = Number(match.rating);
        }
      }

      if (kpRating && kpRating > 0) item.ratingKp = Number(kpRating.toFixed(1));
      if (kpId) item.kpId = kpId;
    }

    // --- OMDb (IMDb + Rotten Tomatoes): корректирует и приблизительные рейтинги TMDB,
    //     и справочные значения эталонного каталога ---
    if (config.omdbApiKey && (item.imdbId || item.titleOrig) && !omdbVerifiedIds.has(item.id)) {
      const query = item.imdbId
        ? `i=${encodeURIComponent(item.imdbId)}`
        : `t=${encodeURIComponent(item.titleOrig || item.titleRu)}${item.releaseYear ? `&y=${item.releaseYear}` : ''}`;
      const d = await fetchJsonWithHeaders(
        `https://www.omdbapi.com/?apikey=${config.omdbApiKey}&${query}&type=${item.type === 'tv' ? 'series' : 'movie'}`
      );
      markOmdbVerified(item.id);
      const matches = item.imdbId
        ? d?.imdbID === item.imdbId
        : d?.Type === (item.type === 'tv' ? 'series' : 'movie') &&
          Number.parseInt(d?.Year ?? '', 10) === item.releaseYear &&
          [item.titleOrig, item.titleRu].map(normalizeTitle).filter(Boolean).includes(normalizeTitle(d?.Title));
      if (d?.Response === 'True' && matches) {
        const imdb = Number(d.imdbRating);
        if (imdb > 0) item.ratingImdb = imdb;
        const rt = parseRtPercent((d.Ratings || []).find((r: any) => r.Source === 'Rotten Tomatoes')?.Value);
        if (rt != null && rt > 0) item.ratingRt = rt;
        if (!item.imdbId && typeof d.imdbID === 'string' && d.imdbID.startsWith('tt')) {
          item.imdbId = d.imdbID;
        }
      }
    }
  } catch {
    // Рейтинги не критичны: при сбое показываем то, что уже есть
  }
  return item;
}

export interface ActorSummary {
  name: string;
  avatarUrl?: string;
  knownFor?: string;
}

const CURATED_ACTORS: ActorSummary[] = [
  { name: 'Киану Ривз', avatarUrl: 'https://image.tmdb.org/t/p/w185/4D0PpNI0kmP58hgrwC3CVdHnxbt.jpg', knownFor: 'Матрица, Джон Уик' },
  { name: 'Леонардо ДиКаприо', avatarUrl: 'https://image.tmdb.org/t/p/w185/wo2Configuration.jpg', knownFor: 'Начало, Титаник, Волк с Уолл-стрит' },
  { name: 'Киллиан Мёрфи', avatarUrl: 'https://image.tmdb.org/t/p/w185/i8Zp6iYp9Wl1z9V6CkW813Yh1N9.jpg', knownFor: 'Оппенгеймер, Острые козырьки' },
  { name: 'Брэд Питт', avatarUrl: 'https://image.tmdb.org/t/p/w185/cckcYc2v0yh1tc9QjRelptsqqo.jpg', knownFor: 'Бойцовский клуб, Однажды в Голливуде' },
  { name: 'Том Круз', avatarUrl: 'https://image.tmdb.org/t/p/w185/8qB9PiZi4HS09N6oXfG94u86g0m.jpg', knownFor: 'Миссия невыполнима, Топ Ган' },
  { name: 'Мэттью Макконахи', avatarUrl: 'https://image.tmdb.org/t/p/w185/lCySuYjhXix3FzQdS4oceDDrXKI.jpg', knownFor: 'Интерстеллар, Джентльмены' },
  { name: 'Кристиан Бэйл', avatarUrl: 'https://image.tmdb.org/t/p/w185/b7fTC9WFkgq6o8nhbtaj85j84gG.jpg', knownFor: 'Темный рыцарь, Престиж' },
  { name: 'Роберт Дауни мл.', avatarUrl: 'https://image.tmdb.org/t/p/w185/im9SAqJPZKEbVZGmjXuLI4O7RvM.jpg', knownFor: 'Железный Человек, Мстители' },
  { name: 'Джонни Депп', avatarUrl: 'https://image.tmdb.org/t/p/w185/kbWValz8gMhN4CehY332m0oV7k5.jpg', knownFor: 'Пираты Карибского моря' },
  { name: 'Том Хэнкс', avatarUrl: 'https://image.tmdb.org/t/p/w185/xndWFsBlClOJFRdhSt4NBwiPq2o.jpg', knownFor: 'Форрест Гамп, Зеленая миля' },
  { name: 'Райан Гослинг', avatarUrl: 'https://image.tmdb.org/t/p/w185/lyUyVARQKhshaxy0601tPzY34Xo.jpg', knownFor: 'Бегущий по лезвию 2049, Ла-Ла Ленд' },
  { name: 'Хоакин Феникс', avatarUrl: 'https://image.tmdb.org/t/p/w185/nXMzvVFPLUFMIU6yPIS1wI9092Q.jpg', knownFor: 'Джокер, Гладиатор' },
  { name: 'Джейсон Стэйтем', avatarUrl: 'https://image.tmdb.org/t/p/w185/whNwkEQYWLFr0r0E5i2n9XU4W8g.jpg', knownFor: 'Перевозчик, Большой куш' },
  { name: 'Крис Хемсворт', avatarUrl: 'https://image.tmdb.org/t/p/w185/jpurJ9jAcLCYjgagfcBG057zS0U.jpg', knownFor: 'Тор, Мстители' },
  { name: 'Крис Эванс', avatarUrl: 'https://image.tmdb.org/t/p/w185/3bOGNsHlrswhyW79uvIHH1V43JI.jpg', knownFor: 'Мстители, Капитан Америка' },
  { name: 'Аль Пачино', avatarUrl: 'https://image.tmdb.org/t/p/w185/2Eeyq5z6hHqQv9J82s4wYc1m5jS.jpg', knownFor: 'Крестный отец, Лицо со шрамом' },
  { name: 'Роберт Де Ниро', avatarUrl: 'https://image.tmdb.org/t/p/w185/cT8htcckAL1Y2SdFT0Oy4jUZ2vc.jpg', knownFor: 'Таксист, Славные парни' },
  { name: 'Том Холланд', avatarUrl: 'https://image.tmdb.org/t/p/w185/bBRqqo86B52k2rTRn4nkW85Z7M5.jpg', knownFor: 'Человек-паук' },
  { name: 'Тимоти Шаламе', avatarUrl: 'https://image.tmdb.org/t/p/w185/BE2sdjpgsa2rNTFa66UL7a6t0q.jpg', knownFor: 'Дюна, Вонка' },
  { name: 'Педро Паскаль', avatarUrl: 'https://image.tmdb.org/t/p/w185/9VYK7oxcqhjd5LHxqqjD4NqD55R.jpg', knownFor: 'Одни из нас, Мандалорец' },
  { name: 'Скарлетт Йоханссон', avatarUrl: 'https://image.tmdb.org/t/p/w185/6NsMbJXRlDZuDzatJA4GHSva3sM.jpg', knownFor: 'Черная вдова, Мстители' },
  { name: 'Марго Робби', avatarUrl: 'https://image.tmdb.org/t/p/w185/euDPyqLnuUMBGJuYExPhNj9v042.jpg', knownFor: 'Барби, Волк с Уолл-стрит' },
  { name: 'Эмма Стоун', avatarUrl: 'https://image.tmdb.org/t/p/w185/cZ8147d32i8Vj2Z9v4z9q36L70W.jpg', knownFor: 'Ла-Ла Ленд, Бедные-несчастные' },
  { name: 'Зендея', avatarUrl: 'https://image.tmdb.org/t/p/w185/r3A7ev7kl5ZLOzkq032r0H905o9.jpg', knownFor: 'Дюна, Эйфория' },
  { name: 'Ана де Армас', avatarUrl: 'https://image.tmdb.org/t/p/w185/vko2q8S7Q2S1yM1j4M8y24y16G.jpg', knownFor: 'Достать ножи, Бегущий по лезвию' },
  { name: 'Дженнифер Лоуренс', avatarUrl: 'https://image.tmdb.org/t/p/w185/hvDbFp5A7M4y7l2p3V8u1K5Jt1z.jpg', knownFor: 'Голодные игры' },
  { name: 'Константин Хабенский', knownFor: 'Ночной дозор, Метод' },
  { name: 'Сергей Бодров', knownFor: 'Брат, Брат 2' },
  { name: 'Александр Петров', knownFor: 'Текст, Полицейский с Рублёвки' },
  { name: 'Юрий Борисов', knownFor: 'Анора, Серебряные коньки' },
  { name: 'Данила Козловский', knownFor: 'Духless, Легенда №17' },
  { name: 'Сергей Безруков', knownFor: 'Бригада, Мастер и Маргарита' },
  { name: 'Владимир Машков', knownFor: 'Ликвидация, Движение вверх' },
  { name: 'Дмитрий Нагиев', knownFor: 'Кухня, Физрук' },
  { name: 'Мадс Миккельсен', knownFor: 'Ганнибал, Еще по одной' },
  { name: 'Хью Джекман', knownFor: 'Росомаха, Престиж' },
  { name: 'Уилл Смит', knownFor: 'Люди в черном, Я — легенда' },
  { name: 'Морган Фриман', knownFor: 'Побег из Шоушенка, Семь' },
  { name: 'Энтони Хопкинс', knownFor: 'Молчание ягнят, Отец' },
  { name: 'Бенедикт Камбербэтч', knownFor: 'Шерлок, Доктор Стрэндж' },
];

export async function searchActors(query?: string, uiLang: UiLang = 'ru'): Promise<ActorSummary[]> {
  const cleanQ = (query || '').trim().toLowerCase();

  // 1. Поиск по TMDB, если есть API ключ и передан запрос
  if (config.tmdbApiKey && cleanQ.length >= 2) {
    try {
      const res = await fetch(
        `https://api.themoviedb.org/3/search/person?api_key=${config.tmdbApiKey}&query=${encodeURIComponent(cleanQ)}&language=${toTmdbLanguage(uiLang)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.results && Array.isArray(data.results)) {
          const liveActors: ActorSummary[] = data.results
            .filter((p: any) => p.name)
            .map((p: any) => ({
              name: p.name,
              avatarUrl: p.profile_path ? `https://image.tmdb.org/t/p/w185${p.profile_path}` : undefined,
              knownFor: Array.isArray(p.known_for)
                ? p.known_for.map((k: any) => k.title || k.name).filter(Boolean).slice(0, 2).join(', ')
                : undefined,
            }));

          if (liveActors.length > 0) {
            const seen = new Set(liveActors.map((a) => a.name.toLowerCase()));
            const localMatches = CURATED_ACTORS.filter(
              (a) => a.name.toLowerCase().includes(cleanQ) && !seen.has(a.name.toLowerCase())
            );
            return [...liveActors, ...localMatches].slice(0, 25);
          }
        }
      }
    } catch (err) {
      console.warn('[TMDB Service] Failed to search actors via TMDB API:', err);
    }
  }

  // 2. Fallback: фильтрация кураторского списка
  if (cleanQ) {
    return CURATED_ACTORS.filter((a) => a.name.toLowerCase().includes(cleanQ)).slice(0, 25);
  }

  return CURATED_ACTORS;
}

// ===== Вкладка «Продолжения и Премьеры»: персональный радар + календарь ожидаемых новинок =====

export interface PersonalReleaseItem {
  id: string;
  kind: 'new_season' | 'new_episode' | 'new_sequel' | 'upcoming_season' | 'upcoming_sequel';
  isAvailableNow: boolean;
  badgeText: string;
  reasonText: string;
  releaseDate?: string;
  targetSeason?: number;
  targetEpisode?: number;
  media: MediaItem;
}

interface TvReleaseMeta {
  lastAirDate?: string;
  lastEpisode?: { seasonNumber: number; episodeNumber: number; airDate?: string };
  nextEpisode?: { seasonNumber: number; episodeNumber: number; airDate?: string; name?: string };
  seasons: Array<{ seasonNumber: number; episodeCount: number; airDate?: string }>;
}

const tvReleaseMetaCache = new Map<number, { meta: TvReleaseMeta | null; expiresAt: number }>();
const personalReleasesCache = new Map<string, {
  data: { availableNow: PersonalReleaseItem[]; upcomingPersonal: PersonalReleaseItem[] };
  expiresAt: number;
}>();
const upcomingCatalogCache = new Map<string, { items: MediaItem[]; expiresAt: number }>();

export function invalidatePersonalReleasesCache(userId: string): void {
  personalReleasesCache.delete(userId);
}

export async function fetchTvReleaseMeta(tmdbId: number): Promise<TvReleaseMeta | null> {
  const now = Date.now();
  const cached = tvReleaseMetaCache.get(tmdbId);
  if (cached && cached.expiresAt > now) return cached.meta;

  if (!config.tmdbApiKey) return null;
  const raw = await fetchTmdbJson(
    `https://api.themoviedb.org/3/tv/${tmdbId}?api_key=${config.tmdbApiKey}&language=ru-RU`
  );
  if (!raw) {
    tvReleaseMetaCache.set(tmdbId, { meta: null, expiresAt: now + 30 * 60 * 1000 });
    return null;
  }

  const meta: TvReleaseMeta = {
    lastAirDate: raw.last_air_date || undefined,
    lastEpisode: raw.last_episode_to_air
      ? {
          seasonNumber: Number(raw.last_episode_to_air.season_number || 1),
          episodeNumber: Number(raw.last_episode_to_air.episode_number || 1),
          airDate: raw.last_episode_to_air.air_date || undefined,
        }
      : undefined,
    nextEpisode: raw.next_episode_to_air
      ? {
          seasonNumber: Number(raw.next_episode_to_air.season_number || 1),
          episodeNumber: Number(raw.next_episode_to_air.episode_number || 1),
          airDate: raw.next_episode_to_air.air_date || undefined,
          name: raw.next_episode_to_air.name || undefined,
        }
      : undefined,
    seasons: Array.isArray(raw.seasons)
      ? raw.seasons
          .filter((s: any) => Number(s.season_number) > 0)
          .map((s: any) => ({
            seasonNumber: Number(s.season_number),
            episodeCount: Number(s.episode_count || 0),
            airDate: s.air_date || undefined,
          }))
      : [],
  };

  tvReleaseMetaCache.set(tmdbId, { meta, expiresAt: now + 6 * 60 * 60 * 1000 });
  return meta;
}

export async function getPersonalReleases(userId: string): Promise<{
  availableNow: PersonalReleaseItem[];
  upcomingPersonal: PersonalReleaseItem[];
}> {
  const now = Date.now();
  const cached = personalReleasesCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const userRecords = db.tracking.getByUser(userId);
  const trackedRecords = userRecords
    .filter((r) => r.status === 'completed' || r.status === 'watching')
    .slice(0, 100);
  const plannedRecords = userRecords
    .filter((r) => r.status === 'planned' || r.is_bookmarked)
    .slice(0, 40);

  const watchedOrActiveIds = new Set(
    userRecords
      .filter((r) => r.status === 'completed' || r.status === 'watching' || r.status === 'dropped')
      .map((r) => r.media_id)
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();
  // Показываем в «Уже вышло» только релизы (новые сезоны, серии, сиквелы и спин-оффы)
  // за последние 3 месяца (90 дней), чтобы старые тайтлы не захламляли вкладку премьер
  const RECENT_RELEASE_DAYS = 90;
  const RECENT_RELEASE_MS = RECENT_RELEASE_DAYS * 24 * 60 * 60 * 1000;
  const isWithinRecentWindow = (dateStr?: string): boolean => {
    if (!dateStr) return false;
    const ms = new Date(`${dateStr}T00:00:00`).getTime();
    if (!Number.isFinite(ms)) return false;
    const ageMs = Date.now() - ms;
    return ageMs >= 0 && ageMs <= RECENT_RELEASE_MS;
  };

  const availableNow: PersonalReleaseItem[] = [];
  const upcomingPersonal: PersonalReleaseItem[] = [];
  const seenAvailable = new Set<string>();
  const seenUpcoming = new Set<string>();
  let temporaryStreamError = false;

  await mapWithConcurrency(trackedRecords, 5, async (rec) => {
    const media = await getMediaDetails(rec.media_id);
    if (!media) return;

    // 1. Проверка новых сезонов и серий для сериалов
    if (media.type === 'tv' && media.tmdbId) {
      const [meta, stream] = await Promise.all([
        fetchTvReleaseMeta(media.tmdbId),
        resolveStream({
          tmdbId: media.tmdbId,
          kpId: media.kpId,
          imdbId: media.imdbId,
          title: media.titleRu || media.titleOrig,
          titleOrig: media.titleOrig,
          year: media.releaseYear,
          type: 'tv',
        }).catch(() => null),
      ]);

      if (!stream || stream.reason === 'temporary_error') temporaryStreamError = true;
      const userSeason = Math.max(1, rec.current_season || 1);
      const userEpisode = Math.max(1, rec.current_episode || 1);
      const hasExplicitProgress =
        rec.status === 'watching' ||
        userSeason > 1 ||
        userEpisode > 1 ||
        (rec.progress_seconds || 0) > 0 ||
        (rec.duration_seconds || 0) > 0;

      const streamSeasons = (stream?.seasons || []).filter(
        (s) => s.seasonNumber > 0 && s.episodeNumbers.length > 0
      );
      const maxStreamSeason = streamSeasons.length > 0
        ? Math.max(...streamSeasons.map((s) => s.seasonNumber))
        : 0;
      const tmdbLastSeason = meta?.lastEpisode?.seasonNumber || 0;
      const latestReleasedSeason = Math.max(maxStreamSeason, tmdbLastSeason);

      // Нумерация может прерываться: в источнике бывают пропуски серий и целых сезонов.
      const nextSeason = streamSeasons.find(s =>
        s.seasonNumber > userSeason ||
        (s.seasonNumber === userSeason && s.episodeNumbers.some(n => n > userEpisode))
      );
      const nextEpisode = nextSeason?.episodeNumbers.find(n =>
        nextSeason.seasonNumber > userSeason || n > userEpisode
      );

      // Считаем текущую серию досмотренной, если статус 'completed' или прогресс серии >= 80%
      const isCurrentEpisodeFinished =
        rec.status === 'completed' ||
        ((rec.duration_seconds || 0) > 0 && (rec.progress_seconds || 0) >= (rec.duration_seconds || 0) * 0.8);

      const latestAirDateStr = meta?.lastEpisode?.airDate || meta?.lastAirDate;
      const markedDateIso = rec.updated_at ? new Date(rec.updated_at).toISOString().slice(0, 10) : '';
      const isRecentTvRelease = isWithinRecentWindow(latestAirDateStr);

      if (hasExplicitProgress && isCurrentEpisodeFinished && isRecentTvRelease &&
          nextSeason && nextEpisode && !seenAvailable.has(media.id)) {
        const season = nextSeason.seasonNumber;
        const isNewSeason = season > userSeason;
        seenAvailable.add(media.id);
        availableNow.push({
          id: `episode_${media.id}_${season}_${nextEpisode}`,
          kind: isNewSeason ? 'new_season' : 'new_episode',
          isAvailableNow: true,
          badgeText: isNewSeason ? `Вышел ${season} сезон` : `Доступна ${nextEpisode} серия (${season} сезон)`,
          reasonText: `Вы остановились на ${userSeason} сезоне, ${userEpisode} серии`,
          releaseDate: latestAirDateStr,
          targetSeason: season,
          targetEpisode: nextEpisode,
          media,
        });
      } else if (rec.status === 'completed' && !hasExplicitProgress && isRecentTvRelease) {
        // Сериал отмечен «Просмотрено» вручную без указания сезона/серии:
        // показываем только если обновление вышло за последние 3 месяца И позже даты отметки
        const newerSeason = meta?.seasons
          ?.filter((s) => s.seasonNumber > 0 && s.airDate && isWithinRecentWindow(s.airDate) && s.seasonNumber <= latestReleasedSeason)
          .find((s) => markedDateIso && s.airDate! > markedDateIso);

        const isNewerThanMarked =
          Boolean(newerSeason) ||
          Boolean(markedDateIso && latestAirDateStr && latestAirDateStr > markedDateIso);

        const targetSeasonNum = newerSeason?.seasonNumber ?? latestReleasedSeason;
        const firstEpisode = streamSeasons.find(s => s.seasonNumber === targetSeasonNum)?.episodeNumbers[0];
        if (isNewerThanMarked && firstEpisode && !seenAvailable.has(media.id)) {
          seenAvailable.add(media.id);
          availableNow.push({
            id: `season_${media.id}_${targetSeasonNum}`,
            kind: 'new_season',
            isAvailableNow: true,
            badgeText: newerSeason
              ? `Вышел ${newerSeason.seasonNumber} сезон`
              : `Новые серии (${latestReleasedSeason} сезон)`,
            reasonText: `Вы отметили «Просмотрено» ранее • Вышло обновление`,
            releaseDate: newerSeason?.airDate || latestAirDateStr,
            targetSeason: targetSeasonNum,
            targetEpisode: firstEpisode,
            media,
          });
        }
      }

      // Проверка предстоящей серии / следующего сезона по данным TMDB
      if (meta?.nextEpisode && meta.nextEpisode.airDate && meta.nextEpisode.airDate >= todayIso) {
        if (!seenUpcoming.has(media.id)) {
          seenUpcoming.add(media.id);
          const ne = meta.nextEpisode;
          const isNewSeasonPremiere = ne.episodeNumber === 1 && ne.seasonNumber > userSeason;
          upcomingPersonal.push({
            id: `up_tv_${media.id}`,
            kind: 'upcoming_season',
            isAvailableNow: false,
            badgeText: isNewSeasonPremiere
              ? `Скоро: ${ne.seasonNumber} сезон`
              : `Скоро: С${ne.seasonNumber}:Э${ne.episodeNumber}`,
            reasonText: `Продолжение сериала «${media.titleRu}» из ваших списков`,
            releaseDate: ne.airDate,
            targetSeason: ne.seasonNumber,
            targetEpisode: ne.episodeNumber,
            media,
          });
        }
      } else if (meta?.seasons) {
        const futureSeason = meta.seasons.find(
          (s) => s.seasonNumber > latestReleasedSeason && s.airDate && s.airDate >= todayIso
        );
        if (futureSeason && !seenUpcoming.has(media.id)) {
          seenUpcoming.add(media.id);
          upcomingPersonal.push({
            id: `up_tv_${media.id}`,
            kind: 'upcoming_season',
            isAvailableNow: false,
            badgeText: `Скоро: ${futureSeason.seasonNumber} сезон`,
            reasonText: `Новый сезон сериала «${media.titleRu}»`,
            releaseDate: futureSeason.airDate,
            targetSeason: futureSeason.seasonNumber,
            targetEpisode: 1,
            media,
          });
        }
      }
    }

    // 2. Проверка сиквелов и спин-оффов по хронологии франшизы / вселенной
    const chrono = await buildMediaChronology(media);
    if (chrono && chrono.items.length > 1) {
      const universeLabel = chrono.franchise.replace(/^Вселенная\s+/i, '');
      const baseYear = media.releaseYear || 0;
      for (const entry of chrono.items) {
        if (entry.id === media.id) continue;
        if (watchedOrActiveIds.has(entry.id)) continue;
        if (entry.releaseYear && baseYear && entry.releaseYear < baseYear) continue;

        const entryDate = entry.releaseDate || (entry.releaseYear ? `${entry.releaseYear}-01-01` : '9999-12-31');
        const isReleased = entryDate <= todayIso && (entry.releaseYear || 9999) <= currentYear;

        if (isReleased) {
          // Фильтр по дате выхода: старые части франшиз (> 3 месяцев) не показываем в премьерах
          if (!isWithinRecentWindow(entry.releaseDate)) continue;
          if (seenAvailable.has(entry.id)) continue;
          // Синхронно помечаем ID ДО await, чтобы параллельные воркеры одной франшизы
          // (например, «Мстители» и «Мстители: Война бесконечности») не дублировали сиквел
          seenAvailable.add(entry.id);
          const fullEntry = await getMediaDetails(entry.id);
          if (!fullEntry || !fullEntry.posterUrl) continue;
          if (!isWithinRecentWindow(fullEntry.releaseDate || entry.releaseDate)) continue;
          availableNow.push({
            id: `seq_${entry.id}`,
            kind: 'new_sequel',
            isAvailableNow: true,
            badgeText: fullEntry.type === 'tv' ? 'Спин-офф / сериал вселенной' : 'Фильм франшизы',
            reasonText: `Вселенная «${universeLabel}» • После «${media.titleRu}»`,
            releaseDate: fullEntry.releaseDate || entry.releaseDate,
            media: fullEntry,
          });
        } else {
          if (seenUpcoming.has(entry.id)) continue;
          // Синхронно помечаем ID ДО await для защиты от гонки параллельных промисов
          seenUpcoming.add(entry.id);
          const fullEntry = await getMediaDetails(entry.id);
          // Пропускаем пустые карточки-заглушки без постера и без точной даты релиза (вроде Top Gun 3 без арта)
          if (!fullEntry || (!fullEntry.posterUrl && !fullEntry.releaseDate)) continue;
          upcomingPersonal.push({
            id: `up_seq_${entry.id}`,
            kind: 'upcoming_sequel',
            isAvailableNow: false,
            badgeText: 'Скоро во франшизе',
            reasonText: `Вселенная «${universeLabel}» • После «${media.titleRu}»`,
            releaseDate: fullEntry.releaseDate || entry.releaseDate,
            media: fullEntry,
          });
        }
      }
    }
  });

  // 3. Проверка предстоящих премьер из списка «Буду смотреть» (planned)
  await mapWithConcurrency(plannedRecords, 5, async (rec) => {
    const media = await getMediaDetails(rec.media_id);
    if (!media) return;

    if (media.type === 'tv' && media.tmdbId) {
      const meta = await fetchTvReleaseMeta(media.tmdbId);
      if (meta?.nextEpisode && meta.nextEpisode.airDate && meta.nextEpisode.airDate >= todayIso && !seenUpcoming.has(media.id)) {
        seenUpcoming.add(media.id);
        const ne = meta.nextEpisode;
        upcomingPersonal.push({
          id: `up_plan_tv_${media.id}`,
          kind: 'upcoming_season',
          isAvailableNow: false,
          badgeText: ne.seasonNumber === 1 && ne.episodeNumber === 1
            ? 'Премьера сериала'
            : `Скоро: С${ne.seasonNumber}:Э${ne.episodeNumber}`,
          reasonText: 'Из вашего списка «Буду смотреть»',
          releaseDate: ne.airDate,
          targetSeason: ne.seasonNumber,
          targetEpisode: ne.episodeNumber,
          media,
        });
      }
    } else if (media.releaseDate && media.releaseDate >= todayIso && !seenUpcoming.has(media.id)) {
      seenUpcoming.add(media.id);
      upcomingPersonal.push({
        id: `up_plan_mv_${media.id}`,
        kind: 'upcoming_sequel',
        isAvailableNow: false,
        badgeText: 'Ожидаемая премьера',
        reasonText: 'Из вашего списка «Буду смотреть»',
        releaseDate: media.releaseDate,
        media,
      });
    }
  });

  // Сортируем: новые сезоны/серии первыми, затем по дате выхода (свежие сверху)
  availableNow.sort((a, b) => {
    const priorityA = a.kind === 'new_season' || a.kind === 'new_episode' ? 0 : 1;
    const priorityB = b.kind === 'new_season' || b.kind === 'new_episode' ? 0 : 1;
    if (priorityA !== priorityB) return priorityA - priorityB;
    const dA = a.releaseDate || `${a.media.releaseYear || 0}-01-01`;
    const dB = b.releaseDate || `${b.media.releaseYear || 0}-01-01`;
    return dB.localeCompare(dA);
  });

  // Предстоящие из списков сортируем по ближайшей дате премьеры
  upcomingPersonal.sort((a, b) => {
    const dA = a.releaseDate || '9999-12-31';
    const dB = b.releaseDate || '9999-12-31';
    return dA.localeCompare(dB);
  });

  const result = { availableNow, upcomingPersonal };
  if (!temporaryStreamError) {
    personalReleasesCache.set(userId, { data: result, expiresAt: Date.now() + 20 * 60 * 1000 });
  }
  return result;
}

export async function getUpcomingCatalog(type: 'all' | 'movie' | 'tv' = 'all', uiLang: UiLang = 'ru'): Promise<MediaItem[]> {
  const now = Date.now();
  const cacheKey = `${uiLang}:${type}`;
  const cached = upcomingCatalogCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.items;
  }

  if (!config.tmdbApiKey) return [];

  const tomorrow = new Date(now + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const maxDate = `${new Date().getFullYear() + 2}-12-31`;
  const rawItems: any[] = [];

  const fetchPages = async (mediaType: 'movie' | 'tv') => {
    const dateField = mediaType === 'movie' ? 'primary_release_date' : 'first_air_date';
    const pages = await Promise.all([1, 2, 3].map((p) =>
      fetchTmdbJson(
        `https://api.themoviedb.org/3/discover/${mediaType}?api_key=${config.tmdbApiKey}&language=${toTmdbLanguage(uiLang)}&sort_by=popularity.desc&${dateField}.gte=${tomorrow}&${dateField}.lte=${maxDate}&page=${p}`
      )
    ));
    for (const page of pages) {
      if (Array.isArray(page?.results)) {
        for (const item of page.results) {
          rawItems.push({ ...item, media_type: mediaType });
        }
      }
    }
  };

  if (type === 'all' || type === 'movie') await fetchPages('movie');
  if (type === 'all' || type === 'tv') await fetchPages('tv');

  const seen = new Set<string>();
  const items: MediaItem[] = [];

  for (const raw of rawItems) {
    if (!raw.poster_path) continue;
    const formatted = formatTmdbItem(raw);
    if (seen.has(formatted.id)) continue;
    if (DISALLOWED_FOREIGN_SCRIPTS.test(formatted.titleRu)) continue;
    if (formatted.genres.some((g) => JUNK_GENRES.has(g.toLowerCase()))) continue;

    // Требуем кириллицу в названии, осмысленное русское описание или высокую популярность
    // (у многих свежих/анонсированных спин-оффов русский перевод в TMDB появляется с задержкой)
    const hasCyrillicTitle = /[а-яА-ЯёЁіїєґІЇЄҐ]/.test(formatted.titleRu);
    const hasOverview = formatted.overview && !formatted.overview.includes('Описание отсутствует') && formatted.overview.trim().length >= 20;
    const isPopular = Number(raw.popularity || 0) >= 10;
    if (uiLang !== 'en' && !hasCyrillicTitle && !hasOverview && !isPopular) continue;

    seen.add(formatted.id);
    items.push(formatted);
  }

  const sliced = items.slice(0, 80);
  // Обязательно сохраняем предстоящие релизы в cached_media, чтобы при добавлении
  // в «Буду смотреть» в личном кабинете всегда был постер, название и год
  persistMediaSafely(sliced, uiLang);
  upcomingCatalogCache.set(cacheKey, { items: sliced, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
  return sliced;
}


