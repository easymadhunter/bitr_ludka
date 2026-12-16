import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, Users, Calendar, Dices, Box, ArrowUpCircle,
  ChevronRight, Settings, LogOut, Clock, Target,
  Trophy, Flame, Star, AlertTriangle, CheckCircle
} from 'lucide-react';

// Types
interface BitrixTask {
  id: string;
  title: string;
  deadline: string | null;
  status: string;
  responsibleId: string;
  groupId?: string;
  priority?: string;
}

interface BitrixUser {
  ID: string;
  NAME: string;
  LAST_NAME: string;
  PERSONAL_PHOTO?: string;
  WORK_POSITION?: string;
}

type GameMode = 'roulette' | 'opencase' | 'upgrader';
type AppScreen = 'connect' | 'select-user' | 'select-period' | 'lobby' | 'game';

// Main App
export default function App() {
  const [screen, setScreen] = useState<AppScreen>('connect');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [users, setUsers] = useState<BitrixUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<BitrixUser | null>(null);
  const [tasks, setTasks] = useState<BitrixTask[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [gameMode, setGameMode] = useState<GameMode | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const connectToBitrix = async () => {
    if (!webhookUrl.trim()) {
      setError('Введите URL вебхука');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Сначала устанавливаем webhook URL на сервере-прокси
      const url = webhookUrl.endsWith('/') ? webhookUrl.slice(0, -1) : webhookUrl;
      const setupRes = await fetch('/api/set-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });
      if (!setupRes.ok) throw new Error('Ошибка установки вебхука');

      // Теперь запрашиваем пользователей через прокси
      const response = await fetch('/api/bitrix/user.json');
      if (!response.ok) throw new Error('Ошибка подключения. Проверьте URL вебхука.');
      const data = await response.json();
      if (data.result) {
        setUsers(data.result);
        setScreen('select-user');
      } else {
        throw new Error('Не удалось получить список пользователей');
      }
    } catch (e: any) {
      setError(e.message || 'Ошибка подключения');
    }
    setLoading(false);
  };

  const loadTasks = async () => {
    if (!dateFrom || !dateTo) {
      setError('Выберите обе даты');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const filter = {
        '>CREATED_DATE': dateFrom,
        '<CREATED_DATE': dateTo,
        RESPONSIBLE_ID: selectedUser?.ID
      };
      const response = await fetch('/api/bitrix/tasks.task.list.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter,
          select: ['ID', 'TITLE', 'DEADLINE', 'STATUS', 'RESPONSIBLE_ID', 'GROUP_ID', 'PRIORITY'],
          order: { DEADLINE: 'ASC' }
        })
      });
      if (!response.ok) throw new Error('Ошибка загрузки задач');
      const data = await response.json();
      if (data.result) {
        setTasks(data.result.tasks || data.result);
        setScreen('lobby');
      } else {
        throw new Error('Не удалось получить задачи');
      }
    } catch (e: any) {
      setError(e.message || 'Ошибка загрузки задач');
    }
    setLoading(false);
  };

  const disconnect = () => {
    setWebhookUrl('');
    setUsers([]);
    setSelectedUser(null);
    setTasks([]);
    setGameMode(null);
    setScreen('connect');
  };

  return (
    <div className="min-h-screen bg-dark-bg relative overflow-hidden">
      {/* Background effects */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-neon-purple/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-neon-blue/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-neon-pink/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10">
        <AnimatePresence mode="wait">
          {screen === 'connect' && (
            <ConnectScreen
              key="connect"
              webhookUrl={webhookUrl}
              setWebhookUrl={setWebhookUrl}
              onConnect={connectToBitrix}
              loading={loading}
              error={error}
            />
          )}
          {screen === 'select-user' && (
            <SelectUserScreen
              key="select-user"
              users={users}
              onSelect={(user: BitrixUser) => { setSelectedUser(user); setScreen('select-period'); }}
              onBack={() => setScreen('connect')}
            />
          )}
          {screen === 'select-period' && (
            <SelectPeriodScreen
              key="select-period"
              dateFrom={dateFrom}
              dateTo={dateTo}
              setDateFrom={setDateFrom}
              setDateTo={setDateTo}
              onConfirm={loadTasks}
              loading={loading}
              error={error}
              onBack={() => setScreen('select-user')}
              selectedUser={selectedUser}
            />
          )}
          {screen === 'lobby' && (
            <LobbyScreen
              key="lobby"
              tasks={tasks}
              selectedUser={selectedUser}
              onSelectGame={(mode: GameMode) => { setGameMode(mode); setScreen('game'); }}
              onDisconnect={disconnect}
            />
          )}
          {screen === 'game' && gameMode && (
            <GameScreen
              key="game"
              mode={gameMode}
              tasks={tasks}
              users={users}
              selectedUser={selectedUser}
              webhookUrl={webhookUrl}
              onBack={() => setScreen('lobby')}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// Connect Screen
function ConnectScreen({ webhookUrl, setWebhookUrl, onConnect, loading, error }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="min-h-screen flex items-center justify-center p-4"
    >
      <div className="glass-effect rounded-2xl p-8 max-w-lg w-full">
        <div className="text-center mb-8">
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="inline-block mb-4"
          >
            <Zap className="w-16 h-16 text-neon-purple mx-auto" />
          </motion.div>
          <h1 className="text-4xl font-bold neon-text mb-2">TASK GAMBLER</h1>
          <p className="text-gray-400">Превращаем задачи в азартную игру!</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">
              <Settings className="w-4 h-4 inline mr-2" />
              URL вебхука Битрикс24
            </label>
            <input
              type="text"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://your-domain.bitrix24.ru/rest/1/your-webhook/"
              className="w-full px-4 py-3 bg-dark-bg/50 border border-neon-purple/30 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/80 transition-all"
            />
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-neon-red text-sm flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4" />
              {error}
            </motion.p>
          )}

          <button
            onClick={onConnect}
            disabled={loading}
            className="btn-neon w-full py-3 bg-gradient-to-r from-neon-purple to-neon-pink rounded-xl font-bold text-white disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <Settings className="w-5 h-5" />
                </motion.div>
                Подключение...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Zap className="w-5 h-5" />
                Подключиться
              </span>
            )}
          </button>
        </div>

        <div className="mt-6 p-4 bg-dark-bg/30 rounded-xl border border-gray-700/50">
          <p className="text-xs text-gray-500">
            💡 Создайте входящий вебхук в Битрикс24 с правами на чтение задач и пользователей.
            Вставьте URL вебхука выше для начала игры.
          </p>
        </div>
      </div>
    </motion.div>
  );
}

// Select User Screen
function SelectUserScreen({ users, onSelect, onBack }: any) {
  const [search, setSearch] = useState('');
  const filtered = users.filter((u: BitrixUser) =>
    `${u.NAME} ${u.LAST_NAME}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, x: 50 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -50 }}
      className="min-h-screen p-4 md:p-8"
    >
      <div className="max-w-4xl mx-auto">
        <button onClick={onBack} className="text-gray-400 hover:text-white mb-4 flex items-center gap-2 transition-colors">
          ← Назад
        </button>

        <h2 className="text-3xl font-bold mb-2 neon-text">Выберите себя</h2>
        <p className="text-gray-400 mb-6">Найдите себя в списке сотрудников</p>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Поиск сотрудника..."
          className="w-full px-4 py-3 bg-dark-card border border-neon-purple/30 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/80 mb-6 transition-all"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[60vh] overflow-y-auto scrollbar-hide">
          {filtered.map((user: BitrixUser) => (
            <motion.button
              key={user.ID}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelect(user)}
              className="glass-effect rounded-xl p-4 text-left hover:border-neon-purple/60 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-neon-purple to-neon-pink flex items-center justify-center text-white font-bold text-lg">
                  {user.NAME?.[0]}{user.LAST_NAME?.[0]}
                </div>
                <div>
                  <p className="font-semibold text-white group-hover:text-neon-purple transition-colors">
                    {user.NAME} {user.LAST_NAME}
                  </p>
                  {user.WORK_POSITION && (
                    <p className="text-sm text-gray-400">{user.WORK_POSITION}</p>
                  )}
                </div>
                <ChevronRight className="w-5 h-5 text-gray-500 ml-auto group-hover:text-neon-purple transition-colors" />
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// Select Period Screen
function SelectPeriodScreen({ dateFrom, dateTo, setDateFrom, setDateTo, onConfirm, loading, error, onBack, selectedUser }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 50 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -50 }}
      className="min-h-screen flex items-center justify-center p-4"
    >
      <div className="glass-effect rounded-2xl p-8 max-w-lg w-full">
        <button onClick={onBack} className="text-gray-400 hover:text-white mb-4 flex items-center gap-2 transition-colors">
          ← Назад
        </button>

        <div className="text-center mb-6">
          <Calendar className="w-12 h-12 text-neon-blue mx-auto mb-3" />
          <h2 className="text-2xl font-bold">Выбор периода</h2>
          <p className="text-gray-400 mt-1">
            Задачи для: <span className="text-neon-purple">{selectedUser?.NAME} {selectedUser?.LAST_NAME}</span>
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">С даты</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-4 py-3 bg-dark-bg/50 border border-neon-blue/30 rounded-xl text-white focus:outline-none focus:border-neon-blue/80 transition-all"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">По дату</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-4 py-3 bg-dark-bg/50 border border-neon-blue/30 rounded-xl text-white focus:outline-none focus:border-neon-blue/80 transition-all"
            />
          </div>

          {error && (
            <p className="text-neon-red text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> {error}
            </p>
          )}

          <button
            onClick={onConfirm}
            disabled={loading}
            className="btn-neon w-full py-3 bg-gradient-to-r from-neon-blue to-neon-green rounded-xl font-bold text-white disabled:opacity-50"
          >
            {loading ? 'Загрузка задач...' : (
              <span className="flex items-center justify-center gap-2">
                <Target className="w-5 h-5" />
                Загрузить задачи
              </span>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// Lobby Screen
function LobbyScreen({ tasks, selectedUser, onSelectGame, onDisconnect }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="min-h-screen p-4 md:p-8"
    >
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold neon-text">TASK GAMBLER</h1>
            <p className="text-gray-400">
              Привет, <span className="text-neon-purple">{selectedUser?.NAME}</span>!
              Задач загружено: <span className="text-neon-green font-bold">{tasks.length}</span>
            </p>
          </div>
          <button
            onClick={onDisconnect}
            className="flex items-center gap-2 px-4 py-2 bg-dark-card border border-gray-700 rounded-xl hover:border-neon-red/50 transition-all text-gray-400 hover:text-neon-red"
          >
            <LogOut className="w-4 h-4" />
            Выйти
          </button>
        </div>

        {/* Game Modes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <GameModeCard
            icon={<Dices className="w-8 h-8" />}
            title="Рулетка"
            description="Крути барабан и узнай, какую задачу ты будешь делать!"
            gradient="from-neon-purple to-neon-pink"
            onClick={() => onSelectGame('roulette')}
          />
          <GameModeCard
            icon={<Box className="w-8 h-8" />}
            title="Опенкейс"
            description="Открывай кейсы! Чем ближе дедлайн — тем выше шанс выпадения."
            gradient="from-neon-blue to-neon-green"
            onClick={() => onSelectGame('opencase')}
          />
          <GameModeCard
            icon={<ArrowUpCircle className="w-8 h-8" />}
            title="Апгрейдер"
            description="Выбери оппонента и поставь свои задачи против его!"
            gradient="from-neon-yellow to-neon-red"
            onClick={() => onSelectGame('upgrader')}
          />
        </div>

        {/* Tasks Preview */}
        <div className="glass-effect rounded-2xl p-6">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-neon-blue" />
            Ваши задачи
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-hide">
            {tasks.slice(0, 20).map((task: BitrixTask, i: number) => (
              <motion.div
                key={task.id || i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center justify-between p-3 bg-dark-bg/50 rounded-lg border border-gray-700/30"
              >
                <span className="text-sm text-white truncate flex-1">{task.title}</span>
                {task.deadline && (
                  <span className={`text-xs px-2 py-1 rounded-full ml-2 ${
                    isOverdue(task.deadline) ? 'bg-neon-red/20 text-neon-red' :
                    isCloseDeadline(task.deadline) ? 'bg-neon-yellow/20 text-neon-yellow' :
                    'bg-neon-green/20 text-neon-green'
                  }`}>
                    {formatDeadline(task.deadline)}
                  </span>
                )}
              </motion.div>
            ))}
          </div>
          {tasks.length > 20 && (
            <p className="text-center text-gray-500 text-sm mt-3">
              И ещё {tasks.length - 20} задач...
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function GameModeCard({ icon, title, description, gradient, onClick }: any) {
  return (
    <motion.button
      whileHover={{ scale: 1.03, y: -5 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl p-6 text-left bg-gradient-to-br ${gradient} card-glow group`}
    >
      <div className="absolute inset-0 bg-dark-bg/60 group-hover:bg-dark-bg/40 transition-all" />
      <div className="relative z-10">
        <div className="mb-4 text-white/80">{icon}</div>
        <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
        <p className="text-sm text-gray-300">{description}</p>
        <div className="mt-4 flex items-center gap-1 text-white/60 group-hover:text-white transition-colors">
          <span className="text-sm">Играть</span>
          <ChevronRight className="w-4 h-4" />
        </div>
      </div>
    </motion.button>
  );
}

// Game Screen
function GameScreen({ mode, tasks, users, selectedUser, webhookUrl, onBack }: any) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen p-4 md:p-8"
    >
      <div className="max-w-6xl mx-auto">
        <button onClick={onBack} className="text-gray-400 hover:text-white mb-4 flex items-center gap-2 transition-colors">
          ← В лобби
        </button>

        {mode === 'roulette' && <RouletteGame tasks={tasks} />}
        {mode === 'opencase' && <OpenCaseGame tasks={tasks} />}
        {mode === 'upgrader' && <UpgraderGame tasks={tasks} users={users} selectedUser={selectedUser} webhookUrl={webhookUrl} />}
      </div>
    </motion.div>
  );
}

// Roulette Game
function RouletteGame({ tasks }: { tasks: BitrixTask[] }) {
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<BitrixTask | null>(null);
  const [rotation, setRotation] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const colors = ['#a855f7', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

  const spin = () => {
    if (spinning || tasks.length === 0) return;
    setSpinning(true);
    setResult(null);

    const winnerIndex = Math.floor(Math.random() * tasks.length);
    const segmentAngle = 360 / tasks.length;
    const targetAngle = 360 * 8 + (360 - winnerIndex * segmentAngle - segmentAngle / 2);

    setRotation(prev => prev + targetAngle);

    setTimeout(() => {
      setResult(tasks[winnerIndex]);
      setSpinning(false);
    }, 5000);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || tasks.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 10;
    const segmentAngle = (2 * Math.PI) / tasks.length;

    ctx.clearRect(0, 0, size, size);

    tasks.forEach((task, i) => {
      const startAngle = i * segmentAngle;
      const endAngle = startAngle + segmentAngle;

      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Text
      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(startAngle + segmentAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'white';
      ctx.font = '11px Arial';
      const text = task.title.length > 20 ? task.title.substring(0, 18) + '...' : task.title;
      ctx.fillText(text, radius - 15, 4);
      ctx.restore();
    });

    // Center circle
    ctx.beginPath();
    ctx.arc(center, center, 25, 0, 2 * Math.PI);
    ctx.fillStyle = '#1a1a2e';
    ctx.fill();
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 3;
    ctx.stroke();
  }, [tasks, rotation]);

  return (
    <div className="text-center">
      <h2 className="text-3xl font-bold mb-2 neon-text flex items-center justify-center gap-3">
        <Dices className="w-8 h-8" /> Рулетка задач
      </h2>
      <p className="text-gray-400 mb-8">Крути барабан и узнай свою судьбу!</p>

      <div className="relative inline-block mb-8">
        {/* Pointer */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-2 z-20">
          <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[24px] border-l-transparent border-r-transparent border-t-neon-red" />
        </div>

        {/* Wheel */}
        <motion.div
          animate={{ rotate: rotation }}
          transition={{ duration: 5, ease: [0.17, 0.67, 0.12, 0.99] }}
          className="relative"
        >
          <canvas
            ref={canvasRef}
            width={400}
            height={400}
            className="rounded-full shadow-2xl shadow-neon-purple/20"
          />
        </motion.div>
      </div>

      <div className="mb-6">
        <button
          onClick={spin}
          disabled={spinning || tasks.length === 0}
          className="btn-neon px-8 py-4 bg-gradient-to-r from-neon-purple to-neon-pink rounded-xl font-bold text-xl text-white disabled:opacity-50"
        >
          {spinning ? '🎰 Крутится...' : '🎲 КРУТИТЬ!'}
        </button>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            className="glass-effect rounded-2xl p-6 max-w-md mx-auto animate-glow-border border-2"
          >
            <Trophy className="w-12 h-12 text-neon-yellow mx-auto mb-3" />
            <h3 className="text-xl font-bold text-neon-yellow mb-2">Вам выпало:</h3>
            <p className="text-lg text-white">{result.title}</p>
            {result.deadline && (
              <p className="text-sm text-gray-400 mt-2">
                Дедлайн: {new Date(result.deadline).toLocaleDateString('ru-RU')}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// OpenCase Game
function OpenCaseGame({ tasks }: { tasks: BitrixTask[] }) {
  const [opening, setOpening] = useState(false);
  const [result, setResult] = useState<BitrixTask | null>(null);
  const [stripOffset, setStripOffset] = useState(0);
  const [stripItems, setStripItems] = useState<BitrixTask[]>([]);

  const getTaskWeight = (task: BitrixTask) => {
    if (!task.deadline) return 1;
    const now = new Date();
    const deadline = new Date(task.deadline);
    const daysUntil = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (daysUntil < 0) return 10;
    if (daysUntil < 1) return 8;
    if (daysUntil < 3) return 5;
    if (daysUntil < 7) return 3;
    return 1;
  };

  const getRarity = (task: BitrixTask) => {
    const weight = getTaskWeight(task);
    if (weight >= 8) return { name: 'ЛЕГЕНДАРНАЯ', color: 'text-neon-red', bg: 'bg-neon-red/20', border: 'border-neon-red' };
    if (weight >= 5) return { name: 'ЭПИЧЕСКАЯ', color: 'text-neon-purple', bg: 'bg-neon-purple/20', border: 'border-neon-purple' };
    if (weight >= 3) return { name: 'РЕДКАЯ', color: 'text-neon-blue', bg: 'bg-neon-blue/20', border: 'border-neon-blue' };
    return { name: 'ОБЫЧНАЯ', color: 'text-gray-400', bg: 'bg-gray-400/20', border: 'border-gray-600' };
  };

  const weightedRandom = (): BitrixTask => {
    const totalWeight = tasks.reduce((sum, t) => sum + getTaskWeight(t), 0);
    let random = Math.random() * totalWeight;
    for (const task of tasks) {
      random -= getTaskWeight(task);
      if (random <= 0) return task;
    }
    return tasks[0];
  };

  const openCase = () => {
    if (opening || tasks.length === 0) return;
    setOpening(true);
    setResult(null);

    // Generate strip of 50 items
    const strip: BitrixTask[] = [];
    for (let i = 0; i < 50; i++) {
      strip.push(tasks[Math.floor(Math.random() * tasks.length)]);
    }
    // Place winner at position 42
    const winner = weightedRandom();
    strip[42] = winner;
    setStripItems(strip);
    setStripOffset(0);

    // Animate
    setTimeout(() => {
      setStripOffset(-(42 * 160 - 200 + Math.random() * 100));
    }, 100);

    setTimeout(() => {
      setResult(winner);
      setOpening(false);
    }, 4000);
  };

  return (
    <div className="text-center">
      <h2 className="text-3xl font-bold mb-2 neon-text flex items-center justify-center gap-3">
        <Box className="w-8 h-8" /> Опенкейс
      </h2>
      <p className="text-gray-400 mb-2">Чем ближе дедлайн — тем выше шанс!</p>
      <div className="flex justify-center gap-3 mb-8 text-xs">
        <span className="px-2 py-1 rounded bg-neon-red/20 text-neon-red">🔥 Легендарная (&lt;1д)</span>
        <span className="px-2 py-1 rounded bg-neon-purple/20 text-neon-purple">💎 Эпическая (&lt;3д)</span>
        <span className="px-2 py-1 rounded bg-neon-blue/20 text-neon-blue">⭐ Редкая (&lt;7д)</span>
        <span className="px-2 py-1 rounded bg-gray-400/20 text-gray-400">📦 Обычная</span>
      </div>

      {/* Case strip */}
      <div className="relative overflow-hidden rounded-2xl glass-effect mb-8 h-44 mx-auto max-w-2xl">
        {/* Center marker */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-full bg-neon-yellow z-10 shadow-lg shadow-neon-yellow/50" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[12px] border-l-transparent border-r-transparent border-t-neon-yellow z-10" />

        <motion.div
          className="flex gap-2 absolute top-1/2 -translate-y-1/2 left-1/2"
          animate={{ x: stripOffset }}
          transition={{ duration: 3.5, ease: [0.15, 0.85, 0.25, 1] }}
        >
          {stripItems.map((task, i) => {
            const rarity = getRarity(task);
            return (
              <div
                key={i}
                className={`flex-shrink-0 w-36 h-32 rounded-xl border-2 ${rarity.border} ${rarity.bg} flex flex-col items-center justify-center p-2`}
              >
                <Flame className={`w-6 h-6 ${rarity.color} mb-2`} />
                <p className="text-xs text-white text-center line-clamp-2">{task.title}</p>
                <span className={`text-[10px] ${rarity.color} mt-1`}>{rarity.name}</span>
              </div>
            );
          })}
        </motion.div>
      </div>

      <button
        onClick={openCase}
        disabled={opening || tasks.length === 0}
        className="btn-neon px-8 py-4 bg-gradient-to-r from-neon-blue to-neon-green rounded-xl font-bold text-xl text-white disabled:opacity-50 mb-8"
      >
        {opening ? '📦 Открывается...' : '🔑 ОТКРЫТЬ КЕЙС'}
      </button>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="glass-effect rounded-2xl p-6 max-w-md mx-auto"
          >
            {(() => {
              const rarity = getRarity(result);
              return (
                <>
                  <div className={`inline-block px-3 py-1 rounded-full ${rarity.bg} ${rarity.color} text-sm font-bold mb-3`}>
                    {rarity.name}
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">{result.title}</h3>
                  {result.deadline && (
                    <p className="text-sm text-gray-400">
                      Дедлайн: {new Date(result.deadline).toLocaleDateString('ru-RU')}
                    </p>
                  )}
                </>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Upgrader Game
function UpgraderGame({ tasks, users, selectedUser, webhookUrl }: any) {
  const [opponent, setOpponent] = useState<BitrixUser | null>(null);
  const [opponentTasks, setOpponentTasks] = useState<BitrixTask[]>([]);
  const [mySelectedTasks, setMySelectedTasks] = useState<BitrixTask[]>([]);
  const [oppSelectedTasks, setOppSelectedTasks] = useState<BitrixTask[]>([]);
  const [loadingOpp, setLoadingOpp] = useState(false);
  const [battling, setBattling] = useState(false);
  const [battleResult, setBattleResult] = useState<'win' | 'lose' | null>(null);
  const [myPower, setMyPower] = useState(0);
  const [oppPower, setOppPower] = useState(0);

  const getTaskValue = (task: BitrixTask) => {
    if (!task.deadline) return 50;
    const now = new Date();
    const deadline = new Date(task.deadline);
    const daysUntil = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (daysUntil < 0) return 100;
    if (daysUntil < 1) return 80;
    if (daysUntil < 3) return 60;
    if (daysUntil < 7) return 40;
    if (daysUntil < 14) return 25;
    return 10;
  };

  const loadOpponentTasks = async (user: BitrixUser) => {
    setOpponent(user);
    setLoadingOpp(true);
    try {
      const response = await fetch('/api/bitrix/tasks.task.list.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { RESPONSIBLE_ID: user.ID },
          select: ['ID', 'TITLE', 'DEADLINE', 'STATUS', 'RESPONSIBLE_ID'],
          order: { DEADLINE: 'ASC' }
        })
      });
      const data = await response.json();
      setOpponentTasks(data.result?.tasks || data.result || []);
    } catch (e) {
      console.error(e);
    }
    setLoadingOpp(false);
  };

  const toggleMyTask = (task: BitrixTask) => {
    setMySelectedTasks(prev =>
      prev.find(t => t.id === task.id) ? prev.filter(t => t.id !== task.id) : [...prev, task]
    );
  };

  const toggleOppTask = (task: BitrixTask) => {
    setOppSelectedTasks(prev =>
      prev.find(t => t.id === task.id) ? prev.filter(t => t.id !== task.id) : [...prev, task]
    );
  };

  const startBattle = () => {
    if (mySelectedTasks.length === 0 || oppSelectedTasks.length === 0) return;
    setBattling(true);
    setBattleResult(null);

    const myTotal = mySelectedTasks.reduce((sum, t) => sum + getTaskValue(t), 0);
    const oppTotal = oppSelectedTasks.reduce((sum, t) => sum + getTaskValue(t), 0);

    // Add randomness
    const myRoll = myTotal * (0.7 + Math.random() * 0.6);
    const oppRoll = oppTotal * (0.7 + Math.random() * 0.6);

    setMyPower(Math.round(myRoll));
    setOppPower(Math.round(oppRoll));

    setTimeout(() => {
      setBattleResult(myRoll > oppRoll ? 'win' : 'lose');
      setBattling(false);
    }, 3000);
  };

  const availableOpponents = users.filter((u: BitrixUser) => u.ID !== selectedUser?.ID);

  return (
    <div>
      <h2 className="text-3xl font-bold mb-2 neon-text flex items-center justify-center gap-3">
        <ArrowUpCircle className="w-8 h-8" /> Апгрейдер
      </h2>
      <p className="text-gray-400 mb-6 text-center">Выбери оппонента и поставь задачи против его!</p>

      {!opponent && (
        <div className="max-w-2xl mx-auto">
          <h3 className="text-lg font-bold mb-4">Выберите оппонента:</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[50vh] overflow-y-auto scrollbar-hide">
            {availableOpponents.map((user: BitrixUser) => (
              <motion.button
                key={user.ID}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => loadOpponentTasks(user)}
                className="glass-effect rounded-xl p-4 text-left hover:border-neon-yellow/60 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-yellow to-neon-red flex items-center justify-center text-white font-bold text-sm">
                    {user.NAME?.[0]}{user.LAST_NAME?.[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-white">{user.NAME} {user.LAST_NAME}</p>
                    {user.WORK_POSITION && <p className="text-xs text-gray-400">{user.WORK_POSITION}</p>}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {opponent && (
        <div>
          {loadingOpp ? (
            <div className="text-center py-12">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                <Settings className="w-8 h-8 text-neon-yellow mx-auto" />
              </motion.div>
              <p className="text-gray-400 mt-3">Загрузка задач оппонента...</p>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-6">
                <button
                  onClick={() => { setOpponent(null); setMySelectedTasks([]); setOppSelectedTasks([]); setBattleResult(null); }}
                  className="text-gray-400 hover:text-white text-sm"
                >
                  ← Сменить оппонента
                </button>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <p className="text-xs text-gray-400">Ваша сила</p>
                    <p className="text-lg font-bold text-neon-green">{mySelectedTasks.reduce((s, t) => s + getTaskValue(t), 0)} ⚡</p>
                  </div>
                  <span className="text-gray-500">VS</span>
                  <div className="text-center">
                    <p className="text-xs text-gray-400">Сила оппонента</p>
                    <p className="text-lg font-bold text-neon-red">{oppSelectedTasks.reduce((s, t) => s + getTaskValue(t), 0)} ⚡</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* My tasks */}
                <div className="glass-effect rounded-2xl p-4">
                  <h4 className="font-bold text-neon-green mb-3 flex items-center gap-2">
                    <Star className="w-4 h-4" /> Ваши задачи ({selectedUser?.NAME})
                  </h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-hide">
                    {tasks.map((task: BitrixTask, i: number) => {
                      const selected = mySelectedTasks.find(t => t.id === task.id);
                      const value = getTaskValue(task);
                      return (
                        <motion.button
                          key={i}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => toggleMyTask(task)}
                          className={`w-full text-left p-3 rounded-lg border transition-all ${
                            selected
                              ? 'border-neon-green bg-neon-green/10'
                              : 'border-gray-700/50 bg-dark-bg/50 hover:border-gray-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-white truncate flex-1">{task.title}</span>
                            <span className="text-xs text-neon-green ml-2">{value}⚡</span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Opponent tasks */}
                <div className="glass-effect rounded-2xl p-4">
                  <h4 className="font-bold text-neon-red mb-3 flex items-center gap-2">
                    <Flame className="w-4 h-4" /> Задачи оппонента ({opponent?.NAME})
                  </h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-hide">
                    {opponentTasks.map((task: BitrixTask, i: number) => {
                      const selected = oppSelectedTasks.find(t => t.id === task.id);
                      const value = getTaskValue(task);
                      return (
                        <motion.button
                          key={i}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => toggleOppTask(task)}
                          className={`w-full text-left p-3 rounded-lg border transition-all ${
                            selected
                              ? 'border-neon-red bg-neon-red/10'
                              : 'border-gray-700/50 bg-dark-bg/50 hover:border-gray-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-white truncate flex-1">{task.title}</span>
                            <span className="text-xs text-neon-red ml-2">{value}⚡</span>
                          </div>
                        </motion.button>
                      );
                    })}
                    {opponentTasks.length === 0 && (
                      <p className="text-gray-500 text-sm text-center py-4">Нет задач у оппонента</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Battle button */}
              <div className="text-center mt-6">
                <button
                  onClick={startBattle}
                  disabled={battling || mySelectedTasks.length === 0 || oppSelectedTasks.length === 0}
                  className="btn-neon px-10 py-4 bg-gradient-to-r from-neon-yellow to-neon-red rounded-xl font-bold text-xl text-white disabled:opacity-50"
                >
                  {battling ? '⚔️ Битва...' : '⚔️ В БОЙ!'}
                </button>
              </div>

              {/* Battle animation */}
              <AnimatePresence>
                {(battling || battleResult) && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-8 glass-effect rounded-2xl p-8 text-center max-w-md mx-auto"
                  >
                    {battling ? (
                      <div>
                        <motion.div
                          animate={{ scale: [1, 1.2, 1] }}
                          transition={{ duration: 0.5, repeat: Infinity }}
                          className="text-4xl mb-4"
                        >
                          ⚔️
                        </motion.div>
                        <div className="flex justify-between items-center mb-4">
                          <div>
                            <p className="text-neon-green font-bold text-2xl">{myPower}</p>
                            <p className="text-xs text-gray-400">Вы</p>
                          </div>
                          <div className="text-2xl text-gray-500">VS</div>
                          <div>
                            <p className="text-neon-red font-bold text-2xl">{oppPower}</p>
                            <p className="text-xs text-gray-400">{opponent?.NAME}</p>
                          </div>
                        </div>
                      </div>
                    ) : battleResult === 'win' ? (
                      <div>
                        <Trophy className="w-16 h-16 text-neon-yellow mx-auto mb-3" />
                        <h3 className="text-2xl font-bold text-neon-green mb-2">ПОБЕДА!</h3>
                        <p className="text-gray-400">Ваши задачи оказались мощнее!</p>
                        <p className="text-sm text-gray-500 mt-2">{myPower} vs {oppPower}</p>
                      </div>
                    ) : (
                      <div>
                        <AlertTriangle className="w-16 h-16 text-neon-red mx-auto mb-3" />
                        <h3 className="text-2xl font-bold text-neon-red mb-2">ПОРАЖЕНИЕ</h3>
                        <p className="text-gray-400">{opponent?.NAME} оказался сильнее!</p>
                        <p className="text-sm text-gray-500 mt-2">{myPower} vs {oppPower}</p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Helpers
function isOverdue(deadline: string): boolean {
  return new Date(deadline) < new Date();
}

function isCloseDeadline(deadline: string): boolean {
  const diff = (new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff < 3;
}

function formatDeadline(deadline: string): string {
  const date = new Date(deadline);
  const now = new Date();
  const diff = (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

  if (diff < 0) return 'Просрочено';
  if (diff < 1) return 'Сегодня';
  if (diff < 2) return 'Завтра';
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
