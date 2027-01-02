import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Coins,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FileText,
  Gem,
  HelpCircle,
  History,
  LogOut,
  MapPin,
  Music,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getArenaSocket } from '../lib/socket';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';
import { WinnerPopup, WinnerPopupData } from '../components/WinnerPopup';
import { LevelChainGrid } from '../components/LevelChainGrid';
import { RazorpayCheckoutModal, RazorpayOrderData } from '../components/RazorpayCheckoutModal';
import { NoPlayChanceModal } from '../components/NoPlayChanceModal';
import { CrosswordLetterBank } from '../components/CrosswordLetterBank';
import { WordChainArena } from '../components/WordChainArena';

type MobileTab = 'home' | 'arena' | 'puzzle' | 'ranks' | 'wallet' | 'settings';

interface LocalAndroidNotif {
  id: string;
  channel: 'Matches' | 'Rewards' | 'Referrals';
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

const KOTLIN_SNIPPET = `@Composable
fun WordRushRootFlow(isAlreadyLoggedIn: Boolean) {
    var showSplash by remember { mutableStateOf(true) }
    if (showSplash) {
        // 3s Splash: Game Overview + Word Character Swapping + Loading Bar
        WordRushSplashScreen(onFinished = { showSplash = false })
    } else if (!isAlreadyLoggedIn) {
        WordRushLoginScreen(onLoginSuccess = { ... })
    } else {
        // NotificationHelper.createGamingChannels() + POST_NOTIFICATIONS + DeviceConfigHelper
        WordRushHomeScreen()
    }
}`;

export function KotlinPreviewPage({ fullScreenMobile = false }: { fullScreenMobile?: boolean } = {}) {
  const { user, loginSuccess, refreshUser, logout } = useAuth();

  // 3-second animated splash state
  const [showSplash, setShowSplash] = useState(true);
  const [splashProgress, setSplashProgress] = useState(0);
  const [splashLetters, setSplashLetters] = useState(['Z', 'Y', 'P', 'W', 'O', 'R', 'D', '⚡']);
  const [swapHighlight, setSwapHighlight] = useState<[number, number]>([0, 1]);

  // Android Notification Center & Heads-Up Banner
  const [notifOpen, setNotifOpen] = useState(false);
  const [headsUp, setHeadsUp] = useState<LocalAndroidNotif | null>(null);
  const [notifications, setNotifications] = useState<LocalAndroidNotif[]>([
    {
      id: 'init-1',
      channel: 'Rewards',
      title: 'Daily 5 Free Lives Ready!',
      body: 'Start at Level 1 Easy → reach Level 100 for Trophy #1.',
      time: 'Just now',
      unread: true,
    },
  ]);

  // Android Mobile Configuration & Runtime Permissions
  const [permissions, setPermissions] = useState({
    notifications: true, // POST_NOTIFICATIONS (Android 13+)
    vibration: true, // VIBRATE
    audio: true, // Audio focus
    networkSync: true, // ACCESS_NETWORK_STATE
  });

  // Auth form state inside phone frame (Simple Gaming Login Default + Bottom Register + Forgot Password)
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmRegPass, setConfirmRegPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [forgotResult, setForgotResult] = useState<any>(null);
  const [newCustomPass, setNewCustomPass] = useState('');
  const [confirmCustomPass, setConfirmCustomPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [availCheck, setAvailCheck] = useState<{
    usernameAvailable: boolean | null;
    emailAvailable: boolean | null;
    usernameMessage: string | null;
    emailMessage: string | null;
  }>({ usernameAvailable: null, emailAvailable: null, usernameMessage: null, emailMessage: null });
  const [busy, setBusy] = useState(false);

  // Authenticated Android app state
  const [tab, setTab] = useState<MobileTab>('home');
  const [androidGameMode, setAndroidGameMode] = useState<'catalog' | 'crossword' | 'stage' | 'daily' | 'chain' | 'missing'>('crossword');
  const [roomCode, setRoomCode] = useState('');
  const [lobbyMode, setLobbyMode] = useState<'multiplayer' | '1v1'>('multiplayer');
  const [lobbyDifficulty, setLobbyDifficulty] = useState<'soft' | 'easy' | 'hard'>('easy');
  const [lobbyFee, setLobbyFee] = useState<number>(100);
  const [openLobbies, setOpenLobbies] = useState<any[]>([]);
  const [activeLobby, setActiveLobby] = useState<any>(null);
  const [lobbyPlayers, setLobbyPlayers] = useState<any[]>([]);
  const [lobbyReadyIds, setLobbyReadyIds] = useState<string[]>([]);
  const [lobbyWaitSec, setLobbyWaitSec] = useState<number | null>(null);
  const [lobbyCountdown, setLobbyCountdown] = useState<number | null>(null);
  const [lobbyBoard, setLobbyBoard] = useState<any>(null);
  const [lobbyEntries, setLobbyEntries] = useState<Record<string, string>>({});
  const [lobbySelCell, setLobbySelCell] = useState<{ row: number; col: number } | null>(null);
  const [lobbySelWordId, setLobbySelWordId] = useState<string | null>(null);
  const [lobbyCorrectWords, setLobbyCorrectWords] = useState<string[]>([]);
  const [lobbyMatchOver, setLobbyMatchOver] = useState(false);
  const [lobbyMaxPlayers, setLobbyMaxPlayers] = useState<number>(3);
  const [lobbiesSyncing, setLobbiesSyncing] = useState(false);
  const [lobbyActionMsg, setLobbyActionMsg] = useState<string | null>(null);
  const [lobbyErrorMsg, setLobbyErrorMsg] = useState('');
  const [status, setStatus] = useState('Connected • Live');

  // Auto-hide temporary status & alert banners after 5 seconds
  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(''), 5000);
    return () => clearTimeout(t);
  }, [status]);

  useEffect(() => {
    if (!lobbyErrorMsg) return;
    const t = window.setTimeout(() => setLobbyErrorMsg(''), 5000);
    return () => clearTimeout(t);
  }, [lobbyErrorMsg]);

  // Home live widgets inside Android frame
  const [stageMap, setStageMap] = useState<any>(null);
  const [stagePuzzle, setStagePuzzle] = useState<any>(null);
  const [stageSelected, setStageSelected] = useState<number[]>([]);
  const [recentWinners, setRecentWinners] = useState<any[]>([]);
  const [leaderboardEntries, setLeaderboardEntries] = useState<any[]>([]);
  const [myHistory, setMyHistory] = useState<any>(null);
  const [rankSubTab, setRankSubTab] = useState<'india' | 'state' | 'history'>('india');
  const [rankState, setRankState] = useState('Maharashtra');
  const [networkRooms, setNetworkRooms] = useState<any>(null);
  const [playerQuery, setPlayerQuery] = useState('');
  const [playerResults, setPlayerResults] = useState<any[]>([]);
  const [duelFee, setDuelFee] = useState<number>(100);

  // Android Picture Crossword state
  const [cwLevel, setCwLevel] = useState(1);
  const [cwBoard, setCwBoard] = useState<any>(null);
  const [cwEntries, setCwEntries] = useState<Record<string, string>>({});
  const [cwSelectedCell, setCwSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [cwSelectedWordId, setCwSelectedWordId] = useState<string | null>(null);
  const [cwCorrectWords, setCwCorrectWords] = useState<string[]>([]);
  const [cwRevealedHintIds, setCwRevealedHintIds] = useState<string[]>([]);
  const [cwHintText, setCwHintText] = useState('');

  // Android Word Chain & Missing Letter mini-games (18,671-word non-repeating DB pool)
  const [chainWords, setChainWords] = useState<string[]>(['NEON']);
  const [chainInput, setChainInput] = useState('');
  const [missingIdx, setMissingIdx] = useState(0);
  const [missingScore, setMissingScore] = useState(0);
  const [liveMissingWord, setLiveMissingWord] = useState<any>(null);

  const loadAndroidMissingWord = () => {
    apiRequest('/games/missing-letter')
      .then((w) => setLiveMissingWord(w))
      .catch(() => {});
  };

  useEffect(() => {
    if (user && tab === 'puzzle' && androidGameMode === 'missing' && !liveMissingWord) {
      loadAndroidMissingWord();
    }
  }, [user?.id, tab, androidGameMode]);

  // Puzzle / Stage state
  const [daily, setDaily] = useState<any>(null);
  const [selectedIdx, setSelectedIdx] = useState<number[]>([]);
  const [winnerPopup, setWinnerPopup] = useState<WinnerPopupData | null>(null);
  const [noChanceOpen, setNoChanceOpen] = useState(false);

  // Wallet state
  const [wallet, setWallet] = useState<any>(null);
  const [txs, setTxs] = useState<any[]>([]);
  const [units, setUnits] = useState(1);
  const [rzpOrder, setRzpOrder] = useState<RazorpayOrderData | null>(null);
  const [customInr, setCustomInr] = useState(100);
  const [withdrawCoins, setWithdrawCoins] = useState(5000);
  const [payoutUpi, setPayoutUpi] = useState('player@upi');
  const [androidWithdrawWarn, setAndroidWithdrawWarn] = useState('');

  // Settings state
  const [displayName, setDisplayName] = useState('');
  const [sfx, setSfx] = useState(() => soundEngine.isSfxEnabled());
  const [music, setMusic] = useState(() => soundEngine.isMusicEnabled());
  const [musicVol, setMusicVol] = useState(() => Math.round(soundEngine.getMusicVolume() * 100));
  const [sfxVol, setSfxVol] = useState(() => Math.round(soundEngine.getSfxVolume() * 100));
  const [copied, setCopied] = useState(false);
  const [settingsView, setSettingsView] = useState<
    'menu' | 'profile' | 'audio' | 'transactions' | 'location' | 'permissions' | 'terms' | 'privacy'
  >('menu');
  const [settingsTxFilter, setSettingsTxFilter] = useState<'all' | 'added' | 'rewards' | 'spent'>('all');

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setSfx(soundEngine.isSfxEnabled());
      setMusic(soundEngine.isMusicEnabled());
      setMusicVol(Math.round(soundEngine.getMusicVolume() * 100));
      setSfxVol(Math.round(soundEngine.getSfxVolume() * 100));
    });
  }, []);

  // Run 3-second splash with live character swapping + loading bar
  useEffect(() => {
    if (!showSplash) return;
    setSplashProgress(0);
    setSplashLetters(['Z', 'Y', 'P', 'W', 'O', 'R', 'D', '⚡']);
    let tick = 0;
    const totalTicks = 10; // 10 * 300ms = 3000ms (3 seconds)
    const interval = window.setInterval(() => {
      tick += 1;
      setSplashProgress(Math.min(100, Math.round((tick / totalTicks) * 100)));
      setSplashLetters((prev) => {
        const next = [...prev];
        const a = tick % 4;
        const b = (a + 1) % 4;
        const c = 4 + (tick % 4);
        const d = 4 + ((tick + 1) % 4);
        [next[a], next[b]] = [next[b], next[a]];
        [next[c], next[d]] = [next[d], next[c]];
        setSwapHighlight([a, c]);
        return next;
      });
      if (tick >= totalTicks) {
        clearInterval(interval);
        setShowSplash(false);
      }
    }, 300);
    return () => clearInterval(interval);
  }, [showSplash]);

  const pushAndroidNotification = (
    channel: 'Matches' | 'Rewards' | 'Referrals',
    title: string,
    body: string,
  ) => {
    if (!permissions.notifications) return;
    const item: LocalAndroidNotif = {
      id: `${Date.now()}-${Math.random()}`,
      channel,
      title,
      body,
      time: 'Now',
      unread: true,
    };
    setNotifications((prev) => [item, ...prev].slice(0, 12));
    soundEngine.notify();
    setHeadsUp(item);
    setTimeout(() => {
      setHeadsUp((curr) => (curr?.id === item.id ? null : curr));
    }, 3200);
  };

  const loadAndroidCrossword = async (lvl: number) => {
    try {
      const b = await apiRequest(`/crossword/level/${lvl}`);
      setCwBoard(b);
      setCwLevel(b.levelNumber);
      setCwEntries({ ...(b.prefilledCells || {}) });
      setCwCorrectWords([]);
      setCwRevealedHintIds([]);
      setCwHintText('');
      if (b.words?.[0]) {
        setCwSelectedWordId(b.words[0].id);
        setCwSelectedCell({ row: b.words[0].startRow, col: b.words[0].startCol });
      }
    } catch {
      // ignore
    }
  };

  const loadAuthenticatedData = async () => {
    try {
      const [d, w, t, serverNotifs, sm, sp, rw, nr, lb, ol, mh, ps] = await Promise.all([
        apiRequest('/puzzles/daily'),
        apiRequest('/wallet'),
        apiRequest('/wallet/transactions'),
        apiRequest('/notifications'),
        apiRequest('/stages/map'),
        apiRequest('/stages/current'),
        apiRequest('/leaderboard/recent-winners'),
        apiRequest('/referrals/rooms'),
        apiRequest('/leaderboard/rankings?scope=india'),
        apiRequest('/crossword/lobbies'),
        apiRequest('/leaderboard/my-history'),
        apiRequest('/users/search?q='),
      ]);
      setDaily(d);
      setWallet(w);
      setTxs(t);
      setStageMap(sm);
      setStagePuzzle(sp);
      setRecentWinners(rw?.winners || []);
      setNetworkRooms(nr);
      setLeaderboardEntries(lb?.entries || []);
      setOpenLobbies(ol || []);
      setMyHistory(mh);
      setPlayerResults(Array.isArray(ps) ? ps : []);
      if (mh?.summary?.stateName) setRankState(mh.summary.stateName);
      if (!cwBoard) {
        loadAndroidCrossword(1);
      }
      if (Array.isArray(serverNotifs) && serverNotifs.length > 0) {
        setNotifications(
          serverNotifs.map((n: any) => ({
            id: n.id,
            channel: 'Rewards' as const,
            title: n.title,
            body: n.body,
            time: new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            unread: !n.isRead,
          })),
        );
      }
    } catch {
      // ignore if session expired
    }
  };

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      loadAuthenticatedData();
    } else {
      setDaily(null);
      setWallet(null);
      setTxs([]);
    }
  }, [user?.id]);

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setForgotResult(null);
    setBusy(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      soundEngine.correct();
      setForgotResult(res);
    } catch (err: any) {
      soundEngine.wrong();
      setAuthError(err.message || 'Email validation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCustomPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (newCustomPass.length < 6) {
      setAuthError('Custom password must be at least 6 characters');
      return;
    }
    if (newCustomPass !== confirmCustomPass) {
      setAuthError('Passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/auth/update-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword: newCustomPass }),
      });
      soundEngine.correct();
      setNewCustomPass('');
      setConfirmCustomPass('');
      await refreshUser();
      setStatus('Custom password updated! Welcome back to ZypWord.');
      pushAndroidNotification('Rewards', 'Password Updated', 'Your custom password is active. Continue playing!');
    } catch (err: any) {
      soundEngine.wrong();
      setAuthError(err.message || 'Could not update password');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (authMode !== 'register') {
      setAvailCheck({ usernameAvailable: null, emailAvailable: null, usernameMessage: null, emailMessage: null });
      return;
    }
    const u = username.trim();
    const em = email.trim();
    if (u.length < 3 && !em.includes('@')) {
      setAvailCheck({ usernameAvailable: null, emailAvailable: null, usernameMessage: null, emailMessage: null });
      return;
    }
    const t = window.setTimeout(() => {
      const qs = new URLSearchParams();
      if (u.length >= 3) qs.set('username', u);
      if (em.includes('@')) qs.set('email', em);
      apiRequest(`/auth/check-availability?${qs.toString()}`)
        .then(setAvailCheck)
        .catch(() => {});
    }, 350);
    return () => clearTimeout(t);
  }, [authMode, username, email]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authMode === 'register') {
      if (password.length < 6) {
        setAuthError('Password must be at least 6 characters');
        return;
      }
      if (password !== confirmRegPass) {
        setAuthError('Passwords do not match');
        return;
      }
    }
    setBusy(true);
    try {
      const payload =
        authMode === 'login'
          ? { emailOrUsername: email, password }
          : {
              username,
              email,
              password,
              referralCode: referralCode.trim() || undefined,
            };
      const res = await apiRequest(`/auth/${authMode}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      soundEngine.correct();
      loginSuccess(res.accessToken, res.user);
      setStatus(`Signed in as PRO Player (${res.user.displayName})`);
      pushAndroidNotification('Rewards', 'Welcome, Pro Player!', `${res.user.coinBalance} Coins & ${res.user.playChances ?? 5} Daily Lives ready.`);
    } catch (err: any) {
      soundEngine.wrong();
      setAuthError(err.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const runWalletAction = async (
    fn: () => Promise<{ msg: string; channel?: 'Matches' | 'Rewards' | 'Referrals'; title?: string }>,
  ) => {
    setBusy(true);
    try {
      const out = await fn();
      soundEngine.correct();
      setStatus(out.msg);
      if (out.title) {
        pushAndroidNotification(out.channel || 'Rewards', out.title, out.msg);
      }
      await refreshUser();
      await loadAuthenticatedData();
    } catch (err: any) {
      soundEngine.wrong();
      const msg = err.message || 'Action failed';
      setStatus(msg);
      if (/play chance/i.test(msg)) setNoChanceOpen(true);
    } finally {
      setBusy(false);
    }
  };

  // Socket.IO live sync for Android Synchronized Crossword Lobby (50s wait, auto-start, private board, live progress, winner blast)
  useEffect(() => {
    if (!user) return;
    const socket = getArenaSocket();
    const onCwRoomState = (roomSnap: any) => {
      setActiveLobby(roomSnap);
      setLobbyPlayers(roomSnap.players || []);
      if (typeof roomSnap.lobbySecondsLeft === 'number') setLobbyWaitSec(roomSnap.lobbySecondsLeft);
    };
    const onCwTimer = (p: { secondsLeft: number }) => setLobbyWaitSec(p.secondsLeft);
    const onCwCountdown = (p: { secondsLeft: number; room?: any }) => {
      soundEngine.countdown();
      if (p.room) {
        setActiveLobby(p.room);
        setLobbyPlayers(p.room.players || []);
      }
      setLobbyCountdown(p.secondsLeft);
      setLobbyWaitSec(null);
      setTab('arena');
      setStatus(`Game starting in ${p.secondsLeft}...`);
    };
    const onCwStartBoard = (p: { board: any; room?: any }) => {
      setLobbyCountdown(null);
      setLobbyWaitSec(null);
      if (p.room) {
        setActiveLobby(p.room);
        setLobbyPlayers(p.room.players || []);
      }
      setLobbyBoard(p.board);
      setLobbyMatchOver(false);
      setLobbyEntries({ ...(p.board?.prefilledCells || {}) });
      setLobbyCorrectWords([]);
      setTab('arena');
      if (p.board?.words?.[0]) {
        setLobbySelWordId(p.board.words[0].id);
        setLobbySelCell({ row: p.board.words[0].startRow, col: p.board.words[0].startCol });
      }
      setStatus(`Live Crossword Started! Fill all words to win!`);
    };
    const onCwFinished = (p: any) => {
      setLobbyCountdown(null);
      setLobbyMatchOver(true);
      if (p.completedSolution) setLobbyEntries(p.completedSolution);
      if (p.players) setLobbyPlayers(p.players);
      if (p.draw) {
        soundEngine.loss();
        setStatus('⏱️ Time Up — Match Draw!');
      } else if (p.winner) {
        setWinnerPopup({
          winnerName: p.winner.displayName || p.winner.username,
          subtitle: p.reason || `Won Lobby ${p.roomCode} (70% Pot Winner)`,
          coinsAwarded: p.coinsAwarded ?? 0,
          gemsAwarded: p.gemsAwarded ?? 5,
          xpAwarded: p.xpAwarded ?? 150,
          isLoser: p.winner.userId !== user.id,
          completedWords: p.completedWords || [],
          actionLabel: 'Back to Lobby →',
        });
        setStatus(`🏆 ${p.winner.displayName || p.winner.username} won +${p.coinsAwarded} Coins!`);
      }
      refreshUser();
      apiRequest('/crossword/lobbies').then(setOpenLobbies).catch(() => {});
    };
    const onCwCancelled = (p: { reason: string; refundedCoins: number }) => {
      soundEngine.loss();
      setActiveLobby(null);
      setLobbyBoard(null);
      setLobbyWaitSec(null);
      setLobbyCountdown(null);
      setStatus(`Cancelled • Refunded ${p.refundedCoins}C`);
      refreshUser();
      apiRequest('/crossword/lobbies').then(setOpenLobbies).catch(() => {});
    };
    const onLobbiesUpdated = (list: any[]) => {
      if (Array.isArray(list)) setOpenLobbies(list);
    };
    socket.on('cw:room_state', onCwRoomState);
    socket.on('cw:timer', onCwTimer);
    socket.on('cw:countdown', onCwCountdown);
    socket.on('cw:start_board', onCwStartBoard);
    socket.on('cw:finished', onCwFinished);
    socket.on('cw:cancelled', onCwCancelled);
    socket.on('cw:lobbies_updated', onLobbiesUpdated);
    return () => {
      socket.off('cw:room_state', onCwRoomState);
      socket.off('cw:timer', onCwTimer);
      socket.off('cw:countdown', onCwCountdown);
      socket.off('cw:start_board', onCwStartBoard);
      socket.off('cw:finished', onCwFinished);
      socket.off('cw:cancelled', onCwCancelled);
      socket.off('cw:lobbies_updated', onLobbiesUpdated);
    };
  }, [user?.id]);

  // Continuous live lobby sync every 5 seconds while viewing Android Lobby directory
  useEffect(() => {
    if (!user || tab !== 'arena' || activeLobby) return;
    const t = setInterval(() => {
      apiRequest(`/crossword/lobbies${roomCode.trim() ? `?q=${encodeURIComponent(roomCode.trim())}` : ''}`)
        .then(setOpenLobbies)
        .catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [user?.id, tab, !!activeLobby, roomCode]);

  // Real-time room sync heartbeat & reconnect re-join while inside an active lobby
  useEffect(() => {
    if (!user || !activeLobby?.roomCode) return;
    const code = activeLobby.roomCode;
    const socket = getArenaSocket();
    const syncRoom = () => {
      socket.emit('cw:sync', { roomCode: code }, (res: any) => {
        if (!res?.ok || !res.room) return;
        setActiveLobby(res.room);
        setLobbyPlayers(res.room.players || []);
        if (typeof res.room.lobbySecondsLeft === 'number') {
          setLobbyWaitSec(res.room.lobbySecondsLeft);
        }
        if (typeof res.room.countdownSec === 'number') {
          setLobbyCountdown(res.room.countdownSec);
          setLobbyWaitSec(null);
        }
        if (res.board && !lobbyBoard) {
          setLobbyCountdown(null);
          setLobbyWaitSec(null);
          setLobbyBoard(res.board);
          setLobbyMatchOver(false);
          setLobbyEntries({ ...(res.board?.prefilledCells || {}) });
          setTab('arena');
          if (res.board?.words?.[0]) {
            setLobbySelWordId(res.board.words[0].id);
            setLobbySelCell({ row: res.board.words[0].startRow, col: res.board.words[0].startCol });
          }
        }
        if (res.finishedPayload && !lobbyMatchOver) {
          const p = res.finishedPayload;
          setLobbyCountdown(null);
          setLobbyMatchOver(true);
          if (p.completedSolution) setLobbyEntries(p.completedSolution);
          if (p.players) setLobbyPlayers(p.players);
          if (p.winner) {
            setWinnerPopup({
              winnerName: p.winner.displayName || p.winner.username,
              subtitle: p.reason || `Won Lobby ${p.roomCode}`,
              coinsAwarded: p.coinsAwarded ?? 0,
              gemsAwarded: p.gemsAwarded ?? 5,
              xpAwarded: p.xpAwarded ?? 150,
              isLoser: p.winner.userId !== user.id,
              completedWords: p.completedWords || [],
              actionLabel: 'Back to Lobby →',
            });
          }
          refreshUser();
        }
      });
    };
    syncRoom();
    socket.on('connect', syncRoom);
    const interval = window.setInterval(syncRoom, 2000);
    return () => {
      socket.off('connect', syncRoom);
      clearInterval(interval);
    };
  }, [user?.id, activeLobby?.roomCode, !!lobbyBoard, lobbyMatchOver]);

  useEffect(() => {
    if (lobbyWaitSec === null || lobbyWaitSec <= 0) return;
    const t = setInterval(() => setLobbyWaitSec((s) => (s !== null ? Math.max(0, s - 1) : null)), 1000);
    return () => clearInterval(t);
  }, [lobbyWaitSec !== null]);

  const createAndroidLobby = () => {
    if (lobbyActionMsg) return;
    setLobbyErrorMsg('');
    setLobbyActionMsg('Creating...');
    const guard = window.setTimeout(() => {
      setLobbyActionMsg(null);
      setLobbyErrorMsg('Connection slow — please try again.');
    }, 6000);
    const socket = getArenaSocket();
    socket.emit(
      'cw:create',
      {
        difficulty: lobbyDifficulty,
        maxPlayers: lobbyMaxPlayers,
        entryFeeCoins: lobbyFee,
      },
      (res: any) => {
        clearTimeout(guard);
        setLobbyActionMsg(null);
        if (!res?.ok) {
          soundEngine.wrong();
          const msg = res?.error || 'Could not create lobby';
          setStatus(msg);
          setLobbyErrorMsg(msg);
          if (/play chance/i.test(msg)) setNoChanceOpen(true);
          return;
        }
        soundEngine.coinUse();
        setLobbyErrorMsg('');
        setActiveLobby(res.room);
        setLobbyPlayers(res.room.players || []);
        setLobbyBoard(null);
        setLobbyCountdown(null);
        setLobbyWaitSec(res.room.lobbySecondsLeft ?? 50);
        setRoomCode('');
        setStatus(`Room ${res.room.roomCode} live • waiting to join players`);
        refreshUser();
        apiRequest('/crossword/lobbies').then(setOpenLobbies).catch(() => {});
      },
    );
  };

  const joinAndroidLobby = (codeOverride?: string) => {
    const target = (codeOverride || roomCode).trim().toUpperCase();
    if (!target || lobbyActionMsg) return;
    setLobbyErrorMsg('');
    setLobbyActionMsg(`Joining ${target}...`);
    const guard = window.setTimeout(() => {
      setLobbyActionMsg(null);
      setLobbyErrorMsg('Connection slow — please tap Join again.');
    }, 6000);
    const socket = getArenaSocket();
    socket.emit('cw:join', { roomCode: target }, (res: any) => {
      clearTimeout(guard);
      setLobbyActionMsg(null);
      if (!res?.ok) {
        soundEngine.wrong();
        const msg = res?.error || 'Lobby not found';
        setStatus(msg);
        setLobbyErrorMsg(msg);
        if (/play chance/i.test(msg)) setNoChanceOpen(true);
        return;
      }
      soundEngine.coinUse();
      setLobbyErrorMsg('');
      setActiveLobby(res.room);
      setLobbyPlayers(res.room.players || []);
      setLobbyWaitSec(res.room.lobbySecondsLeft ?? 50);
      setLobbyBoard(res.board || null);
      setRoomCode('');
      setStatus(`Joined ${res.room.roomCode}`);
      refreshUser();
    });
  };

  const leaveAndroidLobby = () => {
    if (!activeLobby) return;
    const socket = getArenaSocket();
    socket.emit('cw:leave', { roomCode: activeLobby.roomCode }, () => {
      setActiveLobby(null);
      setLobbyPlayers([]);
      setLobbyBoard(null);
      setLobbyWaitSec(null);
      setLobbyCountdown(null);
      setStatus('Left lobby (entry coins stay in pot)');
      apiRequest('/crossword/lobbies').then(setOpenLobbies).catch(() => {});
    });
  };

  const enterLobbyBoardLetter = (ch: string) => {
    if (!lobbyBoard || !lobbySelCell || !activeLobby || lobbyMatchOver) return;
    soundEngine.click();
    const next = { ...lobbyEntries, [`${lobbySelCell.row},${lobbySelCell.col}`]: ch.toUpperCase() };
    setLobbyEntries(next);

    // Auto-advance within active word
    const activeW = lobbyBoard.words?.find((w: any) => w.id === lobbySelWordId);
    if (activeW) {
      const cells = Array.from({ length: activeW.length }).map((_, i) => ({
        row: activeW.direction === 'H' ? activeW.startRow : activeW.startRow + i,
        col: activeW.direction === 'H' ? activeW.startCol + i : activeW.startCol,
      }));
      const idx = cells.findIndex((c) => c.row === lobbySelCell.row && c.col === lobbySelCell.col);
      if (idx >= 0 && idx < cells.length - 1) setLobbySelCell(cells[idx + 1]);
    }

    // Silent live progress check (never leaks letters to opponents; auto-wins if all filled correctly!)
    getArenaSocket().emit('cw:progress', { roomCode: activeLobby.roomCode, cells: next }, (res: any) => {
      if (res?.correctWords) setLobbyCorrectWords(res.correctWords);
    });
  };

  const shareAndroidWhatsApp = (code: string, fee: number, pot: number) => {
    const msg = encodeURIComponent(`🎮 ZypWord\n🔑 Room: ${code}\n🪙 Entry: ${fee}C | 🏆 Win: ${Math.floor((pot || fee * 3) * 0.7)}C\n👉 ${window.location.origin}/?room=${code}`);
    window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const handleCreateOrJoin = () => (roomCode.trim() ? joinAndroidLobby() : createAndroidLobby());

  const dailyLetters = daily ? daily.scrambled.split('') : [];
  const builtWord = selectedIdx.map((i) => dailyLetters[i]).join('');

  const handleSolveDaily = () =>
    runWalletAction(async () => {
      if (!daily || !builtWord) throw new Error('Tap the letters to form the word');
      const res = await apiRequest(`/puzzles/${daily.id}/solve`, {
        method: 'POST',
        body: JSON.stringify({ answer: builtWord }),
      });
      if (!res.correct) throw new Error(res.message || 'Incorrect word, try again!');
      setSelectedIdx([]);
      setWinnerPopup({
        winnerName: user?.displayName || 'Pro Player',
        subtitle: `Solved Daily Surge (${res.word})!`,
        coinsAwarded: res.coinsAwarded || 100,
        gemsAwarded: 1,
        xpAwarded: res.xpAwarded || 80,
      });
      return {
        channel: 'Rewards',
        title: 'Daily Surge Solved!',
        msg: res.alreadyRewardedToday
          ? `Solved ${res.word}! Daily bonus already claimed today.`
          : `Solved ${res.word}! +${res.coinsAwarded} Coins & +${res.xpAwarded} XP`,
      };
    });

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    runWalletAction(async () => {
      await apiRequest('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, soundEnabled: sfx, musicEnabled: music }),
      });
      return {
        channel: 'Rewards',
        title: 'Settings Saved',
        msg: 'Player profile & mobile permissions saved!',
      };
    });
  };

  const unreadCount = notifications.filter((n) => n.unread).length;
  const isPlayingFullscreenGame = Boolean(
    (tab === 'arena' && lobbyBoard) || (tab === 'puzzle' && androidGameMode !== 'catalog'),
  );

  return (
    <div
      style={
        fullScreenMobile
          ? {
              width: '100vw',
              height: '100dvh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }
          : {
              display: 'grid',
              gridTemplateColumns: 'minmax(350px, 410px) minmax(0, 1fr)',
              gap: 26,
              alignItems: 'start',
            }
      }
    >
      <WinnerPopup
        data={winnerPopup}
        onClose={() => {
          setWinnerPopup(null);
          if (lobbyMatchOver) {
            setActiveLobby(null);
            setLobbyBoard(null);
            setLobbyPlayers([]);
            setLobbyMatchOver(false);
            setTab('arena');
          }
        }}
      />
      <NoPlayChanceModal
        open={noChanceOpen}
        onClose={() => setNoChanceOpen(false)}
        onUnlocked={() => setStatus('+1 Play Chance unlocked (1 Gem)!')}
        onOpenWallet={() => setTab('wallet')}
      />
      <RazorpayCheckoutModal
        order={rzpOrder}
        onClose={() => setRzpOrder(null)}
        onSuccess={async (res) => {
          setStatus(
            `Razorpay ${res.paymentId} • ${
              res.coinsCredited > 0 ? `+${res.coinsCredited} Coins` : `+${res.gemsCredited} Gems`
            }`,
          );
          pushAndroidNotification(
            'Rewards',
            'Razorpay Payment Verified!',
            res.coinsCredited > 0
              ? `₹${res.amountInr} → +${res.coinsCredited} Coins credited.`
              : `₹${res.amountInr} → +${res.gemsCredited} Gems credited.`,
          );
          await refreshUser();
          await loadAuthenticatedData();
        }}
      />
      {/* Android Device Body Frame (edge-to-edge full screen on real mobile browsers) */}
      <div
        style={
          fullScreenMobile
            ? {
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
              }
            : {
                margin: '0 auto',
                width: 390,
                maxWidth: '100%',
                borderRadius: 46,
                padding: 12,
                background: 'linear-gradient(155deg, #25335c, #0a1024 60%, #1d1638)',
                border: '3px solid rgba(0,245,255,0.55)',
                boxShadow: '0 28px 70px rgba(0,0,0,0.72), 0 0 42px rgba(0,245,255,0.2)',
              }
        }
      >
        <div
          style={{
            background: 'radial-gradient(circle at 20% 8%, rgba(119,59,255,0.28), transparent 45%), radial-gradient(circle at 85% 15%, rgba(54,229,255,0.2), transparent 45%), #090B1A',
            borderRadius: fullScreenMobile ? 0 : 36,
            height: fullScreenMobile ? '100%' : 760,
            flex: fullScreenMobile ? 1 : undefined,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {/* Android Heads-Up Gaming Notification Banner (aligned cleanly below sticky HUD) */}
          {headsUp && !showSplash && (
            <div
              className="winner-popup-card"
              onClick={() => {
                setHeadsUp(null);
                setNotifOpen(true);
              }}
              style={{
                position: fullScreenMobile ? 'fixed' : 'absolute',
                top: fullScreenMobile ? 'calc(76px + env(safe-area-inset-top, 0px))' : 76,
                left: 12,
                right: 12,
                zIndex: 60,
                padding: '10px 13px',
                borderRadius: 16,
                background: 'rgba(12, 18, 42, 0.96)',
                backdropFilter: 'blur(12px)',
                border: '1.5px solid var(--neon-cyan)',
                boxShadow: '0 14px 32px rgba(0,0,0,0.75), 0 0 18px rgba(54,229,255,0.25)',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--neon-cyan)', marginBottom: 2 }}>
                <span>ZYPWORD • {headsUp.channel.toUpperCase()}</span>
                <span>{headsUp.time}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.8rem', color: '#fff' }}>{headsUp.title}</div>
              <div style={{ fontSize: '0.72rem', color: '#b7c7e8' }}>{headsUp.body}</div>
            </div>
          )}

          {/* Android Pull-Down Notification Center Drawer */}
          {notifOpen && !showSplash && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 35,
                background: 'rgba(6, 9, 20, 0.95)',
                backdropFilter: 'blur(12px)',
                padding: '16px 16px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-display text-cyan" style={{ fontSize: '0.88rem' }}>
                  ANDROID NOTIFICATION CENTER
                </span>
                <button
                  className="btn-ghost"
                  style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                  onClick={() => {
                    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
                    setNotifOpen(false);
                  }}
                >
                  Close
                </button>
              </div>
              <div style={{ fontSize: '0.7rem', color: '#8ea2c9' }}>
                Channels Active: <strong>Matches</strong> • <strong>Rewards &amp; Trophies</strong> • <strong>Referrals</strong>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: '#121A36',
                      border: n.unread ? '1px solid var(--neon-cyan)' : '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--neon-magenta)', marginBottom: 3 }}>
                      <span>{n.channel}</span>
                      <span className="text-muted">{n.time}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{n.title}</div>
                    <div className="text-muted" style={{ fontSize: '0.74rem', marginTop: 2 }}>{n.body}</div>
                  </div>
                ))}
              </div>
              <button
                className="btn-neon btn-magenta"
                style={{ fontSize: '0.76rem' }}
                onClick={() =>
                  pushAndroidNotification(
                    'Matches',
                    '1v1 Pro Duel Invite!',
                    'Blaze Vector challenged you to a 100 Coin ZypWord duel!',
                  )
                }
              >
                Send Test Gaming Notification
              </button>
            </div>
          )}

          {/* Android System Status Bar (shown only inside Desktop phone simulator) */}
          {!fullScreenMobile && (
            <div
              style={{
                padding: '12px 20px 8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.72rem',
                color: '#93a3c7',
                flexShrink: 0,
              }}
            >
              <span>23:40</span>
              <div style={{ width: 76, height: 16, borderRadius: 999, background: '#111830' }} />
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Wifi size={11} className="text-green" /> 5G • 100%
              </span>
            </div>
          )}

          {/* 0. 3-SECOND ANIMATED SPLASH SCREEN (WITH FLOATING COINS ANIMATION) */}
          {showSplash ? (
            <div
              style={{
                position: 'relative',
                flex: 1,
                padding: '24px 22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                gap: 18,
                overflow: 'hidden',
              }}
            >
              {/* Animated Rising & Spinning Golden Coins Shower */}
              {[
                { left: '8%', bottom: 20, delay: '0s', size: '1.3rem', icon: '🪙' },
                { left: '20%', bottom: 60, delay: '0.35s', size: '1.1rem', icon: '🪙' },
                { left: '34%', bottom: 10, delay: '0.7s', size: '1.45rem', icon: '🪙' },
                { left: '48%', bottom: 40, delay: '0.18s', size: '1.15rem', icon: '💎' },
                { left: '62%', bottom: 15, delay: '0.52s', size: '1.4rem', icon: '🪙' },
                { left: '76%', bottom: 55, delay: '0.9s', size: '1.2rem', icon: '🪙' },
                { left: '88%', bottom: 25, delay: '0.28s', size: '1.35rem', icon: '🪙' },
                { left: '15%', bottom: 120, delay: '0.62s', size: '1.05rem', icon: '✨' },
                { left: '82%', bottom: 130, delay: '0.45s', size: '1.15rem', icon: '💎' },
              ].map((c, idx) => (
                <div
                  key={`splash-coin-${idx}`}
                  className="coin-float"
                  style={{
                    left: c.left,
                    bottom: c.bottom,
                    animationDelay: c.delay,
                    fontSize: c.size,
                    filter: 'drop-shadow(0 0 10px rgba(255,202,87,0.75))',
                    zIndex: 0,
                  }}
                >
                  {c.icon}
                </div>
              ))}
              <span
                className="badge-pill"
                style={{
                  background: 'rgba(0,245,255,0.14)',
                  color: 'var(--neon-cyan)',
                  border: '1px solid rgba(0,245,255,0.45)',
                }}
              >
                <Zap size={12} /> ANDROID KOTLIN EDITION
              </span>

              <div>
                <h1 className="font-display" style={{ fontSize: '1.65rem', marginBottom: 6 }}>
                  <span className="text-cyan">ZYP</span>
                  <span className="text-magenta">WORD</span>
                </h1>
                <p className="text-muted" style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
                  2–10 Player Real-Time Word Battles • 10,000 Progressive Levels • 1v1 Pro Duels • Trophies &amp; Gems
                </p>
              </div>

              {/* Word Character Swapping Animation */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '10px 0' }}>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                  {splashLetters.slice(0, 4).map((ch, idx) => (
                    <div
                      key={`top-${idx}`}
                      className="letter-tile"
                      style={{
                        width: 52,
                        height: 54,
                        fontSize: '1.35rem',
                        transform: swapHighlight[0] === idx ? 'translateY(-6px) scale(1.08)' : 'none',
                        borderColor: swapHighlight[0] === idx ? 'var(--neon-magenta)' : 'var(--neon-cyan)',
                        transition: 'transform 0.22s ease, border-color 0.22s ease',
                      }}
                    >
                      {ch}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                  {splashLetters.slice(4, 8).map((ch, idx) => (
                    <div
                      key={`bot-${idx}`}
                      className="letter-tile"
                      style={{
                        width: 52,
                        height: 54,
                        fontSize: '1.35rem',
                        transform: swapHighlight[1] === idx + 4 ? 'translateY(6px) scale(1.08)' : 'none',
                        borderColor: swapHighlight[1] === idx + 4 ? 'var(--neon-gold)' : 'var(--neon-magenta)',
                        transition: 'transform 0.22s ease, border-color 0.22s ease',
                      }}
                    >
                      {ch}
                    </div>
                  ))}
                </div>
              </div>

              {/* Loading Game Screen Progress Bar */}
              <div style={{ width: '100%', marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 6 }}>
                  <span className="text-cyan" style={{ fontWeight: 700 }}>Loading Game...</span>
                  <span className="text-gold" style={{ fontWeight: 700 }}>{splashProgress}%</span>
                </div>
                <div style={{ height: 9, borderRadius: 999, background: '#121A36', overflow: 'hidden', border: '1px solid rgba(0,245,255,0.3)' }}>
                  <div
                    style={{
                      width: `${splashProgress}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, var(--neon-cyan), var(--neon-magenta), var(--neon-gold))',
                      transition: 'width 0.25s linear',
                    }}
                  />
                </div>
                <div className="text-muted" style={{ fontSize: '0.7rem', marginTop: 10 }}>
                  {user ? 'Session detected → Launching Home Screen...' : 'Checking session → Opening Login Screen...'}
                </div>
              </div>
            </div>
          ) : !user ? (
            /* 1. SIMPLE GAMING AUTH SCREEN (LOGIN DEFAULT + BOTTOM REGISTER + FORGOT PASSWORD) */
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '16px 20px 24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 14,
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: 4 }}>
                <span
                  className="badge-pill"
                  style={{
                    background: 'rgba(255,46,151,0.18)',
                    color: '#ff8cc6',
                    border: '1px solid rgba(255,46,151,0.5)',
                    marginBottom: 8,
                  }}
                >
                  <Crown size={12} className="text-gold" /> PRO PLAYER ARENA
                </span>
                <h2 className="font-display" style={{ fontSize: '1.35rem', marginBottom: 4 }}>
                  <span className="text-cyan">ZYP</span><span className="text-magenta">WORD</span>
                </h2>
                <p className="text-muted" style={{ fontSize: '0.76rem' }}>
                  {authMode === 'login'
                    ? 'Sign in with your Pro Player account to play and earn money'
                    : authMode === 'register'
                    ? 'Create your Pro account (+100 Coins & 5 Daily Lives)'
                    : 'Enter your registered email to receive a 1-hour temporary password'}
                </p>
              </div>

              {authMode === 'forgot' ? (
                <form onSubmit={handleForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input
                    id="android-forgot-email"
                    name="email"
                    type="email"
                    className="neon-input"
                    placeholder="Registered Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  {authError && (
                    <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,46,151,0.18)', color: '#ff99cc', fontSize: '0.78rem' }}>
                      {authError}
                    </div>
                  )}
                  <button type="submit" className="btn-neon btn-magenta" disabled={busy}>
                    {busy ? 'Sending...' : 'Send Reset Link & 1-Hr Temp Password'}
                  </button>

                  {forgotResult && (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: 'rgba(34,243,163,0.1)',
                        border: '1px solid var(--neon-green)',
                        fontSize: '0.75rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div className="text-green" style={{ fontWeight: 700 }}>{forgotResult.message}</div>
                      <div>
                        Temp Password (expires in 1 hr):{' '}
                        <strong className="font-display text-gold">{forgotResult.devEmailPreview?.tempPassword}</strong>
                      </div>
                      <button
                        type="button"
                        className="btn-neon"
                        style={{ padding: '7px 10px', fontSize: '0.74rem', marginTop: 4 }}
                        onClick={() => {
                          setPassword(forgotResult.devEmailPreview?.tempPassword || '');
                          setAuthMode('login');
                          setAuthError('');
                        }}
                      >
                        Use Temp Password to Sign In →
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ marginTop: 6, fontSize: '0.78rem' }}
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      setForgotResult(null);
                    }}
                  >
                    ← Back to Login
                  </button>
                </form>
              ) : (
                <>
                  <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {authMode === 'register' && (
                      <div>
                        <input
                          id="android-username"
                          name="username"
                          className="neon-input"
                          placeholder="Player Username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          required
                        />
                        {availCheck.usernameMessage && (
                          <div style={{ color: '#FF5268', fontSize: '0.72rem', fontWeight: 700, marginTop: 4 }}>
                            ✗ {availCheck.usernameMessage}
                          </div>
                        )}
                        {availCheck.usernameAvailable === true && (
                          <div style={{ color: '#29E68C', fontSize: '0.72rem', fontWeight: 700, marginTop: 4 }}>
                            ✓ Username available
                          </div>
                        )}
                      </div>
                    )}
                    <div>
                      <input
                        id="android-email"
                        name="email"
                        className="neon-input"
                        placeholder={authMode === 'login' ? 'Email or Username' : 'Email Address'}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                      {authMode === 'register' && availCheck.emailMessage && (
                        <div style={{ color: '#FF5268', fontSize: '0.72rem', fontWeight: 700, marginTop: 4 }}>
                          ✗ {availCheck.emailMessage}
                        </div>
                      )}
                      {authMode === 'register' && availCheck.emailAvailable === true && (
                        <div style={{ color: '#29E68C', fontSize: '0.72rem', fontWeight: 700, marginTop: 4 }}>
                          ✓ Email available
                        </div>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="android-password"
                        name="password"
                        type={showPass ? 'text' : 'password'}
                        autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                        className="neon-input"
                        style={{ paddingRight: 42 }}
                        placeholder={authMode === 'login' ? 'Password' : 'Password (min 6 chars)'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                        style={{
                          position: 'absolute',
                          right: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: 4,
                        }}
                      >
                        {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {authMode === 'register' && (
                      <input
                        id="android-confirm-reg-password"
                        name="confirmRegPassword"
                        type={showPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        className="neon-input"
                        placeholder="Confirm Password"
                        value={confirmRegPass}
                        onChange={(e) => setConfirmRegPass(e.target.value)}
                        required
                      />
                    )}
                    {authMode === 'register' && (
                      <input
                        id="android-referral"
                        name="referralCode"
                        className="neon-input"
                        placeholder="Referral Code (Optional)"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      />
                    )}

                    {authMode === 'login' && (
                      <div style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('forgot');
                            setAuthError('');
                            setForgotResult(null);
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--neon-cyan)',
                            fontSize: '0.76rem',
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                        >
                          Forgot Password?
                        </button>
                      </div>
                    )}

                    {authError && (
                      <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,46,151,0.18)', color: '#ff99cc', fontSize: '0.78rem' }}>
                        {authError}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn-neon btn-magenta"
                      disabled={
                        busy ||
                        (authMode === 'register' &&
                          (availCheck.usernameAvailable === false || availCheck.emailAvailable === false))
                      }
                    >
                      <Sparkles size={15} /> {busy ? 'Please wait...' : authMode === 'login' ? 'Sign In & Play' : 'Register (+100 Coins)'}
                    </button>
                  </form>

                  {/* Simple Bottom Switcher: Register button below Login */}
                  <div
                    style={{
                      marginTop: 8,
                      paddingTop: 14,
                      borderTop: '1px solid rgba(255,255,255,0.1)',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                      {authMode === 'login' ? 'New to ZypWord?' : 'Already have a Pro account?'}
                    </span>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ width: '100%', fontSize: '0.8rem' }}
                      onClick={() => {
                        setAuthMode(authMode === 'login' ? 'register' : 'login');
                        setAuthError('');
                      }}
                    >
                      {authMode === 'login' ? 'Register New Player Account' : 'Back to Sign In'}
                    </button>

                    {/* Compact Android APK Icon-Only Download Attached at Bottom Center */}
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'auto', paddingTop: 26, paddingBottom: 4 }}>
                      <a
                        href="/downloads/zypword-android.apk"
                        download="ZypWord-Android.apk"
                        title="Download ZypWord Android APK"
                        aria-label="Download ZypWord Android APK"
                        onClick={() => soundEngine.click()}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 10,
                          background: 'rgba(61, 220, 132, 0.14)',
                          border: '1px solid rgba(61, 220, 132, 0.5)',
                          boxShadow: '0 0 12px rgba(61, 220, 132, 0.22)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textDecoration: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="#3DDC84">
                          <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.637.637 0 0 0-.83.22l-1.88 3.24a11.463 11.463 0 0 0-8.94 0L5.65 5.67a.643.643 0 0 0-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 0 0 1 18h22a10.78 10.78 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
                        </svg>
                      </a>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : user.mustChangePassword ? (
            /* 1B. MANDATORY CUSTOM PASSWORD UPDATE AFTER TEMPORARY PASSWORD LOGIN */
            <div
              style={{
                flex: 1,
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 14,
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <span className="badge-pill" style={{ background: 'rgba(255,209,102,0.18)', color: 'var(--neon-gold)', marginBottom: 8 }}>
                  TEMPORARY PASSWORD USED
                </span>
                <h3 className="font-display text-cyan" style={{ fontSize: '1.2rem', marginBottom: 6 }}>
                  SET CUSTOM PASSWORD
                </h3>
                <p className="text-muted" style={{ fontSize: '0.78rem' }}>
                  Update your temporary password with a custom password to continue playing.
                </p>
              </div>
              <form onSubmit={handleUpdateCustomPassword} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ position: 'relative' }}>
                  <input
                    id="android-new-pass"
                    name="newPassword"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="neon-input"
                    style={{ paddingRight: 42 }}
                    placeholder="New Custom Password (min 6 chars)"
                    value={newCustomPass}
                    onChange={(e) => setNewCustomPass(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: 4,
                    }}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <input
                  id="android-confirm-pass"
                  name="confirmPassword"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="neon-input"
                  placeholder="Confirm Custom Password"
                  value={confirmCustomPass}
                  onChange={(e) => setConfirmCustomPass(e.target.value)}
                  required
                />
                {authError && (
                  <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,46,151,0.18)', color: '#ff99cc', fontSize: '0.78rem' }}>
                    {authError}
                  </div>
                )}
                <button type="submit" className="btn-neon btn-magenta" disabled={busy}>
                  {busy ? 'Updating...' : 'Update Password & Continue →'}
                </button>
              </form>
            </div>
          ) : (
            /* 2. AUTHENTICATED ANDROID APP BODY — Full-Screen Scrollable UI + Floating Transparent HUD */
            <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {/* Floating Sticky Transparent 2027 AAA Top HUD (hidden during full-screen gameplay so zero overlap) */}
              {!isPlayingFullscreenGame && (
              <div
                style={{
                  position: fullScreenMobile ? 'fixed' : 'absolute',
                  top: fullScreenMobile ? 'calc(10px + env(safe-area-inset-top, 0px))' : 8,
                  left: 0,
                  right: 0,
                  zIndex: 50,
                  padding: '10px 16px 8px',
                  background: 'transparent',
                  borderBottom: 'none',
                  pointerEvents: 'none',
                }}
              >
                <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  {/* Top-Center Subtle Watermark ZYPWORD Logo */}
                  <div
                    className="font-display"
                    style={{
                      position: 'absolute',
                      top: 2,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      fontSize: '0.68rem',
                      fontWeight: 900,
                      letterSpacing: '0.2em',
                      opacity: 0.48,
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      textShadow: '0 0 12px rgba(54,229,255,0.45)',
                    }}
                  >
                    <span className="text-cyan">ZYP</span>
                    <span className="text-magenta">WORD</span>
                  </div>
                  {/* Left: Avatar + very small username + small Level • Trophies */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', pointerEvents: 'auto' }} onClick={() => setTab('settings')}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        background: 'linear-gradient(135deg, #36E5FF, #773BFF)',
                        border: '1.5px solid #FFCA57',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 900,
                        color: '#090B1A',
                        fontSize: '0.85rem',
                        flexShrink: 0,
                      }}
                    >
                      {user.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div style={{ lineHeight: 1.15, textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.68rem', color: '#F2F6FF' }}>{user.username || user.displayName}</div>
                      <div style={{ fontSize: '0.6rem', color: '#C5D3F0', marginTop: 1 }}>Level {user.level} • 🏆 {user.trophies ?? 0}</div>
                      <div style={{ width: 56, height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.16)', marginTop: 3, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, Math.round(((user.xp % 300) / 300) * 100))}%`, height: '100%', background: 'linear-gradient(90deg, #FFCA57, #36E5FF)' }} />
                      </div>
                    </div>
                  </div>

                  {/* Right: Vertical stacked compact transparent HUD pills */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, pointerEvents: 'auto' }}>
                    <button
                      type="button"
                      className="hud-currency-pill text-gold"
                      style={{ padding: '2px 4px 2px 7px', fontSize: '0.66rem' }}
                      onClick={() => setTab('wallet')}
                    >
                      <Coins size={10} /> {user.coinBalance}
                      <span className="hud-plus-btn" style={{ width: 14, height: 14, fontSize: '0.66rem' }}>+</span>
                    </button>
                    <button
                      type="button"
                      className="hud-currency-pill text-cyan"
                      style={{ padding: '2px 4px 2px 7px', fontSize: '0.66rem' }}
                      onClick={() => setTab('wallet')}
                    >
                      <Gem size={10} /> {user.gemBalance ?? 50}
                      <span className="hud-plus-btn" style={{ width: 14, height: 14, fontSize: '0.66rem' }}>+</span>
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button
                        type="button"
                        className="hud-currency-pill text-green"
                        style={{ padding: '2px 6px', fontSize: '0.66rem' }}
                        onClick={() => setTab('wallet')}
                        title="Daily Lives"
                      >
                        <Zap size={10} /> {user.playChances ?? 5}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(true)}
                        style={{
                          position: 'relative',
                          background: 'rgba(255,255,255,0.08)',
                          backdropFilter: 'blur(8px)',
                          border: '1px solid rgba(255,255,255,0.25)',
                          borderRadius: 999,
                          padding: '3px 6px',
                          color: 'var(--neon-cyan)',
                          cursor: 'pointer',
                        }}
                        title="Open Android Notification Center"
                      >
                        <Bell size={11} />
                        {unreadCount > 0 && (
                          <span
                            style={{
                              position: 'absolute',
                              top: -4,
                              right: -4,
                              background: 'var(--neon-red)',
                              color: '#fff',
                              borderRadius: '50%',
                              width: 13,
                              height: 13,
                              fontSize: '0.56rem',
                              fontWeight: 800,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {unreadCount}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              )}

              {/* Full-Screen Scrollable Screen Body (scrolls freely behind transparent HUD) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  overflowY: isPlayingFullscreenGame ? 'hidden' : 'auto',
                  padding: isPlayingFullscreenGame
                    ? 0
                    : fullScreenMobile
                    ? 'calc(94px + env(safe-area-inset-top, 0px)) 14px calc(86px + env(safe-area-inset-bottom, 0px))'
                    : '94px 14px 82px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                {status && (
                  <div
                    style={{
                      background: '#121A36',
                      borderRadius: 12,
                      padding: '9px 12px',
                      color: '#FFD166',
                      fontSize: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      border: '1px solid rgba(255,209,102,0.22)',
                    }}
                  >
                    <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
                    <span>{status}</span>
                  </div>
                )}

                {/* TAB 0: FULL 2027 AAA HOME DASHBOARD (SYNCED WITH WEB THEME FOR MOBILE & KOTLIN) */}
                {tab === 'home' && (
                  <>
                    {/* 1. Welcome & Pro Player Hero Card */}
                    <div
                      style={{
                        borderRadius: 18,
                        padding: '14px',
                        background: 'linear-gradient(145deg, rgba(34,42,96,0.95), rgba(18,22,52,0.96))',
                        border: '1.5px solid rgba(54,229,255,0.45)',
                        boxShadow: '0 8px 24px rgba(91, 33, 182, 0.35)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <span className="badge-pill" style={{ alignSelf: 'flex-start', background: 'rgba(34,243,163,0.14)', color: 'var(--neon-green)', fontSize: '0.6rem' }}>
                        <Zap size={10} /> 1v1 Pro Duels • ₹1 = 10 Coins • 25C / Referral
                      </span>
                      <div>
                        <div className="font-display" style={{ fontSize: '1.05rem', color: '#fff' }}>
                          Welcome back, <span className="text-cyan">{user.displayName}</span>
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.7rem', marginTop: 2 }}>
                          Play solo levels 1–10,000 or race live multiplayer crosswords.
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 7 }}>
                        <button
                          className="btn-neon btn-gold"
                          style={{ flex: 1, padding: '7px 10px', fontSize: '0.7rem' }}
                          onClick={() => {
                            soundEngine.click();
                            setAndroidGameMode('crossword');
                            setTab('puzzle');
                          }}
                        >
                          🎨 Picture Crossword →
                        </button>
                        <button
                          className="btn-ghost"
                          style={{ padding: '7px 10px', fontSize: '0.7rem' }}
                          onClick={() => {
                            soundEngine.click();
                            setAndroidGameMode('daily');
                            setTab('puzzle');
                          }}
                        >
                          Daily Surge
                        </button>
                      </div>

                      {/* Pro Level + ID + Ref Box */}
                      <div style={{ background: 'rgba(6,10,24,0.72)', borderRadius: 12, padding: '9px 10px', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', marginBottom: 4 }}>
                          <strong className="font-display text-cyan">PRO LVL {user.level}</strong>
                          <span className="text-muted">{user.xp} XP</span>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginBottom: 6 }}>
                          <div style={{ width: `${Math.min(100, Math.round(((user.xp % 300) / 300) * 100))}%`, height: '100%', background: 'linear-gradient(90deg, #36E5FF, #FF2E97)' }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', alignItems: 'center' }}>
                          <strong className="text-gold">🪙 {user.coinBalance.toLocaleString()} Coins (₹{(user.coinBalance / 10).toFixed(1)})</strong>
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.6rem', marginTop: 3 }}>
                          ID: <strong className="text-cyan">WRA-{user.id.slice(0, 6).toUpperCase()}</strong> • Ref: <strong className="text-magenta">{user.referralCode}</strong>
                        </div>
                      </div>
                    </div>

                    {/* BIG HEROIC LIVE MULTIPLAYER LOBBIES CARD WITH WINNING BALLOONS & COINS ANIMATION */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.coinEarn();
                        setTab('arena');
                      }}
                      style={{
                        position: 'relative',
                        overflow: 'hidden',
                        width: '100%',
                        minHeight: 162,
                        borderRadius: 22,
                        padding: '18px 16px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        background:
                          'radial-gradient(circle at 82% 18%, rgba(255,202,87,0.34), transparent 48%), radial-gradient(circle at 12% 85%, rgba(54,229,255,0.28), transparent 50%), linear-gradient(135deg, #161E54, #4C1D95 52%, #0F5E59)',
                        border: '2px solid #FFCA57',
                        boxShadow: '0 12px 34px rgba(255, 202, 87, 0.32), inset 0 2px 0 rgba(255,255,255,0.32)',
                        color: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      {/* Animated Rising Winning Balloons, Coins & Trophies */}
                      {[
                        { left: '8%', delay: '0s', icon: '🎈', size: '1.55rem' },
                        { left: '22%', delay: '0.9s', icon: '🪙', size: '1.25rem' },
                        { left: '38%', delay: '0.4s', icon: '🎈', size: '1.4rem' },
                        { left: '54%', delay: '1.4s', icon: '🏆', size: '1.2rem' },
                        { left: '70%', delay: '0.2s', icon: '🎈', size: '1.6rem' },
                        { left: '84%', delay: '1.1s', icon: '💎', size: '1.25rem' },
                        { left: '92%', delay: '0.6s', icon: '🪙', size: '1.2rem' },
                      ].map((b, idx) => (
                        <span
                          key={`lob-balloon-${idx}`}
                          className="balloon-float"
                          style={{
                            left: b.left,
                            bottom: -6,
                            animationDelay: b.delay,
                            fontSize: b.size,
                            filter: 'drop-shadow(0 0 10px rgba(255,202,87,0.8))',
                          }}
                        >
                          {b.icon}
                        </span>
                      ))}

                      <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span
                          className="badge-pill"
                          style={{
                            background: 'rgba(9, 11, 26, 0.65)',
                            border: '1px solid rgba(41, 230, 140, 0.65)',
                            color: '#29E68C',
                            fontSize: '0.66rem',
                            padding: '4px 10px',
                          }}
                        >
                          <span className="live-pulse-dot" /> {openLobbies.length || 5} LIVE LOBBIES
                        </span>
                        <span
                          className="badge-pill"
                          style={{
                            background: 'rgba(255, 202, 87, 0.22)',
                            border: '1px solid rgba(255, 202, 87, 0.65)',
                            color: '#FFCA57',
                            fontSize: '0.64rem',
                            padding: '4px 9px',
                          }}
                        >
                          🏆 WIN BIG COINS
                        </span>
                      </div>

                      <div style={{ position: 'relative', zIndex: 2 }}>
                        <div className="font-display" style={{ fontSize: '1.22rem', lineHeight: 1.15, textShadow: '0 2px 10px rgba(0,0,0,0.55)' }}>
                          LIVE MULTIPLAYER LOBBIES
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#E2ECFF', marginTop: 4, fontWeight: 600 }}>
                          3–10 Live Players • Up to 5,00,000C Entry • Play Until Solved
                        </div>
                      </div>

                      <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: '0.66rem', color: '#A5F3FC', fontWeight: 800 }}>
                          ⚡ Instant Winner Payout
                        </span>
                        <span
                          className="shimmer-btn"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '7px 14px',
                            borderRadius: 12,
                            background: 'linear-gradient(160deg, #FFD66B, #F59E0B)',
                            color: '#1A1002',
                            fontWeight: 900,
                            fontSize: '0.76rem',
                            boxShadow: '0 4px 0 #9A4E04',
                          }}
                        >
                          <Play size={14} /> JOIN LOBBY
                        </span>
                      </div>
                    </button>

                    {/* 2. 4 Unique Gaming-Style 3D Mode Cards with Textured Backgrounds & Watermarks */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {[
                        {
                          icon: '🎨',
                          title: 'CROSSWORD',
                          sub: 'Live Solo & MP Boards',
                          tag: '18K+ WORDS',
                          tile: 'tile-gold',
                          bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.38), transparent 48%), linear-gradient(155deg, #FFD66B, #F59E0B 62%, #B45309)',
                          onClick: () => {
                            setAndroidGameMode('crossword');
                            setTab('puzzle');
                          },
                        },
                        {
                          icon: '🎮',
                          title: 'ALL 10 GAMES',
                          sub: 'Chain • Rush • Missing',
                          tag: 'TOP 10',
                          tile: 'tile-purple',
                          bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.28), transparent 48%), linear-gradient(155deg, #A78BFA, #773BFF 62%, #4C1D95)',
                          onClick: () => {
                            setAndroidGameMode('catalog');
                            setTab('puzzle');
                          },
                        },
                        {
                          icon: '👑',
                          title: 'ARENA LOBBY',
                          sub: '3–10 & 1v1 Matches',
                          tag: `${openLobbies.length || 5} LIVE`,
                          tile: 'tile-blue',
                          bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.3), transparent 48%), linear-gradient(155deg, #36E5FF, #2563EB 62%, #1E3A8A)',
                          onClick: () => setTab('arena'),
                        },
                        {
                          icon: '🏆',
                          title: 'DAILY RANKS',
                          sub: 'Live Top Podium',
                          tag: 'INDIA',
                          tile: 'tile-green',
                          bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.3), transparent 48%), linear-gradient(155deg, #42F5A1, #16A34A 62%, #14532D)',
                          onClick: () => setTab('ranks'),
                        },
                      ].map((c) => (
                        <button
                          key={c.title}
                          type="button"
                          className={`game-tile-3d ${c.tile} gaming-card-texture`}
                          style={{
                            padding: '13px 11px',
                            minHeight: 106,
                            background: c.bg,
                            position: 'relative',
                            overflow: 'hidden',
                          }}
                          onClick={() => {
                            soundEngine.click();
                            c.onClick();
                          }}
                        >
                          {/* Subtle Big Watermark Background Emblem */}
                          <span
                            style={{
                              position: 'absolute',
                              right: -6,
                              bottom: -10,
                              fontSize: '3.6rem',
                              opacity: 0.18,
                              pointerEvents: 'none',
                              transform: 'rotate(-10deg)',
                            }}
                          >
                            {c.icon}
                          </span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', position: 'relative', zIndex: 2 }}>
                            <span style={{ fontSize: '1.45rem', lineHeight: 1 }}>{c.icon}</span>
                            <span style={{ fontSize: '0.56rem', fontWeight: 900, padding: '2px 6px', borderRadius: 999, background: 'rgba(9,11,26,0.38)', color: '#fff' }}>
                              {c.tag}
                            </span>
                          </div>
                          <div style={{ position: 'relative', zIndex: 2, marginTop: 8 }}>
                            <div className="font-display" style={{ fontSize: '0.82rem', fontWeight: 900 }}>{c.title}</div>
                            <div style={{ fontSize: '0.62rem', opacity: 0.92, fontWeight: 700, marginTop: 1 }}>{c.sub}</div>
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* 3. 10,000-Level Progressive Stage Chain */}
                    {stageMap && (
                      <div style={{ background: '#121A36', borderRadius: 16, padding: 12, border: '1px solid rgba(54,229,255,0.35)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          <span className="badge-pill" style={{ background: 'rgba(0,245,255,0.16)', color: 'var(--neon-cyan)', fontSize: '0.58rem' }}>
                            LVL {stageMap.currentStage} / {stageMap.maxStage.toLocaleString()}
                          </span>
                          <span className="badge-pill" style={{ background: 'rgba(34,243,163,0.16)', color: 'var(--neon-green)', fontSize: '0.58rem' }}>
                            ● {stageMap.livePlayersOnCurrentStep} LIVE
                          </span>
                          <span className="badge-pill" style={{ background: 'rgba(255,209,102,0.18)', color: 'var(--neon-gold)', fontSize: '0.58rem' }}>
                            🏆 {stageMap.trophies} / {stageMap.maxTrophies}
                          </span>
                        </div>
                        <div className="font-display" style={{ fontSize: '0.74rem' }}>
                          LEVEL CHAIN — <span className="text-magenta">{stageMap.currentTier.tierName}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn-neon"
                            style={{ flex: 1, padding: '6px 8px', fontSize: '0.66rem' }}
                            onClick={() =>
                              runWalletAction(async () => {
                                await apiRequest('/wallet/buy-chances', { method: 'POST', body: JSON.stringify({ option: 'gems_1' }) });
                                return { channel: 'Rewards', title: 'New Life!', msg: '+1 New Life (10 Gems)' };
                              })
                            }
                          >
                            ⚡ +1 Life (10G)
                          </button>
                          <button
                            type="button"
                            className="btn-neon btn-magenta"
                            style={{ flex: 1, padding: '6px 8px', fontSize: '0.66rem' }}
                            onClick={() => {
                              setAndroidGameMode('stage');
                              setTab('puzzle');
                            }}
                          >
                            ▶ Play Lvl {stageMap.currentStage}
                          </button>
                        </div>
                        <LevelChainGrid
                          stageMap={stageMap}
                          compact
                          onPlayCurrent={() => {
                            setAndroidGameMode('stage');
                            setTab('puzzle');
                          }}
                        />
                      </div>
                    )}

                    {/* 4. Network Referral Rooms (Squad Rooms) */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 12, border: '1px solid rgba(119,59,255,0.4)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="font-display text-cyan" style={{ fontSize: '0.76rem' }}>NETWORK REFERRAL ROOMS</span>
                        <span className="text-gold" style={{ fontSize: '0.62rem', fontWeight: 700 }}>+25C / ref</span>
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.64rem' }}>
                        Code: <strong className="text-magenta">{user.referralCode}</strong> • Network: <strong>{networkRooms?.networkCount ?? 0}</strong>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-neon btn-magenta"
                          style={{ flex: 1, padding: '6px 8px', fontSize: '0.66rem' }}
                          onClick={() => {
                            setLobbyFee(50);
                            setTab('arena');
                          }}
                        >
                          + Host Room (50C)
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '6px 10px', fontSize: '0.66rem' }}
                          onClick={() => {
                            navigator.clipboard?.writeText(user.referralCode);
                            soundEngine.click();
                            setStatus(`Copied referral code ${user.referralCode}`);
                          }}
                        >
                          Invite Friends
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {(openLobbies || []).slice(0, 4).map((r: any) => (
                          <div key={r.roomCode} style={{ padding: '7px 9px', borderRadius: 10, background: 'rgba(9,11,26,0.75)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                            <div>
                              <strong className="font-display text-cyan">{r.roomCode}</strong>
                              <div className="text-muted" style={{ fontSize: '0.6rem' }}>
                                {r.playerCount ?? 0}/{r.maxPlayers ?? 6} live • Entry: {r.entryFeeCoins}C
                              </div>
                            </div>
                            <button type="button" className="btn-neon" style={{ padding: '4px 8px', fontSize: '0.62rem' }} onClick={() => { setTab('arena'); joinAndroidLobby(r.roomCode); }}>
                              Join Lobby
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 5. 1-on-1 Pro Player Challenge (Search by User ID or Username) */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 12, border: '1px solid rgba(255,46,151,0.38)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div className="font-display text-magenta" style={{ fontSize: '0.74rem' }}>
                        ⚔️ 1-ON-1 PRO CHALLENGE
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                        {[50, 100, 250, 500].map((fee) => (
                          <button key={fee} type="button" className={duelFee === fee ? 'btn-neon btn-gold' : 'btn-ghost'} style={{ padding: '4px', fontSize: '0.64rem' }} onClick={() => setDuelFee(fee)}>
                            {fee}C
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <input
                          className="neon-input"
                          style={{ padding: '6px 9px', fontSize: '0.72rem' }}
                          placeholder="Search Username / User ID..."
                          value={playerQuery}
                          onChange={async (e) => {
                            const q = e.target.value;
                            setPlayerQuery(q);
                            const res = await apiRequest(`/users/search?q=${encodeURIComponent(q)}`).catch(() => []);
                            setPlayerResults(Array.isArray(res) ? res : []);
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {playerResults.slice(0, 4).map((p: any) => (
                          <div key={p.userId} style={{ padding: '7px 9px', borderRadius: 10, background: 'rgba(9,11,26,0.75)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                            <div>
                              <div style={{ fontWeight: 700 }}>{p.displayName}</div>
                              <div className="text-muted" style={{ fontSize: '0.58rem' }}>@{p.username} • {p.shortId} • LVL {p.level}</div>
                            </div>
                            <button
                              type="button"
                              className="btn-neon btn-magenta"
                              style={{ padding: '4px 8px', fontSize: '0.62rem' }}
                              onClick={() => {
                                setLobbyFee(duelFee);
                                setTab('arena');
                                setStatus(`Ready to challenge @${p.username} (${duelFee}C)`);
                              }}
                            >
                              1v1 ({duelFee}C)
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 6. Live Winners — Last 1 Hour */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 12, border: '1px solid rgba(255,202,87,0.35)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span className="font-display text-gold" style={{ fontSize: '0.72rem' }}>🏆 LIVE WINNERS (1 HR)</span>
                        <button type="button" className="btn-ghost" style={{ padding: '3px 7px', fontSize: '0.6rem' }} onClick={() => setTab('ranks')}>
                          Full Ranks →
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {recentWinners.slice(0, 4).map((w: any) => (
                          <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', padding: '5px 7px', borderRadius: 8, background: 'rgba(9,11,26,0.65)' }}>
                            <span><strong>{w.maskedName}</strong> <span className="text-cyan">({w.maskedUserId})</span></span>
                            <span className="text-gold" style={{ fontWeight: 800 }}>+{w.prizeCoins}C</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 7. 4 Quick Career Stat Cards */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                      {[
                        { label: 'Coin Wallet', value: user.coinBalance.toLocaleString(), cls: 'text-gold' },
                        { label: 'Arena Matches', value: user.totalMatches ?? myHistory?.summary?.totalMatches ?? 0, cls: 'text-cyan' },
                        { label: 'Total Victories', value: user.totalWins ?? myHistory?.summary?.totalWins ?? 0, cls: 'text-green' },
                        { label: 'Best Streak', value: `${user.bestStreak ?? myHistory?.summary?.bestStreak ?? 0}x`, cls: 'text-magenta' },
                      ].map((s) => (
                        <div key={s.label} style={{ background: '#121A36', borderRadius: 12, padding: '9px 10px', border: '1px solid rgba(255,255,255,0.08)' }}>
                          <div className="text-muted" style={{ fontSize: '0.6rem' }}>{s.label}</div>
                          <div className={`font-display ${s.cls}`} style={{ fontSize: '0.96rem', marginTop: 2 }}>{s.value}</div>
                        </div>
                      ))}
                    </div>

                    {/* 8. Game Modes + Open Coin-Pot Rooms + Referrals */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 12, border: '1px solid rgba(54,229,255,0.28)', display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div className="font-display text-cyan" style={{ fontSize: '0.74rem' }}>GAME MODES</div>
                      {[
                        { title: 'Word Rush Classic', desc: 'Unscramble glowing neon words faster than 2–10 rivals.', mode: 'stage' as const },
                        { title: 'Cyber Blitz', desc: 'High-voltage sci-fi & tech vocabulary sprint.', mode: 'crossword' as const },
                        { title: 'Daily Surge', desc: 'Daily brain teaser for bonus coins and XP.', mode: 'daily' as const },
                      ].map((gm) => (
                        <div key={gm.title} style={{ padding: '8px 9px', borderRadius: 10, background: 'rgba(9,11,26,0.75)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.72rem' }}>{gm.title}</div>
                            <div className="text-muted" style={{ fontSize: '0.6rem' }}>{gm.desc}</div>
                          </div>
                          <button type="button" className="btn-neon" style={{ padding: '5px 9px', fontSize: '0.64rem' }} onClick={() => { setAndroidGameMode(gm.mode); setTab('puzzle'); }}>
                            Play
                          </button>
                        </div>
                      ))}
                    </div>

                    <div style={{ background: '#121A36', borderRadius: 16, padding: 12, border: '1px solid rgba(255,202,87,0.32)', display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="font-display text-gold" style={{ fontSize: '0.74rem' }}>OPEN COIN-POT ROOMS</span>
                        <button type="button" className="btn-ghost" style={{ padding: '3px 7px', fontSize: '0.62rem' }} onClick={() => setTab('arena')}>Lobby →</button>
                      </div>
                      {openLobbies.slice(0, 4).map((r: any) => (
                        <div key={r.roomCode} style={{ padding: '7px 9px', borderRadius: 10, background: 'rgba(9,11,26,0.75)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                          <div>
                            <strong className="font-display text-cyan">{r.roomCode} • ARENA</strong>
                            <div className="text-muted" style={{ fontSize: '0.6rem' }}>Entry: {(r.entryFeeCoins || 0).toLocaleString()}C • 🏆 Win {Math.floor((r.entryFeeCoins || 0) * (r.maxPlayers || 3) * 0.7).toLocaleString()}C</div>
                          </div>
                          <button type="button" className="btn-neon btn-gold" style={{ padding: '4px 9px', fontSize: '0.64rem' }} onClick={() => { setTab('arena'); joinAndroidLobby(r.roomCode); }}>
                            Join
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Referrals Footer CTA */}
                    <div style={{ background: 'linear-gradient(135deg, rgba(119,59,255,0.28), rgba(54,229,255,0.18))', borderRadius: 14, padding: 11, border: '1px solid rgba(119,59,255,0.5)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.72rem' }}>Invite friends for +25 Coins / referral</div>
                        <div className="text-muted" style={{ fontSize: '0.62rem' }}>Code: <strong>{user.referralCode}</strong></div>
                      </div>
                      <button type="button" className="btn-neon btn-magenta" style={{ padding: '6px 10px', fontSize: '0.66rem' }} onClick={() => setTab('wallet')}>
                        Referrals
                      </button>
                    </div>
                  </>
                )}

                {/* TAB 1: LIVE SYNCHRONIZED CROSSWORD LOBBY (SEARCH/COPY CODE, 50s AUTO-START, PRIVATE BOARD + PROGRESS) */}
                {tab === 'arena' && (
                  <>
                    {activeLobby ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {/* Top Bar: Icon-only Leave + Copy Code + WhatsApp Share */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 5 }}>
                          <button
                            type="button"
                            className="btn-ghost"
                            title={lobbyBoard ? 'Leave Game' : 'Leave Lobby'}
                            style={{ padding: '6px 8px', borderColor: '#FF5268', color: '#ff8a9b' }}
                            onClick={leaveAndroidLobby}
                          >
                            <ArrowLeft size={14} />
                          </button>
                          <button
                            type="button"
                            className="badge-pill"
                            style={{ background: 'rgba(54,229,255,0.18)', color: 'var(--neon-cyan)', fontSize: '0.68rem', border: '1px solid rgba(54,229,255,0.4)', cursor: 'pointer' }}
                            onClick={() => {
                              navigator.clipboard?.writeText(activeLobby.roomCode);
                              soundEngine.click();
                              setStatus(`Copied ${activeLobby.roomCode}`);
                            }}
                            title="Copy Lobby Code"
                          >
                            <Copy size={11} /> {activeLobby.roomCode}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            title="Share on WhatsApp"
                            style={{ padding: '6px 8px', borderColor: '#25D366', color: '#25D366' }}
                            onClick={() => shareAndroidWhatsApp(activeLobby.roomCode, activeLobby.entryFeeCoins || 0, activeLobby.prizePoolCoins || 0)}
                          >
                            <Share2 size={14} />
                          </button>
                        </div>

                        {/* Winning Prize + Live Status */}
                        <div style={{ background: '#121A36', borderRadius: 14, padding: 10, textAlign: 'center', border: '1px solid rgba(255,202,87,0.45)' }}>
                          <div className="font-display text-gold" style={{ fontSize: '0.8rem' }}>
                            🏆 WINNING PRIZE: {Math.floor((activeLobby.prizePoolCoins || (activeLobby.entryFeeCoins || 0) * (activeLobby.maxPlayers || 3)) * 0.7).toLocaleString()} COINS
                          </div>
                          {lobbyCountdown !== null ? (
                            <div className="font-display text-cyan" style={{ fontSize: '1.1rem', marginTop: 4 }}>
                              🚀 STARTING IN {lobbyCountdown}...
                            </div>
                          ) : !lobbyBoard ? (
                            <div className="text-cyan" style={{ fontSize: '0.7rem', marginTop: 3, fontWeight: 700 }}>
                              ⏳ Game will start in {lobbyWaitSec ?? 50}s — waiting to join players ({lobbyPlayers.filter((p) => !p.left).length}/{activeLobby.maxPlayers || 3})
                            </div>
                          ) : (
                            <div className="text-green" style={{ fontSize: '0.68rem', marginTop: 2, fontWeight: 700 }}>
                              🎨 LIVE BOARD • Solve privately — 1st to complete wins!
                            </div>
                          )}
                        </div>

                        {/* FULL-SCREEN ALL-SEATS 3..2..1 COUNTDOWN OVERLAY */}
                        {lobbyCountdown !== null && !lobbyBoard && (
                          <div
                            style={{
                              position: fullScreenMobile ? 'fixed' : 'absolute',
                              inset: 0,
                              zIndex: 80,
                              background: 'radial-gradient(circle at 50% 35%, rgba(119,59,255,0.42), rgba(9,11,26,0.97) 72%)',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 24,
                              gap: 18,
                              textAlign: 'center',
                            }}
                          >
                            <div className="badge-pill" style={{ background: 'rgba(255,202,87,0.2)', color: 'var(--neon-gold)', border: '1px solid var(--neon-gold)' }}>
                              🏆 WIN {Math.floor((activeLobby.prizePoolCoins || (activeLobby.entryFeeCoins || 0) * (activeLobby.maxPlayers || 3)) * 0.7).toLocaleString()} COINS
                            </div>
                            <div className="font-display text-cyan" style={{ fontSize: '0.95rem', letterSpacing: '0.16em' }}>
                              ALL SEATS READY • LAUNCHING CROSSBOARD
                            </div>
                            <div
                              key={lobbyCountdown}
                              className="font-display text-gold trophy-bounce"
                              style={{
                                fontSize: '5.5rem',
                                lineHeight: 1,
                                textShadow: '0 0 40px rgba(255,202,87,0.8), 0 0 70px rgba(54,229,255,0.45)',
                              }}
                            >
                              {lobbyCountdown}
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 320 }}>
                              {lobbyPlayers.filter((p) => !p.left).map((p) => (
                                <span key={p.userId} className="badge-pill" style={{ background: 'rgba(41,230,140,0.16)', color: '#29E68C', border: '1px solid rgba(41,230,140,0.45)' }}>
                                  ● {p.displayName || p.username}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* AUTO-DISPLAYED FULL-SCREEN LIVE SYNCHRONIZED CROSSWORD BOARD */}
                        {lobbyBoard ? (
                          <div
                            style={{
                              position: fullScreenMobile ? 'fixed' : 'absolute',
                              inset: 0,
                              zIndex: 75,
                              background: 'radial-gradient(circle at 20% 10%, rgba(119,59,255,0.28), transparent 45%), #090B1A',
                              padding: fullScreenMobile ? 'calc(16px + env(safe-area-inset-top, 0px)) 14px calc(16px + env(safe-area-inset-bottom, 0px))' : '14px',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: 10,
                              overflowY: 'auto',
                            }}
                          >
                            {/* Full-Screen 2-Column Top Bar (Left: Back + Player/Prize, Right: Coins + Words Solved) */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 10, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  title="Leave Game"
                                  style={{ padding: '6px 9px', borderColor: '#FF5268', color: '#ff8a9b', flexShrink: 0 }}
                                  onClick={leaveAndroidLobby}
                                >
                                  <ArrowLeft size={14} />
                                </button>
                                <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                                  <div className="font-display text-gold" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    🏆 WIN {Math.floor((activeLobby.prizePoolCoins || (activeLobby.entryFeeCoins || 0) * (activeLobby.maxPlayers || 3)) * 0.7).toLocaleString()}C
                                  </div>
                                  <div className="text-muted" style={{ fontSize: '0.64rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    @{user.username} • {activeLobby.roomCode}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                                <span className="font-display text-gold" style={{ fontSize: '0.72rem' }}>
                                  🪙 {user.coinBalance.toLocaleString()} • <span className="text-green">{lobbyCorrectWords.length}/{lobbyBoard.words?.length || 0}</span>
                                </span>
                                {(() => {
                                  const aw = lobbyBoard.words?.find((w: any) => w.id === lobbySelWordId) || lobbyBoard.words?.[0];
                                  return aw?.anagramHint ? (
                                    <div style={{ fontSize: '0.64rem', color: '#36E5FF', fontWeight: 800, letterSpacing: '0.1em' }}>
                                      🔤 {aw.anagramHint}
                                    </div>
                                  ) : null;
                                })()}
                              </div>
                            </div>

                            {/* Private Synchronized Grid (Full-Screen Centered & Auto-Scaled for All Android Screens) */}
                            <div style={{ flex: 1, width: '100%', overflowX: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                              <div
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns: `repeat(${lobbyBoard.cols}, ${Math.max(26, Math.min(38, Math.floor(324 / Math.max(4, lobbyBoard.cols))))}px)`,
                                  gap: lobbyBoard.cols >= 9 ? 3 : 5,
                                }}
                              >
                                {Array.from({ length: lobbyBoard.rows }).map((_, r) =>
                                  Array.from({ length: lobbyBoard.cols }).map((__, c) => {
                                    const k = `${r},${c}`;
                                    const cell = lobbyBoard.cells.find((x: any) => x.row === r && x.col === c);
                                    const clue = lobbyBoard.words.find((w: any) => w.clueRow === r && w.clueCol === c);
                                    if (cell) {
                                      const sel = lobbySelCell?.row === r && lobbySelCell?.col === c;
                                      const done = cell.wordIds.some((id: string) => lobbyCorrectWords.includes(id));
                                      const isPrefilled = Boolean(lobbyBoard.prefilledCells?.[k]);
                                      return (
                                        <button
                                          key={k}
                                          type="button"
                                          onClick={() => {
                                            setLobbySelCell({ row: r, col: c });
                                            setLobbySelWordId(cell.wordIds[0]);
                                          }}
                                          style={{
                                            width: 38,
                                            height: 38,
                                            borderRadius: 9,
                                            fontFamily: 'Orbitron, sans-serif',
                                            fontSize: '0.96rem',
                                            fontWeight: 800,
                                            color: done ? '#052814' : isPrefilled ? '#FFCA57' : '#fff',
                                            background: done ? '#29E68C' : sel ? '#36E5FF' : isPrefilled ? 'rgba(255,202,87,0.18)' : '#19224B',
                                            border: cell.isIntersection ? '1.5px solid #FFCA57' : isPrefilled ? '1.5px solid rgba(255,202,87,0.75)' : '1px solid rgba(54,229,255,0.45)',
                                            cursor: 'pointer',
                                          }}
                                        >
                                          {lobbyEntries[k] || ''}
                                        </button>
                                      );
                                    }
                                    if (clue) {
                                      const isSel = lobbySelWordId === clue.id;
                                      return (
                                        <button
                                          key={k}
                                          type="button"
                                          onClick={() => {
                                            setLobbySelWordId(clue.id);
                                            setLobbySelCell({ row: clue.startRow, col: clue.startCol });
                                          }}
                                          style={{
                                            width: 32,
                                            height: 32,
                                            borderRadius: 7,
                                            background: isSel ? 'rgba(54,229,255,0.28)' : 'rgba(119,59,255,0.28)',
                                            border: isSel ? '1px solid #36E5FF' : '1px solid #9D6BFF',
                                            color: '#FFCA57',
                                            fontWeight: 900,
                                            fontSize: '0.66rem',
                                            cursor: 'pointer',
                                          }}
                                        >
                                          {clue.number || ''}{clue.direction === 'H' ? '→' : '↓'}
                                        </button>
                                      );
                                    }
                                    return <div key={k} style={{ width: 32, height: 32 }} />;
                                  }),
                                )}
                              </div>
                            </div>

                            {/* Letter Bank (locked once match is finished) */}
                            {lobbyMatchOver ? (
                              <button
                                type="button"
                                className="btn-neon btn-gold"
                                style={{ width: '100%', padding: '9px', fontSize: '0.76rem' }}
                                onClick={() => {
                                  soundEngine.click();
                                  setActiveLobby(null);
                                  setLobbyBoard(null);
                                  setLobbyPlayers([]);
                                  setLobbyMatchOver(false);
                                  setTab('arena');
                                  apiRequest('/crossword/lobbies').then(setOpenLobbies).catch(() => {});
                                }}
                              >
                                Match Finished • Back to Lobby →
                              </button>
                            ) : (
                              <>
                                <CrosswordLetterBank
                                  compact
                                  letterBank={lobbyBoard.letterBank || []}
                                  letterCounts={lobbyBoard.letterCounts}
                                  entries={lobbyEntries}
                                  prefilledCells={lobbyBoard.prefilledCells}
                                  onPickLetter={enterLobbyBoardLetter}
                                  onBackspace={() => {
                                    if (!lobbySelCell) return;
                                    const prefilled = lobbyBoard.prefilledCells || {};
                                    const curK = `${lobbySelCell.row},${lobbySelCell.col}`;
                                    if (lobbyEntries[curK] && !prefilled[curK]) {
                                      const next = { ...lobbyEntries };
                                      delete next[curK];
                                      setLobbyEntries(next);
                                      return;
                                    }
                                    const w = lobbyBoard.words?.find((x: any) => x.id === lobbySelWordId);
                                    if (w) {
                                      const pos = w.direction === 'H' ? lobbySelCell.col - w.startCol : lobbySelCell.row - w.startRow;
                                      for (let i = pos - 1; i >= 0; i--) {
                                        const r = w.direction === 'H' ? w.startRow : w.startRow + i;
                                        const c = w.direction === 'H' ? w.startCol + i : w.startCol;
                                        const pk = `${r},${c}`;
                                        if (!prefilled[pk]) {
                                          setLobbySelCell({ row: r, col: c });
                                          if (lobbyEntries[pk]) {
                                            const next = { ...lobbyEntries };
                                            delete next[pk];
                                            setLobbyEntries(next);
                                          }
                                          break;
                                        }
                                      }
                                    }
                                  }}
                                />

                                <button
                                  type="button"
                                  className="btn-neon btn-gold"
                                  style={{ width: '100%', padding: '8px', fontSize: '0.74rem' }}
                                  onClick={() => {
                                    getArenaSocket().emit('cw:submit', { roomCode: activeLobby.roomCode, cells: lobbyEntries }, (res: any) => {
                                      if (res?.correctWords) setLobbyCorrectWords(res.correctWords);
                                      if (res && !res.solved) {
                                        soundEngine.wrong();
                                        setStatus(`${res.correctWords?.length || 0}/${lobbyBoard.words.length} words matched — keep going!`);
                                      }
                                    });
                                  }}
                                >
                                  Verify &amp; Claim Win
                                </button>
                              </>
                            )}

                            {/* LIVE PLAYER PROGRESS AT BOTTOM OF FULL-SCREEN CROSSBOARD */}
                            {lobbyPlayers.length > 0 && (
                              <div
                                style={{
                                  background: 'rgba(12, 18, 42, 0.88)',
                                  border: '1px solid rgba(54, 229, 255, 0.28)',
                                  borderRadius: 12,
                                  padding: '8px 10px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 6,
                                  maxHeight: 112,
                                  overflowY: 'auto',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.62rem', fontWeight: 800, color: '#98A7CD', letterSpacing: '0.08em' }}>
                                  <span>LIVE PLAYER PROGRESS ({lobbyPlayers.filter((p) => !p.left).length} PLAYING)</span>
                                  <span className="text-cyan">SYNCED LIVE</span>
                                </div>
                                {[...lobbyPlayers]
                                  .sort((a, b) => (b.progressPct || 0) - (a.progressPct || 0))
                                  .map((p: any) => {
                                    const pct = Math.min(100, Math.max(0, Number(p.progressPct || 0)));
                                    const barColor = p.left
                                      ? '#FF5268'
                                      : pct >= 80
                                      ? '#29E68C'
                                      : pct >= 40
                                      ? '#FFCA57'
                                      : '#FB923C';
                                    return (
                                      <div key={p.userId} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', fontWeight: 700 }}>
                                          <span style={{ color: p.left ? '#ff8ea0' : '#F2F6FF' }}>
                                            {p.displayName || p.username} {p.userId === user.id ? '(You)' : ''} {p.left ? '• LEFT' : ''}
                                          </span>
                                          <span style={{ color: barColor, fontWeight: 800 }}>{pct}%</span>
                                        </div>
                                        <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                                          <div style={{ width: `${pct}%`, height: '100%', background: barColor, transition: 'width 0.25s ease' }} />
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            {/* Waiting Room Player Seats */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                              {Array.from({ length: Math.min(activeLobby.maxPlayers || 3, 6) }).map((_, i) => {
                                const p = lobbyPlayers[i];
                                if (!p) {
                                  return (
                                    <div key={`s-${i}`} style={{ padding: 8, borderRadius: 10, border: '1px dashed rgba(255,255,255,0.18)', textAlign: 'center', fontSize: '0.62rem', color: '#7f8fb3', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                                      <span className="neon-spinner" style={{ width: 10, height: 10 }} />
                                      <span>Seat {i + 1}</span>
                                    </div>
                                  );
                                }
                                return (
                                  <div key={p.userId} style={{ padding: 7, borderRadius: 10, background: '#121A36', border: `1px solid ${p.left ? '#FF5268' : '#29E68C'}`, textAlign: 'center' }}>
                                    <div style={{ fontWeight: 800, fontSize: '0.68rem' }}>{p.displayName}</div>
                                    <div style={{ fontSize: '0.58rem', color: p.left ? '#FF5268' : '#29E68C', fontWeight: 800 }}>
                                      {p.left ? 'LEFT' : 'JOINED'}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {activeLobby.hostUserId === user.id && (
                              <button
                                type="button"
                                className="btn-neon btn-gold"
                                style={{ width: '100%', padding: '8px', fontSize: '0.72rem' }}
                                onClick={() => {
                                  getArenaSocket().emit('cw:start', { roomCode: activeLobby.roomCode, allowSolo: true }, (r: any) => {
                                    if (!r?.ok) {
                                      setStatus(r?.error || 'Cannot start');
                                    } else {
                                      setLobbyCountdown(3);
                                    }
                                  });
                                }}
                              >
                                START NOW
                              </button>
                            )}
                          </>
                        )}

                        {/* Live Warning-to-Green Player Progress List Below Board */}
                        <div style={{ background: '#121A36', borderRadius: 12, padding: 10 }}>
                          <div className="font-display text-cyan" style={{ fontSize: '0.66rem', marginBottom: 6 }}>LIVE PLAYER PROGRESS</div>
                          {lobbyPlayers.map((p) => {
                            const pct = Math.min(100, Math.round(p.progressPct || 0));
                            const color = p.left ? '#FF5268' : pct >= 70 ? '#29E68C' : pct >= 35 ? '#FFCA57' : '#FF5268';
                            return (
                              <div key={`ap-${p.userId}`} style={{ marginBottom: 5, opacity: p.left ? 0.55 : 1 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', marginBottom: 2 }}>
                                  <span>{p.displayName} {p.left ? '(LEFT)' : ''}</span>
                                  <strong style={{ color }}>{pct}%</strong>
                                </div>
                                <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                                  <div style={{ width: `${Math.max(4, pct)}%`, height: '100%', background: color, transition: 'width 0.25s ease' }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Compact Create Crossword Lobby Card */}
                        <div style={{ background: '#121A36', borderRadius: 16, padding: 12, border: '1px solid rgba(54,229,255,0.38)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span className="font-display text-cyan" style={{ fontSize: '0.76rem' }}>CREATE LOBBY</span>
                            <span className="text-gold" style={{ fontSize: '0.68rem', fontWeight: 800 }}>
                              🏆 Win {Math.floor(lobbyFee * lobbyMaxPlayers * 0.7).toLocaleString()}C
                            </span>
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                            {[3, 4, 6, 10].map((mp) => (
                              <button key={mp} type="button" className={lobbyMaxPlayers === mp ? 'btn-neon btn-magenta' : 'btn-ghost'} style={{ padding: '5px', fontSize: '0.64rem' }} onClick={() => setLobbyMaxPlayers(mp)}>
                                {mp}P
                              </button>
                            ))}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                            {(['soft', 'easy', 'hard'] as const).map((d) => (
                              <button key={d} type="button" className={lobbyDifficulty === d ? 'btn-neon' : 'btn-ghost'} style={{ padding: '5px', fontSize: '0.66rem', textTransform: 'uppercase' }} onClick={() => setLobbyDifficulty(d)}>
                                {d}
                              </button>
                            ))}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                            {[100, 500, 1000, 50000].map((f) => (
                              <button key={f} type="button" className={lobbyFee === f ? 'btn-neon btn-gold' : 'btn-ghost'} style={{ padding: '5px 3px', fontSize: '0.62rem' }} onClick={() => setLobbyFee(f)}>
                                {f >= 1000 ? `${f / 1000}K` : `${f}C`}
                              </button>
                            ))}
                          </div>
                          <input
                            type="number"
                            min={0}
                            max={500000}
                            step={50}
                            className="neon-input"
                            style={{ padding: '6px 8px', fontSize: '0.72rem' }}
                            placeholder="Custom Coins (up to 5,00,000)"
                            value={lobbyFee}
                            onChange={(e) => setLobbyFee(Math.min(500000, Math.max(0, Number(e.target.value) || 0)))}
                          />
                          <button type="button" className="btn-neon btn-gold" style={{ padding: '9px', fontSize: '0.76rem' }} disabled={!!lobbyActionMsg} onClick={createAndroidLobby}>
                            {lobbyActionMsg ? <><span className="neon-spinner" /> {lobbyActionMsg}</> : `+ CREATE LOBBY (${lobbyFee.toLocaleString()}C)`}
                          </button>
                          {lobbyErrorMsg && (
                            <div style={{ padding: '7px 9px', borderRadius: 9, background: 'rgba(255,82,104,0.2)', border: '1px solid var(--neon-red)', color: '#ffa2b0', fontSize: '0.68rem', fontWeight: 700 }}>
                              {lobbyErrorMsg}
                            </div>
                          )}
                        </div>

                        {/* Search / Paste Lobby Code + Sync Live Lobbies */}
                        <div style={{ background: '#121A36', borderRadius: 16, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <div style={{ display: 'flex', gap: 5 }}>
                            <input
                              id="android-room-code"
                              name="roomCode"
                              className="neon-input"
                              style={{ padding: '7px 9px', fontSize: '0.74rem' }}
                              placeholder="Search / Paste Lobby Code..."
                              value={roomCode}
                              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                            />
                            <button
                              type="button"
                              className="btn-neon"
                              title="Sync Live Lobbies"
                              style={{ padding: '7px 10px' }}
                              disabled={lobbiesSyncing}
                              onClick={() => {
                                soundEngine.click();
                                setLobbyErrorMsg('');
                                setLobbiesSyncing(true);
                                apiRequest(`/crossword/lobbies${roomCode.trim() ? `?q=${encodeURIComponent(roomCode.trim())}` : ''}`)
                                  .then(setOpenLobbies)
                                  .catch(() => {})
                                  .finally(() => setLobbiesSyncing(false));
                              }}
                            >
                              {lobbiesSyncing ? <span className="neon-spinner" /> : <RefreshCw size={14} />}
                            </button>
                          </div>
                          {lobbyErrorMsg && (
                            <div style={{ padding: '7px 9px', borderRadius: 9, background: 'rgba(255,82,104,0.2)', border: '1px solid var(--neon-red)', color: '#ffa2b0', fontSize: '0.68rem', fontWeight: 700 }}>
                              {lobbyErrorMsg}
                            </div>
                          )}

                          {(() => {
                            const q = roomCode.trim().toUpperCase();
                            const filtered = q
                              ? openLobbies.filter(
                                  (r) =>
                                    String(r.roomCode || '').toUpperCase().includes(q) ||
                                    String(r.name || '').toUpperCase().includes(q),
                                )
                              : openLobbies;
                            return (
                              <>
                                <div className="font-display text-gold" style={{ fontSize: '0.7rem' }}>
                                  {q ? `SEARCH RESULT (${filtered.length})` : `LIVE LOBBIES (${filtered.length})`}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                  {lobbiesSyncing ? (
                                    <div style={{ padding: 14, textAlign: 'center', fontSize: '0.72rem', color: 'var(--neon-cyan)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                                      <span className="neon-spinner" /> Loading lobbies...
                                    </div>
                                  ) : filtered.slice(0, 6).map((r) => (
                                    <div
                                      key={r.roomCode}
                                      onClick={() => joinAndroidLobby(r.roomCode)}
                                      style={{
                                        padding: '8px 9px',
                                        borderRadius: 10,
                                        background: 'rgba(9,11,26,0.8)',
                                        border: '1px solid rgba(54,229,255,0.28)',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: 6,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <div>
                                        <div className="font-display text-cyan" style={{ fontSize: '0.76rem' }}>
                                          {r.roomCode} • {r.name || 'Live Lobby'}
                                        </div>
                                        <div className="text-muted" style={{ fontSize: '0.64rem', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Users size={10} /> {r.playerCount ?? 0}/{r.maxPlayers ?? 6}</span>
                                          <span className="text-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Coins size={10} /> {(r.entryFeeCoins || 0).toLocaleString()}</span>
                                          <span className="text-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Trophy size={10} /> {Math.floor((r.entryFeeCoins || 0) * (r.maxPlayers || 3) * 0.7).toLocaleString()}</span>
                                        </div>
                                      </div>
                                      <div style={{ display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                                        <button type="button" className="btn-neon btn-gold" title="Join Lobby" style={{ padding: '6px 9px' }} onClick={() => joinAndroidLobby(r.roomCode)}>
                                          <Play size={13} />
                                        </button>
                                        <button type="button" className="btn-ghost" title="Share on WhatsApp" style={{ padding: '6px 7px', borderColor: '#25D366', color: '#25D366' }} onClick={() => shareAndroidWhatsApp(r.roomCode, r.entryFeeCoins || 0, r.prizePoolCoins || 0)}>
                                          <Share2 size={13} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                  {filtered.length === 0 && (
                                    <div className="text-muted" style={{ fontSize: '0.7rem', textAlign: 'center', padding: 10 }}>
                                      No lobby matched "{q}". Click Sync to refresh.
                                    </div>
                                  )}
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* TAB 2: ALL GAMES INSIDE ANDROID (CROSSWORD, STAGE CHAIN, DAILY SURGE, WORD CHAIN, MISSING LETTER, 10-GAME CATALOG) */}
                {tab === 'puzzle' && (
                  <>

                    {/* 1. FULL-SCREEN MOBILE PICTURE CROSSWORD */}
                    {androidGameMode === 'crossword' && cwBoard && (
                      <div
                        style={{
                          position: fullScreenMobile ? 'fixed' : 'absolute',
                          inset: 0,
                          zIndex: 75,
                          background: 'radial-gradient(circle at 20% 10%, rgba(119,59,255,0.28), transparent 45%), #090B1A',
                          padding: fullScreenMobile ? 'calc(16px + env(safe-area-inset-top, 0px)) 14px calc(16px + env(safe-area-inset-bottom, 0px))' : '14px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 10,
                          overflowY: 'auto',
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 8, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                            <button
                              type="button"
                              className="btn-ghost"
                              title="Back to Home"
                              style={{ padding: '6px 9px', flexShrink: 0 }}
                              onClick={() => setTab('home')}
                            >
                              <ArrowLeft size={14} />
                            </button>
                            <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                              <div className="font-display text-cyan" style={{ fontSize: '0.8rem' }}>
                                🎨 CROSSWORD L{cwBoard.levelNumber}
                              </div>
                              <div className="text-muted" style={{ fontSize: '0.64rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                @{user.username} • 🪙 {user.coinBalance.toLocaleString()}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => {
                                if ((user.playChances ?? 0) <= 0) setNoChanceOpen(true);
                              }}
                              title={(user.playChances ?? 0) <= 0 ? 'Tap to use 1 Gem for +1 Play Chance' : 'Play Chances'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                padding: '3px 7px',
                                borderRadius: 999,
                                fontSize: '0.64rem',
                                fontWeight: 800,
                                background: (user.playChances ?? 0) <= 0 ? 'rgba(255,82,104,0.24)' : 'rgba(41,230,140,0.18)',
                                border: (user.playChances ?? 0) <= 0 ? '1px solid var(--neon-red)' : '1px solid rgba(41,230,140,0.45)',
                                color: (user.playChances ?? 0) <= 0 ? '#ff99aa' : '#29E68C',
                                cursor: (user.playChances ?? 0) <= 0 ? 'pointer' : 'default',
                              }}
                            >
                              <Zap size={10} /> {user.playChances ?? 0}
                              {(user.playChances ?? 0) <= 0 && <Gem size={10} className="text-cyan" />}
                            </button>
                          </div>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button className="btn-ghost" style={{ padding: '3px 7px', fontSize: '0.66rem' }} onClick={() => loadAndroidCrossword(Math.max(1, cwLevel - 1))}>◀</button>
                            <button className="btn-ghost" style={{ padding: '3px 7px', fontSize: '0.66rem' }} onClick={() => loadAndroidCrossword(cwLevel + 1)}>▶</button>
                            <button
                              className="btn-ghost"
                              style={{ padding: '3px 7px', fontSize: '0.66rem', color: '#FFCA57' }}
                              title="Get Hint (-10 Coins)"
                              onClick={async () => {
                                try {
                                  const h = await apiRequest(`/crossword/${cwBoard.puzzleId}/hint`, {
                                    method: 'POST',
                                    body: JSON.stringify({ type: 'reveal_letter', wordId: cwSelectedWordId || undefined, filledCells: cwEntries }),
                                  });
                                  soundEngine.coinUse();
                                  setCwEntries((p) => ({ ...p, [`${h.row},${h.col}`]: h.letter }));
                                  if (h.wordId) setCwRevealedHintIds((prev) => Array.from(new Set([...prev, h.wordId])));
                                  setCwHintText(`💡 -10C: ${h.pictureIcon || ''} "${h.letter}" • ${h.clueText || ''}`);
                                  refreshUser();
                                } catch (err: any) {
                                  setCwHintText(err.message || 'Need 10 Coins for hint');
                                }
                              }}
                            >
                              💡 -10C
                            </button>
                          </div>
                        </div>

                        {/* Mobile Portrait Crossword Grid */}
                        {/* Auto-Scaled Centered Crossword Grid for All Android / Mobile Chrome Widths */}
                        <div style={{ width: '100%', overflowX: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: `repeat(${cwBoard.cols}, ${Math.max(26, Math.min(36, Math.floor(324 / Math.max(4, cwBoard.cols))))}px)`,
                              gap: cwBoard.cols >= 9 ? 3 : 4,
                            }}
                          >
                            {Array.from({ length: cwBoard.rows }).map((_, r) =>
                              Array.from({ length: cwBoard.cols }).map((__, c) => {
                                const k = `${r},${c}`;
                                const cell = cwBoard.cells.find((x: any) => x.row === r && x.col === c);
                                const clue = cwBoard.words.find((w: any) => w.clueRow === r && w.clueCol === c);
                                if (cell) {
                                  const sel = cwSelectedCell?.row === r && cwSelectedCell?.col === c;
                                  const done = cell.wordIds.some((id: string) => cwCorrectWords.includes(id));
                                  return (
                                    <button
                                      key={k}
                                      type="button"
                                      onClick={() => {
                                        setCwSelectedCell({ row: r, col: c });
                                        setCwSelectedWordId(cell.wordIds[0]);
                                      }}
                                      style={{
                                        width: 34,
                                        height: 34,
                                        borderRadius: 8,
                                        fontFamily: 'Orbitron, sans-serif',
                                        fontSize: '0.88rem',
                                        fontWeight: 800,
                                        color: done ? '#052814' : '#fff',
                                        background: done ? '#29E68C' : sel ? '#36E5FF' : '#19224B',
                                        border: cell.isIntersection ? '1.5px solid #FFCA57' : '1px solid rgba(54,229,255,0.45)',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {cwEntries[k] || ''}
                                    </button>
                                  );
                                }
                                if (clue) {
                                  const showIcon = cwRevealedHintIds.includes(clue.id);
                                  return (
                                    <button
                                      key={k}
                                      type="button"
                                      onClick={() => {
                                        setCwSelectedWordId(clue.id);
                                        setCwSelectedCell({ row: clue.startRow, col: clue.startCol });
                                      }}
                                      style={{
                                        width: 34,
                                        height: 34,
                                        borderRadius: 8,
                                        background: showIcon ? `${clue.colorAccent}33` : 'rgba(119,59,255,0.26)',
                                        border: showIcon ? `1.5px solid ${clue.colorAccent}` : '1.5px solid #9D6BFF',
                                        color: '#FFCA57',
                                        fontWeight: 900,
                                        fontSize: showIcon ? '0.95rem' : '0.68rem',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                      }}
                                      title={`${clue.direction === 'H' ? 'Across' : 'Down'}`}
                                    >
                                      {showIcon ? clue.pictureIcon : `${clue.number || ''}${clue.direction === 'H' ? '→' : '↓'}`}
                                    </button>
                                  );
                                }
                                return <div key={k} />;
                              }),
                            )}
                          </div>
                        </div>

                        {/* Smart Unique Letter Bank with Remaining Counts & Back Arrow Clear */}
                        <CrosswordLetterBank
                          compact
                          letterBank={cwBoard.letterBank || []}
                          letterCounts={cwBoard.letterCounts}
                          entries={cwEntries}
                          prefilledCells={cwBoard.prefilledCells}
                          onPickLetter={(ch) => {
                            if (!cwSelectedCell) return;
                            const prefilled = cwBoard.prefilledCells || {};
                            let target = cwSelectedCell;
                            const w = cwBoard.words.find((x: any) => x.id === cwSelectedWordId);
                            if (prefilled[`${target.row},${target.col}`]) {
                              if (w) {
                                let found = false;
                                for (let i = 0; i < w.length; i++) {
                                  const r = w.direction === 'H' ? w.startRow : w.startRow + i;
                                  const c = w.direction === 'H' ? w.startCol + i : w.startCol;
                                  if (!prefilled[`${r},${c}`] && !cwEntries[`${r},${c}`]) {
                                    target = { row: r, col: c };
                                    found = true;
                                    break;
                                  }
                                }
                                if (!found) return;
                              } else {
                                return;
                              }
                            }
                            const k = `${target.row},${target.col}`;
                            setCwEntries((p) => ({ ...p, [k]: ch }));
                            if (w) {
                              const pos = w.direction === 'H' ? target.col - w.startCol : target.row - w.startRow;
                              for (let i = pos + 1; i < w.length; i++) {
                                const r = w.direction === 'H' ? w.startRow : w.startRow + i;
                                const c = w.direction === 'H' ? w.startCol + i : w.startCol;
                                if (!prefilled[`${r},${c}`]) {
                                  setCwSelectedCell({ row: r, col: c });
                                  break;
                                }
                              }
                            }
                          }}
                          onBackspace={() => {
                            if (!cwSelectedCell) return;
                            const prefilled = cwBoard.prefilledCells || {};
                            const curK = `${cwSelectedCell.row},${cwSelectedCell.col}`;
                            if (cwEntries[curK] && !prefilled[curK]) {
                              setCwEntries((p) => {
                                const next = { ...p };
                                delete next[curK];
                                return next;
                              });
                              return;
                            }
                            const w = cwBoard.words.find((x: any) => x.id === cwSelectedWordId);
                            if (w) {
                              const pos = w.direction === 'H' ? cwSelectedCell.col - w.startCol : cwSelectedCell.row - w.startRow;
                              for (let i = pos - 1; i >= 0; i--) {
                                const r = w.direction === 'H' ? w.startRow : w.startRow + i;
                                const c = w.direction === 'H' ? w.startCol + i : w.startCol;
                                const pk = `${r},${c}`;
                                if (!prefilled[pk]) {
                                  setCwSelectedCell({ row: r, col: c });
                                  if (cwEntries[pk]) {
                                    setCwEntries((p) => {
                                      const next = { ...p };
                                      delete next[pk];
                                      return next;
                                    });
                                  }
                                  break;
                                }
                              }
                            }
                          }}
                        />
                        {cwHintText && <div className="text-gold" style={{ fontSize: '0.7rem', textAlign: 'center', marginBottom: 6 }}>{cwHintText}</div>}
                        <button
                          className="btn-neon btn-gold"
                          style={{ width: '100%', padding: '8px', fontSize: '0.76rem' }}
                          onClick={() =>
                            runWalletAction(async () => {
                              const res = await apiRequest(`/crossword/${cwBoard.puzzleId}/submit`, {
                                method: 'POST',
                                body: JSON.stringify({ cells: cwEntries }),
                              });
                              setCwCorrectWords(res.correctWords || []);
                              if (!res.solved) throw new Error(res.message);
                              setWinnerPopup({
                                winnerName: user.displayName,
                                subtitle: `Solved Android Picture Crossword L${res.levelNumber}!`,
                                coinsAwarded: res.coinsAwarded,
                                gemsAwarded: res.gemsAwarded,
                              });
                              loadAndroidCrossword(res.nextLevel);
                              return { channel: 'Rewards', title: `Crossword L${res.levelNumber} Solved!`, msg: `+${res.coinsAwarded} Coins & +${res.gemsAwarded} Gem!` };
                            })
                          }
                        >
                          Submit Crossword
                        </button>
                      </div>
                    )}

                    {/* 2. FULL-SCREEN CENTER-ALIGNED 10,000-LEVEL STAGE CHAIN */}
                    {androidGameMode === 'stage' && stagePuzzle && (
                      <div
                        style={{
                          position: fullScreenMobile ? 'fixed' : 'absolute',
                          inset: 0,
                          zIndex: 75,
                          background: 'radial-gradient(circle at 50% 15%, rgba(255,46,151,0.22), rgba(119,59,255,0.18) 48%, #090B1A 88%)',
                          padding: fullScreenMobile ? 'calc(16px + env(safe-area-inset-top, 0px)) 16px calc(18px + env(safe-area-inset-bottom, 0px))' : '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 14,
                          overflowY: 'auto',
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 10, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <button type="button" className="btn-ghost" style={{ padding: '6px 9px', fontSize: '0.74rem', flexShrink: 0 }} onClick={() => setAndroidGameMode('catalog')}>
                              <ArrowLeft size={14} />
                            </button>
                            <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                              <div className="font-display text-cyan" style={{ fontSize: '0.84rem' }}>⚡ WORD RUSH • L{stagePuzzle.stage}</div>
                              <div className="text-muted" style={{ fontSize: '0.64rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                @{user.username} • {stagePuzzle.tierName}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                            <span className="font-display text-gold" style={{ fontSize: '0.74rem' }}>🪙 {user.coinBalance.toLocaleString()}</span>
                            <span className="text-cyan" style={{ fontSize: '0.62rem', fontWeight: 700 }}>💎 {user.gemBalance ?? 50} • ⚡ {user.playChances ?? 5}</span>
                          </div>
                        </div>

                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, textAlign: 'center' }}>
                          <div style={{ background: 'rgba(18,26,54,0.85)', border: '1px solid rgba(54,229,255,0.32)', borderRadius: 14, padding: '10px 16px', maxWidth: 340, width: '100%' }}>
                            <div className="text-muted" style={{ fontSize: '0.68rem', letterSpacing: '0.1em' }}>CLUE</div>
                            <div style={{ color: '#F2F6FF', fontSize: '0.92rem', fontWeight: 700, marginTop: 2 }}>{stagePuzzle.hint}</div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'center', gap: 7, flexWrap: 'wrap' }}>
                            {stagePuzzle.scrambled.split('').map((_: string, i: number) => (
                              <div key={i} className={`answer-slot ${stageSelected[i] !== undefined ? 'filled' : ''}`} style={{ width: 44, height: 48, fontSize: '1.15rem' }}>
                                {stageSelected[i] !== undefined ? stagePuzzle.scrambled[stageSelected[i]] : ''}
                              </div>
                            ))}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', maxWidth: 340 }}>
                            {stagePuzzle.scrambled.split('').map((ch: string, i: number) => {
                              const used = stageSelected.includes(i);
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  disabled={used}
                                  className={`letter-tile ${used ? 'used' : ''}`}
                                  style={{ width: 46, height: 50, fontSize: '1.15rem' }}
                                  onClick={() => {
                                    soundEngine.click();
                                    setStageSelected((p) => [...p, i]);
                                  }}
                                >
                                  {ch}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 10 }}>
                          <button className="btn-ghost" style={{ flex: 1, fontSize: '0.8rem' }} onClick={() => setStageSelected((p) => p.slice(0, -1))}>
                            <ArrowLeft size={14} /> Clear
                          </button>
                          <button
                            className="btn-neon btn-gold shimmer-btn"
                            style={{ flex: 2, fontSize: '0.82rem' }}
                            disabled={stageSelected.length !== stagePuzzle.scrambled.length}
                            onClick={() =>
                              runWalletAction(async () => {
                                const ans = stageSelected.map((i) => stagePuzzle.scrambled[i]).join('');
                                const res = await apiRequest('/stages/solve', { method: 'POST', body: JSON.stringify({ answer: ans }) });
                                if (!res.correct) throw new Error(res.message);
                                setStageSelected([]);
                                setWinnerPopup({
                                  winnerName: res.winnerName || user.displayName,
                                  subtitle: `Cleared Level ${res.clearedStage} (${res.word}) → Level ${res.nextStage}`,
                                  coinsAwarded: res.coinsAwarded,
                                  gemsAwarded: res.gemsAwarded,
                                  gloryMilestone: res.gloryMilestone,
                                  trophyNumber: res.trophyNumber,
                                });
                                return { channel: 'Rewards', title: `Level ${res.clearedStage} Cleared!`, msg: `+${res.coinsAwarded} Coins & +${res.gemsAwarded} Gems!` };
                              })
                            }
                          >
                            Submit Level {stagePuzzle.stage} →
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 3. FULL-SCREEN CENTER-ALIGNED DAILY SURGE */}
                    {androidGameMode === 'daily' && (
                      <div
                        style={{
                          position: fullScreenMobile ? 'fixed' : 'absolute',
                          inset: 0,
                          zIndex: 75,
                          background: 'radial-gradient(circle at 50% 15%, rgba(255,202,87,0.2), rgba(119,59,255,0.2) 48%, #090B1A 88%)',
                          padding: fullScreenMobile ? 'calc(16px + env(safe-area-inset-top, 0px)) 16px calc(18px + env(safe-area-inset-bottom, 0px))' : '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 14,
                          overflowY: 'auto',
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 10, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <button type="button" className="btn-ghost" style={{ padding: '6px 9px', fontSize: '0.74rem', flexShrink: 0 }} onClick={() => setAndroidGameMode('catalog')}>
                              <ArrowLeft size={14} />
                            </button>
                            <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                              <div className="font-display text-gold" style={{ fontSize: '0.84rem' }}>🌟 DAILY SURGE</div>
                              <div className="text-muted" style={{ fontSize: '0.64rem' }}>@{user.username} • Bonus Coins</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                            <span className="font-display text-gold" style={{ fontSize: '0.74rem' }}>🪙 {user.coinBalance.toLocaleString()}</span>
                            <span className="text-cyan" style={{ fontSize: '0.62rem', fontWeight: 700 }}>💎 {user.gemBalance ?? 50}</span>
                          </div>
                        </div>

                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, textAlign: 'center' }}>
                          <div style={{ background: 'rgba(18,26,54,0.85)', border: '1px solid rgba(255,202,87,0.35)', borderRadius: 14, padding: '10px 16px', maxWidth: 340, width: '100%' }}>
                            <div className="text-muted" style={{ fontSize: '0.68rem', letterSpacing: '0.1em' }}>TODAY&apos;S HINT</div>
                            <div style={{ color: '#F2F6FF', fontSize: '0.92rem', fontWeight: 700, marginTop: 2 }}>{daily?.hint ?? 'Loading...'}</div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'center', gap: 7, flexWrap: 'wrap' }}>
                            {dailyLetters.map((_: string, i: number) => (
                              <div key={i} className={`answer-slot ${builtWord[i] ? 'filled' : ''}`} style={{ width: 44, height: 48, fontSize: '1.15rem' }}>
                                {builtWord[i] || ''}
                              </div>
                            ))}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', maxWidth: 340 }}>
                            {dailyLetters.map((ch: string, i: number) => {
                              const used = selectedIdx.includes(i);
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  disabled={used}
                                  className={`letter-tile ${used ? 'used' : ''}`}
                                  style={{ width: 46, height: 50, fontSize: '1.15rem' }}
                                  onClick={() => {
                                    soundEngine.click();
                                    setSelectedIdx((p) => [...p, i]);
                                  }}
                                >
                                  {ch}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 10 }}>
                          <button className="btn-ghost" style={{ flex: 1, fontSize: '0.8rem' }} onClick={() => setSelectedIdx((p) => p.slice(0, -1))}>
                            <ArrowLeft size={14} /> Clear
                          </button>
                          <button
                            className="btn-neon btn-magenta shimmer-btn"
                            style={{ flex: 2, fontSize: '0.82rem' }}
                            disabled={busy || !daily || builtWord.length !== dailyLetters.length}
                            onClick={handleSolveDaily}
                          >
                            Submit Daily Word →
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 4. FULL-SCREEN 1v1 & SOLO TOPIC WORD CHAIN */}
                    {androidGameMode === 'chain' && (
                      <WordChainArena
                        fullScreenFixed={fullScreenMobile}
                        onBack={() => setAndroidGameMode('catalog')}
                      />
                    )}

                    {/* 5. FULL-SCREEN CENTER-ALIGNED MISSING LETTER */}
                    {androidGameMode === 'missing' && (
                      <div
                        style={{
                          position: fullScreenMobile ? 'fixed' : 'absolute',
                          inset: 0,
                          zIndex: 75,
                          background: 'radial-gradient(circle at 50% 15%, rgba(119,59,255,0.24), rgba(41,230,140,0.14) 50%, #090B1A 88%)',
                          padding: fullScreenMobile ? 'calc(16px + env(safe-area-inset-top, 0px)) 16px calc(18px + env(safe-area-inset-bottom, 0px))' : '16px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 14,
                          overflowY: 'auto',
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 10, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <button type="button" className="btn-ghost" style={{ padding: '6px 9px', fontSize: '0.74rem', flexShrink: 0 }} onClick={() => setAndroidGameMode('catalog')}>
                              <ArrowLeft size={14} />
                            </button>
                            <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                              <div className="font-display text-cyan" style={{ fontSize: '0.84rem' }}>🧩 MISSING LETTER</div>
                              <div className="text-muted" style={{ fontSize: '0.64rem' }}>@{user.username}</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                            <span className="font-display text-gold" style={{ fontSize: '0.74rem' }}>🪙 {user.coinBalance.toLocaleString()}</span>
                            <span className="text-green" style={{ fontSize: '0.62rem', fontWeight: 800 }}>{missingScore} PTS</span>
                          </div>
                        </div>

                        {(() => {
                          const cur = liveMissingWord || {
                            display: 'G A L _ X Y',
                            missing: 'A',
                            full: 'GALAXY',
                            hint: 'Loading random non-repeating word...',
                            options: ['A', 'E', 'O', 'U'],
                          };
                          return (
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, textAlign: 'center' }}>
                              <div className="font-display" style={{ fontSize: '2.1rem', letterSpacing: '0.2em', color: '#fff', textShadow: '0 0 18px rgba(54,229,255,0.45)' }}>
                                {cur.display}
                              </div>
                              <div className="text-muted" style={{ fontSize: '0.84rem' }}>
                                Hint: <strong style={{ color: '#F2F6FF' }}>{cur.hint}</strong>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                                {(cur.options || []).map((o: string) => (
                                  <button
                                    key={o}
                                    className="letter-tile"
                                    style={{ width: 52, height: 56, fontSize: '1.25rem' }}
                                    onClick={() => {
                                      if (o === cur.missing) {
                                        soundEngine.correct();
                                        setMissingScore((s) => s + 100);
                                        setMissingIdx((i) => i + 1);
                                        setStatus(`Correct! ${cur.full} (+100 pts)`);
                                        loadAndroidMissingWord();
                                      } else {
                                        soundEngine.wrong();
                                        setStatus('Try another letter!');
                                      }
                                    }}
                                  >
                                    {o}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="text-cyan" style={{ textAlign: 'center', fontSize: '0.78rem', fontWeight: 700 }}>
                          {status}
                        </div>
                      </div>
                    )}

                    {/* 6. BEAUTIFIED 2027 AAA ALL 10 GAME MODES CATALOG INSIDE MOBILE / KOTLIN */}
                    {androidGameMode === 'catalog' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="font-display text-cyan" style={{ fontSize: '0.82rem' }}>🎮 TOP 10 ARENA GAMES</span>
                          <span className="badge-pill" style={{ background: 'rgba(255,202,87,0.18)', color: 'var(--neon-gold)', fontSize: '0.58rem' }}>
                            FULL-SCREEN PLAY
                          </span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          {[
                            { icon: '🎨', title: 'Crossword', sub: '18K+ Words • Hard', live: '248', tile: 'tile-gold', mode: 'crossword' as const },
                            { icon: '⚡', title: 'Word Rush', sub: '10,000 Levels', live: '312', tile: 'tile-purple', mode: 'stage' as const },
                            { icon: '🔗', title: 'Word Chain', sub: 'Speed Combo', live: '118', tile: 'tile-blue', mode: 'chain' as const },
                            { icon: '🧩', title: 'Missing Letter', sub: 'Reflex Drill', live: '94', tile: 'tile-green', mode: 'missing' as const },
                            { icon: '🌟', title: 'Daily Brain', sub: 'Bonus Coins', live: '224', tile: 'tile-gold', mode: 'daily' as const },
                            { icon: '🚀', title: 'Speed Battle', sub: '3–10 Live MP', live: '176', tile: 'tile-blue', mode: 'arena' as const },
                            { icon: '🔍', title: 'Mystery Word', sub: 'Hard Clues', live: '88', tile: 'tile-purple', mode: 'stage' as const },
                            { icon: '🧠', title: 'Brain Arena', sub: 'Elite Tier', live: '142', tile: 'tile-green', mode: 'arena' as const },
                            { icon: '🛡️', title: 'Team Clash', sub: 'Squad Battle', live: '79', tile: 'tile-blue', mode: 'arena' as const },
                            { icon: '🏆', title: 'Tournament', sub: 'Mega Prize', live: '295', tile: 'tile-gold', mode: 'arena' as const },
                          ].map((g, idx) => (
                            <button
                              key={g.title}
                              type="button"
                              className={`game-tile-3d ${g.tile}`}
                              onClick={() => {
                                soundEngine.click();
                                if (g.mode === 'arena') setTab('arena');
                                else setAndroidGameMode(g.mode);
                              }}
                              style={{
                                padding: '12px 11px',
                                minHeight: 108,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                gap: 4,
                                textAlign: 'left',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                <span style={{ fontSize: '1.45rem', lineHeight: 1 }}>{g.icon}</span>
                                <span style={{ fontSize: '0.56rem', fontWeight: 900, padding: '2px 6px', borderRadius: 999, background: 'rgba(0,0,0,0.32)', color: '#42F5A1' }}>
                                  ● {g.live}
                                </span>
                              </div>
                              <div>
                                <div className="font-display" style={{ fontSize: '0.8rem', fontWeight: 900 }}>
                                  <span style={{ opacity: 0.7 }}>#{idx + 1}</span> {g.title}
                                </div>
                                <div style={{ fontSize: '0.62rem', opacity: 0.92, fontWeight: 700, marginTop: 1 }}>{g.sub}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* TAB 2B: RANKS (INDIA, STATE LEVEL & MY LAST 10 MATCHES HISTORY) */}
                {tab === 'ranks' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {/* Career Stats Strip */}
                    {myHistory?.summary && (
                      <div style={{ background: '#121A36', borderRadius: 14, padding: 11, border: '1px solid rgba(54,229,255,0.38)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span className="font-display text-cyan" style={{ fontSize: '0.72rem' }}>MY CAREER STATS</span>
                          <select
                            value={rankState}
                            onChange={async (e) => {
                              const st = e.target.value;
                              setRankState(st);
                              await apiRequest('/leaderboard/my-state', { method: 'PATCH', body: JSON.stringify({ stateName: st }) }).catch(() => {});
                              apiRequest('/leaderboard/my-history').then(setMyHistory).catch(() => {});
                              if (rankSubTab === 'state') {
                                apiRequest(`/leaderboard/rankings?scope=state&state=${encodeURIComponent(st)}`).then((r) => setLeaderboardEntries(r?.entries || [])).catch(() => {});
                              }
                            }}
                            style={{ background: '#090B1A', color: '#36E5FF', border: '1px solid rgba(54,229,255,0.4)', borderRadius: 7, padding: '2px 6px', fontSize: '0.64rem' }}
                          >
                            {(myHistory.indianStates || ['Maharashtra', 'Karnataka', 'Delhi', 'Gujarat', 'Tamil Nadu']).map((st: string) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5, textAlign: 'center' }}>
                          <div style={{ padding: 6, borderRadius: 9, background: 'rgba(9,11,26,0.75)' }}>
                            <div style={{ fontSize: '0.54rem', color: '#98A7CD' }}>🇮🇳 INDIA</div>
                            <div className="font-display text-gold" style={{ fontSize: '0.78rem' }}>#{myHistory.summary.indiaRank}</div>
                          </div>
                          <div style={{ padding: 6, borderRadius: 9, background: 'rgba(9,11,26,0.75)' }}>
                            <div style={{ fontSize: '0.54rem', color: '#98A7CD' }}>📍 STATE</div>
                            <div className="font-display text-cyan" style={{ fontSize: '0.78rem' }}>#{myHistory.summary.stateRank}</div>
                          </div>
                          <div style={{ padding: 6, borderRadius: 9, background: 'rgba(9,11,26,0.75)' }}>
                            <div style={{ fontSize: '0.54rem', color: '#98A7CD' }}>W / L</div>
                            <div className="font-display" style={{ fontSize: '0.74rem' }}>
                              <span className="text-green">{myHistory.summary.totalWins}</span>/<span className="text-red">{myHistory.summary.totalLosses}</span>
                            </div>
                          </div>
                          <div style={{ padding: 6, borderRadius: 9, background: 'rgba(9,11,26,0.75)' }}>
                            <div style={{ fontSize: '0.54rem', color: '#98A7CD' }}>EARNED</div>
                            <div className="font-display text-gold" style={{ fontSize: '0.74rem' }}>{myHistory.summary.totalCoinsEarned}C</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Sub-tabs: India | State | Last 10 Matches */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
                      {[
                        { id: 'india' as const, label: '🇮🇳 India' },
                        { id: 'state' as const, label: '📍 State' },
                        { id: 'history' as const, label: '📜 Last 10' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={rankSubTab === t.id ? 'btn-neon btn-gold' : 'btn-ghost'}
                          style={{ padding: '6px 4px', fontSize: '0.68rem' }}
                          onClick={() => {
                            soundEngine.click();
                            setRankSubTab(t.id);
                            if (t.id === 'india') {
                              apiRequest('/leaderboard/rankings?scope=india').then((r) => setLeaderboardEntries(r?.entries || [])).catch(() => {});
                            } else if (t.id === 'state') {
                              apiRequest(`/leaderboard/rankings?scope=state&state=${encodeURIComponent(rankState)}`).then((r) => setLeaderboardEntries(r?.entries || [])).catch(() => {});
                            } else {
                              apiRequest('/leaderboard/my-history').then(setMyHistory).catch(() => {});
                            }
                          }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {rankSubTab === 'history' ? (
                      <div style={{ background: '#121A36', borderRadius: 14, padding: 11, border: '1px solid rgba(119,59,255,0.38)' }}>
                        <div className="font-display text-cyan" style={{ fontSize: '0.74rem', marginBottom: 8 }}>
                          📜 LAST 10 MATCHES / LOBBIES
                        </div>
                        {(myHistory?.lastMatches || []).length === 0 ? (
                          <div className="text-muted" style={{ fontSize: '0.7rem', textAlign: 'center', padding: 12 }}>
                            No completed lobbies yet. Play a Lobby match to see history!
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {(myHistory?.lastMatches || []).map((m: any) => (
                              <div key={m.matchId} style={{ padding: '7px 9px', borderRadius: 10, background: 'rgba(9,11,26,0.75)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                                <div>
                                  <div>
                                    <strong className="text-cyan">{m.roomCode}</strong>{' '}
                                    <span style={{ color: m.result === 'WIN' ? '#29E68C' : '#FF5268', fontWeight: 800 }}>[{m.result}]</span>
                                  </div>
                                  <div className="text-muted" style={{ fontSize: '0.6rem' }}>Winner: {m.winnerName}</div>
                                </div>
                                <strong style={{ color: m.result === 'WIN' ? '#FFCA57' : '#FF5268' }}>
                                  {m.result === 'WIN' ? `+${m.coinsWon}C` : `-${m.entryFeeCoins}C`}
                                </strong>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ background: '#121A36', borderRadius: 14, padding: 11, border: '1px solid rgba(255,202,87,0.4)' }}>
                        <div className="font-display text-gold" style={{ fontSize: '0.74rem', marginBottom: 8 }}>
                          🏆 {rankSubTab === 'state' ? `${rankState.toUpperCase()} RANKS` : 'ALL INDIA TOP WINNERS'}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {leaderboardEntries.slice(0, 12).map((e: any) => (
                            <div
                              key={e.userId}
                              style={{
                                padding: '7px 9px',
                                borderRadius: 10,
                                background: e.rank === 1 ? 'rgba(255,202,87,0.16)' : 'rgba(9,11,26,0.7)',
                                border: e.rank === 1 ? '1px solid #FFCA57' : '1px solid rgba(255,255,255,0.08)',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.7rem',
                              }}
                            >
                              <div>
                                <strong className="text-cyan">#{e.rank}</strong> <strong>{e.displayName}</strong>{' '}
                                <span className="text-muted" style={{ fontSize: '0.6rem' }}>({e.stateName})</span>
                                <div style={{ fontSize: '0.6rem' }}>
                                  <span className="text-green">{e.totalWins}W</span> / <span className="text-red">{e.totalLosses}L</span> • {e.winRatePct}%
                                </div>
                              </div>
                              <strong className="text-gold">{e.totalCoinsEarned}C</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: PRO WALLET — RAZORPAY BANK → COINS, GEMS, LIVES, WITHDRAW */}
                {tab === 'wallet' && (
                  <>
                    {/* 3-Bucket Icon Balance Summary */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                      <div style={{ background: '#121A36', borderRadius: 12, padding: '8px 6px', textAlign: 'center', border: '1px solid rgba(255,202,87,0.35)' }}>
                        <Coins size={14} className="text-gold" style={{ margin: '0 auto 2px' }} />
                        <div className="font-display text-gold" style={{ fontSize: '0.86rem' }}>{user.coinBalance.toLocaleString()}</div>
                      </div>
                      <div style={{ background: '#121A36', borderRadius: 12, padding: '8px 6px', textAlign: 'center', border: '1px solid rgba(54,229,255,0.35)' }}>
                        <Gem size={14} className="text-cyan" style={{ margin: '0 auto 2px' }} />
                        <div className="font-display text-cyan" style={{ fontSize: '0.86rem' }}>{(user.gemBalance ?? 50).toLocaleString()}</div>
                      </div>
                      <div style={{ background: '#121A36', borderRadius: 12, padding: '8px 6px', textAlign: 'center', border: '1px solid rgba(41,230,140,0.35)' }}>
                        <Zap size={14} className="text-green" style={{ margin: '0 auto 2px' }} />
                        <div className="font-display text-green" style={{ fontSize: '0.86rem' }}>{user.playChances ?? 5}</div>
                      </div>
                    </div>

                    {/* Add Balance from Bank to Coins via Razorpay */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 13, border: '1.5px solid rgba(51,149,255,0.5)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span className="font-display text-gold" style={{ fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <PlusCircle size={14} /> Add Balance → Coins
                        </span>
                        <span className="badge-pill" style={{ background: 'rgba(51,149,255,0.2)', color: '#60A5FA', fontSize: '0.56rem', padding: '2px 6px' }}>
                          RAZORPAY
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
                        {[10, 50, 100, 500].map((inr) => (
                          <button
                            key={inr}
                            className="btn-neon"
                            style={{ padding: '7px 6px', fontSize: '0.7rem' }}
                            disabled={busy}
                            onClick={async () => {
                              try {
                                const order = await apiRequest('/wallet/razorpay/create-order', {
                                  method: 'POST',
                                  body: JSON.stringify({ amountInr: inr, targetType: 'coins' }),
                                });
                                setRzpOrder(order);
                              } catch (err: any) {
                                setStatus(err.message || 'Razorpay init failed');
                              }
                            }}
                          >
                            ₹{inr} → {inr * 10} C
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          type="number"
                          min={10}
                          step={10}
                          className="neon-input"
                          style={{ flex: 1, padding: '6px 8px', fontSize: '0.74rem' }}
                          value={customInr}
                          onChange={(e) => setCustomInr(Math.max(10, Number(e.target.value) || 10))}
                          placeholder="₹ Amount"
                        />
                        <button
                          type="button"
                          className="btn-neon btn-gold"
                          style={{ padding: '6px 10px', fontSize: '0.7rem' }}
                          disabled={busy}
                          onClick={async () => {
                            try {
                              const order = await apiRequest('/wallet/razorpay/create-order', {
                                method: 'POST',
                                body: JSON.stringify({ amountInr: customInr, targetType: 'coins' }),
                              });
                              setRzpOrder(order);
                            } catch (err: any) {
                              setStatus(err.message || 'Razorpay init failed');
                            }
                          }}
                        >
                          Pay ₹{customInr}
                        </button>
                      </div>
                    </div>

                    {/* Separate Gem Store (Razorpay) */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 13, border: '1px solid rgba(0,245,255,0.35)' }}>
                      <div className="font-display text-cyan" style={{ fontSize: '0.76rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Gem size={14} /> Gem Store (Razorpay)
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        {[
                          { id: 'gem_20', label: '₹10 → 20 Gems' },
                          { id: 'gem_100', label: '₹50 → 100 Gems' },
                        ].map((gp) => (
                          <button
                            key={gp.id}
                            className="btn-ghost"
                            style={{ padding: '7px 6px', fontSize: '0.7rem', borderColor: 'rgba(54,229,255,0.4)' }}
                            disabled={busy}
                            onClick={async () => {
                              try {
                                const order = await apiRequest('/wallet/razorpay/create-order', {
                                  method: 'POST',
                                  body: JSON.stringify({ targetType: 'gems', packId: gp.id }),
                                });
                                setRzpOrder(order);
                              } catch (err: any) {
                                setStatus(err.message || 'Razorpay init failed');
                              }
                            }}
                          >
                            {gp.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Lives & Withdraw */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 13 }}>
                      <div className="font-display text-green" style={{ fontSize: '0.76rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Zap size={14} /> New Life (10 Gems = +1 Life)
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <button
                          className="btn-neon btn-magenta"
                          style={{ padding: '7px', fontSize: '0.7rem' }}
                          disabled={busy}
                          onClick={() =>
                            runWalletAction(async () => {
                              await apiRequest('/wallet/buy-chances', { method: 'POST', body: JSON.stringify({ option: 'gems_1' }) });
                              return { channel: 'Rewards', title: 'New Life!', msg: '+1 Life (10 Gems)' };
                            })
                          }
                        >
                          +1 Life (10G)
                        </button>
                        <button
                          className="btn-neon"
                          style={{ padding: '7px', fontSize: '0.7rem' }}
                          disabled={busy}
                          onClick={() =>
                            runWalletAction(async () => {
                              await apiRequest('/wallet/buy-chances', { method: 'POST', body: JSON.stringify({ option: 'gems_5' }) });
                              return { channel: 'Rewards', title: '+5 Lives!', msg: '+5 Lives (50 Gems)' };
                            })
                          }
                        >
                          +5 Lives (50G)
                        </button>
                      </div>
                    </div>

                    {/* Withdraw to Bank / UPI */}
                    <div style={{ background: '#121A36', borderRadius: 16, padding: 13, border: '1px solid rgba(255,46,151,0.35)' }}>
                      <div className="font-display text-magenta" style={{ fontSize: '0.76rem', marginBottom: 6 }}>
                        🏦 Withdraw to Bank / UPI
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                        <input
                          type="number"
                          min={100}
                          step={500}
                          className="neon-input"
                          style={{ width: 92, padding: '6px 8px', fontSize: '0.72rem' }}
                          value={withdrawCoins}
                          onChange={(e) => {
                            setAndroidWithdrawWarn('');
                            setWithdrawCoins(Math.max(0, Number(e.target.value) || 0));
                          }}
                        />
                        <input
                          className="neon-input"
                          style={{ flex: 1, padding: '6px 8px', fontSize: '0.72rem' }}
                          placeholder="UPI ID / Bank A/C"
                          value={payoutUpi}
                          onChange={(e) => setPayoutUpi(e.target.value)}
                        />
                      </div>
                      {androidWithdrawWarn && (
                        <div style={{ marginBottom: 6, padding: '6px 8px', borderRadius: 8, background: 'rgba(255,82,104,0.2)', border: '1px solid var(--neon-red)', color: '#ffa2b0', fontSize: '0.66rem', fontWeight: 700 }}>
                          {androidWithdrawWarn}
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn-neon btn-magenta"
                        style={{ width: '100%', padding: '7px', fontSize: '0.72rem' }}
                        disabled={busy}
                        onClick={() => {
                          setAndroidWithdrawWarn('');
                          if (user.coinBalance < 5000) {
                            soundEngine.wrong();
                            setAndroidWithdrawWarn(`Low credit! Minimum 5,000 Coins required (need ${(5000 - user.coinBalance).toLocaleString()} more).`);
                            return;
                          }
                          if (withdrawCoins < 5000 || withdrawCoins > user.coinBalance) {
                            soundEngine.wrong();
                            setAndroidWithdrawWarn(`Enter between 5,000 and ${user.coinBalance.toLocaleString()} Coins.`);
                            return;
                          }
                          runWalletAction(async () => {
                            const res = await apiRequest('/wallet/withdraw', {
                              method: 'POST',
                              body: JSON.stringify({ coins: withdrawCoins, payoutDestination: payoutUpi }),
                            });
                            return { channel: 'Rewards', title: 'Withdrawal Requested', msg: `${res.withdrawal.coinsRequested}C → ₹${res.withdrawal.netPayoutInr}` };
                          });
                        }}
                      >
                        Withdraw {withdrawCoins.toLocaleString()} Coins
                      </button>
                      <div style={{ marginTop: 6, textAlign: 'center', fontSize: '0.68rem', color: '#29E68C', fontWeight: 700 }}>
                        You will receive: ₹{((withdrawCoins / 10) * 0.95).toFixed(2)} to Bank / UPI
                      </div>
                    </div>

                    <div style={{ background: '#121A36', borderRadius: 16, padding: 13 }}>
                      <div className="font-display text-cyan" style={{ fontSize: '0.76rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ArrowLeftRight size={14} /> Convert Gems ↔ Coins
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className="btn-neon"
                          style={{ flex: 1, padding: '7px 8px', fontSize: '0.72rem' }}
                          disabled={busy}
                          onClick={() =>
                            runWalletAction(async () => {
                              await apiRequest('/wallet/convert', { method: 'POST', body: JSON.stringify({ direction: 'GEMS_TO_COINS', units }) });
                              return { channel: 'Rewards', title: 'Converted!', msg: '10 Gems → 250 Coins' };
                            })
                          }
                        >
                          10G → 250C
                        </button>
                        <button
                          className="btn-ghost"
                          style={{ flex: 1, padding: '7px 8px', fontSize: '0.72rem' }}
                          disabled={busy}
                          onClick={() =>
                            runWalletAction(async () => {
                              await apiRequest('/wallet/convert', { method: 'POST', body: JSON.stringify({ direction: 'COINS_TO_GEMS', units }) });
                              return { channel: 'Rewards', title: 'Converted!', msg: '300 Coins → 10 Gems' };
                            })
                          }
                        >
                          300C → 10G
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* TAB 4: GAMING-STANDARD SETTINGS MENU LIST */}
                {tab === 'settings' && (
                  <>
                    {settingsView === 'menu' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {/* Top Profile Summary Card */}
                        <div
                          onClick={() => {
                            soundEngine.click();
                            setSettingsView('profile');
                          }}
                          style={{
                            background: 'linear-gradient(135deg, rgba(54,229,255,0.14), rgba(119,59,255,0.22))',
                            border: '1px solid rgba(54,229,255,0.35)',
                            borderRadius: 16,
                            padding: 13,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 11,
                            cursor: 'pointer',
                          }}
                        >
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 13,
                              background: 'linear-gradient(135deg, #36E5FF, #773BFF)',
                              border: '2px solid #FFCA57',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 900,
                              fontSize: '1.1rem',
                              color: '#090B1A',
                              flexShrink: 0,
                            }}
                          >
                            {user.displayName.slice(0, 1).toUpperCase()}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="font-display" style={{ fontSize: '0.92rem', fontWeight: 800, color: '#F2F6FF' }}>
                              {user.displayName}
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                              @{user.username} • Level {user.level} • 🏆 {user.trophies ?? 0}
                            </div>
                            <div className="text-cyan" style={{ fontSize: '0.66rem', marginTop: 2 }}>
                              ID: WRA-{user.id.slice(0, 6).toUpperCase()} • {rankState}, IN
                            </div>
                          </div>
                          <ChevronRight size={16} className="text-cyan" />
                        </div>

                        {/* Live Wallet Balance Quick Strip */}
                        <div
                          onClick={() => {
                            soundEngine.click();
                            setTab('wallet');
                          }}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: 7,
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ background: 'rgba(255,202,87,0.12)', border: '1px solid rgba(255,202,87,0.32)', borderRadius: 12, padding: '8px 6px', textAlign: 'center' }}>
                            <div className="text-muted" style={{ fontSize: '0.62rem' }}>COINS</div>
                            <div className="font-display text-gold" style={{ fontSize: '0.84rem', fontWeight: 800 }}>{user.coinBalance.toLocaleString()}</div>
                          </div>
                          <div style={{ background: 'rgba(54,229,255,0.12)', border: '1px solid rgba(54,229,255,0.32)', borderRadius: 12, padding: '8px 6px', textAlign: 'center' }}>
                            <div className="text-muted" style={{ fontSize: '0.62rem' }}>GEMS</div>
                            <div className="font-display text-cyan" style={{ fontSize: '0.84rem', fontWeight: 800 }}>{(user.gemBalance ?? 50).toLocaleString()}</div>
                          </div>
                          <div style={{ background: 'rgba(41,230,140,0.12)', border: '1px solid rgba(41,230,140,0.32)', borderRadius: 12, padding: '8px 6px', textAlign: 'center' }}>
                            <div className="text-muted" style={{ fontSize: '0.62rem' }}>LIVES</div>
                            <div className="font-display text-green" style={{ fontSize: '0.84rem', fontWeight: 800 }}>{user.playChances ?? 5}</div>
                          </div>
                        </div>

                        {/* Grouped Gaming-Standard Settings List */}
                        {[
                          {
                            group: 'ACCOUNT & RANKINGS',
                            items: [
                              {
                                label: 'Profile & Referral',
                                sub: `Edit name • Code: ${user.referralCode}`,
                                icon: User,
                                color: '#36E5FF',
                                onClick: () => setSettingsView('profile'),
                              },
                              {
                                label: 'Leaderboard',
                                sub: `All-India & ${rankState} Rankings`,
                                icon: Trophy,
                                color: '#FFCA57',
                                onClick: () => setTab('ranks'),
                              },
                            ],
                          },
                          {
                            group: 'WALLET & TRANSACTIONS',
                            items: [
                              {
                                label: 'Wallet Balance',
                                sub: `${user.coinBalance.toLocaleString()} C (₹${(user.coinBalance / 10).toFixed(1)}) • Add / Withdraw`,
                                icon: Wallet,
                                color: '#29E68C',
                                onClick: () => setTab('wallet'),
                              },
                              {
                                label: 'Added Transactions',
                                sub: `${txs.length} deposits, rewards & match entries`,
                                icon: History,
                                color: '#36E5FF',
                                badge: String(txs.length),
                                onClick: () => setSettingsView('transactions'),
                              },
                            ],
                          },
                          {
                            group: 'GAME & DEVICE SETTINGS',
                            items: [
                              {
                                label: 'Music & Sound Settings',
                                sub: `Music ${music ? 'ON (Default)' : 'OFF'} • SFX ${sfx ? 'ON' : 'OFF'}`,
                                icon: Sliders,
                                color: '#C084FC',
                                badge: music ? 'ON' : 'OFF',
                                onClick: () => setSettingsView('audio'),
                              },
                              {
                                label: 'Location & Region',
                                sub: `${rankState}, India (State Leaderboard)`,
                                icon: MapPin,
                                color: '#36E5FF',
                                onClick: () => setSettingsView('location'),
                              },
                              {
                                label: 'Device Permissions',
                                sub: 'Notifications, Vibration & Network Sync',
                                icon: ShieldCheck,
                                color: '#29E68C',
                                onClick: () => setSettingsView('permissions'),
                              },
                            ],
                          },
                          {
                            group: 'LEGAL & SUPPORT',
                            items: [
                              {
                                label: 'Terms & Conditions',
                                sub: 'Fair Play, Lobby Refunds & Wallet Rules',
                                icon: FileText,
                                color: '#98A7CD',
                                onClick: () => setSettingsView('terms'),
                              },
                              {
                                label: 'Privacy Policy & Help',
                                sub: 'play@zypword.com • ZypWord v2.7.0',
                                icon: HelpCircle,
                                color: '#98A7CD',
                                onClick: () => setSettingsView('privacy'),
                              },
                            ],
                          },
                        ].map((section) => (
                          <div key={section.group} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            <div style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.12em', color: '#7c8db5', paddingLeft: 4 }}>
                              {section.group}
                            </div>
                            <div style={{ background: '#121A36', borderRadius: 14, border: '1px solid rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                              {section.items.map((item, idx) => {
                                const Icon = item.icon;
                                return (
                                  <button
                                    key={item.label}
                                    type="button"
                                    onClick={() => {
                                      soundEngine.click();
                                      item.onClick();
                                    }}
                                    style={{
                                      width: '100%',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 10,
                                      padding: '10px 12px',
                                      background: 'transparent',
                                      border: 'none',
                                      borderTop: idx > 0 ? '1px solid rgba(255,255,255,0.06)' : 'none',
                                      color: '#F2F6FF',
                                      textAlign: 'left',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <div
                                      style={{
                                        width: 30,
                                        height: 30,
                                        borderRadius: 9,
                                        background: 'rgba(9,11,26,0.75)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: item.color,
                                        flexShrink: 0,
                                      }}
                                    >
                                      <Icon size={15} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{item.label}</div>
                                      <div className="text-muted" style={{ fontSize: '0.67rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {item.sub}
                                      </div>
                                    </div>
                                    {'badge' in item && item.badge && (
                                      <span className="badge badge-cyan" style={{ fontSize: '0.6rem', padding: '2px 6px' }}>{item.badge}</span>
                                    )}
                                    <ChevronRight size={14} className="text-muted" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}

                        {/* Quick Music Toggle Pill + Sign Out */}
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className={music ? 'btn-neon btn-magenta' : 'btn-ghost'}
                            style={{ flex: 1, fontSize: '0.76rem' }}
                            onClick={() => soundEngine.setMusicEnabled(!music)}
                          >
                            <Music size={14} /> Music {music ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ flex: 1, borderColor: 'rgba(255,46,151,0.5)', color: '#ff8ec7', fontSize: '0.76rem' }}
                            onClick={() => {
                              logout();
                              setRoomCode('');
                            }}
                          >
                            <LogOut size={14} /> Sign Out
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ alignSelf: 'flex-start', padding: '5px 10px', fontSize: '0.74rem' }}
                          onClick={() => {
                            soundEngine.click();
                            setSettingsView('menu');
                          }}
                        >
                          <ArrowLeft size={13} /> Back to Settings
                        </button>

                        {settingsView === 'profile' && (
                          <>
                            <form
                              onSubmit={handleSaveSettings}
                              style={{
                                background: '#121A36',
                                borderRadius: 16,
                                padding: 14,
                                border: '1px solid rgba(0,245,255,0.3)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                              }}
                            >
                              <div className="font-display text-cyan" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <User size={15} /> Edit Player Profile
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                <div style={{ background: 'rgba(6,10,24,0.65)', padding: 8, borderRadius: 10 }}>
                                  <div className="text-muted" style={{ fontSize: '0.64rem' }}>Player ID</div>
                                  <div className="font-display text-cyan" style={{ fontSize: '0.78rem' }}>WRA-{user.id.slice(0, 6).toUpperCase()}</div>
                                </div>
                                <div style={{ background: 'rgba(6,10,24,0.65)', padding: 8, borderRadius: 10 }}>
                                  <div className="text-muted" style={{ fontSize: '0.64rem' }}>Level &amp; Trophies</div>
                                  <div className="font-display text-gold" style={{ fontSize: '0.78rem' }}>LVL {user.level} • 🏆 {user.trophies ?? 0}</div>
                                </div>
                              </div>
                              <input
                                id="android-display-name"
                                name="displayName"
                                className="neon-input"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                required
                              />
                              <button type="submit" className="btn-neon" disabled={busy}>Save Profile</button>
                            </form>

                            <div style={{ background: '#121A36', borderRadius: 16, padding: 12 }}>
                              <div className="text-muted" style={{ fontSize: '0.72rem', marginBottom: 6 }}>
                                Referral Code (+25 Coins / friend)
                              </div>
                              <div style={{ display: 'flex', gap: 8 }}>
                                <div className="neon-input font-display text-cyan" style={{ flex: 1, textAlign: 'center', fontSize: '0.84rem' }}>
                                  {user.referralCode}
                                </div>
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(user.referralCode);
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 1500);
                                  }}
                                >
                                  {copied ? <Check size={14} /> : <Copy size={14} />}
                                </button>
                              </div>
                            </div>
                          </>
                        )}

                        {settingsView === 'audio' && (
                          <div style={{ background: '#121A36', borderRadius: 16, padding: 14, border: '1px solid rgba(119,59,255,0.35)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div className="font-display text-cyan" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Sliders size={15} /> Music &amp; Sound Settings
                            </div>
                            <div style={{ fontSize: '0.7rem', color: '#98A7CD' }}>
                              Background music auto-starts ON when the game opens. Turn it OFF manually anytime.
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                type="button"
                                className={music ? 'btn-neon btn-magenta' : 'btn-ghost'}
                                style={{ flex: 1, padding: '8px', fontSize: '0.76rem' }}
                                onClick={() => soundEngine.setMusicEnabled(!music)}
                              >
                                <Music size={13} /> Music {music ? 'ON' : 'OFF'}
                              </button>
                              <button
                                type="button"
                                className={sfx ? 'btn-neon' : 'btn-ghost'}
                                style={{ flex: 1, padding: '8px', fontSize: '0.76rem' }}
                                onClick={() => soundEngine.setSfxEnabled(!sfx)}
                              >
                                {sfx ? <Volume2 size={13} /> : <VolumeX size={13} />} SFX {sfx ? 'ON' : 'OFF'}
                              </button>
                            </div>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.72rem' }}>
                              <span className="text-muted" style={{ width: 68 }}>Music Vol</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={musicVol}
                                onChange={(e) => soundEngine.setMusicVolume(Number(e.target.value) / 100)}
                                style={{ flex: 1 }}
                              />
                              <span style={{ width: 32, textAlign: 'right' }}>{musicVol}%</span>
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.72rem' }}>
                              <span className="text-muted" style={{ width: 68 }}>SFX Vol</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={sfxVol}
                                onChange={(e) => soundEngine.setSfxVolume(Number(e.target.value) / 100)}
                                style={{ flex: 1 }}
                              />
                              <span style={{ width: 32, textAlign: 'right' }}>{sfxVol}%</span>
                            </label>
                          </div>
                        )}

                        {settingsView === 'transactions' && (
                          <div style={{ background: '#121A36', borderRadius: 16, padding: 13, border: '1px solid rgba(54,229,255,0.28)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <div className="font-display text-cyan" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <History size={15} /> Added Transactions &amp; History
                            </div>
                            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                              {(
                                [
                                  ['all', 'All'],
                                  ['added', 'Added'],
                                  ['rewards', 'Winnings'],
                                  ['spent', 'Spent'],
                                ] as const
                              ).map(([k, lbl]) => (
                                <button
                                  key={k}
                                  type="button"
                                  className={settingsTxFilter === k ? 'btn-neon' : 'btn-ghost'}
                                  style={{ padding: '4px 9px', fontSize: '0.68rem' }}
                                  onClick={() => setSettingsTxFilter(k)}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                            {(() => {
                              const list = txs.filter((t: any) => {
                                const amt = Number(t.amount ?? 0);
                                const tp = String(t.type || t.category || '').toLowerCase();
                                if (settingsTxFilter === 'added') return amt > 0 && (tp.includes('purchase') || tp.includes('razorpay') || tp.includes('deposit') || tp.includes('topup') || tp.includes('gem'));
                                if (settingsTxFilter === 'rewards') return amt > 0 && (tp.includes('win') || tp.includes('reward') || tp.includes('refer') || tp.includes('bonus') || tp.includes('level'));
                                if (settingsTxFilter === 'spent') return amt < 0 || tp.includes('withdraw') || tp.includes('entry') || tp.includes('fee');
                                return true;
                              });
                              if (list.length === 0) {
                                return <div className="text-muted" style={{ fontSize: '0.74rem', textAlign: 'center', padding: 14 }}>No transactions in this filter yet.</div>;
                              }
                              return (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflowY: 'auto' }}>
                                  {list.map((t: any, i: number) => {
                                    const amt = Number(t.amount ?? 0);
                                    return (
                                      <div
                                        key={t.id || i}
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          padding: '8px 10px',
                                          borderRadius: 10,
                                          background: 'rgba(6,10,24,0.65)',
                                        }}
                                      >
                                        <div style={{ minWidth: 0, paddingRight: 8 }}>
                                          <div style={{ fontSize: '0.74rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {t.description || t.type || 'Wallet Entry'}
                                          </div>
                                          <div className="text-muted" style={{ fontSize: '0.62rem' }}>
                                            {t.createdAt ? new Date(t.createdAt).toLocaleString() : 'Recent'}
                                          </div>
                                        </div>
                                        <div className={amt >= 0 ? 'text-green font-display' : 'text-magenta font-display'} style={{ fontSize: '0.76rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                                          {amt >= 0 ? '+' : ''}{amt.toLocaleString()} {t.currency === 'GEMS' ? 'G' : 'C'}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                          </div>
                        )}

                        {settingsView === 'location' && (
                          <div style={{ background: '#121A36', borderRadius: 16, padding: 14, border: '1px solid rgba(54,229,255,0.3)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <div className="font-display text-cyan" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <MapPin size={15} /> Location &amp; State Region
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                              Your state determines your India State-Level Leaderboard ranking.
                            </div>
                            <input className="neon-input" value="India (IN)" readOnly />
                            <select
                              className="neon-input"
                              value={rankState}
                              onChange={async (e) => {
                                const st = e.target.value;
                                setRankState(st);
                                try {
                                  await apiRequest('/leaderboard/my-state', {
                                    method: 'PATCH',
                                    body: JSON.stringify({ stateName: st }),
                                  });
                                  pushAndroidNotification('Rewards', 'Location Updated', `State Leaderboard set to ${st}, India.`);
                                } catch {
                                  // ignore
                                }
                              }}
                            >
                              {[
                                'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa',
                                'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
                                'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab',
                                'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
                              ].map((st) => (
                                <option key={st} value={st} style={{ background: '#090B1A', color: '#F2F6FF' }}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {settingsView === 'permissions' && (
                          <div style={{ background: '#121A36', borderRadius: 16, padding: 14, border: '1px solid rgba(34,243,163,0.3)' }}>
                            <div className="font-display text-green" style={{ fontSize: '0.8rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <ShieldCheck size={15} /> Mobile Permissions &amp; Device Config
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.72rem', marginBottom: 10, lineHeight: 1.5 }}>
                              Device: <strong>Android Mobile • API 35</strong>
                              <br />
                              Network: <strong className="text-green">5G / Online</strong> • Channels: <strong>3 Active</strong>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {(
                                [
                                  ['notifications', 'POST_NOTIFICATIONS (Android 13+)'],
                                  ['vibration', 'VIBRATE (Tile Haptics)'],
                                  ['audio', 'AUDIO_FOCUS (Music & SFX)'],
                                  ['networkSync', 'ACCESS_NETWORK_STATE (Live Arena)'],
                                ] as const
                              ).map(([key, label]) => (
                                <label
                                  key={key}
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    fontSize: '0.72rem',
                                    padding: '6px 8px',
                                    borderRadius: 8,
                                    background: 'rgba(6,10,24,0.65)',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <span>{label}</span>
                                  <input
                                    type="checkbox"
                                    checked={permissions[key]}
                                    onChange={(e) =>
                                      setPermissions((prev) => ({ ...prev, [key]: e.target.checked }))
                                    }
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        {settingsView === 'terms' && (
                          <div style={{ background: '#121A36', borderRadius: 16, padding: 14, border: '1px solid rgba(54,229,255,0.28)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div className="font-display text-cyan" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <FileText size={15} /> Terms &amp; Conditions
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.72rem', lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 8 }}>
                              <div><strong>1. Fair Play:</strong> ZypWord is a skill-based multiplayer word &amp; crossword game. Bots, scripts, or multi-accounting are prohibited.</div>
                              <div><strong>2. Lobby Entry &amp; Refunds:</strong> Rooms wait 50s for minimum 3 players. If fewer join, all entry coins are automatically refunded. Leaving an active match forfeits the entry fee.</div>
                              <div><strong>3. Wallet &amp; Ledger:</strong> All Coins, Gems, XP, and Trophies are verified server-side. Minimum withdrawal and platform margins apply as shown in Wallet.</div>
                              <div><strong>4. Session Security:</strong> Your mobile session stays securely logged in until you manually tap Sign Out.</div>
                            </div>
                          </div>
                        )}

                        {settingsView === 'privacy' && (
                          <div style={{ background: '#121A36', borderRadius: 16, padding: 14, border: '1px solid rgba(54,229,255,0.28)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div className="font-display text-cyan" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <HelpCircle size={15} /> Privacy Policy &amp; Support
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.72rem', lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 8 }}>
                              <div><strong>Data Security:</strong> Account credentials, wallet ledger, and match history are encrypted and never shared with third parties.</div>
                              <div><strong>Player Support:</strong> Email <strong className="text-cyan">play@zypword.com</strong> for wallet help, bug reports, or account deletion requests.</div>
                              <div><strong>Version:</strong> ZypWord Arena v2.7.0</div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Floating Sticky 4-Tab Bottom Navigation Bar (hidden during full-screen gameplay) */}
              {!isPlayingFullscreenGame && (
              <div
                style={{
                  position: fullScreenMobile ? 'fixed' : 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  zIndex: 50,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  padding: fullScreenMobile ? '8px 8px calc(12px + env(safe-area-inset-bottom, 0px))' : '8px 8px 12px',
                  background: 'rgba(13, 19, 43, 0.86)',
                  backdropFilter: 'blur(14px)',
                  borderTop: '1px solid rgba(119,59,255,0.32)',
                  alignItems: 'center',
                }}
              >
                {[
                  { id: 'home' as const, label: 'Home', icon: Crown },
                  { id: 'arena' as const, label: 'Lobby', icon: Radio },
                  { id: 'wallet' as const, label: 'Wallet', icon: Wallet },
                  { id: 'settings' as const, label: 'Settings', icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id || (item.id === 'home' && tab === 'puzzle');
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        soundEngine.click();
                        setTab(item.id);
                      }}
                      style={{
                        background: active
                          ? 'linear-gradient(180deg, #36E5FF, #2563EB)'
                          : 'transparent',
                        border: active ? '1.5px solid rgba(255,255,255,0.45)' : 'none',
                        borderRadius: 14,
                        padding: active ? '7px 4px' : '6px 2px',
                        transform: active ? 'translateY(-4px)' : 'none',
                        boxShadow: active ? '0 4px 0 #153593, 0 6px 14px rgba(54,229,255,0.35)' : 'none',
                        color: active ? '#fff' : '#8596ba',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: '0.68rem',
                        fontWeight: active ? 800 : 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Panel: Kotlin Compose Architecture Inspector (Desktop simulator only) */}
      {!fullScreenMobile && (
      <div className="neon-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Smartphone size={22} className="text-cyan" />
            <div>
              <h2 className="font-display text-cyan" style={{ fontSize: '1.25rem' }}>
                ANDROID KOTLIN COMPOSE SIMULATOR
              </h2>
              <p className="text-muted" style={{ fontSize: '0.84rem' }}>
                3-sec Splash (Word Character Swapping + Loading) → Auto-Auth Routing → Android Notification Center &amp; Mobile Permissions.
              </p>
            </div>
          </div>
          <button
            className="btn-neon btn-magenta"
            style={{ padding: '8px 14px', fontSize: '0.8rem' }}
            onClick={() => setShowSplash(true)}
          >
            <RotateCcw size={14} /> Replay 3s Splash
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--neon-magenta)', fontWeight: 700, fontSize: '0.85rem' }}>
          <Code2 size={16} /> MainActivity.kt — Splash, Notifications &amp; Permissions
        </div>
        <pre
          style={{
            background: 'rgba(6, 10, 24, 0.9)',
            border: '1px solid rgba(0,245,255,0.2)',
            borderRadius: 14,
            padding: 16,
            overflowX: 'auto',
            fontSize: '0.79rem',
            lineHeight: 1.55,
            color: '#c9e8ff',
          }}
        >
          {KOTLIN_SNIPPET}
        </pre>

        <div className="text-muted" style={{ fontSize: '0.84rem', lineHeight: 1.6 }}>
          <strong>Native Android files updated in <code>android/</code>:</strong>
          <br />
          • <code>MainActivity.kt</code> — 3-second <code>WordRushSplashScreen</code> with character-swapping tiles &amp; auto-login routing.
          <br />
          • <code>notifications/NotificationHelper.kt</code> — 3 standard Android <code>NotificationChannel</code>s (Matches, Rewards, Referrals).
          <br />
          • <code>config/DeviceConfigHelper.kt</code> &amp; <code>AndroidManifest.xml</code> — <code>POST_NOTIFICATIONS</code>, <code>VIBRATE</code>, <code>ACCESS_NETWORK_STATE</code>, and device hardware inspection.
        </div>
      </div>
      )}
    </div>
  );
}
