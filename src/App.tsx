/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  ScreenType,
  ChatMessage,
  ChatSession,
  GeneratedImage,
  AIProviderConfig,
  MediaProviderConfig,
  UserProfile,
  SystemHealth
} from './types';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { BottomNav } from './components/BottomNav';
import { DashboardView } from './components/DashboardView';
import { ChatView } from './components/ChatView';
import { ImageGenView } from './components/ImageGenView';
import { VoiceAssistantView } from './components/VoiceAssistantView';
import { SettingsView } from './components/SettingsView';
import { HistoryView } from './components/HistoryView';
import { ApiManagementView } from './components/ApiManagementView';
import { VideoGenView } from './components/VideoGenView';
import { SubscriptionView } from './components/SubscriptionView';
import { AdminView } from './components/AdminView';
import { AuthView } from './components/AuthView';
import { NotificationModal } from './components/NotificationModal';
import { AppUpdatePrompt } from './components/AppUpdatePrompt';
import { isSupabaseConfigured, testSupabaseConnection, supabase } from './lib/supabase';
import { apiUrl } from './lib/api';
import { X, Smartphone, Monitor } from 'lucide-react';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>(() => window.location.pathname === '/admin' ? 'admin' : 'dashboard');
  const [isMobileFrame, setIsMobileFrame] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(2);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageGenerationError, setImageGenerationError] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState('');
  const [imageProviders, setImageProviders] = useState<MediaProviderConfig[]>([]);
  const [videoProviders, setVideoProviders] = useState<MediaProviderConfig[]>([]);
  const [isSavingApiConfig, setIsSavingApiConfig] = useState(false);
  const [apiConfigMessage, setApiConfigMessage] = useState('');

  useEffect(() => {
    const onPopState = () => setCurrentScreen(window.location.pathname === '/admin' ? 'admin' : 'dashboard');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  useEffect(() => {
    const nextPath = currentScreen === 'admin' || currentScreen === 'api' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
  }, [currentScreen]);

  // Start as a guest. Privileged access is granted only from the signed-in profile row.
  const [authReady, setAuthReady] = useState(false);
  const [profileRoleReady, setProfileRoleReady] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile>({
    id: 'guest',
    name: 'Guest User',
    email: '',
    role: 'user',
    plan: 'Free',
    avatarUrl: '/assets/extracted/user-avatar.png',
    stats: {
      chatUsed: 0,
      chatLimit: 50,
      imagesUsed: 0,
      imagesLimit: 20,
      voiceUsed: 0,
      voiceLimit: 30
    },
    appearance: (() => {
      try {
        const saved = JSON.parse(localStorage.getItem('sayai:appearance') || 'null');
        return { theme: saved?.theme === 'light' ? 'light' : 'dark', brightness: Math.min(110, Math.max(50, Number(saved?.brightness) || 80)) };
      } catch { return { theme: 'dark' as const, brightness: 80 }; }
    })()
  });

  useEffect(() => {
    try {
      const savedBg = localStorage.getItem('sayai:dashboard-bg');
      const savedAccent = localStorage.getItem('sayai:dashboard-accent');
      const bg = !savedBg || savedBg.toLowerCase() === '#f2f2f2' ? '#050614' : savedBg;
      const accent = !savedAccent || savedAccent.toLowerCase() === '#3565e9' ? '#8b5cf6' : savedAccent;
      document.documentElement.style.setProperty('--sayai-dashboard-bg', bg);
      document.documentElement.style.setProperty('--sayai-dashboard-accent', accent);
    } catch {}
  }, []);

  useEffect(() => {
    const theme = userProfile.appearance.theme;
    const brightness = Math.min(110, Math.max(50, userProfile.appearance.brightness));
    document.documentElement.dataset.sayaiTheme = theme;
    document.documentElement.style.setProperty('--sayai-brightness', String(brightness / 100));
    try { localStorage.setItem('sayai:appearance', JSON.stringify({ theme, brightness })); } catch {}
  }, [userProfile.appearance.theme, userProfile.appearance.brightness]);

  // Restore the Supabase session immediately; resolve the admin role in the background
  // so a slow profiles query never blocks the customer's first screen.
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      setProfileRoleReady(true);
      return;
    }
    let alive = true;
    let roleRequest = 0;
    const applySession = async (session: any, openFreshChat = false) => {
      if (!alive) return;
      setStorageReady(false);
      if (!session?.user) {
        roleRequest += 1;
        setIsAuthenticated(false);
        setAuthToken('');
        setGuestMode(false);
        setUserProfile(prev => ({ ...prev, id: 'guest', name: 'Guest User', email: '', role: 'user' }));
        setAuthReady(true);
        setProfileRoleReady(true);
        return;
      }

      const user = session.user;
      if (openFreshChat) setCurrentScreen('chat');
      const requestId = ++roleRequest;
      const displayName = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'SAY AI User';

      // Do not wait for the network role lookup before rendering the app.
      setIsAuthenticated(true);
      setAuthToken(session.access_token || '');
      setGuestMode(false);
      setProfileRoleReady(false);
      setUserProfile(prev => ({ ...prev, id: user.id, name: displayName, email: user.email || '', role: prev.id === user.id ? prev.role : 'user' }));
      setAuthReady(true);

      let role: 'user' | 'admin' = 'user';
      try {
        const profileRequest = supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
        const result = await Promise.race([
          profileRequest,
          new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('Profile role lookup timed out')), 3500))
        ]);
        if (!result.error && result.data?.role === 'admin') role = 'admin';
      } catch {
        role = 'user';
      }
      if (!alive || requestId !== roleRequest) return;
      setUserProfile(prev => prev.id === user.id ? { ...prev, role } : prev);
      setProfileRoleReady(true);
    };

    supabase.auth.getSession()
      .then(({ data }) => { void applySession(data.session, Boolean(data.session)); })
      .catch(() => {
        if (alive) {
          setAuthReady(true);
          setProfileRoleReady(true);
        }
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      // Keep network work outside Supabase's auth callback to avoid holding its auth lock.
      window.setTimeout(() => { void applySession(session, event === 'SIGNED_IN'); }, 0);
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Keep real signed-in users' last-seen timestamps fresh for the live admin dashboard.
  useEffect(() => {
    if (!supabase || !isAuthenticated || !authToken || userProfile.id === 'guest') return;
    let alive = true;
    const recordActivity = async () => {
      if (!alive) return;
      try {
        await supabase.rpc('say_ai_record_activity');
      } catch (error) {
        console.warn('Could not update SAY AI activity status:', error);
      }
    };
    void recordActivity();
    const timer = window.setInterval(() => { void recordActivity(); }, 60000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [isAuthenticated, authToken, userProfile.id]);

  useEffect(() => {
    if ((currentScreen === 'admin' || currentScreen === 'api') && profileRoleReady && (!isAuthenticated || userProfile.role !== 'admin')) setCurrentScreen('chat');
  }, [currentScreen, isAuthenticated, profileRoleReady, userProfile.role]);

  // Load the administrator's provider settings from the private Cloudflare KV store.
  useEffect(() => {
    if (!authToken || !isAuthenticated || userProfile.role !== 'admin') return;
    let active = true;
    fetch(apiUrl('/api/ai-config'), { headers: { Authorization: 'Bearer ' + authToken } })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load API settings.');
        return data;
      })
      .then(data => {
        if (!active) return;
        setProviders((data.providers || []).map((p: any) => ({ ...p, isEnabled: Boolean(p.enabled), isDefault: p.id === data.selectedProviderId, apiKey: '', status: p.apiKeyConfigured ? 'connected' : 'disconnected' })));
        setImageProviders((data.imageProviders || []).map((p: any) => ({ ...p, enabled: Boolean(p.enabled), apiKey: '' })));
        setVideoProviders((data.videoProviders || []).map((p: any) => ({ ...p, enabled: Boolean(p.enabled), apiKey: '' })));
      })
      .catch(error => { if (active) setApiConfigMessage(error instanceof Error ? error.message : 'Could not load API settings.'); });
    return () => { active = false; };
  }, [authToken, isAuthenticated, userProfile.role]);


  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    setIsAuthenticated(false);
    setGuestMode(false);
    setUserProfile(prev => ({ ...prev, id: 'guest', name: 'Guest User', email: '', role: 'user' }));
    setCurrentScreen('chat');
  };

  // System diagnostic state
  const [systemHealth, setSystemHealth] = useState<SystemHealth>({
    backend: false,
    edge: false,
    database: false,
    activeApis: 0,
    latencyMs: 0,
    uptime: 'Not measured',
    environment: 'cloudflare-pages'
  });

  // A fresh native-app launch starts a new chat; previous chats remain in History.
  // The web app continues restoring the last open conversation after a browser refresh.
  // Account-scoped history is restored once auth has resolved below.
  // Avoid parsing the legacy unscoped transcript during the first render.
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Restore the user's actual history without inserting placeholder conversations.
  const [sessions, setSessions] = useState<ChatSession[]>([]);

  const [currentSessionId, setCurrentSessionId] = useState<string>(() => `ses-${Date.now()}`);

  const [providers, setProviders] = useState<AIProviderConfig[]>([
    {
      id: 'prov-1',
      name: 'Google Gemini Flash',
      type: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com',
      apiKey: '',
      model: 'gemini-3.8-flash',
      isEnabled: true,
      isDefault: false,
      status: 'disconnected',
      pingMs: 0,
      lastTested: 'Just now'
    },
    {
      id: 'prov-2',
      name: 'Cloudflare Workers AI',
      type: 'cloudflare',
      baseUrl: 'https://api.cloudflare.com/client/v4',
      apiKey: '',
      model: '@cf/meta/llama-3.3-70b-instruct',
      isEnabled: true,
      isDefault: false,
      status: 'disconnected',
      pingMs: 0,
      lastTested: '2m ago'
    },
    {
      id: 'prov-3',
      name: 'Supabase PostgreSQL DB',
      type: 'supabase',
      baseUrl: import.meta.env.VITE_SUPABASE_URL || 'https://supabase-edge.sayai.internal',
      apiKey: '',
      model: 'PostgreSQL 16 (RLS)',
      isEnabled: true,
      isDefault: false,
      status: isSupabaseConfigured ? 'disconnected' : 'disconnected',
      pingMs: 0,
      lastTested: 'Just now'
    },
    {
      id: 'prov-openrouter',
      name: 'OpenRouter Free Models',
      type: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: '',
      model: 'openrouter/free',
      isEnabled: true,
      isDefault: true,
      status: 'disconnected',
      pingMs: 0,
      lastTested: 'Not tested'
    },
    {
      id: 'prov-4',
      name: 'OpenAI GPT-4o Gateway',
      type: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o',
      isEnabled: false,
      isDefault: false,
      status: 'disconnected',
      pingMs: 0
    }
  ]);

  // User generated images
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);

  // Measure the actual status request instead of showing hard-coded uptime/latency.
  useEffect(() => {
    let active = true;
    const startedAt = performance.now();
    Promise.all([
      fetch(apiUrl('/api/system-status')).then(async response => {
        if (!response.ok) throw new Error('System status request failed.');
        return response.json();
      }),
      testSupabaseConnection()
    ]).then(([data, databaseStatus]) => {
      if (!active) return;
      setSystemHealth({
        backend: data.backend === true,
        edge: data.edge === true,
        database: databaseStatus.status === 'connected',
        activeApis: Number.isFinite(Number(data.activeApis)) ? Number(data.activeApis) : 0,
        latencyMs: Math.round(performance.now() - startedAt),
        uptime: 'Not provided by host',
        environment: String(data.environment || 'production')
      });
    }).catch(() => {
      if (!active) return;
      setSystemHealth(prev => ({
        ...prev,
        backend: false,
        edge: false,
        database: false,
        latencyMs: Math.round(performance.now() - startedAt),
        uptime: 'Not measured'
      }));
    });
    return () => { active = false; };
  }, []);

  // Restore local chat history first, then merge the signed-in user's private cloud history.
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    setStorageReady(false);
    const scope = userProfile.id && userProfile.id !== 'guest' ? userProfile.id : 'guest';
    let localSessions: ChatSession[] = [];
    let localMessages: ChatMessage[] = [];
    let activeId = `ses-${Date.now()}`;
    try {
      const savedSessions = localStorage.getItem(`sayai:${scope}:sessions`)
        ?? (scope === 'guest' ? localStorage.getItem('sayai:sessions') : null);
      const savedActive = localStorage.getItem(`sayai:${scope}:active-session`)
        ?? (scope === 'guest' ? localStorage.getItem('sayai:active-session') : null);
      activeId = savedActive || activeId;
      const activeBody = localStorage.getItem(`sayai:${scope}:session:${activeId}`)
        || localStorage.getItem(`sayai:${scope}:messages`)
        || (scope === 'guest' ? localStorage.getItem('sayai:messages') : null);
      const parsed = activeBody ? JSON.parse(activeBody) : [];
      const parsedSessions = savedSessions ? JSON.parse(savedSessions) : [];
      localMessages = Array.isArray(parsed) ? parsed : [];
      localSessions = Array.isArray(parsedSessions) ? parsedSessions : [];
    } catch {
      localSessions = [];
      localMessages = [];
    }

    const restore = async () => {
      let mergedSessions = localSessions;
      let activeMessages = localMessages;
      if (isAuthenticated && supabase && scope !== 'guest') {
        try {
          const { data, error } = await supabase
            .from('say_ai_chat_history')
            .select('sessions')
            .eq('user_id', scope)
            .maybeSingle();
          if (error) throw error;
          const cloudSessions = Array.isArray(data?.sessions) ? data.sessions as ChatSession[] : [];
          const byId = new Map<string, ChatSession>();
          cloudSessions.forEach(session => byId.set(session.id, session));
          localSessions.forEach(session => byId.set(session.id, { ...byId.get(session.id), ...session }));
          mergedSessions = Array.from(byId.values())
            .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0))
            .slice(0, 60);
          const cloudActive = cloudSessions.find(session => session.id === activeId);
          if (!activeMessages.length && Array.isArray(cloudActive?.messages)) {
            activeMessages = cloudActive.messages.slice(-150);
          }
        } catch (error) {
          console.warn('Could not restore SAY AI cloud chat history; keeping local history:', error);
        }
      }
      if (cancelled) return;
      setMessages(activeMessages);
      setSessions(mergedSessions);
      setCurrentSessionId(activeId);
      setStorageReady(true);
    };
    void restore();
    return () => { cancelled = true; };
  }, [authReady, userProfile.id, isAuthenticated]);

  useEffect(() => { try { localStorage.setItem('sayai:last-screen', currentScreen); } catch {} }, [currentScreen]);
  useEffect(() => {
    if (!storageReady || !authReady) return;
    const scope = userProfile.id && userProfile.id !== 'guest' ? userProfile.id : 'guest';
    // Persist only the active conversation body. History stores compact metadata,
    // avoiding the old 60 x 150-message JSON write on every chat update.
    const saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(`sayai:${scope}:active-session`, currentSessionId);
        localStorage.setItem(`sayai:${scope}:session:${currentSessionId}`, JSON.stringify(messages.slice(-150)));
        const compactSessions = sessions.slice(0, 60).map(session => {
          const hasSeparateBody = localStorage.getItem(`sayai:${scope}:session:${session.id}`) !== null;
          if (hasSeparateBody || !Array.isArray(session.messages) || session.messages.length === 0) {
            const { messages: _messages, ...metadata } = session;
            return metadata;
          }
          // Preserve legacy history until that conversation is opened and migrated.
          return session;
        });
        localStorage.setItem(`sayai:${scope}:sessions`, JSON.stringify(compactSessions));

        // Keep a private cloud copy for signed-in accounts so history follows them across devices.
        if (isAuthenticated && supabase && scope !== 'guest') {
          const cloudSessions = sessions.slice(0, 60).map(session => {
            const savedBody = localStorage.getItem(`sayai:${scope}:session:${session.id}`);
            let body = Array.isArray(session.messages) ? session.messages : [];
            try {
              const parsedBody = savedBody ? JSON.parse(savedBody) : null;
              if (Array.isArray(parsedBody)) body = parsedBody;
            } catch {}
            return { ...session, messages: body.slice(-150) };
          });
          void supabase.from('say_ai_chat_history').upsert({
            user_id: scope,
            sessions: cloudSessions,
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id' }).then(({ error }) => {
            if (error) console.warn('Could not sync SAY AI chat history to Supabase:', error.message);
          });
        }
      } catch (error) {
        console.warn('Could not persist SAY AI chat history:', error);
      }
    }, 220);
    return () => window.clearTimeout(saveTimer);
  }, [storageReady, authReady, userProfile.id, currentSessionId, messages, sessions]);
  useEffect(() => {
    if (!storageReady || !authReady || !messages.length) return;
    setSessions(prev => {
      const index = prev.findIndex(session => session.id === currentSessionId);
      const latest = messages[messages.length - 1];
      const titleText = messages.find(message => message.sender === 'user')?.text || latest.text;
      const updatedSession: ChatSession = index >= 0
        ? { ...prev[index], messages: [], lastMessage: (latest.text || '').slice(0, 80), timestamp: Date.now(), timeAgo: 'Just now' }
        : { id: currentSessionId, title: titleText.slice(0, 42) || 'New conversation', lastMessage: (latest.text || '').slice(0, 80), timestamp: Date.now(), timeAgo: 'Just now', category: 'General', messages: [] };
      const next = [...prev];
      if (index >= 0) next[index] = updatedSession;
      else next.unshift(updatedSession);
      return next;
    });
  }, [messages, currentSessionId]);

  const handleOpenSession = (session: ChatSession) => {
    const scope = userProfile.id && userProfile.id !== 'guest' ? userProfile.id : 'guest';
    let restored: ChatMessage[] = [];
    try {
      const saved = localStorage.getItem(`sayai:${scope}:session:${session.id}`);
      const parsed = saved ? JSON.parse(saved) : session.messages;
      restored = Array.isArray(parsed) ? parsed : [];
      if (restored.length) localStorage.setItem(`sayai:${scope}:session:${session.id}`, JSON.stringify(restored.slice(-150)));
    } catch { restored = Array.isArray(session.messages) ? session.messages : []; }
    setCurrentSessionId(session.id);
    setMessages(restored);
  };

  // Start a clean conversation while preserving the previous session in history.
  const handleNewChat = () => {
    setMessages([]);
    setCurrentSessionId(`ses-${Date.now()}`);
    try { localStorage.removeItem('sayai:messages'); } catch {}
  };

  // Handle Chat Send
  const handleSendMessage = async (text: string, attachments: { name: string; mimeType: string; data: string }[] = []) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text,
      time: timeStr,
      timestamp: Date.now(),
      attachments: [...new Set(attachments.map(file => file.name.replace(/ — frame \d+$/, '')))]
    };

    setMessages((prev) => [...prev, userMsg]);


    setIsChatLoading(true);

    try {
      const response = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-4),
          attachments
        })
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const bodyPreview = (await response.text()).slice(0, 160);
        throw new Error(`Chat server returned a webpage instead of JSON (${response.status}). Check the app connection. ${bodyPreview}`);
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Chat request failed (${response.status}).`);
      const replyText = data.reply || "The AI provider returned an empty response. Please try again.";

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: replyText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timestamp: Date.now()
      };

      setMessages((prev) => [...prev, aiMsg]);

    } catch (error) {
      const fallbackAiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: error instanceof Error ? error.message : 'Could not reach the AI service. Please try again.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timestamp: Date.now()
      };
      setMessages((prev) => [...prev, fallbackAiMsg]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Handle Image Generation
  const handleGenerateImage = async (prompt: string, category: string) => {
    setIsGeneratingImage(true);
    setImageGenerationError('');
    try {
      const res = await fetch(apiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, category })
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) throw new Error('Image server did not return JSON. Please check the connection and try again.');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image generation provider is not configured.');
      let imageUrl = data.imageUrl as string | undefined;
      if (data.pending && data.predictionId) {
        let completed = false;
        for (let attempt = 0; attempt < 90; attempt++) {
          await new Promise(resolve => window.setTimeout(resolve, 4000));
          const statusResponse = await fetch(apiUrl('/api/image-status?id=' + encodeURIComponent(data.predictionId)));
          const statusData = await statusResponse.json();
          if (!statusResponse.ok) throw new Error(statusData.error || 'Could not check image generation status.');
          if (statusData.status === 'succeeded' && statusData.imageUrl) {
            imageUrl = statusData.imageUrl;
            completed = true;
            break;
          }
          if (statusData.status === 'failed' || statusData.status === 'canceled') {
            throw new Error(statusData.error || 'Image generation failed at the provider.');
          }
        }
        if (!completed) throw new Error('Image generation is still processing. Please try again later.');
      }
      if (!imageUrl) throw new Error(data.error || 'The image provider did not return an image.');

      const newImg: GeneratedImage = {
        id: `img-${Date.now()}`,
        prompt,
        category,
        imageUrl,
        createdAt: Date.now(),
        dimensions: '1024x1024'
      };

      setGeneratedImages((prev) => [newImg, ...prev]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Image generation failed. Please try again.';
      console.error('Image generation unavailable:', message);
      setImageGenerationError(message);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Test a provider using its key without returning the key to the browser from storage.
  const handleTestProvider = async (target: AIProviderConfig) => {
    setTestingProviderId(target.id);
    try {
      const res = await fetch(apiUrl('/api/ai-config'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken },
        body: JSON.stringify({ id: target.id, name: target.name, type: target.type, baseUrl: target.baseUrl, apiKey: target.apiKey, model: target.model })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Provider test failed.');
      setProviders(prev => prev.map(p => p.id === target.id ? { ...p, status: 'connected', pingMs: Number(data.message?.match(/(\\d+) ms/)?.[1] || 0), apiKeyConfigured: true } : p));
      setApiConfigMessage('Test successful for ' + target.name + '. Press Save to store the settings.');
    } catch (error) {
      setProviders(prev => prev.map(p => p.id === target.id ? { ...p, status: 'error' } : p));
      setApiConfigMessage(error instanceof Error ? error.message : 'Provider test failed.');
    } finally { setTestingProviderId(null); }
  };

  const handleSaveApiConfig = async (chat: AIProviderConfig[], images: MediaProviderConfig[], videos: MediaProviderConfig[]) => {
    setIsSavingApiConfig(true);
    setApiConfigMessage('');
    try {
      const res = await fetch(apiUrl('/api/ai-config'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken },
        body: JSON.stringify({
          mode: 'brain',
          selectedProviderId: chat.find(p => p.isDefault)?.id || chat[0]?.id || '',
          providers: chat.map(p => ({ id: p.id, name: p.name, type: p.type, model: p.model, apiKey: p.apiKey || '', enabled: p.isEnabled, baseUrl: p.baseUrl })),
          imageProviders: images.map(p => ({ id: p.id, name: p.name, type: p.type, model: p.model, apiKey: p.apiKey || '', enabled: p.enabled, baseUrl: p.baseUrl })),
          videoProviders: videos.map(p => ({ id: p.id, name: p.name, type: p.type, model: p.model, apiKey: p.apiKey || '', enabled: p.enabled, baseUrl: p.baseUrl }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save API settings.');
      setProviders(chat.map(p => ({ ...p, apiKey: '', apiKeyConfigured: Boolean(p.apiKey || p.apiKeyConfigured), status: p.status })));
      setImageProviders(images.map(p => ({ ...p, apiKey: '', apiKeyConfigured: Boolean(p.apiKey || p.apiKeyConfigured) })));
      setVideoProviders(videos.map(p => ({ ...p, apiKey: '', apiKeyConfigured: Boolean(p.apiKey || p.apiKeyConfigured) })));
      if (supabase) {
        const { error: auditError } = await supabase.rpc('say_ai_admin_log', {
          p_action: 'API configuration updated',
          p_details: {
            chatProviders: chat.length,
            imageProviders: images.length,
            videoProviders: videos.length,
            enabledChat: chat.filter(p => p.isEnabled).length,
            enabledImage: images.filter(p => p.enabled).length,
            enabledVideo: videos.filter(p => p.enabled).length
          }
        });
        if (auditError) console.warn('API settings saved, but audit event could not be recorded:', auditError.message);
      }
      setApiConfigMessage('Saved all API settings successfully.');
    } catch (error) {
      setApiConfigMessage(error instanceof Error ? error.message : 'Could not save API settings.');
    } finally { setIsSavingApiConfig(false); }
  };

  const handleDownloadProjectZip = () => {
    const a = document.createElement('a');
    a.href = '/SAY-AI-FULL-PROJECT.zip';
    a.download = 'SAY-AI-FULL-PROJECT.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleUpgradePlan = (plan: 'Free' | 'Pro' | 'Enterprise') => {
    setUserProfile((prev) => ({ ...prev, plan }));
  };

  const historySwipeTrackRef = useRef<HTMLDivElement>(null);
  const handleHistorySwipeProgress = (progress: number) => {
    const track = historySwipeTrackRef.current;
    if (!track) return;
    track.style.transition = 'none';
    track.style.transform = `translate3d(${-50 + Math.max(0, Math.min(1, progress)) * 50}%, 0, 0)`;
  };
  const handleHistorySwipeFinish = (openHistory: boolean) => {
    const track = historySwipeTrackRef.current;
    if (track) {
      track.style.transition = 'transform 240ms cubic-bezier(.22,.75,.25,1)';
      track.style.transform = openHistory ? 'translate3d(0,0,0)' : 'translate3d(-50%,0,0)';
    }
    setCurrentScreen(openHistory ? 'history' : 'chat');
  };

  useEffect(() => {
    const track = historySwipeTrackRef.current;
    if (!track || (currentScreen !== 'chat' && currentScreen !== 'history')) return;
    track.style.transition = 'transform 240ms cubic-bezier(.22,.75,.25,1)';
    track.style.transform = currentScreen === 'history' ? 'translate3d(0,0,0)' : 'translate3d(-50%,0,0)';
  }, [currentScreen]);

  const renderChatHistoryStage = () => (
    <div className="sayai-swipe-viewport">
      <div
        ref={historySwipeTrackRef}
        className="sayai-swipe-track"
        style={{ transform: currentScreen === 'history' ? 'translate3d(0,0,0)' : 'translate3d(-50%,0,0)' }}
      >
        <div className="sayai-swipe-panel">
          <HistoryView
            onNavigate={setCurrentScreen}
            onNewChat={handleNewChat}
            isAdmin={profileRoleReady && isAuthenticated && userProfile.role === 'admin'}
            sessions={sessions}
            onSelectSession={handleOpenSession}
            onDeleteSession={(id) => {
              const scope = userProfile.id && userProfile.id !== 'guest' ? userProfile.id : 'guest';
              try { localStorage.removeItem(`sayai:${scope}:session:${id}`); } catch {}
              setSessions((prev) => prev.filter((session) => session.id !== id));
              if (currentSessionId === id) {
                const nextSession = sessions.find(session => session.id !== id);
                if (nextSession) handleOpenSession(nextSession);
                else {
                  setCurrentSessionId(`ses-${Date.now()}`);
                  setMessages([]);
                }
              }
            }}
            onSwipeProgress={handleHistorySwipeProgress}
            onSwipeFinish={handleHistorySwipeFinish}
          />
        </div>
        <div className="sayai-swipe-panel">
          <ChatView
            onNavigate={setCurrentScreen}
            messages={messages}
            onSendMessage={handleSendMessage}
            onNewChat={handleNewChat}
            isLoading={isChatLoading}
            userName={userProfile.name}
            onGenerateImage={handleGenerateImage}
            generatedImages={generatedImages}
            isGeneratingImage={isGeneratingImage}
            imageGenerationError={imageGenerationError}
            onSwipeProgress={handleHistorySwipeProgress}
            onSwipeFinish={handleHistorySwipeFinish}
          />
        </div>
      </div>
    </div>
  );

  // Render specific active screen component
  const renderScreen = () => {
    switch (currentScreen) {
      case 'dashboard':
        return (
          <DashboardView
            onNavigate={setCurrentScreen}
            onOpenNotifications={() => setIsNotificationOpen(true)}
            onOpenPro={() => setCurrentScreen('pro')}
            userProfile={userProfile}
            systemHealth={systemHealth}
            sessions={sessions}
            isMobileFrame={isMobileFrame}
            onToggleMobileFrame={() => setIsMobileFrame(!isMobileFrame)}
            onDownloadProjectZip={handleDownloadProjectZip}
          />
        );
      case 'chat':
      case 'history':
        return renderChatHistoryStage();
      case 'image':
        return (
          <ImageGenView
            onNavigate={setCurrentScreen}
            generatedImages={generatedImages}
            onGenerateImage={handleGenerateImage}
            isGenerating={isGeneratingImage}
            error={imageGenerationError}
          />
        );
      case 'voice':
        return (
          <VoiceAssistantView
            onNavigate={setCurrentScreen}
            onSendChatMessage={handleSendMessage}
            onTriggerImagePrompt={(prompt) => {
              handleGenerateImage(prompt, 'Fantasy');
            }}
          />
        );
      case 'settings':
      case 'profile':
        return (
          <SettingsView
            isAdmin={profileRoleReady && isAuthenticated && userProfile.role === 'admin'}
            onNavigate={setCurrentScreen}
            onOpenPro={() => setCurrentScreen('pro')}
            onLogout={handleLogout}
            userProfile={userProfile}
            onUpdateProfile={(updated) => setUserProfile((prev) => ({ ...prev, ...updated }))}
            onLogin={() => setCurrentScreen('auth')}
          />
        );
      case 'api':
        if (!isAuthenticated || !profileRoleReady || userProfile.role !== 'admin') return null;
        return (
          <ApiManagementView
            onNavigate={setCurrentScreen}
            providers={providers}
            imageProviders={imageProviders}
            videoProviders={videoProviders}
            onSaveConfig={handleSaveApiConfig}
            onTestProvider={handleTestProvider}
            isTestingId={testingProviderId}
            isSaving={isSavingApiConfig}
            saveMessage={apiConfigMessage}
          />
        );
      case 'video':
        return <VideoGenView onNavigate={setCurrentScreen} />;
      case 'pro':
        return (
          <SubscriptionView
            onNavigate={setCurrentScreen}
            userProfile={userProfile}
            onUpgradePlan={handleUpgradePlan}
          />
        );
      case 'admin':
        if (!isAuthenticated || !profileRoleReady || userProfile.role !== 'admin') return null;
        return (
          <AdminView
            onNavigate={setCurrentScreen}
            systemHealth={systemHealth}
            currentUser={userProfile}
          />
        );
      default:
        return (
          <DashboardView
            onNavigate={setCurrentScreen}
            onOpenNotifications={() => setIsNotificationOpen(true)}
            onOpenPro={() => setCurrentScreen('pro')}
            userProfile={userProfile}
            systemHealth={systemHealth}
            isMobileFrame={isMobileFrame}
            onToggleMobileFrame={() => setIsMobileFrame(!isMobileFrame)}
            onDownloadProjectZip={handleDownloadProjectZip}
          />
        );
    }
  };

  if (!authReady) return <div className="min-h-screen bg-[#07121b] text-white flex items-center justify-center">Checking secure account…</div>;
  if (currentScreen === 'auth') return <AuthView onBack={() => setCurrentScreen('settings')} />;

  return (
    <div className="sayai-app min-h-screen bg-[#050614] text-white flex flex-col font-sans selection:bg-purple-500/30 selection:text-purple-200">
      <Header
        currentScreen={currentScreen}
        onNavigate={setCurrentScreen}
        isMobileFrame={isMobileFrame}
        onToggleMobileFrame={() => setIsMobileFrame(!isMobileFrame)}
        onOpenNotifications={() => setIsNotificationOpen(true)}
        onOpenPro={() => setCurrentScreen('pro')}
        onOpenMobileMenu={() => setIsMobileDrawerOpen(true)}
        onDownloadProjectZip={handleDownloadProjectZip}
        unreadCount={unreadNotifications}
      />
      <div className="flex-1 flex overflow-hidden">
        {!isMobileFrame && (
          <div className="hidden lg:block">
            <Sidebar
              currentScreen={currentScreen}
              onNavigate={setCurrentScreen}
              onOpenPro={() => setCurrentScreen('pro')}
              onLogout={handleLogout}
              onDownloadProjectZip={handleDownloadProjectZip}
            />
          </div>
        )}
        <main className="flex-1 overflow-y-auto flex flex-col items-center justify-start pb-20 sm:pb-8">
          {isMobileFrame ? (
            <div className="w-full max-w-sm sm:max-w-md my-4 px-2">
              <div className="rounded-[44px] p-3 bg-gradient-to-b from-[#1b204e] via-[#090c29] to-[#040615] border-4 border-purple-500/40 shadow-[0_0_50px_rgba(139,92,246,0.35)] relative overflow-hidden">
                <div className="flex items-center justify-between px-6 py-1.5 text-[11px] text-slate-300 select-none">
                  <span className="font-bold">9:41</span>
                  <div className="w-20 h-4 bg-black rounded-full" />
                  <span className="font-semibold">87% 🔋</span>
                </div>
                <div className="min-h-[680px] max-h-[750px] overflow-y-auto rounded-[32px] bg-[#050614] p-1 flex flex-col justify-between">
                  {renderScreen()}
                  <BottomNav currentScreen={currentScreen} onNavigate={setCurrentScreen} onOpenPro={() => setCurrentScreen('pro')} />
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full flex-1 flex flex-col">{renderScreen()}</div>
          )}
        </main>
      </div>
      {!isMobileFrame && (
        <div className="block lg:hidden">
          <BottomNav currentScreen={currentScreen} onNavigate={setCurrentScreen} onOpenPro={() => setCurrentScreen('pro')} />
        </div>
      )}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex">
          <div className="w-72 bg-[#07091e] h-full flex flex-col justify-between p-4 shadow-2xl relative">
            <button onClick={() => setIsMobileDrawerOpen(false)} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white cursor-pointer" aria-label="Close menu">
              <X className="w-5 h-5" />
            </button>
            <Sidebar
              currentScreen={currentScreen}
              onNavigate={setCurrentScreen}
              onOpenPro={() => { setIsMobileDrawerOpen(false); setCurrentScreen('pro'); }}
              onLogout={async () => { setIsMobileDrawerOpen(false); await handleLogout(); }}
              onDownloadProjectZip={handleDownloadProjectZip}
              onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
            />
          </div>
          <div className="flex-1" onClick={() => setIsMobileDrawerOpen(false)} />
        </div>
      )}
      <NotificationModal
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        onClear={() => setUnreadNotifications(0)}
        unreadCount={unreadNotifications}
      />
      <AppUpdatePrompt />
    </div>
  );
}