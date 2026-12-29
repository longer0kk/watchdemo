import React from 'react';

interface FilmFrame {
  title: string;
  code: string;
  img: string;
}

// Стабильный пул лёгких (w342) кадров культового кино: загружается один раз в GPU-слой,
// не зависит от перезагрузок каталога и не вызывает перерисовок во время навигации
const LEFT_FRAMES: FilmFrame[] = [
  { title: 'DUNE PART TWO', code: '24A', img: 'https://image.tmdb.org/t/p/w342/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg' },
  { title: 'OPPENHEIMER', code: '25A', img: 'https://image.tmdb.org/t/p/w342/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg' },
  { title: 'INTERSTELLAR', code: '26A', img: 'https://image.tmdb.org/t/p/w342/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg' },
  { title: 'THE DARK KNIGHT', code: '27A', img: 'https://image.tmdb.org/t/p/w342/qJ2tW6WMUDux911r6m7haRef0WH.jpg' },
  { title: 'INCEPTION', code: '28A', img: 'https://image.tmdb.org/t/p/w342/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg' },
  { title: 'BLADE RUNNER', code: '29A', img: 'https://image.tmdb.org/t/p/w342/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg' },
  { title: 'THE MATRIX', code: '30A', img: 'https://image.tmdb.org/t/p/w342/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg' },
  { title: 'FIGHT CLUB', code: '31A', img: 'https://image.tmdb.org/t/p/w342/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg' },
  { title: 'PULP FICTION', code: '32A', img: 'https://image.tmdb.org/t/p/w342/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg' },
  { title: 'GLADIATOR', code: '33A', img: 'https://image.tmdb.org/t/p/w342/ty8TGRuvJLPUmAR1H1nRIsgwvim.jpg' },
  { title: 'THE BATMAN', code: '34A', img: 'https://image.tmdb.org/t/p/w342/74xTEgt7R36Fpooo50r9T25onhq.jpg' },
  { title: 'MAD MAX FURY', code: '35A', img: 'https://image.tmdb.org/t/p/w342/hA2ple9q4qnwxp3hKVNhroipsir.jpg' },
];

const RIGHT_FRAMES: FilmFrame[] = [
  { title: 'AVENGERS', code: '41B', img: 'https://image.tmdb.org/t/p/w342/or06FN3Dka5tukK1e9sl16pB3iy.jpg' },
  { title: 'SPIDER-VERSE', code: '42B', img: 'https://image.tmdb.org/t/p/w342/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg' },
  { title: 'JOHN WICK 4', code: '43B', img: 'https://image.tmdb.org/t/p/w342/vZloFAK7NmvMGKE7VkF5UHaz0I.jpg' },
  { title: 'GENTLEMEN', code: '44B', img: 'https://image.tmdb.org/t/p/w342/jtrhTYB7xSrJxR1vusu99nvnZ1g.jpg' },
  { title: 'JOKER', code: '45B', img: 'https://image.tmdb.org/t/p/w342/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg' },
  { title: 'WHIPLASH', code: '46B', img: 'https://image.tmdb.org/t/p/w342/7fn624j5lj3xTme2SgiLCeuedmO.jpg' },
  { title: 'SEVEN', code: '47B', img: 'https://image.tmdb.org/t/p/w342/6yoghtyTpznpBik8EngEmJskVUO.jpg' },
  { title: 'SHUTTER ISLAND', code: '48B', img: 'https://image.tmdb.org/t/p/w342/4GDy0PHYX3VRXUtwK5ysFbg3kEx.jpg' },
  { title: 'PRESTIGE', code: '49B', img: 'https://image.tmdb.org/t/p/w342/tRNlZbgNCNOpLpbPEz5L8G8A0JN.jpg' },
  { title: 'GREEN MILE', code: '50B', img: 'https://image.tmdb.org/t/p/w342/velWPhVMQeQKcxggNEU8YmIo52R.jpg' },
  { title: 'LOTR RETURN', code: '51B', img: 'https://image.tmdb.org/t/p/w342/rCzpDGLbOoPwLjy3OAm5NUPOTrC.jpg' },
  { title: 'DUNE PART ONE', code: '52B', img: 'https://image.tmdb.org/t/p/w342/d5NXSklXo0qyIYkgV94XAgMIckC.jpg' },
];

const FilmSegment: React.FC<{ frames: FilmFrame[]; labelLeft: string; labelRight: string }> = ({
  frames,
  labelLeft,
  labelRight,
}) => (
  <div className="cinema-strip-segment">
    {frames.map((frame, idx) => (
      <div key={idx} className="cinema-film-cell">
        <div className="cinema-sprockets">
          <span /><span /><span /><span />
        </div>
        <div className="cinema-frame-body">
          <div className="cinema-frame-edge-top">
            <span>{labelLeft}</span>
            <span>{frame.code}</span>
          </div>
          <div className="cinema-frame-window">
            <img src={frame.img} alt="" decoding="async" />
            <div className="cinema-frame-sheen" />
          </div>
          <div className="cinema-frame-edge-bottom">
            <span>{frame.title}</span>
            <span>{labelRight}</span>
          </div>
        </div>
        <div className="cinema-sprockets">
          <span /><span /><span /><span />
        </div>
      </div>
    ))}
  </div>
);

export const CinemaSideRails: React.FC = React.memo(() => {
  return (
    <div className="cinema-rails-root" aria-hidden="true">
      {/* Левая бесконечная 3D-кинопленка */}
      <div className="cinema-rail cinema-rail-left">
        <div className="cinema-projector-glow" />
        <div className="cinema-reel-bg cinema-reel-bg-left">
          <div className="cinema-reel-wheel">
            <span className="reel-spoke s1" />
            <span className="reel-spoke s2" />
            <span className="reel-spoke s3" />
            <span className="reel-core" />
          </div>
        </div>
        <div className="cinema-strip-3d-wrap cinema-strip-left-tilt">
          {/* Два абсолютно идентичных сегмента подряд дают 100% бесшовный цикл при сдвиге ровно на -50% */}
          <div className="cinema-strip-track cinema-track-up">
            <FilmSegment frames={LEFT_FRAMES} labelLeft="KODAK 5219" labelRight="35MM" />
            <FilmSegment frames={LEFT_FRAMES} labelLeft="KODAK 5219" labelRight="35MM" />
          </div>
        </div>
      </div>

      {/* Правая бесконечная 3D-кинопленка */}
      <div className="cinema-rail cinema-rail-right">
        <div className="cinema-projector-glow" />
        <div className="cinema-reel-bg cinema-reel-bg-right">
          <div className="cinema-reel-wheel">
            <span className="reel-spoke s1" />
            <span className="reel-spoke s2" />
            <span className="reel-spoke s3" />
            <span className="reel-core" />
          </div>
        </div>
        <div className="cinema-strip-3d-wrap cinema-strip-right-tilt">
          <div className="cinema-strip-track cinema-track-down">
            <FilmSegment frames={RIGHT_FRAMES} labelLeft="WATCH DEMO UHD" labelRight="24FPS" />
            <FilmSegment frames={RIGHT_FRAMES} labelLeft="WATCH DEMO UHD" labelRight="24FPS" />
          </div>
        </div>
      </div>
    </div>
  );
});
