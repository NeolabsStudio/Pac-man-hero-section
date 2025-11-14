import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Position, Ghost } from '../types';
import { Direction, GameState, GhostMode } from '../types';
import { MAZE_LAYOUT, TILE_SIZE, GAME_SPEED, POWER_PELLET_DURATION, INITIAL_PACMAN_POSITION, GHOST_START_POSITIONS } from '../constants';

// --- Helper Components (defined outside main component to prevent re-creation on re-renders) ---

interface PacmanProps {
  position: Position;
  direction: Direction;
  mouthOpen: boolean;
}
const PacmanCharacter: React.FC<PacmanProps> = React.memo(({ position, direction, mouthOpen }) => {
  const rotation = {
    [Direction.RIGHT]: 'rotate-0',
    [Direction.LEFT]: 'rotate-180',
    [Direction.UP]: '-rotate-90',
    [Direction.DOWN]: 'rotate-90',
    [Direction.STOP]: 'rotate-0',
  }[direction];

  const mouthClass = mouthOpen ? 'pacman-mouth-open' : 'pacman-mouth-closed';

  return (
    <>
      <style>{`
        .pacman-mouth-open { clip-path: polygon(0 0, 100% 50%, 0 100%, 25% 50%); }
        .pacman-mouth-closed { clip-path: circle(50% at 50% 50%); }
      `}</style>
      <div
        className={`absolute bg-yellow-400 rounded-full transition-transform duration-100 ${rotation} ${mouthClass}`}
        style={{
          width: TILE_SIZE,
          height: TILE_SIZE,
          left: position.x * TILE_SIZE,
          top: position.y * TILE_SIZE,
          transition: 'all 0.1s linear',
        }}
      />
    </>
  );
});

interface GhostProps {
  ghost: Ghost;
}
const GhostCharacter: React.FC<GhostProps> = React.memo(({ ghost }) => {
  const isFrightened = ghost.mode === GhostMode.FRIGHTENED;
  const bgColor = isFrightened ? 'bg-blue-600' : ghost.color;
  
  return (
    <div
      className={`absolute transition-all duration-100 ease-linear`}
      style={{
        width: TILE_SIZE,
        height: TILE_SIZE,
        left: ghost.position.x * TILE_SIZE,
        top: ghost.position.y * TILE_SIZE,
        transition: 'all 0.15s linear',
      }}
    >
      <div className={`w-full h-full rounded-t-full ${bgColor} relative overflow-hidden`}>
        <div className="absolute bottom-0 w-full h-1/3 flex">
            <div className="flex-1 rounded-b-full bg-transparent shadow-[0_-5px_0_0_black_inset]"></div>
            <div className="flex-1 rounded-b-full bg-transparent shadow-[0_-5px_0_0_black_inset]"></div>
            <div className="flex-1 rounded-b-full bg-transparent shadow-[0_-5px_0_0_black_inset]"></div>
        </div>
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-3/4 flex justify-around">
            <div className={`w-3 h-4 bg-white rounded-full flex items-center justify-center ${isFrightened ? 'bg-pink-200' : ''}`}>
                <div className="w-1.5 h-2 bg-black rounded-full"></div>
            </div>
            <div className={`w-3 h-4 bg-white rounded-full flex items-center justify-center ${isFrightened ? 'bg-pink-200' : ''}`}>
                <div className="w-1.5 h-2 bg-black rounded-full"></div>
            </div>
        </div>
      </div>
    </div>
  );
});

// --- Main Game Component ---

const PacmanGame: React.FC = () => {
    const [board, setBoard] = useState<number[][]>(MAZE_LAYOUT.map(row => [...row]));
    const [pacmanPos, setPacmanPos] = useState<Position>(INITIAL_PACMAN_POSITION);
    const [direction, setDirection] = useState<Direction>(Direction.STOP);
    const [nextDirection, setNextDirection] = useState<Direction>(Direction.STOP);
    const [mouthOpen, setMouthOpen] = useState(true);
    const [score, setScore] = useState(0);
    const [lives, setLives] = useState(3);
    const [gameState, setGameState] = useState<GameState>(GameState.READY);
    const [dotsCount, setDotsCount] = useState(0);
    // Fix: Replaced NodeJS.Timeout with `number` for browser compatibility, as `setInterval` returns a number.
    const gameLoopRef = useRef<number>();
    // Fix: Replaced NodeJS.Timeout with `number` for browser compatibility, as `setTimeout` returns a number.
    const frightenedTimerRef = useRef<number | null>(null);

    const initialGhosts: Ghost[] = [
        { name: 'blinky', position: GHOST_START_POSITIONS.blinky, startPosition: GHOST_START_POSITIONS.blinky, direction: Direction.UP, mode: GhostMode.CHASE, color: 'bg-red-500' },
        { name: 'pinky', position: GHOST_START_POSITIONS.pinky, startPosition: GHOST_START_POSITIONS.pinky, direction: Direction.UP, mode: GhostMode.CHASE, color: 'bg-pink-400' },
        { name: 'inky', position: GHOST_START_POSITIONS.inky, startPosition: GHOST_START_POSITIONS.inky, direction: Direction.UP, mode: GhostMode.CHASE, color: 'bg-cyan-400' },
        { name: 'clyde', position: GHOST_START_POSITIONS.clyde, startPosition: GHOST_START_POSITIONS.clyde, direction: Direction.UP, mode: GhostMode.CHASE, color: 'bg-orange-400' },
    ];
    const [ghosts, setGhosts] = useState<Ghost[]>(initialGhosts);
    
    const isWall = useCallback((pos: Position, forGhost = false) => {
        if (pos.x < 0 || pos.x >= board[0].length || pos.y < 0 || pos.y >= board.length) {
            return true; // out of bounds
        }
        const tile = board[pos.y][pos.x];
        if (forGhost) {
            return tile === 1; // Ghosts can pass through doors (4) and their house (5)
        }
        return tile === 1 || tile === 4 || tile === 5; // Pacman cannot enter ghost house
    }, [board]);

    const resetPositions = useCallback(() => {
        setPacmanPos(INITIAL_PACMAN_POSITION);
        setDirection(Direction.STOP);
        setNextDirection(Direction.STOP);
        setGhosts(initialGhosts);
    }, [initialGhosts]);
    
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (gameState === GameState.READY) {
            setGameState(GameState.PLAYING);
        }

        let newDirection: Direction | null = null;
        switch (e.key) {
            case 'ArrowUp': newDirection = Direction.UP; break;
            case 'ArrowDown': newDirection = Direction.DOWN; break;
            case 'ArrowLeft': newDirection = Direction.LEFT; break;
            case 'ArrowRight': newDirection = Direction.RIGHT; break;
            default: return;
        }
        if (newDirection) {
            e.preventDefault();
            setNextDirection(newDirection);
        }
    }, [gameState]);

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);
    
    useEffect(() => {
        setDotsCount(board.flat().filter(tile => tile === 2 || tile === 3).length);
    }, []);

    const move = useCallback((pos: Position, dir: Direction): Position => {
        switch (dir) {
            case Direction.UP: return { ...pos, y: pos.y - 1 };
            case Direction.DOWN: return { ...pos, y: pos.y + 1 };
            case Direction.LEFT: return { ...pos, x: pos.x - 1 };
            case Direction.RIGHT: return { ...pos, x: pos.x + 1 };
            default: return pos;
        }
    }, []);

    const gameTick = useCallback(() => {
        if (gameState !== GameState.PLAYING) return;

        // --- Pacman Movement ---
        setPacmanPos(prevPos => {
            let currentDir = direction;
            let nextPos = move(prevPos, nextDirection);

            if (!isWall(nextPos)) {
                currentDir = nextDirection;
            } else {
                nextPos = move(prevPos, direction);
                if (isWall(nextPos)) {
                    currentDir = Direction.STOP;
                }
            }

            setDirection(currentDir);
            const finalPos = currentDir === Direction.STOP ? prevPos : move(prevPos, currentDir);
            
            // Handle horizontal wrap-around
            if (finalPos.x < 0) finalPos.x = board[0].length - 1;
            if (finalPos.x >= board[0].length) finalPos.x = 0;

            // --- Eating dots ---
            const tile = board[finalPos.y][finalPos.x];
            if (tile === 2 || tile === 3) {
                const newBoard = board.map(r => [...r]);
                newBoard[finalPos.y][finalPos.x] = 0;
                setBoard(newBoard);
                setScore(s => s + (tile === 2 ? 10 : 50));
                setDotsCount(d => d - 1);

                if(tile === 3) { // Power Pellet
                    if (frightenedTimerRef.current) clearTimeout(frightenedTimerRef.current);
                    setGhosts(gs => gs.map(g => ({ ...g, mode: GhostMode.FRIGHTENED })));
                    frightenedTimerRef.current = window.setTimeout(() => {
                        setGhosts(gs => gs.map(g => ({ ...g, mode: g.mode === GhostMode.EATEN ? g.mode : GhostMode.CHASE })));
                        frightenedTimerRef.current = null;
                    }, POWER_PELLET_DURATION);
                }
            }

            return finalPos;
        });
        setMouthOpen(m => !m);
        
        // --- Ghost Movement ---
        setGhosts(prevGhosts => prevGhosts.map(ghost => {
            if (ghost.mode === GhostMode.EATEN) {
                if (ghost.position.x === ghost.startPosition.x && ghost.position.y === ghost.startPosition.y) {
                    return { ...ghost, mode: GhostMode.CHASE };
                }
                // Pathfind back to start
                const target = ghost.startPosition;
                // Simple pathfinding logic
                const dx = target.x - ghost.position.x;
                const dy = target.y - ghost.position.y;
                let preferredDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? Direction.RIGHT : Direction.LEFT) : (dy > 0 ? Direction.DOWN : Direction.UP);
                
                let newPos = move(ghost.position, preferredDir);
                if (isWall(newPos, true)) {
                    preferredDir = Math.abs(dx) <= Math.abs(dy) ? (dx > 0 ? Direction.RIGHT : Direction.LEFT) : (dy > 0 ? Direction.DOWN : Direction.UP);
                    newPos = move(ghost.position, preferredDir);
                }
                return { ...ghost, position: newPos, direction: preferredDir };
            }


            const opposites: Record<Direction, Direction> = {
                [Direction.UP]: Direction.DOWN,
                [Direction.DOWN]: Direction.UP,
                [Direction.LEFT]: Direction.RIGHT,
                [Direction.RIGHT]: Direction.LEFT,
                [Direction.STOP]: Direction.STOP
            };

            const possibleMoves = [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT].filter(dir => {
                const nextPos = move(ghost.position, dir);
                return !isWall(nextPos, true) && dir !== opposites[ghost.direction];
            });

            if (possibleMoves.length === 0) { // must reverse
                const reverseMove = move(ghost.position, opposites[ghost.direction]);
                if (!isWall(reverseMove, true)) {
                    possibleMoves.push(opposites[ghost.direction]);
                }
            }

            let bestMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
            
            if (ghost.mode === GhostMode.CHASE) {
                let minDistance = Infinity;
                for (const moveDir of possibleMoves) {
                    const nextPos = move(ghost.position, moveDir);
                    const distance = Math.hypot(nextPos.x - pacmanPos.x, nextPos.y - pacmanPos.y);
                    if (distance < minDistance) {
                        minDistance = distance;
                        bestMove = moveDir;
                    }
                }
            }
            
            const newPos = move(ghost.position, bestMove);
            return { ...ghost, position: newPos, direction: bestMove };
        }));

        // --- Collision Detection ---
        setGhosts(prevGhosts => {
            const newGhosts = [...prevGhosts];
            let lifeLost = false;
            for (let i = 0; i < newGhosts.length; i++) {
                const ghost = newGhosts[i];
                if (ghost.position.x === pacmanPos.x && ghost.position.y === pacmanPos.y) {
                    if (ghost.mode === GhostMode.FRIGHTENED) {
                        newGhosts[i] = { ...ghost, mode: GhostMode.EATEN };
                        setScore(s => s + 200);
                    } else if (ghost.mode !== GhostMode.EATEN) {
                       lifeLost = true;
                    }
                }
            }
            if (lifeLost) {
                setLives(l => l - 1);
                setGameState(GameState.PAUSED);
                setTimeout(() => {
                    if (lives - 1 > 0) {
                        resetPositions();
                        setGameState(GameState.PLAYING);
                    } else {
                        setGameState(GameState.GAME_OVER);
                    }
                }, 2000);
            }
            return newGhosts;
        });

    }, [gameState, direction, nextDirection, pacmanPos, isWall, move, board, lives, resetPositions]);
    
    useEffect(() => {
        if (gameState === GameState.PLAYING) {
            gameLoopRef.current = setInterval(gameTick, GAME_SPEED);
        } else {
            if (gameLoopRef.current) clearInterval(gameLoopRef.current);
        }
        return () => {
            if (gameLoopRef.current) clearInterval(gameLoopRef.current);
        };
    }, [gameState, gameTick]);

    useEffect(() => {
      if (dotsCount === 0 && gameState === GameState.PLAYING) {
        setGameState(GameState.WIN);
      }
    }, [dotsCount, gameState]);

    const renderTile = (tile: number, x: number, y: number) => {
        const key = `${y}-${x}`;
        switch (tile) {
            case 1: return <div key={key} className="bg-blue-800" style={{ width: TILE_SIZE, height: TILE_SIZE }}></div>;
            case 2: return <div key={key} className="flex justify-center items-center"><div className="w-2 h-2 bg-yellow-200 rounded-full"></div></div>;
            case 3: return <div key={key} className="flex justify-center items-center animate-pulse"><div className="w-4 h-4 bg-yellow-200 rounded-full"></div></div>;
            default: return <div key={key}></div>;
        }
    };
    
    const GameOverlay = () => {
        if (gameState === GameState.PLAYING) return null;
        let message = '';
        if (gameState === GameState.READY) message = 'PRESS ANY ARROW KEY TO START';
        if (gameState === GameState.GAME_OVER) message = 'GAME OVER';
        if (gameState === GameState.WIN) message = 'YOU WIN!';
        if (gameState === GameState.PAUSED) message = `LIVES: ${lives - 1}`;

        return (
            <div className="absolute inset-0 bg-black bg-opacity-70 flex justify-center items-center z-10">
                <h2 className="text-yellow-400 text-3xl font-bold animate-pulse" style={{ textShadow: '0 0 10px #facc15' }}>
                    {message}
                </h2>
            </div>
        );
    };

    return (
        <div className="w-full h-full bg-black flex flex-col justify-center items-center p-2 rounded-lg border-4 border-blue-600 shadow-2xl shadow-cyan-400/30">
            <div className="w-full flex justify-between items-center px-4 text-white text-xl mb-2">
                <div>SCORE: <span className="text-yellow-400">{score}</span></div>
                <div>LIVES: <span className="text-yellow-400">{'🟡'.repeat(lives)}</span></div>
            </div>
            <div className="relative" style={{ width: MAZE_LAYOUT[0].length * TILE_SIZE, height: MAZE_LAYOUT.length * TILE_SIZE }}>
                <GameOverlay />
                <div className="grid" style={{ gridTemplateColumns: `repeat(${MAZE_LAYOUT[0].length}, ${TILE_SIZE}px)` }}>
                    {board.map((row, y) => row.map((tile, x) => renderTile(tile, x, y)))}
                </div>
                <PacmanCharacter position={pacmanPos} direction={direction} mouthOpen={mouthOpen} />
                {ghosts.map(ghost => <GhostCharacter key={ghost.name} ghost={ghost} />)}
            </div>
        </div>
    );
};

export default PacmanGame;