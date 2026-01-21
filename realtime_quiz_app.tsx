import React, { useState, useEffect, useRef } from 'react';
import { Trophy, Users, Clock, Play, Plus, Edit, BarChart, QrCode, Copy, Check } from 'lucide-react';

// Simulación de WebSocket para demostración
class QuizWebSocket {
  constructor() {
    this.listeners = {};
    this.rooms = {};
  }

  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  }

  joinRoom(roomId, userId, nickname) {
    if (!this.rooms[roomId]) this.rooms[roomId] = [];
    this.rooms[roomId].push({ userId, nickname, score: 0 });
    this.emit('player-joined', { roomId, players: this.rooms[roomId] });
  }

  submitAnswer(roomId, userId, questionIndex, answer, timeSpent) {
    const room = this.rooms[roomId];
    if (room) {
      this.emit('answer-submitted', { roomId, userId, questionIndex, answer, timeSpent });
    }
  }
}

const ws = new QuizWebSocket();

// Storage simulado
const QuizStorage = {
  quizzes: [],
  results: [],
  
  async saveQuiz(quiz) {
    try {
      const stored = await window.storage.get('quizzes');
      const quizzes = stored ? JSON.parse(stored.value) : [];
      
      if (quiz.id) {
        const index = quizzes.findIndex(q => q.id === quiz.id);
        if (index !== -1) {
          quizzes[index] = quiz;
        } else {
          quizzes.push(quiz);
        }
      } else {
        quiz.id = Date.now().toString();
        quizzes.push(quiz);
      }
      
      await window.storage.set('quizzes', JSON.stringify(quizzes));
      this.quizzes = quizzes;
      return quiz;
    } catch (error) {
      console.error('Error saving quiz:', error);
      quiz.id = quiz.id || Date.now().toString();
      this.quizzes.push(quiz);
      return quiz;
    }
  },
  
  async getQuizzes() {
    try {
      const stored = await window.storage.get('quizzes');
      this.quizzes = stored ? JSON.parse(stored.value) : [];
      return this.quizzes;
    } catch (error) {
      return this.quizzes;
    }
  },
  
  async getQuiz(id) {
    await this.getQuizzes();
    return this.quizzes.find(q => q.id === id);
  },
  
  async saveResult(result) {
    try {
      const stored = await window.storage.get('results');
      const results = stored ? JSON.parse(stored.value) : [];
      results.push(result);
      await window.storage.set('results', JSON.stringify(results));
      this.results = results;
    } catch (error) {
      this.results.push(result);
    }
  },
  
  async getResults(quizId) {
    try {
      const stored = await window.storage.get('results');
      this.results = stored ? JSON.parse(stored.value) : [];
      return this.results.filter(r => r.quizId === quizId);
    } catch (error) {
      return this.results.filter(r => r.quizId === quizId);
    }
  }
};

function App() {
  const [view, setView] = useState('home');
  const [role, setRole] = useState(null);
  const [currentData, setCurrentData] = useState(null);

  const resetApp = () => {
    setView('home');
    setRole(null);
    setCurrentData(null);
  };

  if (!role) {
    return <RoleSelector onSelectRole={(r) => setRole(r)} />;
  }

  if (role === 'admin') {
    return (
      <AdminApp 
        view={view} 
        setView={setView} 
        currentData={currentData}
        setCurrentData={setCurrentData}
        resetApp={resetApp}
      />
    );
  }

  return (
    <PlayerApp 
      currentData={currentData}
      setCurrentData={setCurrentData}
      resetApp={resetApp}
    />
  );
}

function RoleSelector({ onSelectRole }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400 flex items-center justify-center p-4">
      <div className="text-center">
        <h1 className="text-6xl font-black text-white mb-4 animate-bounce">🎮 QuizMaster</h1>
        <p className="text-2xl text-white mb-12">¡Diversión en tiempo real!</p>
        
        <div className="flex flex-col sm:flex-row gap-6">
          <button
            onClick={() => onSelectRole('admin')}
            className="bg-white text-purple-600 px-12 py-8 rounded-3xl text-2xl font-bold hover:scale-110 transition-transform shadow-2xl"
          >
            👨‍💼 Soy Admin
          </button>
          
          <button
            onClick={() => onSelectRole('player')}
            className="bg-white text-pink-600 px-12 py-8 rounded-3xl text-2xl font-bold hover:scale-110 transition-transform shadow-2xl"
          >
            👤 Soy Jugador
          </button>
        </div>
      </div>
    </div>
  );
}

function AdminApp({ view, setView, currentData, setCurrentData, resetApp }) {
  const [quizzes, setQuizzes] = useState([]);

  useEffect(() => {
    loadQuizzes();
  }, []);

  const loadQuizzes = async () => {
    const data = await QuizStorage.getQuizzes();
    setQuizzes(data);
  };

  if (view === 'home') {
    return (
      <AdminDashboard 
        quizzes={quizzes}
        onCreateQuiz={() => setView('create')}
        onEditQuiz={(quiz) => {
          setCurrentData(quiz);
          setView('edit');
        }}
        onViewResults={(quiz) => {
          setCurrentData(quiz);
          setView('results');
        }}
        onStartQuiz={(quiz) => {
          setCurrentData(quiz);
          setView('host');
        }}
        resetApp={resetApp}
      />
    );
  }

  if (view === 'create' || view === 'edit') {
    return (
      <QuizEditor 
        quiz={currentData}
        onSave={async (quiz) => {
          await QuizStorage.saveQuiz(quiz);
          await loadQuizzes();
          setView('home');
          setCurrentData(null);
        }}
        onCancel={() => {
          setView('home');
          setCurrentData(null);
        }}
      />
    );
  }

  if (view === 'results') {
    return (
      <ResultsView 
        quiz={currentData}
        onBack={() => {
          setView('home');
          setCurrentData(null);
        }}
      />
    );
  }

  if (view === 'host') {
    return (
      <HostView 
        quiz={currentData}
        onFinish={async (results) => {
          await QuizStorage.saveResult(results);
          setView('home');
          setCurrentData(null);
        }}
      />
    );
  }

  return null;
}

function AdminDashboard({ quizzes, onCreateQuiz, onEditQuiz, onViewResults, onStartQuiz, resetApp }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-4xl font-black text-white">📊 Panel de Admin</h1>
          <button
            onClick={resetApp}
            className="bg-white/20 text-white px-4 py-2 rounded-lg hover:bg-white/30"
          >
            Cambiar Rol
          </button>
        </div>
        
        <button
          onClick={onCreateQuiz}
          className="w-full bg-white text-purple-600 p-6 rounded-2xl font-bold text-xl mb-6 hover:scale-105 transition-transform shadow-xl flex items-center justify-center gap-3"
        >
          <Plus size={28} />
          Crear Nuevo Quiz
        </button>

        <div className="grid gap-4">
          {quizzes.map(quiz => (
            <div key={quiz.id} className="bg-white rounded-2xl p-6 shadow-xl">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-2xl font-bold text-gray-800">{quiz.title}</h3>
                  <p className="text-gray-600">{quiz.questions.length} preguntas</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => onEditQuiz(quiz)}
                    className="bg-blue-500 text-white p-3 rounded-xl hover:bg-blue-600"
                  >
                    <Edit size={20} />
                  </button>
                  <button
                    onClick={() => onViewResults(quiz)}
                    className="bg-green-500 text-white p-3 rounded-xl hover:bg-green-600"
                  >
                    <BarChart size={20} />
                  </button>
                </div>
              </div>
              
              <button
                onClick={() => onStartQuiz(quiz)}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 rounded-xl font-bold text-lg hover:scale-105 transition-transform flex items-center justify-center gap-2"
              >
                <Play size={24} />
                Iniciar Quiz
              </button>
            </div>
          ))}

          {quizzes.length === 0 && (
            <div className="text-center text-white text-xl py-12">
              No hay quizzes creados. ¡Crea tu primer quiz!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function QuizEditor({ quiz, onSave, onCancel }) {
  const [title, setTitle] = useState(quiz?.title || '');
  const [questions, setQuestions] = useState(quiz?.questions || []);

  const addQuestion = () => {
    setQuestions([...questions, {
      type: 'multiple',
      question: '',
      options: ['', '', '', ''],
      correctAnswer: 0,
      timeLimit: 20,
      doublePoints: false
    }]);
  };

  const updateQuestion = (index, field, value) => {
    const newQuestions = [...questions];
    newQuestions[index] = { ...newQuestions[index], [field]: value };
    setQuestions(newQuestions);
  };

  const updateOption = (qIndex, oIndex, value) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].options[oIndex] = value;
    setQuestions(newQuestions);
  };

  const removeQuestion = (index) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    if (!title.trim()) {
      alert('Por favor ingresa un título para el quiz');
      return;
    }
    if (questions.length === 0) {
      alert('Agrega al menos una pregunta');
      return;
    }

    onSave({
      ...quiz,
      title,
      questions
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 to-purple-600 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl p-8 shadow-2xl">
          <h2 className="text-3xl font-black text-gray-800 mb-6">
            {quiz ? 'Editar Quiz' : 'Crear Nuevo Quiz'}
          </h2>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título del Quiz"
            className="w-full p-4 border-2 border-gray-300 rounded-xl text-xl mb-6 focus:border-purple-500 outline-none"
          />

          <div className="space-y-6 mb-6">
            {questions.map((q, qIndex) => (
              <div key={qIndex} className="border-2 border-gray-200 rounded-xl p-6 bg-gray-50">
                <div className="flex justify-between mb-4">
                  <h3 className="font-bold text-lg">Pregunta {qIndex + 1}</h3>
                  <button
                    onClick={() => removeQuestion(qIndex)}
                    className="text-red-500 hover:text-red-700 font-bold"
                  >
                    ✕ Eliminar
                  </button>
                </div>

                <select
                  value={q.type}
                  onChange={(e) => {
                    const newType = e.target.value;
                    updateQuestion(qIndex, 'type', newType);
                    if (newType === 'truefalse') {
                      updateQuestion(qIndex, 'options', ['Verdadero', 'Falso']);
                    }
                  }}
                  className="w-full p-3 border-2 border-gray-300 rounded-lg mb-3"
                >
                  <option value="multiple">Múltiple Opción</option>
                  <option value="truefalse">Verdadero/Falso</option>
                </select>

                <input
                  type="text"
                  value={q.question}
                  onChange={(e) => updateQuestion(qIndex, 'question', e.target.value)}
                  placeholder="Escribe la pregunta"
                  className="w-full p-3 border-2 border-gray-300 rounded-lg mb-3"
                />

                {q.type === 'multiple' ? (
                  <div className="space-y-2 mb-3">
                    {q.options.map((opt, oIndex) => (
                      <div key={oIndex} className="flex gap-2">
                        <input
                          type="radio"
                          name={`correct-${qIndex}`}
                          checked={q.correctAnswer === oIndex}
                          onChange={() => updateQuestion(qIndex, 'correctAnswer', oIndex)}
                          className="mt-1"
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                          placeholder={`Opción ${oIndex + 1}`}
                          className="flex-1 p-2 border-2 border-gray-300 rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2 mb-3">
                    <div className="flex gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIndex}`}
                        checked={q.correctAnswer === 0}
                        onChange={() => updateQuestion(qIndex, 'correctAnswer', 0)}
                      />
                      <span>Verdadero</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIndex}`}
                        checked={q.correctAnswer === 1}
                        onChange={() => updateQuestion(qIndex, 'correctAnswer', 1)}
                      />
                      <span>Falso</span>
                    </div>
                  </div>
                )}

                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-sm font-bold mb-1">Tiempo (segundos)</label>
                    <input
                      type="number"
                      value={q.timeLimit}
                      onChange={(e) => updateQuestion(qIndex, 'timeLimit', parseInt(e.target.value))}
                      min="5"
                      max="120"
                      className="w-full p-2 border-2 border-gray-300 rounded-lg"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={q.doublePoints}
                        onChange={(e) => updateQuestion(qIndex, 'doublePoints', e.target.checked)}
                        className="w-5 h-5"
                      />
                      <span className="font-bold">Puntos Dobles</span>
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={addQuestion}
            className="w-full bg-blue-500 text-white py-3 rounded-xl font-bold mb-4 hover:bg-blue-600"
          >
            + Agregar Pregunta
          </button>

          <div className="flex gap-4">
            <button
              onClick={onCancel}
              className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-xl font-bold hover:bg-gray-400"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 text-white py-3 rounded-xl font-bold hover:scale-105 transition-transform"
            >
              Guardar Quiz
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultsView({ quiz, onBack }) {
  const [results, setResults] = useState([]);

  useEffect(() => {
    loadResults();
  }, []);

  const loadResults = async () => {
    const data = await QuizStorage.getResults(quiz.id);
    setResults(data);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-500 to-teal-600 p-6">
      <div className="max-w-4xl mx-auto">
        <button
          onClick={onBack}
          className="bg-white/20 text-white px-6 py-3 rounded-xl mb-6 hover:bg-white/30"
        >
          ← Volver
        </button>

        <div className="bg-white rounded-2xl p-8 shadow-2xl">
          <h2 className="text-3xl font-black text-gray-800 mb-6">
            📊 Resultados: {quiz.title}
          </h2>

          {results.length === 0 ? (
            <p className="text-gray-600 text-center py-12">
              No hay resultados registrados aún
            </p>
          ) : (
            <div className="space-y-6">
              {results.map((result, index) => (
                <div key={index} className="border-2 border-gray-200 rounded-xl p-6">
                  <p className="text-sm text-gray-600 mb-4">
                    {new Date(result.timestamp).toLocaleString()}
                  </p>
                  
                  <div className="space-y-2">
                    {result.topPlayers.map((player, pIndex) => (
                      <div key={pIndex} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <span className="font-bold">
                          {pIndex === 0 && '🥇'} 
                          {pIndex === 1 && '🥈'} 
                          {pIndex === 2 && '🥉'} 
                          {player.nickname}
                        </span>
                        <span className="text-xl font-black text-purple-600">
                          {player.score} pts
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Componente QR Code
function QRCodeDisplay({ value, size = 200 }) {
  const canvasRef = useRef(null);
  
  useEffect(() => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const qrSize = 25; // Grid 25x25
      const cellSize = size / qrSize;
      
      // Generar patrón QR simple (para demo, en producción usar librería real)
      const generateQRPattern = (text) => {
        const grid = Array(qrSize).fill().map(() => Array(qrSize).fill(0));
        
        // Patrones de esquina (finder patterns)
        const drawFinderPattern = (x, y) => {
          for (let i = 0; i < 7; i++) {
            for (let j = 0; j < 7; j++) {
              if (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4)) {
                grid[y + i][x + j] = 1;
              }
            }
          }
        };
        
        drawFinderPattern(0, 0);
        drawFinderPattern(qrSize - 7, 0);
        drawFinderPattern(0, qrSize - 7);
        
        // Patrón pseudo-aleatorio basado en el texto
        let hash = 0;
        for (let i = 0; i < text.length; i++) {
          hash = ((hash << 5) - hash) + text.charCodeAt(i);
          hash = hash & hash;
        }
        
        for (let i = 8; i < qrSize - 8; i++) {
          for (let j = 8; j < qrSize - 8; j++) {
            hash = ((hash * 1103515245) + 12345) & 0x7fffffff;
            grid[i][j] = hash % 2;
          }
        }
        
        return grid;
      };
      
      const qrPattern = generateQRPattern(value);
      
      // Dibujar QR
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
      
      ctx.fillStyle = '#000000';
      for (let i = 0; i < qrSize; i++) {
        for (let j = 0; j < qrSize; j++) {
          if (qrPattern[i][j]) {
            ctx.fillRect(j * cellSize, i * cellSize, cellSize, cellSize);
          }
        }
      }
    }
  }, [value, size]);
  
  return <canvas ref={canvasRef} width={size} height={size} className="rounded-xl" />;
}

function HostView({ quiz, onFinish }) {
  const [gameCode] = useState(Math.random().toString(36).substring(2, 8).toUpperCase());
  const [players, setPlayers] = useState([]);
  const [gameState, setGameState] = useState('lobby');
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showQR, setShowQR] = useState(true);
  const [copied, setCopied] = useState(false);
  const gameUrl = `${window.location.origin}?code=${gameCode}`;

  useEffect(() => {
    ws.on('player-joined', ({ players: newPlayers }) => {
      setPlayers(newPlayers);
    });

    ws.on('answer-submitted', ({ userId, questionIndex, answer, timeSpent }) => {
      if (questionIndex === currentQuestion) {
        setAnswers(prev => ({
          ...prev,
          [userId]: { answer, timeSpent }
        }));
      }
    });
  }, [currentQuestion]);

  useEffect(() => {
    if (gameState === 'question' && timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else if (gameState === 'question' && timeLeft === 0) {
      setGameState('results');
    }
  }, [timeLeft, gameState]);

  const startQuiz = () => {
    if (players.length === 0) {
      alert('Espera a que se unan jugadores');
      return;
    }
    setGameState('question');
    setCurrentQuestion(0);
    setTimeLeft(quiz.questions[0].timeLimit);
    setAnswers({});
  };

  const nextQuestion = () => {
    calculateScores();
    
    if (currentQuestion < quiz.questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setTimeLeft(quiz.questions[currentQuestion + 1].timeLimit);
      setAnswers({});
      setGameState('question');
    } else {
      setGameState('podium');
    }
  };

  const calculateScores = () => {
    const question = quiz.questions[currentQuestion];
    const newPlayers = players.map(player => {
      const answer = answers[player.userId];
      if (answer && answer.answer === question.correctAnswer) {
        const timeBonus = Math.max(0, 1000 - (answer.timeSpent * 50));
        const points = question.doublePoints ? timeBonus * 2 : timeBonus;
        return { ...player, score: player.score + points };
      }
      return player;
    });
    setPlayers(newPlayers);
  };

  const finishQuiz = () => {
    const topPlayers = [...players]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    
    onFinish({
      quizId: quiz.id,
      timestamp: Date.now(),
      topPlayers
    });
  };

  const copyGameCode = () => {
    navigator.clipboard.writeText(gameCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (gameState === 'lobby') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400 p-6">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-4xl font-black text-white mb-8 text-center">
            {quiz.title}
          </h1>

          <div className="grid md:grid-cols-2 gap-8 mb-8">
            <div className="bg-white rounded-3xl p-8 shadow-2xl">
              <h2 className="text-2xl font-bold mb-4 text-center">Código del Juego</h2>
              <div className="text-center">
                <div className="bg-gray-100 rounded-2xl p-6 mb-4">
                  <p className="text-6xl font-black text-purple-600 tracking-wider">
                    {gameCode}
                  </p>
                </div>
                <button
                  onClick={copyGameCode}
                  className="bg-purple-500 text-white px-6 py-3 rounded-xl font-bold hover:bg-purple-600 flex items-center justify-center gap-2 mx-auto"
                >
                  {copied ? <Check size={20} /> : <Copy size={20} />}
                  {copied ? 'Copiado!' : 'Copiar código'}
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-8 shadow-2xl">
              <h2 className="text-2xl font-bold mb-4 text-center">Código QR</h2>
              <div className="bg-gray-100 rounded-2xl p-6 flex items-center justify-center">
                <div className="text-center">
                  <QRCodeDisplay value={gameUrl} size={200} />
                  <p className="text-sm text-gray-600 mt-4">Escanea para unirte</p>
                  <p className="text-xs text-gray-500 mt-2 break-all">{gameUrl}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-8 shadow-2xl mb-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Users size={28} />
                Jugadores ({players.length})
              </h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {players.map((player, index) => (
                <div key={player.userId} className="bg-gradient-to-br from-purple-500 to-pink-500 text-white p-4 rounded-xl text-center font-bold">
                  {player.nickname}
                </div>
              ))}
            </div>

            {players.length === 0 && (
              <p className="text-gray-500 text-center py-12">
                Esperando jugadores...
              </p>
            )}
          </div>

          <button
            onClick={startQuiz}
            disabled={players.length === 0}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-500 text-white py-6 rounded-3xl text-2xl font-black hover:scale-105 transition-transform shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            <Play size={32} />
            Iniciar Quiz
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'question') {
    const question = quiz.questions[currentQuestion];
    const answeredCount = Object.keys(answers).length;
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-600 to-purple-600 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="bg-white rounded-3xl p-8 shadow-2xl mb-8">
            <div className="flex justify-between items-center mb-6">
              <div className="text-2xl font-bold">
                Pregunta {currentQuestion + 1} / {quiz.questions.length}
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 bg-blue-100 px-4 py-2 rounded-xl">
                  <Users size={24} />
                  <span className="font-bold">{answeredCount} / {players.length}</span>
                </div>
                <div className={`flex items-center gap-2 px-6 py-2 rounded-xl text-2xl font-black ${timeLeft <= 5 ? 'bg-red-500 text-white animate-pulse' : 'bg-yellow-100'}`}>
                  <Clock size={28} />
                  {timeLeft}s
                </div>
              </div>
            </div>

            <h2 className="text-3xl font-black text-gray-800 mb-4">
              {question.question}
            </h2>

            {question.doublePoints && (
              <div className="inline-block bg-yellow-400 text-yellow-900 px-4 py-2 rounded-xl font-bold mb-4">
                ⭐ Puntos Dobles
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl p-8 shadow-2xl">
            <h3 className="text-xl font-bold mb-4">Respuestas recibidas:</h3>
            <div className="space-y-2">
              {players.map(player => (
                <div key={player.userId} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <span className="font-bold">{player.nickname}</span>
                  <span>
                    {answers[player.userId] ? '✅ Respondió' : '⏳ Esperando...'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'results') {
    const question = quiz.questions[currentQuestion];
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-600 to-teal-600 p-6">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-3xl p-8 shadow-2xl mb-8">
            <h2 className="text-2xl font-bold mb-6">Respuesta Correcta:</h2>
            <div className="bg-green-100 border-4 border-green-500 rounded-2xl p-6 mb-6">
              <p className="text-3xl font-black text-green-800">
                {question.options[question.correctAnswer]}
              </p>
            </div>

            <h3 className="text-xl font-bold mb-4">Tabla de Posiciones:</h3>
            <div className="space-y-3">
              {[...players].sort((a, b) => b.score - a.score).map((player, index) => (
                <div key={player.userId} className="flex justify-between items-center p-4 bg-gray-50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">
                      {index === 0 && '🥇'}
                      {index === 1 && '🥈'}
                      {index === 2 && '🥉'}
                      {index > 2 && `${index + 1}.`}
                    </span>
                    <span className="font-bold text-lg">{player.nickname}</span>
                  </div>
                  <span className="text-2xl font-black text-purple-600">{player.score}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={nextQuestion}
            className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-6 rounded-3xl text-2xl font-black hover:scale-105 transition-transform"
          >
            {currentQuestion < quiz.questions.length - 1 ? 'Siguiente Pregunta →' : 'Ver Podio Final 🏆'}
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'podium') {
    const topPlayers = [...players].sort((a, b) => b.score - a.score).slice(0, 3);
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-yellow-400 via-orange-500 to-red-500 p-6 overflow-hidden relative">
        <Confetti />
        
        <div className="max-w-6xl mx-auto relative z-10">
          <h1 className="text-6xl font-black text-white text-center mb-12 animate-bounce">
            🏆 ¡PODIO FINAL! 🏆
          </h1>

          <div className="flex justify-center items-end gap-8 mb-12">
            {topPlayers[1] && (
              <div className="text-center">
                <div className="bg-gray-300 rounded-t-3xl p-6 mb-4">
                  <div className="text-6xl mb-4">🥈</div>
                  <div className="text-2xl font-black">{topPlayers[1].nickname}</div>
                  <div className="text-3xl font-black text-gray-700">{topPlayers[1].score}</div>
                </div>
                <div className="bg-gray-400 h-32 rounded-t-xl"></div>
              </div>
            )}

            {topPlayers[0] && (
              <div className="text-center">
                <div className="bg-yellow-300 rounded-t-3xl p-8 mb-4 scale-110">
                  <div className="text-8xl mb-4">🥇</div>
                  <div className="text-3xl font-black">{topPlayers[0].nickname}</div>
                  <div className="text-4xl font-black text-yellow-700">{topPlayers[0].score}</div>
                </div>
                <div className="bg-yellow-500 h-48 rounded-t-xl"></div>
              </div>
            )}

            {topPlayers[2] && (
              <div className="text-center">
                <div className="bg-orange-300 rounded-t-3xl p-6 mb-4">
                  <div className="text-6xl mb-4">🥉</div>
                  <div className="text-2xl font-black">{topPlayers[2].nickname}</div>
                  <div className="text-3xl font-black text-orange-700">{topPlayers[2].score}</div>
                </div>
                <div className="bg-orange-400 h-24 rounded-t-xl"></div>
              </div>
            )}
          </div>

          <button
            onClick={finishQuiz}
            className="w-full bg-white text-purple-600 py-6 rounded-3xl text-2xl font-black hover:scale-105 transition-transform shadow-2xl"
          >
            Finalizar Quiz
          </button>
        </div>
      </div>
    );
  }

  return null;
}

function Confetti() {
  return (
    <div className="absolute inset-0 pointer-events-none">
      {[...Array(50)].map((_, i) => (
        <div
          key={i}
          className="absolute animate-fall"
          style={{
            left: `${Math.random() * 100}%`,
            top: `-${Math.random() * 20}%`,
            animationDelay: `${Math.random() * 3}s`,
            animationDuration: `${3 + Math.random() * 2}s`
          }}
        >
          <div
            className="w-3 h-3 rounded-full"
            style={{
              backgroundColor: ['#ff0', '#f0f', '#0ff', '#f00', '#0f0'][Math.floor(Math.random() * 5)]
            }}
          />
        </div>
      ))}
      <style>{`
        @keyframes fall {
          to {
            transform: translateY(100vh) rotate(360deg);
          }
        }
        .animate-fall {
          animation: fall linear infinite;
        }
      `}</style>
    </div>
  );
}

function PlayerApp({ currentData, setCurrentData, resetApp }) {
  const [gameCode, setGameCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [joined, setJoined] = useState(false);
  const [gameState, setGameState] = useState('waiting');
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [score, setScore] = useState(0);
  const [isCorrect, setIsCorrect] = useState(null);
  const startTime = useRef(null);

  // Detectar código en URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    if (code) {
      setGameCode(code.toUpperCase());
    }
  }, []);

  const joinGame = () => {
    if (!gameCode.trim() || !nickname.trim()) {
      alert('Ingresa el código y tu nickname');
      return;
    }

    const userId = Date.now().toString();
    ws.joinRoom(gameCode, userId, nickname);
    setJoined(true);
    setCurrentData({ gameCode, userId, nickname });
  };

  const submitAnswer = (answer) => {
    if (selectedAnswer !== null) return;
    
    const timeSpent = ((Date.now() - startTime.current) / 1000);
    setSelectedAnswer(answer);
    
    ws.submitAnswer(gameCode, currentData.userId, currentQuestion.index, answer, timeSpent);
  };

  if (!joined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 shadow-2xl max-w-md w-full">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-black text-purple-600 mb-2">🎮 Unirse al Quiz</h1>
            <p className="text-gray-600">Ingresa el código del juego</p>
          </div>

          {gameCode && (
            <div className="bg-green-100 border-2 border-green-500 rounded-xl p-3 mb-4 text-center">
              <p className="text-sm text-green-700">✓ Código detectado desde QR</p>
            </div>
          )}

          <input
            type="text"
            value={gameCode}
            onChange={(e) => setGameCode(e.target.value.toUpperCase())}
            placeholder="CÓDIGO"
            className="w-full p-4 border-2 border-gray-300 rounded-xl text-2xl text-center font-bold mb-4 uppercase"
            maxLength={6}
          />

          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Tu Nickname"
            className="w-full p-4 border-2 border-gray-300 rounded-xl text-xl mb-6"
            maxLength={20}
          />

          <button
            onClick={joinGame}
            className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-4 rounded-xl text-xl font-bold hover:scale-105 transition-transform"
          >
            Unirse al Juego
          </button>

          <button
            onClick={resetApp}
            className="w-full mt-4 bg-gray-200 text-gray-700 py-3 rounded-xl font-bold hover:bg-gray-300"
          >
            Cambiar Rol
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'waiting') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 to-pink-500 flex items-center justify-center p-4">
        <div className="text-center text-white">
          <div className="text-8xl mb-8 animate-bounce">⏳</div>
          <h1 className="text-4xl font-black mb-4">¡Estás dentro!</h1>
          <p className="text-2xl mb-8">Esperando que el host inicie el quiz...</p>
          <div className="bg-white/20 rounded-2xl p-6 inline-block">
            <p className="text-xl">Tu nickname:</p>
            <p className="text-3xl font-black">{nickname}</p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export default App;