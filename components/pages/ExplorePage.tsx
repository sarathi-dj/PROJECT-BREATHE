import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Chat } from '@google/genai';

interface Message {
  role: 'user' | 'model';
  text: string;
}

const ExplorePage: React.FC = () => {
  const [chat, setChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const geminiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (geminiKey) {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const newChat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
          systemInstruction: 'You are \'Breathe\', an expert environmental health advisor AI. Your goal is to provide clear, concise, and helpful information about air quality and its health impacts. You should be friendly, reassuring, and use Markdown for formatting when appropriate (e.g., lists, bold text). If asked about a specific location without provided data, state that you don\'t have real-time data but can offer general information.',
        },
      });
      setChat(newChat);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (messageText?: string) => {
    const textToSend = messageText || input;
    if (!textToSend.trim() || isLoading || !chat) return;

    const userMessage: Message = { role: 'user', text: textToSend };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const responseStream = await chat.sendMessageStream({ message: textToSend });
      
      let modelResponse = '';
      setMessages(prev => [...prev, { role: 'model', text: '' }]);

      for await (const chunk of responseStream) {
        modelResponse += chunk.text;
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].text = modelResponse;
          return newMessages;
        });
      }
    } catch (error) {
      console.error("Error sending message:", error);
      setMessages(prev => [...prev, { role: 'model', text: "Sorry, I encountered an error. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const suggestedPrompts = [
    "How does AQI work?",
    "What are the health effects of PM2.5?",
    "Suggest some low-pollution activities for today in London.",
    "How can I improve indoor air quality?",
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-14rem)] bg-brand-surface rounded-2xl shadow-xl overflow-hidden">
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="text-center p-8">
              <h1 className="text-3xl font-bold text-brand-text mb-2">Explore with AI</h1>
              <p className="text-brand-secondary mb-6">Ask me anything about air quality, health, and the environment.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto">
                  {suggestedPrompts.map(prompt => (
                      <button 
                          key={prompt}
                          onClick={() => handleSendMessage(prompt)}
                          className="bg-brand-bg/60 p-3 rounded-lg text-sm text-left text-brand-text hover:bg-brand-bg transition-colors"
                      >
                          {prompt}
                      </button>
                  ))}
              </div>
            </div>
          )}
          {messages.map((msg, index) => (
            <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xl lg:max-w-2xl px-4 py-2 rounded-2xl ${msg.role === 'user' ? 'bg-brand-primary text-slate-900' : 'bg-brand-bg'}`}>
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>
            </div>
          ))}
          {isLoading && messages[messages.length-1]?.role === 'user' && (
             <div className="flex justify-start">
              <div className="max-w-xl lg:max-w-2xl px-4 py-2 rounded-2xl bg-brand-bg">
                <div className="flex items-center gap-2 text-brand-text">
                    <span className="animate-pulse">●</span>
                    <span className="animate-pulse" style={{animationDelay: '0.2s'}}>●</span>
                    <span className="animate-pulse" style={{animationDelay: '0.4s'}}>●</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
      <div className="p-4 border-t border-brand-border bg-brand-surface">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question..."
            disabled={isLoading}
            className="flex-1 bg-brand-bg border border-brand-border rounded-full py-2 px-4 text-brand-text placeholder-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label="Send message"
            className="bg-brand-primary text-slate-900 rounded-full p-2 hover:bg-opacity-80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>
          </button>
        </form>
      </div>
    </div>
  );
};

export default ExplorePage;
