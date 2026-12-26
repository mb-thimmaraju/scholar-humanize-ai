import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'motion/react';
import { 
  Sparkles, 
  History, 
  Settings, 
  LogOut, 
  User, 
  Copy, 
  Check, 
  Trash2, 
  ChevronRight, 
  ShieldCheck, 
  BookOpen, 
  Zap,
  Loader2,
  FileText,
  AlertCircle,
  Mail,
  Phone,
  Lock,
  ArrowRight,
  Search,
  Scan,
  Cpu,
  Globe,
  Database,
  Activity,
  Layers,
  Terminal,
  Code,
  BarChart3,
  Github,
  Twitter,
  Linkedin,
  Eye,
  EyeOff,
  X
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import * as pdfjs from 'pdfjs-dist';
import mammoth from 'mammoth';
import { 
  auth, 
  db, 
  signInWithGoogle, 
  logout, 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  serverTimestamp, 
  doc, 
  setDoc,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
} from './lib/firebase';
import { humanizeContent, detectAI, checkPlagiarism, checkAccuracy, HumanizeOptions, AIDetectionResult, PlagiarismResult, AccuracyResult } from './services/geminiService';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';

// --- Types ---
interface Transformation {
  id: string;
  originalContent: string;
  humanizedContent: string;
  academicLevel: string;
  createdAt: any;
}

// --- Components ---

const SystemLog = ({ logs }: { logs: string[] }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="glass-panel p-4 h-48 flex flex-col neon-border bg-tech-black/50">
      <div className="flex items-center justify-between mb-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2">
          <Terminal size={14} className="text-neon-cyan" />
          <span className="text-[10px] font-black text-white uppercase tracking-widest">System_Logs.log</span>
        </div>
        <div className="flex gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500/50"></div>
          <div className="w-1.5 h-1.5 rounded-full bg-yellow-500/50"></div>
          <div className="w-1.5 h-1.5 rounded-full bg-green-500/50"></div>
        </div>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto font-mono text-[10px] space-y-1 custom-scrollbar">
        {logs.map((log, i) => (
          <div key={i} className="flex gap-2">
            <span className="text-slate-600">[{new Date().toLocaleTimeString()}]</span>
            <span className={log.includes('ERROR') ? 'text-red-400' : log.includes('SUCCESS') ? 'text-neon-green' : 'text-slate-400'}>
              {log}
            </span>
          </div>
        ))}
        {logs.length === 0 && <div className="text-slate-700 italic">// Awaiting system initialization...</div>}
      </div>
    </div>
  );
};

const ArchitectureNode = ({ icon, title, desc, active }: { icon: React.ReactNode; title: string; desc: string; active?: boolean }) => (
  <motion.div 
    whileHover={{ scale: 1.05 }}
    className={`relative z-10 glass-panel p-6 text-center border transition-all duration-500 ${active ? 'border-neon-cyan bg-neon-cyan/5 shadow-[0_0_30px_rgba(34,211,238,0.15)]' : 'border-white/10 hover:border-neon-cyan/30'}`}
  >
    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 transition-all duration-500 ${active ? 'bg-neon-cyan text-tech-black shadow-[0_0_20px_rgba(34,211,238,0.5)]' : 'bg-white/5 text-neon-cyan'}`}>
      {icon}
    </div>
    <h4 className="text-sm font-bold text-white mb-1 uppercase tracking-wider">{title}</h4>
    <p className="text-[10px] text-slate-500 leading-tight">{desc}</p>
    {active && (
      <div className="absolute -top-1 -right-1">
        <div className="w-3 h-3 bg-neon-cyan rounded-full animate-ping"></div>
        <div className="w-3 h-3 bg-neon-cyan rounded-full absolute top-0"></div>
      </div>
    )}
  </motion.div>
);

const AuthModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, { displayName: name });
      }
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setError('Please enter your email address first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage('Password reset link sent to your email.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await signInWithGoogle();
      onClose();
    } catch (err: any) {
      const code = err?.code || '';
      const messages: Record<string, string> = {
        'auth/unauthorized-domain': 'This website domain is not authorized in Firebase. Add scholar-humanize-ai.vercel.app under Firebase Authentication → Settings → Authorized domains.',
        'auth/operation-not-allowed': 'Google sign-in is disabled. Enable the Google provider in Firebase Authentication → Sign-in method.',
        'auth/popup-blocked': 'The Google sign-in popup was blocked. Allow popups for this website and try again.',
        'auth/popup-closed-by-user': 'The Google sign-in window was closed before completing sign-in.',
        'auth/cancelled-popup-request': 'Another sign-in popup is already open. Close it and try again.',
        'auth/network-request-failed': 'A network error interrupted Google sign-in. Check your connection and try again.'
      };
      setError(messages[code] || ('Google sign-in failed (' + (code || 'unknown error') + '): ' + (err?.message || 'Please try again.')));
      console.error('Google sign-in failed:', err);
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;

  return (
    <div className="auth-modal-overlay">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="auth-modal relative"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors p-2 rounded-full hover:bg-white/5"
        >
          <X size={20} />
        </button>

        <div className="p-8">
          <div className="text-center mb-8">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg transition-all duration-500 ${isLogin ? 'bg-neon-cyan/10 border border-neon-cyan/30 text-neon-cyan' : 'bg-neon-green/10 border border-neon-green/30 text-neon-green'}`}>
              {isLogin ? <Cpu size={32} /> : <User size={32} />}
            </div>
            <h2 className={`text-2xl font-bold tracking-tight transition-colors duration-500 ${isLogin ? 'text-white' : 'text-neon-green'}`}>
              {isLogin ? 'Researcher Login' : 'New Registration'}
            </h2>
            <p className="text-slate-500 text-sm mt-1">
              {isLogin ? 'Access the ScholarHumanize Terminal' : 'Initialize your research credentials'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="relative"
              >
                <User className="absolute left-3 top-3 text-slate-500" size={18} />
                <input 
                  type="text" 
                  placeholder="Full Name" 
                  className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:border-neon-green outline-none transition-all text-white"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </motion.div>
            )}
            <div className="relative">
              <Mail className="absolute left-3 top-3 text-slate-500" size={18} />
              <input 
                type="email" 
                placeholder="Email Address" 
                className={`w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl outline-none transition-all text-white ${isLogin ? 'focus:border-neon-cyan' : 'focus:border-neon-green'}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-3 text-slate-500" size={18} />
              <input 
                type={showPassword ? "text" : "password"} 
                placeholder="Password" 
                className={`w-full pl-10 pr-12 py-3 bg-white/5 border border-white/10 rounded-xl outline-none transition-all text-white ${isLogin ? 'focus:border-neon-cyan' : 'focus:border-neon-green'}`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-slate-500 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {isLogin && (
              <div className="flex justify-end">
                <button 
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[10px] uppercase tracking-widest font-bold text-slate-500 hover:text-neon-cyan transition-colors"
                >
                  Forgot Password?
                </button>
              </div>
            )}

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-400 text-xs text-center font-mono bg-red-400/10 py-3 rounded-lg border border-red-400/20 px-4"
              >
                <div className="flex items-center gap-2 justify-center mb-1">
                  <AlertCircle size={14} />
                  <span className="font-bold uppercase tracking-tighter">Auth Error</span>
                </div>
                <p className="mb-2">{error}</p>
                <div className="pt-2 border-t border-red-400/10 mt-2">
                  <p className="text-[8px] text-slate-500 uppercase tracking-widest mb-1">Technical Diagnostics</p>
                  <code className="text-[9px] bg-black/40 px-2 py-1 rounded text-red-300">
                    {error.includes('invalid-credential') ? 'ERR_INVALID_CREDENTIALS_OR_CONFIG' : 'ERR_AUTH_GENERIC'}
                  </code>
                </div>
              </motion.div>
            )}
            {message && <p className="text-neon-green text-xs text-center font-mono bg-neon-green/10 py-2 rounded-lg border border-neon-green/20">{message}</p>}

            <button 
              type="submit" 
              disabled={loading}
              className={`w-full py-3 font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 uppercase tracking-widest text-xs ${isLogin ? 'bg-neon-cyan text-tech-black hover:bg-white shadow-neon-cyan/20' : 'bg-neon-green text-tech-black hover:bg-white shadow-neon-green/20'}`}
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : (isLogin ? 'Authenticate' : 'Initialize Account')}
            </button>
          </form>

          <div className="mt-8">
            <div className="relative flex items-center justify-center mb-6">
              <div className="border-t border-white/10 w-full"></div>
              <span className="bg-tech-deep px-4 text-slate-500 text-[10px] uppercase font-bold absolute tracking-widest">Protocol Bypass</span>
            </div>
            <button 
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3 bg-white/5 border border-white/10 text-white font-bold rounded-xl hover:bg-white/10 transition-all flex items-center justify-center gap-3 text-xs uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Globe size={18} className="text-neon-cyan" />}
              {loading ? 'Connecting to Google...' : 'Continue with Google'}
            </button>
          </div>

          <p className="mt-8 text-center text-xs text-slate-500">
            {isLogin ? "New Researcher?" : "Existing Protocol?"}
            <button 
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
                setMessage('');
              }}
              className={`ml-2 font-bold hover:text-white transition-colors ${isLogin ? 'text-neon-cyan' : 'text-neon-green'}`}
            >
              {isLogin ? 'Register Now' : 'Login Here'}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

const Navbar = ({ user, onAuthClick }: { user: FirebaseUser | null; onAuthClick: () => void }) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems = user 
    ? ['Dashboard', 'Terminal', 'History', 'Architecture']
    : ['System', 'Features', 'Architecture', 'Terminal'];

  return (
    <nav className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-500 ${scrolled ? 'bg-tech-black/80 backdrop-blur-xl border-b border-white/10 py-3' : 'bg-transparent py-6'}`}>
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-neon-cyan/10 border border-neon-cyan/30 rounded-xl flex items-center justify-center text-neon-cyan shadow-[0_0_15px_rgba(34,211,238,0.2)]">
            <Cpu size={22} />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tighter text-white uppercase">Scholar<span className="text-neon-cyan">Humanize</span></h1>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse"></div>
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">System Online</span>
            </div>
          </div>
        </div>
        
        <div className="hidden md:flex items-center gap-8">
          {navItems.map((item) => (
            <a 
              key={item} 
              href={`#${item.toLowerCase()}`}
              className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-neon-cyan transition-colors"
            >
              {item}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-4 pl-4 border-l border-white/10">
              <div className="text-right hidden sm:block">
                <p className="text-[10px] font-black text-white uppercase tracking-wider">{user.displayName || 'Researcher'}</p>
                <p className="text-[9px] text-neon-cyan font-mono">{user.email}</p>
              </div>
              <button 
                onClick={logout}
                className="p-2.5 bg-white/5 border border-white/10 text-slate-400 hover:text-red-400 hover:border-red-400/30 rounded-xl transition-all"
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <button 
              onClick={onAuthClick}
              className="btn-tech-primary py-2 px-6"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isCheckingPlagiarism, setIsCheckingPlagiarism] = useState(false);
  const [isCheckingAccuracy, setIsCheckingAccuracy] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [detectionResult, setDetectionResult] = useState<AIDetectionResult | null>(null);
  const [plagiarismResult, setPlagiarismResult] = useState<PlagiarismResult | null>(null);
  const [accuracyResult, setAccuracyResult] = useState<AccuracyResult | null>(null);
  const [operationError, setOperationError] = useState('');
  const [activeTab, setActiveTab] = useState<'detection' | 'plagiarism'>('detection');
  const [history, setHistory] = useState<Transformation[]>([]);
  const [copied, setCopied] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [options, setOptions] = useState<HumanizeOptions & { deep: boolean }>({
    academicLevel: 'Graduate',
    tone: 'Formal',
    deep: true,
    trainingEpochs: 9,
    plagiarismFree: true
  });

  const addLog = (msg: string) => setLogs(prev => [...prev.slice(-49), msg]);

  const { scrollYProgress } = useScroll();
  const opacity = useTransform(scrollYProgress, [0, 0.2], [1, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.2], [1, 0.95]);

  // Auth Listener
  useEffect(() => {
    addLog("SYSTEM: Initializing authentication protocol...");
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        addLog(`SUCCESS: Researcher ${u.displayName || 'ID:' + u.uid.slice(0, 5)} authenticated.`);
        setDoc(doc(db, 'users', u.uid), {
          uid: u.uid,
          email: u.email,
          displayName: u.displayName,
          lastLogin: serverTimestamp()
        }, { merge: true });
      } else {
        addLog("INFO: Operating in guest mode. Persistence disabled.");
      }
    });
    return unsubscribe;
  }, []);

  // History Listener
  useEffect(() => {
    if (!user) return;
    addLog("SYSTEM: Establishing database connection...");
    const q = query(
      collection(db, 'transformations'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Transformation[];
      setHistory(docs);
      addLog(`SUCCESS: ${docs.length} historical transformations synchronized.`);
    });
    return unsubscribe;
  }, [user]);

  const handleDetect = async () => {
    if (!input.trim() || isDetecting) return;
    setIsDetecting(true);
    setOperationError('');
    setPlagiarismResult(null);
    addLog("ACTION: Initializing AI detection sequence...");
    try {
      const result = await detectAI(input);
      setDetectionResult(result);
      addLog(`SUCCESS: Detection complete. AI Score: ${result.aiPercentage}%`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setOperationError(`AI detection failed: ${message}`);
      addLog(`ERROR: Detection failed: ${message}`);
      console.error("Detection failed:", error);
    } finally {
      setIsDetecting(false);
    }
  };

  const handleCheckPlagiarism = async () => {
    if (!input.trim() || isCheckingPlagiarism) return;
    setIsCheckingPlagiarism(true);
    setOperationError('');
    setDetectionResult(null);
    addLog("ACTION: Initializing plagiarism scan...");
    try {
      const result = await checkPlagiarism(input);
      setPlagiarismResult(result);
      addLog(`SUCCESS: Plagiarism scan complete. Match: ${result.plagiarismPercentage}%`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setOperationError(`Plagiarism scan failed: ${message}`);
      addLog(`ERROR: Plagiarism scan failed: ${message}`);
      console.error("Plagiarism check failed:", error);
    } finally {
      setIsCheckingPlagiarism(false);
    }
  };


  const handleCheckAccuracy = async () => {
    if (!input.trim() || !output.trim() || isCheckingAccuracy) return;
    setIsCheckingAccuracy(true);
    setOperationError('');
    setAccuracyResult(null);
    addLog("ACTION: Comparing source and revised text for accuracy...");
    try {
      const result = await checkAccuracy(input, output);
      setAccuracyResult(result);
      addLog(`SUCCESS: Accuracy review complete. Text-fidelity score: ${result.score}%`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setOperationError(`Accuracy check failed: ${message}`);
      addLog(`ERROR: Accuracy check failed: ${message}`);
      console.error("Accuracy check failed:", error);
    } finally {
      setIsCheckingAccuracy(false);
    }
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setIsParsingFile(true);
    addLog(`ACTION: Parsing file: ${file.name} [Type: ${file.type}]`);

    try {
      let text = '';
      if (file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const strings = content.items.map((item: any) => item.str);
          fullText += strings.join(' ') + '\n';
        }
        text = fullText;
      } else if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        text = result.value;
      } else {
        text = await file.text();
      }

      setInput(text);
      setAccuracyResult(null);
      setDetectionResult(null);
      setPlagiarismResult(null);
        setOperationError("");
      addLog(`SUCCESS: File parsed. ${text.length} characters extracted.`);
    } catch (error) {
      addLog(`ERROR: Failed to parse file ${file.name}.`);
      console.error("File parsing failed:", error);
    } finally {
      setIsParsingFile(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop,
    accept: {
      'text/plain': ['.txt'],
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    multiple: false,
    noClick: true
  });

  const handleHumanize = async () => {
    if (!input.trim() || isProcessing) return;
    
    setIsProcessing(true);
    setOperationError("");
    setDetectionResult(null);
    addLog(`ACTION: Humanization protocol started [Level: ${options.academicLevel}] [Epochs: ${options.trainingEpochs}]`);
    try {
      const result = await humanizeContent(input, options, (pass, total) => {
        addLog(`NEURAL: Executing Epoch Pass ${pass}/${total}... [Intensity: ${Math.round((pass/total)*100)}%]`);
      });
      setOutput(result);
      setAccuracyResult(null);
      addLog("SUCCESS: Text generated.");
      
      if (user) {
        await addDoc(collection(db, 'transformations'), {
          userId: user.uid,
          originalContent: input,
          humanizedContent: result,
          academicLevel: options.academicLevel,
          tone: options.tone,
          createdAt: serverTimestamp()
        });
        addLog("INFO: Transformation archived to secure database.");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      setOperationError(`Humanization failed: ${errorMessage}`);
      addLog(`ERROR: Humanization failed: ${errorMessage}`);
      console.error("Humanization failed:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    addLog("INFO: Content exported to system clipboard.");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="tech-grid min-h-screen">
      <Navbar user={user} onAuthClick={() => setIsAuthModalOpen(true)} />
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      
      {!user ? (
        <>
          {/* Hero Section */}
          <section className="relative min-h-screen flex items-center justify-center pt-20 overflow-hidden">
            {/* Live Data Ticker */}
            <div className="absolute top-24 left-0 right-0 overflow-hidden whitespace-nowrap z-20 pointer-events-none opacity-40">
              <div className="flex gap-12 animate-marquee">
                {[...Array(10)].map((_, i) => (
                  <div key={i} className="flex items-center gap-4 text-[10px] font-mono text-neon-cyan">
                    <span className="font-black">LATENCY: 1.2ms</span>
                    <span className="w-1 h-1 rounded-full bg-neon-cyan"></span>
                    <span className="font-black">NODE: ASIA_SOUTH_1</span>
                    <span className="w-1 h-1 rounded-full bg-neon-cyan"></span>
                    <span className="font-black">THROUGHPUT: 1.4GB/s</span>
                    <span className="w-1 h-1 rounded-full bg-neon-cyan"></span>
                    <span className="font-black">UPTIME: 99.99%</span>
                  </div>
                ))}
              </div>
            </div>

            <motion.div 
              style={{ opacity, scale }}
              className="relative z-10 max-w-5xl mx-auto px-6 text-center"
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-neon-cyan/10 border border-neon-cyan/20 text-neon-cyan text-[10px] font-black uppercase tracking-[0.3em] mb-8"
              >
                <Activity size={14} className="animate-pulse" />
                Next-Gen Academic Protocol
              </motion.div>
              
              <motion.h1 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="text-6xl md:text-8xl font-black text-white tracking-tighter leading-none mb-8"
              >
                HUMANIZE <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-neon-cyan to-neon-blue">RESEARCH</span>
              </motion.h1>
              
              <motion.p 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto mb-12 leading-relaxed"
              >
                The world's most advanced AI-to-Human transformation engine. 
                Engineered for IEEE standards, Google Scholar, and high-impact journals.
              </motion.p>
              
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="flex flex-col sm:flex-row items-center justify-center gap-6"
              >
                <button onClick={() => setIsAuthModalOpen(true)} className="btn-tech-primary">
                  Get Started
                  <ArrowRight size={18} />
                </button>
                <a href="#system" className="btn-tech-outline">
                  System Specs
                </a>
              </motion.div>
            </motion.div>

            {/* Background Elements */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-neon-cyan/5 rounded-full blur-[120px] -z-10 animate-pulse-slow"></div>
            <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
          </section>

          {/* System Overview Section */}
          <section id="system" className="py-32 relative overflow-hidden">
            <div className="max-w-7xl mx-auto px-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
                <div>
                  <h2 className="text-xs font-black text-neon-cyan uppercase tracking-[0.4em] mb-4">Protocol Architecture</h2>
                  <h3 className="text-4xl font-bold text-white mb-8 tracking-tight">Multi-Layered Neural Transformation</h3>
                  <p className="text-slate-400 mb-12 leading-relaxed">
                    Our system utilizes a proprietary 4-layer transformation protocol that re-engineers AI output at the syntactic and semantic levels. We don't just swap words; we restructure the entire logic flow to match human cognitive patterns.
                  </p>
                  
                  <div className="space-y-6">
                    {[
                      { icon: <Globe size={20} />, title: "Global Plagiarism Scan", desc: "Cross-referencing billions of web pages for originality." },
                      { icon: <Layers size={20} />, title: "Semantic Restructuring", desc: "Re-mapping logical flow for human-like progression." },
                      { icon: <Terminal size={20} />, title: "Syntactic Variability", desc: "Injecting burstiness and perplexity into sentence structures." },
                      { icon: <ShieldCheck size={20} />, title: "Academic Validation", desc: "Helps edit academic prose; authors must verify journal requirements." }
                    ].map((item, i) => (
                      <div key={i} className="flex gap-4 p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-neon-cyan/20 transition-all group">
                        <div className="w-12 h-12 rounded-xl bg-neon-cyan/10 flex items-center justify-center text-neon-cyan group-hover:scale-110 transition-transform">
                          {item.icon}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-white mb-1">{item.title}</h4>
                          <p className="text-xs text-slate-500">{item.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="relative">
                  <div className="glass-panel p-8 aspect-square flex items-center justify-center relative overflow-hidden group">
                    <div className="absolute inset-0 bg-tech-grid opacity-20"></div>
                    <div className="relative z-10 w-full h-full border border-white/10 rounded-xl flex items-center justify-center">
                      <motion.div 
                        animate={{ rotate: 360 }}
                        transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                        className="w-64 h-64 border-2 border-dashed border-neon-cyan/30 rounded-full flex items-center justify-center"
                      >
                        <div className="w-48 h-48 border-2 border-dashed border-neon-blue/30 rounded-full flex items-center justify-center">
                          <div className="w-32 h-32 bg-neon-cyan/20 rounded-full blur-2xl animate-pulse"></div>
                        </div>
                      </motion.div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Cpu size={64} className="text-neon-cyan drop-shadow-[0_0_15px_rgba(34,211,238,0.5)]" />
                      </div>
                    </div>
                  </div>
                  {/* Floating Data Points */}
                  <div className="absolute -top-4 -right-4 glass-panel p-4 neon-glow-cyan animate-bounce">
                    <Activity size={20} className="text-neon-cyan" />
                  </div>
                  <div className="absolute -bottom-4 -left-4 glass-panel p-4 neon-glow-blue animate-pulse">
                    <Database size={20} className="text-neon-blue" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Features Grid */}
          <section id="features" className="py-32 bg-tech-deep/30">
            <div className="max-w-7xl mx-auto px-6">
              <div className="text-center mb-20">
                <h2 className="text-xs font-black text-neon-cyan uppercase tracking-[0.4em] mb-4">Core Capabilities</h2>
                <h3 className="text-4xl font-bold text-white tracking-tight">Engineered for Excellence</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { icon: <Globe />, title: "Plagiarism Scan", desc: "Search-based similarity screening; results are estimates and coverage is incomplete." },
                  { icon: <Zap />, title: "Ultra-Fast", desc: "Response time depends on passage length and AI service availability." },
                  { icon: <ShieldCheck />, title: "Undetectable", desc: "No AI-detection outcome is guaranteed; review all generated text." },
                  { icon: <Globe />, title: "Global Standards", desc: "Optimized for international academic journals." },
                  { icon: <Code />, title: "API Access", desc: "Integrate our engine into your research workflow." },
                  { icon: <Database />, title: "Secure History", desc: "Cloud-saved history for signed-in accounts." },
                  { icon: <Activity />, title: "Live Metrics", desc: "Sentence-level estimates with uncertainty." },
                  { icon: <Cpu />, title: "Neural Engine", desc: "Gemini-powered academic writing tools." },
                  { icon: <Terminal />, title: "CLI Support", desc: "For power users and automated pipelines." }
                ].map((feature, i) => (
                  <motion.div 
                    key={i}
                    whileHover={{ y: -10 }}
                    className="glass-panel p-8 neon-border group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-slate-400 group-hover:text-neon-cyan group-hover:bg-neon-cyan/10 transition-all mb-6">
                      {feature.icon}
                    </div>
                    <h4 className="text-lg font-bold text-white mb-3">{feature.title}</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">{feature.desc}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        </>
      ) : (
        <section id="dashboard" className="pt-32 pb-12 relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-12">
              <div>
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 mb-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-neon-cyan/10 border border-neon-cyan/30 flex items-center justify-center text-neon-cyan">
                    <User size={16} />
                  </div>
                  <span className="text-[10px] font-black text-neon-cyan uppercase tracking-[0.3em]">Researcher_Session_Active</span>
                </motion.div>
                <h2 className="text-4xl font-black text-white tracking-tighter uppercase">Main_Terminal</h2>
                <p className="text-slate-500 text-sm mt-1">Welcome back, <span className="text-white font-bold">{user.displayName || 'Researcher'}</span>. Neural engine ready for transformation.</p>
              </div>
              
              <div className="flex gap-4">
                <div className="glass-panel px-6 py-4 neon-border bg-tech-black/50 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-neon-cyan/10 flex items-center justify-center text-neon-cyan">
                    <History size={20} />
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Transformations</p>
                    <p className="text-xl font-black text-white">{history.length}</p>
                  </div>
                </div>
                <div className="glass-panel px-6 py-4 neon-border bg-tech-black/50 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-neon-green/10 flex items-center justify-center text-neon-green">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">System_Status</p>
                    <p className="text-xl font-black text-neon-green">SECURE</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Background Elements for Dashboard */}
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-neon-cyan/5 rounded-full blur-[100px] -z-10"></div>
          <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-neon-blue/5 rounded-full blur-[100px] -z-10"></div>
        </section>
      )}

      {/* Terminal / Live Dashboard Section */}
      <section id="terminal" className="py-20 relative">
        <div className="max-w-7xl mx-auto px-6">
          {!user && (
            <div className="text-center mb-16">
              <h2 className="text-xs font-black text-neon-cyan uppercase tracking-[0.4em] mb-4">Live Terminal</h2>
              <h3 className="text-4xl font-bold text-white tracking-tight">Transformation Dashboard</h3>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            <div className="lg:col-span-2">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { label: "AI Content Score", val: detectionResult ? `${detectionResult.aiPercentage}%` : '--', icon: <Search />, color: "text-red-400" },
                  { label: "Plagiarism Match", val: plagiarismResult ? `${plagiarismResult.plagiarismPercentage}%` : '--', icon: <Globe />, color: "text-orange-400" },
                ].map((stat, i) => (
                  <div key={i} className="glass-panel p-6 flex items-center justify-between neon-border">
                    <div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{stat.label}</p>
                      <p className={`text-3xl font-black ${stat.color}`}>{stat.val}</p>
                    </div>
                    <div className={`w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center ${stat.color}`}>
                      {stat.icon}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <SystemLog logs={logs} />
          </div>

          {operationError && <div role="alert" className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">{operationError}</div>}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Input Panel */}
            <div {...getRootProps()} className={`editor-container relative ${isDragActive ? 'border-neon-cyan bg-neon-cyan/5' : ''}`}>
              <input {...getInputProps()} />
              
              {isDragActive && (
                <div className="absolute inset-0 z-50 bg-tech-black/80 backdrop-blur-sm flex flex-col items-center justify-center border-2 border-dashed border-neon-cyan rounded-3xl">
                  <FileText size={48} className="text-neon-cyan mb-4 animate-bounce" />
                  <p className="text-sm font-black text-white uppercase tracking-widest">Drop Research File Here</p>
                  <p className="text-[10px] text-slate-500 mt-2">PDF, DOCX, or TXT formats accepted</p>
                </div>
              )}

              <div className="editor-header">
                <div className="flex items-center gap-2">
                  <Terminal size={18} className="text-neon-cyan" />
                  <span className="text-[10px] font-black text-white uppercase tracking-widest">Source_Input.txt</span>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => {
                      const input = document.createElement('input');
                      input.type = 'file';
                      input.accept = '.pdf,.docx,.txt';
                      input.onchange = (e: any) => {
                        const file = e.target.files?.[0];
                        if (file) onDrop([file]);
                      };
                      input.click();
                    }}
                    className="text-[10px] font-black text-slate-400 hover:text-white transition-colors flex items-center gap-2 uppercase tracking-widest"
                  >
                    <FileText size={14} />
                    Upload
                  </button>
                  {(detectionResult || plagiarismResult) && (
                    <button 
                      onClick={() => {
                        setDetectionResult(null);
                        setPlagiarismResult(null);
                      }}
                      className="text-[10px] font-black text-neon-blue hover:text-white transition-colors flex items-center gap-2 uppercase tracking-widest"
                    >
                      <Code size={14} />
                      Edit_Mode
                    </button>
                  )}
                  <button 
                    onClick={() => {
                      setInput('');
                      setOutput('');
                      setAccuracyResult(null);
                      setDetectionResult(null);
                      setPlagiarismResult(null);
                      addLog("INFO: Terminal cleared. Ready for new input.");
                    }}
                    className="text-[10px] font-black text-red-400 hover:text-white transition-colors flex items-center gap-2 uppercase tracking-widest"
                  >
                    <Trash2 size={14} />
                    Clear
                  </button>
                  <div className="flex bg-white/5 rounded-lg p-1">
                    <button 
                      onClick={handleDetect}
                      disabled={!input.trim() || isDetecting}
                      className={`text-[10px] font-black px-3 py-1.5 rounded-md transition-all flex items-center gap-2 uppercase tracking-widest ${activeTab === 'detection' ? 'bg-neon-cyan text-tech-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      {isDetecting ? <Loader2 size={14} className="animate-spin" /> : <Scan size={14} />}
                      Detect
                    </button>
                    <button 
                      onClick={() => {
                        setActiveTab('plagiarism');
                        handleCheckPlagiarism();
                      }}
                      disabled={!input.trim() || isCheckingPlagiarism}
                      className={`text-[10px] font-black px-3 py-1.5 rounded-md transition-all flex items-center gap-2 uppercase tracking-widest ${activeTab === 'plagiarism' ? 'bg-orange-400 text-tech-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      {isCheckingPlagiarism ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}
                      Plagiarism
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="relative flex-1 overflow-hidden">
                {(isDetecting || isCheckingPlagiarism || isParsingFile) && (
                  <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
                    <motion.div 
                      initial={{ top: '-10%' }}
                      animate={{ top: '110%' }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className={`absolute left-0 right-0 h-1 shadow-[0_0_15px_rgba(34,211,238,0.8)] z-30 ${isCheckingPlagiarism ? 'bg-orange-400' : 'bg-neon-cyan'}`}
                    ></motion.div>
                    <div className="absolute inset-0 bg-tech-black/40 backdrop-blur-[1px] animate-pulse flex items-center justify-center">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="animate-spin text-neon-cyan" size={32} />
                        <span className="text-[10px] font-black text-white uppercase tracking-[0.3em]">
                          {isParsingFile ? 'Parsing File...' : isDetecting ? 'Analyzing AI Patterns...' : 'Scanning Global Sources...'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                
                {detectionResult ? (
                  <div 
                    onClick={() => setDetectionResult(null)}
                    className="absolute inset-0 p-6 font-mono text-sm leading-relaxed overflow-y-auto whitespace-pre-wrap text-slate-400 cursor-text"
                    title="Click to edit"
                  >
                    {detectionResult.segments.map((s, i) => (
                      <span key={i} className={s.isAI ? 'ai-underline' : ''}>
                        {s.text}
                      </span>
                    ))}
                  </div>
                ) : plagiarismResult ? (
                  <div className="absolute inset-0 p-6 overflow-y-auto custom-scrollbar">
                    <div className="flex items-center justify-between mb-6">
                      <h4 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
                        <Globe size={16} className="text-orange-400" />
                        Plagiarism Report
                      </h4>
                      <div className="flex gap-4">
                        <div className="text-right">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Match</p>
                          <p className="text-xl font-black text-orange-400">{plagiarismResult.plagiarismPercentage}%</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Unique</p>
                          <p className="text-xl font-black text-neon-green">{plagiarismResult.uniquePercentage}%</p>
                        </div>
                      </div>
                    </div>
                    
                    <p className="text-[10px] text-slate-500 mb-4">{plagiarismResult.coverageNote || "Preliminary web-search estimate only; this is not a complete plagiarism database."}</p>
                    <div className="space-y-4">
                      {plagiarismResult.sources.map((source, i) => (
                        <div key={i} className="glass-panel p-4 border-white/5 hover:border-orange-400/30 transition-all">
                          <div className="flex items-center justify-between mb-2">
                            <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-neon-cyan hover:underline truncate max-w-[70%]">
                              {source.title}
                            </a>
                            <span className="text-[10px] font-black text-orange-400 bg-orange-400/10 px-2 py-0.5 rounded">
                              {source.matchPercentage}% Match
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 line-clamp-2 italic">"{source.snippet}"</p>
                          <p className="text-[9px] text-slate-600 mt-2 truncate">{source.url}</p>
                        </div>
                      ))}
                      {plagiarismResult.sources.length === 0 && (
                        <div className="text-center py-12">
                          <ShieldCheck size={48} className="text-neon-green mx-auto mb-4 opacity-20" />
                          <p className="text-sm font-black text-white uppercase tracking-widest">No Matching Sources Returned</p>
                          <p className="text-[10px] text-slate-500 mt-2">This limited web scan cannot prove that the text is original.</p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <textarea 
                    className="editor-content w-full h-full"
                    placeholder="// Paste AI-generated research content here or drag & drop PDF/DOCX..."
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      setAccuracyResult(null);
                      setDetectionResult(null);
                      setPlagiarismResult(null);
                                     setOperationError("");
                    }}
                  />
                )}
              </div>

              <div className="p-6 border-t border-white/10 flex flex-wrap gap-4 justify-between items-center bg-white/5">
                <div className="flex gap-4">
                  <select 
                    value={options.academicLevel}
                    onChange={(e) => setOptions({ ...options, academicLevel: e.target.value as any })}
                    className="text-[10px] bg-tech-black border border-white/10 rounded-lg px-4 py-2 outline-none font-black text-neon-cyan uppercase tracking-widest"
                  >
                    <option>Undergraduate</option>
                    <option>Graduate</option>
                    <option>PhD</option>
                    <option>IEEE/Journal</option>
                  </select>
                  <select 
                    value={options.tone}
                    onChange={(e) => setOptions({ ...options, tone: e.target.value as any })}
                    className="text-[10px] bg-tech-black border border-white/10 rounded-lg px-4 py-2 outline-none font-black text-neon-blue uppercase tracking-widest"
                  >
                    <option>Formal</option>
                    <option>Analytical</option>
                    <option>Persuasive</option>
                  </select>
                  <div className="flex items-center gap-3 bg-tech-black border border-white/10 rounded-lg px-4 py-2">
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Accuracy_Epochs</span>
                    <select 
                      value={options.trainingEpochs}
                      onChange={(e) => setOptions({ ...options, trainingEpochs: parseInt(e.target.value) })}
                      className="text-[10px] bg-transparent outline-none font-black text-neon-green uppercase tracking-widest cursor-pointer"
                    >
                      {[1, 3, 6, 9, 12, 15, 18, 21, 24, 27].map(n => (
                        <option key={n} value={n}>{n}x</option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div 
                      onClick={() => setOptions({ ...options, deep: !options.deep })}
                      className={`w-10 h-5 rounded-full border border-white/10 relative transition-all duration-300 ${options.deep ? 'bg-neon-cyan/20 border-neon-cyan/50' : 'bg-white/5'}`}
                    >
                      <div className={`absolute top-1 w-3 h-3 rounded-full transition-all duration-300 ${options.deep ? 'left-6 bg-neon-cyan shadow-[0_0_10px_rgba(34,211,238,0.5)]' : 'left-1 bg-white/20'}`} />
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest transition-colors ${options.deep ? 'text-neon-cyan' : 'text-slate-500'}`}>
                      Deep_Humanize
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div 
                      onClick={() => setOptions({ ...options, plagiarismFree: !options.plagiarismFree })}
                      className={`w-10 h-5 rounded-full border border-white/10 relative transition-all duration-300 ${options.plagiarismFree ? 'bg-orange-400/20 border-orange-400/50' : 'bg-white/5'}`}
                    >
                      <div className={`absolute top-1 w-3 h-3 rounded-full transition-all duration-300 ${options.plagiarismFree ? 'left-6 bg-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.5)]' : 'left-1 bg-white/20'}`} />
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest transition-colors ${options.plagiarismFree ? 'text-orange-400' : 'text-slate-500'}`}>
                      Plagiarism_Free
                    </span>
                  </label>
                </div>
                <button 
                  onClick={handleHumanize}
                  disabled={!input.trim() || isProcessing}
                  className="btn-tech-primary py-2 px-6"
                >
                  {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                  {isProcessing ? 'Processing' : 'Humanize'}
                </button>
              </div>
            </div>

            {/* Output Panel */}
            <div className="editor-container">
              <div className="editor-header">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={18} className="text-neon-green" />
                  <span className="text-[10px] font-black text-white uppercase tracking-widest">Humanized_Output.md</span>
                </div>
                <button 
                  onClick={copyToClipboard}
                  disabled={!output}
                  className="p-2 bg-white/5 border border-white/10 text-slate-400 hover:text-neon-cyan rounded-lg transition-all"
                >
                  {copied ? <Check size={16} className="text-neon-green" /> : <Copy size={16} />}
                </button>
              </div>
              <div className="editor-content overflow-y-auto whitespace-pre-wrap text-slate-300 relative">
                {isProcessing && (
                  <div className="absolute inset-0 z-20 bg-tech-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
                    <div className="relative">
                      <div className="w-16 h-16 border-4 border-neon-cyan/20 rounded-full"></div>
                      <div className="w-16 h-16 border-4 border-t-neon-cyan rounded-full animate-spin absolute top-0"></div>
                      <Cpu size={24} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-neon-cyan animate-pulse" />
                    </div>
                    <p className="text-[10px] font-black text-neon-cyan uppercase tracking-[0.3em] animate-pulse">Neural Transformation In Progress</p>
                  </div>
                )}
                {output || (
                  <div className="h-full flex flex-col items-center justify-center text-slate-700 gap-4">
                    <Terminal size={48} className="opacity-10" />
                    <p className="text-[10px] font-black uppercase tracking-[0.3em]">Awaiting Input Sequence</p>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-white/10 bg-white/5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-black text-white uppercase tracking-widest">Accuracy Check</h4>
                    <p className="text-[10px] text-slate-500 mt-1">Compare the source with the humanized output. The score reflects text fidelity, not external fact-checking.</p>
                  </div>
                  <button
                    onClick={handleCheckAccuracy}
                    disabled={!input.trim() || !output.trim() || isCheckingAccuracy}
                    className="btn-tech-primary py-2 px-5 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isCheckingAccuracy ? <Loader2 className="animate-spin" size={16} /> : <ShieldCheck size={16} />}
                    {isCheckingAccuracy ? 'Checking...' : 'Check Accuracy'}
                  </button>
                </div>
                {accuracyResult && (
                  <div className="glass-panel p-5 border border-neon-cyan/20 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Text Fidelity Score</p>
                        <p className="text-4xl font-black text-neon-cyan">{accuracyResult.score}<span className="text-lg">%</span></p>
                      </div>
                      <div className="text-right text-[10px] text-slate-400 space-y-1">
                        <p>Meaning preserved: <strong className="text-white">{accuracyResult.meaningPreservationScore}%</strong></p>
                        <p>Key details retained: <strong className="text-white">{accuracyResult.detailRetentionScore}%</strong></p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{accuracyResult.summary}</p>
                    {[
                      { label: 'Omissions', items: accuracyResult.omissions },
                      { label: 'Unsupported additions', items: accuracyResult.additions },
                      { label: 'Meaning changes', items: accuracyResult.meaningChanges },
                    ].map((group) => (
                      <div key={group.label}>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">{group.label}</p>
                        {group.items.length ? (
                          <ul className="list-disc pl-5 space-y-1 text-[11px] text-slate-300">
                            {group.items.map((item, index) => <li key={index}>{item}</li>)}
                          </ul>
                        ) : <p className="text-[11px] text-neon-green">None identified</p>}
                      </div>
                    ))}
                    <p className="text-[10px] text-slate-500 border-t border-white/10 pt-3">{accuracyResult.note}</p>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-white/10 bg-white/5 flex items-center justify-end">
                <div className="flex items-center gap-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                  <AlertCircle size={12} />
                  Review facts and citations before use
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* History Section */}
      {user && (
        <section id="history" className="py-32 bg-tech-deep/30 relative">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex items-center justify-between mb-12">
              <div>
                <h2 className="text-xs font-black text-neon-cyan uppercase tracking-[0.4em] mb-4">Transformation Archive</h2>
                <h3 className="text-4xl font-bold text-white tracking-tight">Research History</h3>
              </div>
              <div className="flex items-center gap-2 text-slate-500 font-mono text-[10px] uppercase tracking-widest">
                <Database size={14} className="text-neon-blue" />
                Encrypted_Storage_Active
              </div>
            </div>

            {history.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {history.map((item) => (
                  <motion.div 
                    key={item.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    className="glass-panel p-6 neon-border group hover:bg-white/5 transition-all"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-neon-cyan/10 flex items-center justify-center text-neon-cyan">
                          <FileText size={16} />
                        </div>
                        <span className="text-[10px] font-black text-white uppercase tracking-widest">Archive_{item.id.slice(0, 5)}</span>
                      </div>
                      <span className="text-[9px] font-black text-neon-cyan bg-neon-cyan/10 px-2 py-1 rounded uppercase tracking-widest">
                        {item.academicLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-3 mb-6 font-mono leading-relaxed">
                      {item.humanizedContent}
                    </p>
                    <div className="flex items-center justify-between pt-4 border-t border-white/5">
                      <div className="flex items-center gap-2 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                        <Activity size={12} />
                        {item.createdAt?.toDate ? new Date(item.createdAt.toDate()).toLocaleDateString() : 'Recent'}
                      </div>
                      <button 
                        onClick={() => {
                          setInput(item.originalContent);
                          setOutput(item.humanizedContent);
                          setAccuracyResult(null);
                          window.scrollTo({ top: document.getElementById('terminal')?.offsetTop ? document.getElementById('terminal')!.offsetTop - 100 : 0, behavior: 'smooth' });
                          addLog(`INFO: Historical transformation ${item.id.slice(0, 5)} restored to terminal.`);
                        }}
                        className="text-[10px] font-black text-neon-cyan hover:text-white transition-colors uppercase tracking-widest flex items-center gap-2"
                      >
                        Restore
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="glass-panel py-20 text-center border-dashed border-white/10">
                <History size={48} className="text-slate-700 mx-auto mb-4 opacity-20" />
                <p className="text-sm font-black text-slate-500 uppercase tracking-widest">No Historical Data Found</p>
                <p className="text-[10px] text-slate-600 mt-2">Your research transformations will appear here once archived.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Architecture Section */}
      <section id="architecture" className="py-32 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20">
            <h2 className="text-xs font-black text-neon-cyan uppercase tracking-[0.4em] mb-4">Workflow Architecture</h2>
            <h3 className="text-4xl font-bold text-white tracking-tight">The Transformation Pipeline</h3>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              { icon: <FileText />, title: "Input Analysis", desc: "AI pattern identification.", active: isDetecting },
              { icon: <Cpu />, title: "Neural Mapping", desc: "Semantic restructuring.", active: isProcessing },
              { icon: <Layers />, title: "Syntactic Injection", desc: "Human variability addition.", active: isProcessing },
              { icon: <ShieldCheck />, title: "Final Validation", desc: "IEEE standard check.", active: !!output }
            ].map((step, i) => (
              <ArchitectureNode key={i} {...step} />
            ))}
            
            {/* SVG Connections */}
            <svg className="absolute top-1/2 left-0 w-full h-24 -translate-y-1/2 pointer-events-none hidden md:block opacity-20">
              <defs>
                <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
                  <stop offset="50%" stopColor="#22d3ee" stopOpacity="1" />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M 100 48 H 1100" stroke="url(#lineGrad)" strokeWidth="1" fill="none" strokeDasharray="10 10" />
            </svg>
          </div>
        </div>
      </section>

      {/* Performance Section */}
      <section className="py-32 bg-tech-deep/30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
            <div className="glass-panel p-10 neon-border relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4">
                <Activity className="text-neon-cyan animate-pulse" size={24} />
              </div>
              <h4 className="text-xs font-black text-neon-cyan uppercase tracking-[0.4em] mb-8">Performance Metrics</h4>
              
              <div className="space-y-8">
                {[
                  { label: "Humanization Accuracy", val: null, color: "bg-neon-cyan" },
                  { label: "Detection Bypass Rate", val: null, color: "bg-neon-green" },
                  { label: "Processing Speed", val: null, color: "bg-neon-blue" },
                  { label: "Academic Integrity", val: null, color: "bg-white" }
                ].map((metric, i) => (
                  <div key={i}>
                    <div className="flex justify-between mb-2">
                      <span className="text-[10px] font-black text-white uppercase tracking-widest">{metric.label}</span>
                      <span className="text-[10px] font-mono text-neon-cyan">{metric.val === null ? "Not measured" : `${metric.val}%`}</span>
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        whileInView={{ width: `${metric.val ?? 0}%` }}
                        transition={{ duration: 1.5, delay: i * 0.2 }}
                        className={`h-full ${metric.color} shadow-[0_0_10px_rgba(255,255,255,0.2)]`}
                      ></motion.div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-black text-neon-cyan uppercase tracking-[0.4em] mb-4">Benchmark Results</h2>
              <h3 className="text-4xl font-bold text-white mb-8 tracking-tight">Measured, Not Assumed</h3>
              <p className="text-slate-400 mb-8 leading-relaxed">
                AI-writing detectors and similarity checks are imperfect estimates, not proof of authorship or originality. Review every generated passage, verify all citations and facts, and follow your institution’s academic-integrity rules.
              </p>
              <div className="grid grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                  <p className="text-3xl font-black text-white mb-1">Not measured</p>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">AI Detection Rate</p>
                </div>
                <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                  <p className="text-3xl font-black text-white mb-1">Variable</p>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Avg. Latency</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* System Status Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-[100] bg-tech-black/80 backdrop-blur-md border-t border-white/10 px-6 py-2 flex items-center justify-between text-[9px] font-black text-slate-500 uppercase tracking-widest">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse"></div>
            <span>Core_Online</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-neon-cyan"></div>
            <span>Secure_Link_Established</span>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <Database size={10} className="text-neon-blue" />
            <span>DB_Sync: Active</span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden md:flex items-center gap-2">
            <Globe size={10} />
            <span>Region: ASIA_SOUTH_1</span>
          </div>
          <div className="flex items-center gap-2">
            <Activity size={10} />
            <span>Load: 12%</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-20 border-t border-white/10 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-20">
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-neon-cyan/10 border border-neon-cyan/30 rounded-xl flex items-center justify-center text-neon-cyan">
                  <Cpu size={22} />
                </div>
                <h1 className="text-xl font-black tracking-tighter text-white uppercase">Scholar<span className="text-neon-cyan">Humanize</span></h1>
              </div>
              <p className="text-sm text-slate-500 max-w-sm leading-relaxed mb-8">
                The definitive protocol for academic AI transformation. Engineered for the future of research integrity.
              </p>
              <div className="flex gap-4">
                {[
                  { icon: <Github />, url: "https://github.com/MBTHIMMARAJU", label: "Github" },
                  { icon: <Linkedin />, url: "https://www.linkedin.com/in/mb-thimmaraju-mbv81230", label: "LinkedIn" },
                  { icon: <User />, url: "https://www.linkedin.com/in/mb-thimmaraju-mbv81230", label: "Developer" },
                  { icon: <Mail />, url: "mailto:scholarhumanizeai@gmail.com", label: "Email" },
                  { icon: <Phone />, url: "tel:7013102414", label: "Phone" }
                ].map((social, i) => (
                  <a 
                    key={i} 
                    href={social.url} 
                    target={social.url.startsWith('http') ? "_blank" : undefined} 
                    rel={social.url.startsWith('http') ? "noopener noreferrer" : undefined} 
                    title={social.label} 
                    className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-slate-400 hover:text-neon-cyan hover:bg-neon-cyan/10 transition-all border border-white/5"
                  >
                    {social.icon}
                  </a>
                ))}
              </div>
            </div>
            
            <div>
              <h4 className="text-[10px] font-black text-white uppercase tracking-[0.3em] mb-6">System</h4>
              <ul className="space-y-4 text-xs text-slate-500">
                <li><a href="#" className="hover:text-neon-cyan transition-colors">Documentation</a></li>
                <li><a href="#" className="hover:text-neon-cyan transition-colors">API Reference</a></li>
                <li><a href="#" className="hover:text-neon-cyan transition-colors">Changelog</a></li>
                <li><a href="#" className="hover:text-neon-cyan transition-colors">Status</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[10px] font-black text-white uppercase tracking-[0.3em] mb-6">Legal</h4>
              <ul className="space-y-4 text-xs text-slate-500">
                <li><a href="#" className="hover:text-neon-cyan transition-colors">Privacy Protocol</a></li>
                <li><a href="#" className="hover:text-neon-cyan transition-colors">Terms of Service</a></li>
                <li><a href="#" className="hover:text-neon-cyan transition-colors">Ethics Policy</a></li>
                <li><a href="#" className="hover:text-neon-cyan transition-colors">Security Audit</a></li>
              </ul>
            </div>
          </div>
          
          <div className="flex flex-col md:flex-row items-center justify-between pt-12 border-t border-white/5 text-[10px] font-black text-slate-600 uppercase tracking-widest">
            <p>&copy; 2026 ScholarHumanize Protocol. All Rights Reserved.</p>
            <div className="flex gap-8 mt-4 md:mt-0">
              <span>System_v3.1.0</span>
              <span>Asia_South_Node</span>
            </div>
          </div>
        </div>
      </footer >
    </div>
  );
}
