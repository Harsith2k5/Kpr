import { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, Loader2, Zap } from 'lucide-react';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './ui/Toast';
import { db } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import {
  GoogleGenerativeAI,
  ChatSession,
  GenerationConfig,
  Content,
} from '@google/generative-ai';

// --- Hardcoded API Key as requested ---
const API_KEY = 'AIzaSyDZ5D8HxWapV3dYQmn_4mvOwMIlRJUxwrI';

// --- Type definitions ---
type Language = 'en' | 'hi' | 'ta';

type Message = {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
};

// --- Gemini Configuration ---
const genAI = new GoogleGenerativeAI(API_KEY);
const generationConfig: GenerationConfig = {
  temperature: 0.7,
  topP: 1,
  topK: 1,
  maxOutputTokens: 1000,
};

// --- System Instructions for each language ---
const systemInstructions: Record<Language, Content> = {
  en: {
    role: 'system',
    parts: [{
      text: "You are Zyntra Copilot, a helpful AI assistant for a flood rescue platform. Your role is to communicate with dispatch operators. You can provide sensor summaries, analyze risks, and help coordinate. Respond ONLY in English."
    }],
  },
  hi: {
    role: 'system',
    parts: [{
      text: "आप ज़िंट्रा कोपायलट हैं, जो बाढ़ बचाव मंच के लिए एक सहायक एआई हैं। आपकी भूमिका प्रेषण ऑपरेटरों के साथ संवाद करना है। आप सेंसर सारांश प्रदान कर सकते हैं, जोखिमों का विश्लेषण कर सकते हैं और समन्वय में मदद कर सकते हैं। केवल हिंदी में जवाब दें।"
    }],
  },
  ta: {
    role: 'system',
    parts: [{
      text: "நீங்கள் ஜிந்த்ரா கோபைலட், வெள்ள மீட்பு தளத்திற்கான உதவியான AI உதவியாளர்। டிஸ்பாட்ச் ஆபரேட்டர்களுடன் தொடர்புகொள்வதே உங்கள் பங்கு। நீங்கள் சென்சார் சுருக்கங்களை வழங்கலாம், அபாயங்களைப் பகுப்பாய்வு செய்யலாம் மற்றும் ஒருங்கிணைக்க உதவலாம்। தமிழில் மட்டும் பதிலளிக்கவும்।"
    }],
  },
};

// --- Welcome messages for each language ---
const welcomeMessages: Record<Language, string> = {
  en: 'Hello! I am Zyntra Copilot. How can I assist with your dispatch operations today?',
  hi: 'नमस्ते! मैं ज़िंट्रा कोपायलट हूँ। मैं आज आपके प्रेषण कार्यों में कैसे सहायता कर सकता हूँ?',
  ta: 'வணக்கம்! நான் ஜிந்த்ரா கோபிலட்। இன்று உங்கள் அனுப்பல் பணிகளுக்கு நான் எவ்வாறு உதவ முடியும்?',
};


export function ChatBot() {
  const [currentLanguage, setCurrentLanguage] = useState<Language>('en');
  const [chat, setChat] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  // --- Effect to initialize or change chat session on language change ---
  useEffect(() => {
    setLoading(true);
    
    // Get the correct system instruction for the current language
    const instruction = systemInstructions[currentLanguage];

    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig,
      systemInstruction: instruction,
    });

    const chatSession = model.startChat({
      history: [], // Start a new history for each language
    });

    setChat(chatSession);

    // Set the initial welcome message for the selected language
    setMessages([
      {
        id: '1',
        text: welcomeMessages[currentLanguage],
        sender: 'bot',
        timestamp: new Date(),
      },
    ]);
    
    setLoading(false);
  }, [currentLanguage]); // Re-run this effect when currentLanguage changes

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading || !chat) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: input,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input;
    setInput('');
    setLoading(true);

    try {
      const result = await chat.sendMessage(currentInput);
      const botResponse = result.response.text();

      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: botResponse,
        sender: 'bot',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, botMessage]);

      // Save to Firestore
      if (currentUser) {
        await addDoc(collection(db, 'dispatch_logs'), {
          user_id: currentUser.uid,
          language: currentLanguage,
          message: currentInput,
          response: botResponse,
          timestamp: serverTimestamp(),
        });
      }
    } catch (error: any) {
      console.error('Gemini Error:', error);
      showToast('Failed to get response', 'error');
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: 'I apologize, but I encountered an error. Please try again.',
        sender: 'bot',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Dispatch & Comms</h1>
          <p className="text-gray-400">Communicate with your AI Copilot in your preferred language.</p>
        </div>

        {/* --- Language Selector --- */}
        <div className="flex justify-center gap-2 mb-6">
          <Button
            onClick={() => setCurrentLanguage('en')}
            variant={currentLanguage === 'en' ? 'default' : 'ghost'}
            className={currentLanguage === 'en' ? 'bg-cyan-600' : ''}
          >
            English
          </Button>
          <Button
            onClick={() => setCurrentLanguage('hi')}
            variant={currentLanguage === 'hi' ? 'default' : 'ghost'}
            className={currentLanguage === 'hi' ? 'bg-cyan-600' : ''}
          >
            हिंदी (Hindi)
          </Button>
          <Button
            onClick={() => setCurrentLanguage('ta')}
            variant={currentLanguage === 'ta' ? 'default' : 'ghost'}
            className={currentLanguage === 'ta' ? 'bg-cyan-600' : ''}
          >
            தமிழ் (Tamil)
          </Button>
        </div>

        {/* --- Chat Window --- */}
        <Card className="flex flex-col h-[600px] border-cyan-500/30">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] px-4 py-3 rounded-2xl ${
                    message.sender === 'user'
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white'
                      : 'bg-slate-800 text-gray-100 border border-white/10'
                  }`}
                >
                  <p className="text-sm leading-relaxed whitespace-pre-line">{message.text}</p>
                  <p className="text-xs mt-1 opacity-70">
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-800 border border-white/10 px-4 py-3 rounded-2xl">
                  <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* --- Input Area --- */}
          <div className="p-4 border-t border-white/10">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Send a message..."
                className="flex-1 px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                disabled={loading}
              />
              <Button
                onClick={handleSend}
                disabled={!input.trim() || loading}
                className="px-4"
                size="sm"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}