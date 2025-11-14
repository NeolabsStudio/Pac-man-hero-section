
import React from 'react';
import PacmanGame from './components/PacmanGame';

const App: React.FC = () => {
  return (
    <div className="relative w-full min-h-screen bg-black flex flex-col items-center justify-center font-mono overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full bg-black opacity-30 z-10"></div>
      
      <div className="relative z-20 text-center text-white p-4 md:p-8">
        <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-yellow-400 tracking-wider" style={{ textShadow: '0 0 10px #facc15, 0 0 20px #facc15' }}>
          PLAYABLE HERO SECTION
        </h1>
        <p className="mt-4 text-lg md:text-xl text-cyan-300">
          A Pac-Man game built with React & Tailwind CSS.
        </p>
      </div>

      <div className="w-full max-w-4xl aspect-[19/11] p-4 z-20">
        <PacmanGame />
      </div>

      <div className="relative z-20 text-center text-white p-4 mt-4">
        <p className="text-base md:text-lg">Use Arrow Keys to Move & Start</p>
      </div>
    </div>
  );
};

export default App;
