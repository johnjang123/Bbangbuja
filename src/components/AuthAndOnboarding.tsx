import React, { useState, useEffect } from 'react';
import { HelpCircle, Shield, User, Lock, ArrowRight, BookOpen, Sparkles, Check, ChevronRight } from 'lucide-react';
import { signInWithGoogle, signInWithGoogleRedirect, handleRedirectResult, db } from '../lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

interface AuthAndOnboardingProps {
  onAuthSuccess: (username: string) => void;
}

export const AuthAndOnboarding: React.FC<AuthAndOnboardingProps> = ({ onAuthSuccess }) => {
  const [currentScreen, setCurrentScreen] = useState<'landing' | 'login' | 'signup-step1' | 'signup-step2' | 'onboarding'>('landing');
  
  // Auth Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Temporarily saved from Step 1 for Step 2 validation
  const [tempUsername, setTempUsername] = useState('');
  const [tempPassword, setTempPassword] = useState('');

  // Onboarding slider step
  const [onboardingStep, setOnboardingStep] = useState(0);

  // Check redirect result on mount
  useEffect(() => {
    handleRedirectResult().then(async (user) => {
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || '구글제빵사',
            wallet: { gold: 1, silver: 5, bronze: 10, winStreak: 0 },
            avatar: { hat: 'none_hat', expression: 'smile', background: 'cream', accessory: 'none_acc' },
            updatedAt: serverTimestamp()
          });
        }
        const nameToUse = user.displayName || user.email || '구글제빵사';
        checkOnboardingAndProceed(nameToUse);
      }
    });
  }, []);

  // Load existing users or initialize
  const getUsers = (): Record<string, string> => {
    const raw = localStorage.getItem('BREAD_BAKERY_USERS');
    return raw ? JSON.parse(raw) : {};
  };

  const registerUser = (user: string, pass: string) => {
    const users = getUsers();
    users[user] = pass;
    localStorage.setItem('BREAD_BAKERY_USERS', JSON.stringify(users));
  };

  // Google Login handler
  const handleGoogleLogin = async () => {
    setErrorMsg('');
    try {
      const user = await signInWithGoogle();
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || '구글제빵사',
            wallet: { gold: 1, silver: 5, bronze: 10, winStreak: 0 },
            avatar: { hat: 'none_hat', expression: 'smile', background: 'cream', accessory: 'none_acc' },
            updatedAt: serverTimestamp()
          });
        }
        
        const nameToUse = user.displayName || user.email || '구글제빵사';
        checkOnboardingAndProceed(nameToUse);
      }
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/popup-blocked' || err.message?.includes('popup')) {
        try {
          await signInWithGoogleRedirect();
        } catch (redirErr: any) {
          setErrorMsg('브라우저 팝업이 차단되었습니다. 리다이렉트 로그인을 시도해주세요.');
        }
      } else {
        setErrorMsg('구글 로그인에 실패했습니다: ' + (err.message || String(err)));
      }
    }
  };

  // Login handler
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = username.trim();
    if (!cleanName) {
      setErrorMsg('이름을 입력해 주세요.');
      return;
    }
    if (cleanName.length > 20) {
      setErrorMsg('이름은 최대 20글자까지 가능합니다.');
      return;
    }
    if (!/^\d{6}$/.test(password)) {
      setErrorMsg('비밀번호는 숫자 6자리여야 합니다.');
      return;
    }

    const users = getUsers();
    if (users[cleanName] === password) {
      // Success! Check if first time
      checkOnboardingAndProceed(cleanName);
    } else {
      setErrorMsg('이름 또는 비밀번호(숫자 6자리)가 일치하지 않습니다.');
    }
  };

  // Sign Up Step 1
  const handleSignUpStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = username.trim();
    if (!cleanName) {
      setErrorMsg('이름을 입력해 주세요.');
      return;
    }
    if (cleanName.length > 20) {
      setErrorMsg('이름은 최대 20글자 이하만 가능합니다.');
      return;
    }
    if (!/^\d{6}$/.test(password)) {
      setErrorMsg('비밀번호는 숫자 6자리만 가능합니다.');
      return;
    }

    const users = getUsers();
    if (users[cleanName]) {
      setErrorMsg('이미 존재하는 제빵사 이름입니다.');
      return;
    }

    // Save temporary details and go to Step 2
    setTempUsername(cleanName);
    setTempPassword(password);
    setPassword(''); // Reset field for step 2
    setCurrentScreen('signup-step2');
  };

  // Sign Up Step 2
  const handleSignUpStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!/^\d{6}$/.test(confirmPassword)) {
      setErrorMsg('비밀번호는 숫자 6자리여야 합니다.');
      return;
    }

    if (confirmPassword !== tempPassword) {
      setErrorMsg('비밀번호가 방금 입력한 것과 일치하지 않습니다. 다시 확인해 주세요!');
      return;
    }

    // Register & Login!
    registerUser(tempUsername, tempPassword);
    checkOnboardingAndProceed(tempUsername);
  };

  // Determine if user has seen onboarding
  const checkOnboardingAndProceed = (user: string) => {
    const onboardedList = JSON.parse(localStorage.getItem('BREAD_BAKERY_ONBOARDED_USERS') || '[]');
    if (onboardedList.includes(user)) {
      onAuthSuccess(user);
    } else {
      // Save current user for later callback after onboarding
      localStorage.setItem('BREAD_BAKERY_CURRENT_USER_TEMP', user);
      setCurrentScreen('onboarding');
    }
  };

  const handleFinishOnboarding = () => {
    const user = localStorage.getItem('BREAD_BAKERY_CURRENT_USER_TEMP') || 'guest';
    const onboardedList = JSON.parse(localStorage.getItem('BREAD_BAKERY_ONBOARDED_USERS') || '[]');
    if (!onboardedList.includes(user)) {
      onboardedList.push(user);
      localStorage.setItem('BREAD_BAKERY_ONBOARDED_USERS', JSON.stringify(onboardedList));
    }
    localStorage.removeItem('BREAD_BAKERY_CURRENT_USER_TEMP');
    onAuthSuccess(user);
  };

  return (
    <div className="max-w-2xl mx-auto my-6 md:my-12 px-4 relative z-10" id="auth-onboarding-container">
      {/* LANDING SCREEN */}
      {currentScreen === 'landing' && (
        <div className="bg-white rounded-2xl border-4 border-amber-900 shadow-2xl overflow-hidden" id="landing-page">
          {/* Header image/banner area */}
          <div className="bg-amber-900 text-amber-50 p-8 text-center relative border-b-4 border-amber-950">
            <div className="absolute top-3 right-3 flex gap-1.5">
              <span className="bg-amber-800 text-amber-300 text-[9px] font-black uppercase px-2 py-0.5 rounded-md">
                빵부자 (Bbangbuja)
              </span>
            </div>
            
            <div className="text-6xl my-2 animate-bounce">🥐</div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight mt-3">빵부자 (Bbangbuja)</h1>
            <p className="text-amber-200 text-xs md:text-sm font-bold max-w-md mx-auto mt-2 leading-relaxed">
              독일 정통 협상 카드게임 보난자(Bohnanza) 규칙 기반의 명작!<br/>
              빵 카드를 전략적으로 심고, 영리하게 거래하여 제빵 명가로 등극하세요.
            </p>
          </div>

          <div className="p-6 md:p-8 space-y-6">
            {/* Highlights Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-orange-50/40 rounded-xl border border-amber-200 flex gap-3 items-start">
                <span className="text-2xl mt-1">🌱</span>
                <div>
                  <h3 className="font-extrabold text-amber-950 text-sm">고정된 손패 순서</h3>
                  <p className="text-slate-600 text-xs mt-0.5 leading-relaxed">
                    내 빵 카드의 손패 순서는 바꿀 수 없습니다! 가장 왼쪽 카드를 무조건 심어야 하므로, 거래를 통한 핸드 정리가 열쇠입니다.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-orange-50/40 rounded-xl border border-amber-200 flex gap-3 items-start">
                <span className="text-2xl mt-1">🤝</span>
                <div>
                  <h3 className="font-extrabold text-amber-950 text-sm">실시간 스마트 거래 & 대화</h3>
                  <p className="text-slate-600 text-xs mt-0.5 leading-relaxed">
                    채팅 창에 원하는 빵을 입력해 보세요. AI 제빵사 민우와 서연이가 손패 상태를 보고 정교하게 반응합니다.
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Rules Summary Banner */}
            <div className="p-4 bg-amber-900/5 rounded-xl border-l-4 border-amber-800 flex items-center justify-between gap-4">
              <div className="flex gap-2 items-center">
                <BookOpen className="text-amber-800 shrink-0" size={18} />
                <span className="text-xs font-black text-amber-900">
                  처음 입장하시는 분은 가입 후 1회차에 친절한 온보딩 가이드가 실행됩니다.
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              <button
                onClick={handleGoogleLogin}
                className="w-full py-4 bg-white hover:bg-slate-50 text-slate-800 font-black text-lg rounded-xl border-2 border-slate-300 transition-all shadow-md active:scale-98 flex items-center justify-center gap-3"
                id="google-login-btn"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                구글 계정으로 로그인 (Google Sign-In)
              </button>

              <div className="flex gap-4">
                <button
                  onClick={() => {
                    setErrorMsg('');
                    setUsername('');
                    setPassword('');
                    setCurrentScreen('login');
                  }}
                  className="flex-1 py-3 bg-amber-700 hover:bg-amber-800 text-white font-black text-sm rounded-xl border-b-4 border-amber-900 transition-all shadow-sm active:scale-98 flex items-center justify-center gap-2"
                  id="landing-login-btn"
                >
                  <User size={16} />
                  제빵사 로그인
                </button>

                <button
                  onClick={() => {
                    setErrorMsg('');
                    setUsername('');
                    setPassword('');
                    setCurrentScreen('signup-step1');
                  }}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl border-b-4 border-emerald-800 transition-all shadow-sm active:scale-98 flex items-center justify-center gap-2"
                  id="landing-signup-btn"
                >
                  <Sparkles size={16} />
                  신규 제빵사 등록
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOGIN SCREEN */}
      {currentScreen === 'login' && (
        <div className="bg-white rounded-2xl border-4 border-amber-900 shadow-2xl p-6 md:p-8 space-y-6" id="login-screen">
          <div className="text-center space-y-2">
            <span className="text-4xl">🧑‍🍳</span>
            <h2 className="text-2xl font-black text-amber-950">빵부자 (Bbangbuja) 로그인</h2>
            <p className="text-xs text-slate-500">등록한 이름과 6자리 비밀번호 숫자를 입력해 주세요.</p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3.5 bg-rose-50 text-rose-800 text-xs font-bold rounded-lg border border-rose-200">
                ⚠️ {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                <User size={14} className="text-amber-800" />
                제빵사 이름 (최대 20글자)
              </label>
              <input
                type="text"
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="내 제빵사 이름을 입력하세요"
                className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-amber-700 focus:outline-none text-sm font-bold shadow-inner"
                id="login-username-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                <Lock size={14} className="text-amber-800" />
                비밀번호 (숫자 6자리)
              </label>
              <input
                type="password"
                maxLength={6}
                pattern="\d*"
                inputMode="numeric"
                value={password}
                onChange={(e) => setPassword(e.target.value.replace(/\D/g, ''))}
                placeholder="숫자 6자리를 입력하세요"
                className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-amber-700 focus:outline-none text-sm font-mono font-bold tracking-widest shadow-inner"
                id="login-password-input"
              />
            </div>

            <button
              type="submit"
              className="w-full py-4 bg-amber-700 hover:bg-amber-800 text-white font-black text-base rounded-xl border-b-4 border-amber-900 shadow-md transition-all active:scale-98"
              id="login-submit-btn"
            >
              제과실 입장하기 🚪
            </button>
          </form>

          <div className="flex justify-center pt-2">
            <button
              onClick={() => setCurrentScreen('landing')}
              className="text-xs font-black text-slate-400 hover:text-slate-600 underline"
            >
              처음 화면으로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* SIGN UP STEP 1 */}
      {currentScreen === 'signup-step1' && (
        <div className="bg-white rounded-2xl border-4 border-amber-900 shadow-2xl p-6 md:p-8 space-y-6" id="signup-step1-screen">
          <div className="text-center space-y-2">
            <span className="text-4xl">🌾</span>
            <h2 className="text-2xl font-black text-amber-950">신규 제빵사 등록 (1단계)</h2>
            <p className="text-xs text-slate-500">기본 제빵 정보와 보안 등급 암호를 생성합니다.</p>
          </div>

          {/* Stepper visual */}
          <div className="flex items-center justify-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-emerald-600">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] flex items-center justify-center">1</span>
              <span>정보 입력</span>
            </div>
            <ChevronRight size={14} className="text-slate-300" />
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-400">
              <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-500 text-[10px] flex items-center justify-center">2</span>
              <span>재확인 (새 페이지)</span>
            </div>
          </div>

          <form onSubmit={handleSignUpStep1} className="space-y-4">
            {errorMsg && (
              <div className="p-3.5 bg-rose-50 text-rose-800 text-xs font-bold rounded-lg border border-rose-200">
                ⚠️ {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                <User size={14} className="text-amber-800" />
                원하는 이름 (최대 20글자)
              </label>
              <input
                type="text"
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="제빵사 명을 결정해 주세요"
                className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-amber-700 focus:outline-none text-sm font-bold shadow-inner"
                id="signup-username-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                <Lock size={14} className="text-amber-800" />
                비밀번호 (숫자 6자리만 가능)
              </label>
              <input
                type="password"
                maxLength={6}
                pattern="\d*"
                inputMode="numeric"
                value={password}
                onChange={(e) => setPassword(e.target.value.replace(/\D/g, ''))}
                placeholder="암호용 숫자 6자리를 정해주세요"
                className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-amber-700 focus:outline-none text-sm font-mono font-bold tracking-widest shadow-inner"
                id="signup-password-input"
              />
            </div>

            <button
              type="submit"
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base rounded-xl border-b-4 border-emerald-800 shadow-md transition-all active:scale-98 flex items-center justify-center gap-2"
              id="signup-step1-next-btn"
            >
              다음 단계 진행하기 (비밀번호 확인)
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="flex justify-center pt-2">
            <button
              onClick={() => setCurrentScreen('landing')}
              className="text-xs font-black text-slate-400 hover:text-slate-600 underline"
            >
              처음 화면으로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* SIGN UP STEP 2 (새 페이지에서 재입력 요구) */}
      {currentScreen === 'signup-step2' && (
        <div className="bg-white rounded-2xl border-4 border-emerald-700 shadow-2xl p-6 md:p-8 space-y-6" id="signup-step2-screen">
          <div className="text-center space-y-2">
            <span className="text-4xl">🔒</span>
            <h2 className="text-2xl font-black text-emerald-950">보안 비밀번호 확인 (2단계)</h2>
            <p className="text-xs text-emerald-800 font-bold bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200 inline-block">
              {tempUsername} 제빵사님, 정확한 가입을 위해 방금 입력하신 6자리 비밀번호를 한 번 더 입력해주세요!
            </p>
          </div>

          {/* Stepper visual */}
          <div className="flex items-center justify-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-400">
              <Check size={14} className="text-emerald-600" />
              <span>정보 입력 완료</span>
            </div>
            <ChevronRight size={14} className="text-slate-300" />
            <div className="flex items-center gap-1.5 text-xs font-black text-emerald-600">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] flex items-center justify-center">2</span>
              <span>다시 입력 확인</span>
            </div>
          </div>

          <form onSubmit={handleSignUpStep2} className="space-y-4">
            {errorMsg && (
              <div className="p-3.5 bg-rose-50 text-rose-800 text-xs font-bold rounded-lg border border-rose-200">
                ⚠️ {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                <Lock size={14} className="text-emerald-700" />
                비밀번호 재확인 (숫자 6자리)
              </label>
              <input
                type="password"
                maxLength={6}
                pattern="\d*"
                inputMode="numeric"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value.replace(/\D/g, ''))}
                placeholder="방금 전의 비밀번호 6자리를 다시 입력"
                className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-emerald-700 focus:outline-none text-sm font-mono font-bold tracking-widest shadow-inner text-center bg-emerald-50/20"
                id="signup-confirm-password-input"
              />
            </div>

            <button
              type="submit"
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base rounded-xl border-b-4 border-emerald-800 shadow-md transition-all active:scale-98"
              id="signup-submit-btn"
            >
              제빵사 등록 승인 및 가입 완료 🎉
            </button>
          </form>

          <div className="flex justify-center pt-2">
            <button
              onClick={() => {
                setErrorMsg('');
                setCurrentScreen('signup-step1');
              }}
              className="text-xs font-black text-slate-400 hover:text-slate-600 underline"
            >
              이전 단계로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* ONBOARDING GUIDE SCREEN */}
      {currentScreen === 'onboarding' && (
        <div className="bg-white rounded-2xl border-4 border-amber-900 shadow-2xl overflow-hidden" id="onboarding-guide">
          {/* Header */}
          <div className="bg-amber-900 text-amber-50 p-6 text-center border-b-4 border-amber-950">
            <span className="text-xs bg-amber-800 text-amber-300 font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
              신입 제빵사 필수 온보딩 가이드 🎓 (1회 한정)
            </span>
            <h2 className="text-2xl font-black mt-2">빵부자 (Bbangbuja) 1분 요약 교육</h2>
          </div>

          {/* Sliding Steps */}
          <div className="p-6 md:p-8 space-y-6 min-h-[340px] flex flex-col justify-between">
            
            {onboardingStep === 0 && (
              <div className="space-y-4 animate-fadeIn" id="onboard-step-0">
                <div className="text-center text-5xl">🏆</div>
                <h3 className="text-lg font-black text-amber-950 text-center">보난자(Bohnanza) 규칙의 짜릿한 협상</h3>
                <p className="text-sm text-slate-600 text-center leading-relaxed max-w-lg mx-auto">
                  이 게임은 독일의 세계적인 보드게임 <strong>보난자(Bohnanza)</strong>를 빵 테마로 새롭게 재구성한 게임입니다.<br/>
                  제한된 밭에 같은 종류의 빵을 누적해서 심고 수확하여 최종적으로 가장 많은 <strong className="text-amber-700">골드(🪙)</strong>를 얻는 제빵사가 우승합니다!
                </p>
              </div>
            )}

            {onboardingStep === 1 && (
              <div className="space-y-4 animate-fadeIn" id="onboard-step-1">
                <div className="text-center text-5xl">🌱</div>
                <h3 className="text-lg font-black text-amber-950 text-center">1단계: 빵 심기 (손패의 철칙!)</h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
                  내 손패는 <strong className="text-rose-600 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">오른쪽에서 드로우되어 쌓이고, 왼쪽에서부터 심어집니다!</strong><br/>
                  중간에 순서를 절대로 바꿀 수 없으므로, 턴을 시작할 때 반드시 <strong>맨 왼쪽(가장 앞)의 빵 카드</strong>를 내 밭에 필수적으로 심어야 합니다. (두 번째 빵은 선택 사항)
                </p>
              </div>
            )}

            {onboardingStep === 2 && (
              <div className="space-y-4 animate-fadeIn" id="onboard-step-2">
                <div className="text-center text-5xl">🤝</div>
                <h3 className="text-lg font-black text-amber-950 text-center">2단계: 마켓 오픈 및 스마트 거래 (협상의 꽃!)</h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
                  내 턴에 덱에서 2장의 마켓 빵이 공개됩니다. 나에게 쓸모없는 카드는 다른 제빵사(AI)들에게 거래를 제안하거나 <strong>선물(기프트)</strong>로 줘서 내 핸드의 앞 순서를 청소해 보세요!<br/>
                  채팅창에 <strong className="text-emerald-700 font-extrabold">"식빵 필요해"</strong> 또는 <strong className="text-emerald-700 font-extrabold">"바게트 줄게"</strong> 라고 대화하면 중개자 베이키가 검토 후 AI와 협상을 중개합니다!
                </p>
              </div>
            )}

            {onboardingStep === 3 && (
              <div className="space-y-4 animate-fadeIn" id="onboard-step-3">
                <div className="text-center text-5xl">🌾</div>
                <h3 className="text-lg font-black text-amber-950 text-center">3단계 & 4단계: 획득빵 심기 및 전략적 수확</h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
                  거래로 오간 빵은 <strong>즉시 모두 내 밭에 심어야 합니다!</strong> 심을 자리가 없다면 기존의 밭을 털고 <strong>수확</strong>을 해야 합니다. 빵 종류마다 더 많이 모을수록 기하급수적으로 더 많은 골드🪙가 지급됩니다!
                </p>
              </div>
            )}

            {/* Stepper Dots & Buttons */}
            <div className="flex flex-col gap-4 border-t pt-4 border-slate-100">
              <div className="flex justify-between items-center">
                <div className="flex gap-1.5">
                  {[0, 1, 2, 3].map((step) => (
                    <button
                      key={step}
                      onClick={() => setOnboardingStep(step)}
                      className={`w-2.5 h-2.5 rounded-full transition-all ${
                        onboardingStep === step ? 'bg-amber-800 w-6' : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex gap-2">
                  {onboardingStep > 0 && (
                    <button
                      onClick={() => setOnboardingStep(prev => prev - 1)}
                      className="px-4 py-2 text-xs font-black bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-all"
                    >
                      이전
                    </button>
                  )}
                  {onboardingStep < 3 ? (
                    <button
                      onClick={() => setOnboardingStep(prev => prev + 1)}
                      className="px-5 py-2 text-xs font-black bg-amber-800 hover:bg-amber-900 text-white rounded-lg transition-all flex items-center gap-1"
                    >
                      다음 가이드
                      <ChevronRight size={14} />
                    </button>
                  ) : (
                    <button
                      onClick={handleFinishOnboarding}
                      className="px-6 py-2.5 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all flex items-center gap-1.5 shadow-md animate-bounce"
                      id="onboarding-complete-btn"
                    >
                      제빵 시작하기! 🥐
                      <Check size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
